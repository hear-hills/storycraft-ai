# backend/app/services/project_service.py

import uuid
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func, desc
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status
from app.models.project import (
    Project, ProjectCollaborator, ProjectVersion, WritingSession,
    ProjectStatus, ProjectVisibility,
)
from app.models.user import User, UserRole
from app.core.config import settings

class ProjectService:
    """项目服务"""

    @staticmethod
    def _to_uuid(value: Any) -> uuid.UUID:
        return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))
    
    async def create_project(
        self,
        db: AsyncSession,
        user: User,
        title: str,
        description: str = None,
        genre: str = None,
        tags: List[str] = None,
    ) -> Project:
        """创建项目"""
        # 检查免费用户项目数量限制
        if user.subscription_tier.value == "free":
            result = await db.execute(
                select(func.count(Project.id)).where(
                    Project.owner_id == user.id,
                    Project.is_deleted == False,
                )
            )
            project_count = result.scalar()
            if project_count >= settings.FREE_TIER_MAX_PROJECTS:
                raise HTTPException(
                    status_code=402,
                    detail=f"免费用户最多创建{settings.FREE_TIER_MAX_PROJECTS}个项目，请升级订阅"
                )
        
        project = Project(
            owner_id=user.id,
            title=title,
            description=description,
            genre=genre,
            tags=tags or [],
            settings={
                "language": user.preferences.get("language", "zh-CN"),
                "ai_settings": {
                    "active_guardians": ["character", "plot", "world", "emotion", "rhythm"],
                    "suggestion_frequency": "moderate",
                }
            }
        )
        
        db.add(project)
        await db.commit()
        await db.refresh(project)
        
        # 创建初始版本快照
        version = ProjectVersion(
            project_id=project.id,
            version_number=1,
            change_description="项目创建",
            snapshot={"title": title, "description": description},
            created_by=user.id,
        )
        db.add(version)
        await db.commit()
        
        return project
    
    async def get_project(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
    ) -> Project:
        """获取项目详情"""
        # 验证 project_id 是有效的 UUID 格式（允许带或不带连字符）
        # 注意：数据库中以 String(36) 存储无连字符格式，所以直接使用原始字符串查询
        try:
            uuid.UUID(str(project_id))
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="无效的project_id格式")
        result = await db.execute(
            select(Project)
            .where(Project.id == project_id, Project.is_deleted == False)
            .options(
                selectinload(Project.collaborators),
                selectinload(Project.chapters),
                selectinload(Project.characters),
            )
        )
        project = result.scalar_one_or_none()
        
        if not project:
            raise HTTPException(status_code=404, detail="项目不存在")
        
        # 检查权限
        if not await self._check_access(db, project, user):
            raise HTTPException(status_code=403, detail="无权访问此项目")
        
        return project
    
    async def list_projects(
        self,
        db: AsyncSession,
        user: User,
        status: Optional[str] = None,
        genre: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: str = "updated_at",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> Dict[str, Any]:
        """列出用户项目"""
        # 基础查询：用户拥有的或协作的项目
        query = select(Project).where(
            and_(
                Project.is_deleted == False,
                or_(
                    Project.owner_id == user.id,
                    Project.id.in_(
                        select(ProjectCollaborator.project_id).where(
                            ProjectCollaborator.user_id == user.id
                        )
                    )
                )
            )
        )
        
        # 过滤
        if status:
            query = query.where(Project.status == status)
        if genre:
            query = query.where(Project.genre == genre)
        if search:
            query = query.where(
                or_(
                    Project.title.ilike(f"%{search}%"),
                    Project.description.ilike(f"%{search}%"),
                )
            )
        
        # 排序
        sort_column = getattr(Project, sort_by, Project.updated_at)
        if sort_order == "asc":
            query = query.order_by(sort_column.asc())
        else:
            query = query.order_by(sort_column.desc())
        
        # 分页
        total_query = select(func.count()).select_from(query.subquery())
        total_result = await db.execute(total_query)
        total = total_result.scalar()
        
        query = query.offset((page - 1) * page_size).limit(page_size)
        result = await db.execute(query)
        projects = result.scalars().all()
        
        return {
            "items": [self._project_to_dict(p) for p in projects],
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size,
        }
    
    async def update_project(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
        updates: Dict[str, Any],
    ) -> Project:
        """更新项目"""
        project = await self.get_project(db, project_id, user)
        
        # 检查编辑权限
        if not await self._check_edit_permission(db, project, user):
            raise HTTPException(status_code=403, detail="无权编辑此项目")
        
        # 允许更新的字段
        allowed_fields = [
            "title", "subtitle", "description", "genre", "sub_genre",
            "tags", "status", "visibility", "current_stage",
            "cover_image_url", "banner_image_url", "settings", "export_settings",
        ]
        
        for field in allowed_fields:
            if field in updates:
                setattr(project, field, updates[field])
        
        project.updated_at = datetime.utcnow()
        
        # 如果状态变为完成
        if updates.get("status") == ProjectStatus.COMPLETED:
            project.completed_at = datetime.utcnow()
        
        # 创建版本快照
        version = ProjectVersion(
            project_id=project.id,
            version_number=await self._get_next_version(db, project.id),
            change_description=updates.get("change_description", "更新项目"),
            snapshot=self._project_to_snapshot(project),
            created_by=user.id,
        )
        db.add(version)
        
        await db.commit()
        await db.refresh(project)
        return project
    
    async def delete_project(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
    ) -> bool:
        """软删除项目"""
        project = await self.get_project(db, project_id, user)
        
        # 只有所有者可以删除
        if str(project.owner_id) != str(user.id):
            raise HTTPException(status_code=403, detail="只有项目所有者可以删除项目")
        
        project.is_deleted = True
        project.deleted_at = datetime.utcnow()
        await db.commit()
        
        return True
    
    async def add_collaborator(
        self,
        db: AsyncSession,
        project_id: str,
        owner: User,
        collaborator_email: str,
        role: str = "editor",
        permissions: Dict = None,
    ) -> ProjectCollaborator:
        """添加协作者"""
        # 验证 project_id 是有效的 UUID 格式
        try:
            uuid.UUID(str(project_id))
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="无效的project_id格式")
        project = await self.get_project(db, project_id, owner)
        
        if str(project.owner_id) != str(owner.id):
            raise HTTPException(status_code=403, detail="只有项目所有者可以添加协作者")
        
        # 查找协作者用户
        result = await db.execute(select(User).where(User.email == collaborator_email))
        collaborator = result.scalar_one_or_none()
        
        if not collaborator:
            raise HTTPException(status_code=404, detail="用户不存在")
        
        # 检查是否已是协作者
        result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project_id,
                ProjectCollaborator.user_id == collaborator.id,
            )
        )
        if result.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="该用户已是协作者")
        
        collab = ProjectCollaborator(
            project_id=project_id,
            user_id=collaborator.id,
            role=UserRole(role),
            permissions=permissions or {
                "can_edit": True,
                "can_comment": True,
                "can_export": role == "editor",
            },
            invited_by=owner.id,
        )
        
        db.add(collab)
        await db.commit()
        await db.refresh(collab)
        
        return collab
    
    async def get_writing_stats(
        self,
        db: AsyncSession,
        project_id: str,
        user: User,
        period: str = "weekly",
    ) -> Dict[str, Any]:
        """获取写作统计"""
        # 验证 project_id 是有效的 UUID 格式
        try:
            uuid.UUID(str(project_id))
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="无效的project_id格式")
        project = await self.get_project(db, project_id, user)
        
        now = datetime.utcnow()
        
        if period == "daily":
            start_date = now - timedelta(days=1)
        elif period == "weekly":
            start_date = now - timedelta(weeks=1)
        elif period == "monthly":
            start_date = now - timedelta(days=30)
        else:
            start_date = now - timedelta(days=365)
        
        # 获取写作会话
        result = await db.execute(
            select(WritingSession).where(
                WritingSession.project_id == project_id,
                WritingSession.start_time >= start_date,
            )
        )
        sessions = result.scalars().all()
        
        total_words = sum(s.words_written for s in sessions)
        total_minutes = sum(s.duration_minutes for s in sessions)
        total_sessions = len(sessions)
        
        # 按天统计
        daily_stats = {}
        for session in sessions:
            day = session.start_time.strftime("%Y-%m-%d")
            if day not in daily_stats:
                daily_stats[day] = {"words": 0, "minutes": 0, "sessions": 0}
            daily_stats[day]["words"] += session.words_written
            daily_stats[day]["minutes"] += session.duration_minutes
            daily_stats[day]["sessions"] += 1
        
        return {
            "period": period,
            "total_words": total_words,
            "total_minutes": total_minutes,
            "total_sessions": total_sessions,
            "average_wpm": round(total_words / max(total_minutes, 1), 1),
            "daily_stats": daily_stats,
            "streak_days": await self._calculate_streak(db, project_id),
        }
    
    async def _check_access(self, db: AsyncSession, project: Project, user: User) -> bool:
        """检查项目访问权限"""
        if str(project.owner_id) == str(user.id):
            return True
        
        if project.visibility == ProjectVisibility.PUBLIC:
            return True
        
        result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == user.id,
            )
        )
        return result.scalar_one_or_none() is not None
    
    async def _check_edit_permission(self, db: AsyncSession, project: Project, user: User) -> bool:
        """检查项目编辑权限"""
        if str(project.owner_id) == str(user.id):
            return True
        
        result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == user.id,
            )
        )
        collab = result.scalar_one_or_none()
        
        if collab and collab.permissions.get("can_edit", False):
            return True
        
        return False
    
    async def _get_next_version(self, db: AsyncSession, project_id: str) -> int:
        """获取下一个版本号"""
        # 注意：project_id 来自 project.id，已经是无连字符格式，直接使用
        result = await db.execute(
            select(func.max(ProjectVersion.version_number))
            .where(ProjectVersion.project_id == project_id)
        )
        max_version = result.scalar()
        return (max_version or 0) + 1
    
    async def _calculate_streak(self, db: AsyncSession, project_id: str) -> int:
        """计算连续写作天数"""
        # 注意：project_id 来自 project.id，已经是无连字符格式，直接使用
        result = await db.execute(
            select(WritingSession.start_time)
            .where(WritingSession.project_id == project_id)
            .order_by(WritingSession.start_time.desc())
            .limit(365)
        )
        dates = [row[0].date() for row in result.all()]
        
        if not dates:
            return 0
        
        streak = 0
        current_date = datetime.utcnow().date()
        
        unique_dates = sorted(set(dates), reverse=True)
        
        for i, date in enumerate(unique_dates):
            expected_date = current_date - timedelta(days=i)
            if date == expected_date:
                streak += 1
            else:
                break
        
        return streak
    
    def _project_to_dict(self, project: Project) -> dict:
        """项目转字典"""
        return {
            "id": str(project.id),
            "title": project.title,
            "subtitle": project.subtitle,
            "description": project.description,
            "genre": project.genre,
            "tags": project.tags,
            "status": project.status.value if project.status else None,
            "visibility": project.visibility.value if project.visibility else None,
            "current_stage": project.current_stage,
            "total_words": project.total_words,
            "total_chapters": project.total_chapters,
            "total_characters": project.total_characters,
            "completion_percentage": project.completion_percentage,
            "cover_image_url": project.cover_image_url,
            "owner_id": str(project.owner_id),
            "created_at": project.created_at.isoformat() if project.created_at else None,
            "updated_at": project.updated_at.isoformat() if project.updated_at else None,
            "last_written_at": project.last_written_at.isoformat() if project.last_written_at else None,
        }
    
    def _project_to_snapshot(self, project: Project) -> dict:
        """项目快照"""
        return {
            "title": project.title,
            "description": project.description,
            "genre": project.genre,
            "status": project.status.value if project.status else None,
            "total_words": project.total_words,
            "total_chapters": project.total_chapters,
            "settings": project.settings,
        }