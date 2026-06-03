import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import WorldSetting
from app.models.project import Project
from app.models.project import ProjectCollaborator
from app.models.user import User


class WorldService:
    """世界设定服务"""

    @staticmethod
    def _to_uuid(value: Any) -> uuid.UUID:
        return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))

    async def _get_project(
        self,
        db: AsyncSession,
        project_id: str,
    ) -> Project:
        # 验证 project_id 是有效的 UUID 格式（允许带或不带连字符）
        # 注意：数据库中以 String(36) 存储无连字符格式，所以直接使用原始字符串查询
        try:
            uuid.UUID(str(project_id))
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="无效的project_id格式")
        result = await db.execute(
            select(Project).where(
                Project.id == project_id,
                Project.is_deleted == False,
            )
        )
        project = result.scalar_one_or_none()
        if not project:
            raise HTTPException(status_code=404, detail="项目不存在")
        return project

    async def _check_access(
        self,
        db: AsyncSession,
        project: Project,
        user: User,
    ) -> bool:
        if str(project.owner_id) == str(user.id):
            return True

        result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == user.id,
            )
        )
        return result.scalar_one_or_none() is not None

    async def _check_edit_permission(
        self,
        db: AsyncSession,
        project: Project,
        user: User,
    ) -> bool:
        if str(project.owner_id) == str(user.id):
            return True

        result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == user.id,
            )
        )
        collab = result.scalar_one_or_none()
        return bool(collab and collab.permissions.get("can_edit", False))

    async def list_world_settings(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
    ) -> List[WorldSetting]:
        project = await self._get_project(db, project_id)
        if not await self._check_access(db, project, user):
            raise HTTPException(status_code=403, detail="无权访问此项目")

        result = await db.execute(
            select(WorldSetting)
            .where(WorldSetting.project_id == project.id)
            .order_by(WorldSetting.created_at.asc())
        )
        return list(result.scalars().all())

    async def get_world_setting(
        self,
        db: AsyncSession,
        project_id: str,
        setting_id: str,
        user: User,
    ) -> WorldSetting:
        project = await self._get_project(db, project_id)
        if not await self._check_access(db, project, user):
            raise HTTPException(status_code=403, detail="无权访问此项目")

        setting_uuid = self._to_uuid(setting_id)
        result = await db.execute(
            select(WorldSetting).where(
                WorldSetting.id == setting_uuid,
                WorldSetting.project_id == project.id,
            )
        )
        setting = result.scalar_one_or_none()
        if not setting:
            raise HTTPException(status_code=404, detail="世界设定不存在")
        return setting

    async def create_world_setting(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
        payload: Dict[str, Any],
    ) -> WorldSetting:
        project = await self._get_project(db, project_id)
        if not await self._check_edit_permission(db, project, user):
            raise HTTPException(status_code=403, detail="无权编辑此项目")

        setting = WorldSetting(
            project_id=project.id,
            name=payload["name"],
            category=payload.get("category") or "other",
            content={
                "description": payload.get("description", ""),
                "details": payload.get("details", ""),
                "parent_id": payload.get("parent_id"),
                "tags": payload.get("tags", []),
            },
        )
        db.add(setting)
        await db.commit()
        await db.refresh(setting)
        return setting

    async def update_world_setting(
        self,
        db: AsyncSession,
        project_id: str,
        setting_id: str,
        user: User,
        updates: Dict[str, Any],
    ) -> WorldSetting:
        setting = await self.get_world_setting(db, project_id, setting_id, user)

        project = await self._get_project(db, project_id)
        if not await self._check_edit_permission(db, project, user):
            raise HTTPException(status_code=403, detail="无权编辑此项目")

        if "name" in updates:
            setting.name = updates["name"]
        if "category" in updates:
            setting.category = updates["category"]

        content = dict(setting.content or {})
        for field in ["description", "details", "parent_id", "tags"]:
            if field in updates:
                content[field] = updates[field]
        setting.content = content
        setting.updated_at = datetime.utcnow()

        await db.commit()
        await db.refresh(setting)
        return setting

    async def delete_world_setting(
        self,
        db: AsyncSession,
        project_id: str,
        setting_id: str,
        user: User,
    ) -> None:
        setting = await self.get_world_setting(db, project_id, setting_id, user)

        project = await self._get_project(db, project_id)
        if not await self._check_edit_permission(db, project, user):
            raise HTTPException(status_code=403, detail="无权编辑此项目")

        await db.delete(setting)
        await db.commit()

    def to_dict(self, setting: WorldSetting) -> Dict[str, Any]:
        content = setting.content or {}
        return {
            "id": str(setting.id),
            "project_id": str(setting.project_id),
            "name": setting.name,
            "category": setting.category or "other",
            "description": content.get("description", ""),
            "details": content.get("details", ""),
            "parent_id": content.get("parent_id"),
            "tags": content.get("tags", []),
            "created_at": setting.created_at.isoformat() if setting.created_at else None,
            "updated_at": setting.updated_at.isoformat() if setting.updated_at else None,
        }
