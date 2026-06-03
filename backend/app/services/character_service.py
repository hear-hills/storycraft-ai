# backend/app/services/character_service.py

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import Character
from app.models.project import Project
from app.models.project import ProjectCollaborator
from app.models.user import User


class CharacterService:
    """人物设定服务"""

    @staticmethod
    def _to_uuid(value: Any) -> uuid.UUID:
        try:
            return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="无效的character_id格式")

    async def _get_project(
        self,
        db: AsyncSession,
        project_id: str,
    ) -> Project:
        # 验证 project_id 是有效的 UUID 格式（允许带或不带连字符）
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

    async def list_characters(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
    ) -> List[Character]:
        project = await self._get_project(db, project_id)
        if not await self._check_access(db, project, user):
            raise HTTPException(status_code=403, detail="无权访问此项目")

        result = await db.execute(
            select(Character)
            .where(Character.project_id == project.id)
            .order_by(Character.created_at.asc())
        )
        return list(result.scalars().all())

    async def get_character(
        self,
        db: AsyncSession,
        project_id: str,
        character_id: str,
        user: User,
    ) -> Character:
        project = await self._get_project(db, project_id)
        if not await self._check_access(db, project, user):
            raise HTTPException(status_code=403, detail="无权访问此项目")

        char_uuid = self._to_uuid(character_id)
        result = await db.execute(
            select(Character).where(
                Character.id == str(char_uuid),
                Character.project_id == project.id,
            )
        )
        character = result.scalar_one_or_none()
        if not character:
            raise HTTPException(status_code=404, detail="人物不存在")
        return character

    async def create_character(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
        payload: Dict[str, Any],
    ) -> Character:
        project = await self._get_project(db, project_id)
        if not await self._check_edit_permission(db, project, user):
            raise HTTPException(status_code=403, detail="无权编辑此项目")

        character = Character(
            project_id=project.id,
            name=payload.get("name", "未命名角色"),
            aliases=payload.get("aliases", []),
            role=payload.get("role", payload.get("type", "supporting")),
            profile=payload.get("profile", payload.get("details", {})),
            arc=payload.get("arc", {}),
            relationships=payload.get("relationships", []),
        )
        db.add(character)
        await db.commit()
        await db.refresh(character)
        return character

    async def update_character(
        self,
        db: AsyncSession,
        project_id: str,
        character_id: str,
        user: User,
        updates: Dict[str, Any],
    ) -> Character:
        character = await self.get_character(db, project_id, character_id, user)

        project = await self._get_project(db, project_id)
        if not await self._check_edit_permission(db, project, user):
            raise HTTPException(status_code=403, detail="无权编辑此项目")

        if "name" in updates:
            character.name = updates["name"]
        if "aliases" in updates:
            character.aliases = updates["aliases"]
        if "role" in updates:
            character.role = updates["role"]
        if "type" in updates and "role" not in updates:
            character.role = updates["type"]
        if "profile" in updates:
            character.profile = updates["profile"]
        if "details" in updates and "profile" not in updates:
            character.profile = updates["details"]
        if "arc" in updates:
            character.arc = updates["arc"]
        if "relationships" in updates:
            character.relationships = updates["relationships"]

        character.updated_at = datetime.utcnow()
        await db.commit()
        await db.refresh(character)
        return character

    async def delete_character(
        self,
        db: AsyncSession,
        project_id: str,
        character_id: str,
        user: User,
    ) -> None:
        character = await self.get_character(db, project_id, character_id, user)

        project = await self._get_project(db, project_id)
        if not await self._check_edit_permission(db, project, user):
            raise HTTPException(status_code=403, detail="无权编辑此项目")

        await db.delete(character)
        await db.commit()

    def to_dict(self, character: Character) -> Dict[str, Any]:
        return {
            "id": str(character.id),
            "project_id": str(character.project_id),
            "name": character.name,
            "aliases": character.aliases or [],
            "role": character.role or "supporting",
            "type": character.role or "supporting",
            "profile": character.profile or {},
            "details": character.profile or {},
            "arc": character.arc or {},
            "relationships": character.relationships or [],
            "created_at": character.created_at.isoformat() if character.created_at else None,
            "updated_at": character.updated_at.isoformat() if character.updated_at else None,
        }
