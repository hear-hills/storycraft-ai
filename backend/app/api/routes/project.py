# backend/app/api/routes/project.py

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel, validator
from typing import Optional, List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid
from app.core.database import get_db
from app.models.user import User
from app.models.project import ProjectCollaborator
from app.services.auth_service import get_current_active_user
from app.services.project_service import ProjectService

router = APIRouter(prefix="/api/projects", tags=["projects"])

class CreateProjectRequest(BaseModel):
    title: str
    description: Optional[str] = None
    genre: Optional[str] = None
    tags: Optional[List[str]] = None
    
    @validator('title')
    def validate_title(cls, v):
        if not v or len(v.strip()) < 1:
            raise ValueError('标题不能为空')
        if len(v) > 200:
            raise ValueError('标题不能超过200字')
        return v.strip()

class UpdateProjectRequest(BaseModel):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    description: Optional[str] = None
    genre: Optional[str] = None
    sub_genre: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[str] = None
    visibility: Optional[str] = None
    current_stage: Optional[str] = None
    cover_image_url: Optional[str] = None
    settings: Optional[Dict[str, Any]] = None
    change_description: Optional[str] = None

class AddCollaboratorRequest(BaseModel):
    email: str
    role: str = "editor"
    permissions: Optional[Dict[str, bool]] = None


class OverviewStateRequest(BaseModel):
    filters: Optional[Dict[str, Any]] = None
    causal_edges: Optional[List[Dict[str, Any]]] = None


class ProjectSettingsRequest(BaseModel):
    settings: Dict[str, Any]


def _deep_merge_dict(base: Dict[str, Any], patch: Dict[str, Any]) -> Dict[str, Any]:
    """递归合并 dict，patch 覆盖 base。"""
    merged = dict(base)
    for key, value in patch.items():
        if isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = _deep_merge_dict(merged[key], value)
        else:
            merged[key] = value
    return merged

class ProjectListResponse(BaseModel):
    items: List[Dict]
    total: int
    page: int
    page_size: int
    total_pages: int

@router.post("", response_model=Dict)
async def create_project(
    request: CreateProjectRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """创建新项目"""
    service = ProjectService()
    project = await service.create_project(
        db=db,
        user=current_user,
        title=request.title,
        description=request.description,
        genre=request.genre,
        tags=request.tags,
    )
    return service._project_to_dict(project)

@router.get("", response_model=ProjectListResponse)
async def list_projects(
    status: Optional[str] = Query(None),
    genre: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    sort_by: str = Query("updated_at"),
    sort_order: str = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目列表"""
    service = ProjectService()
    return await service.list_projects(
        db=db,
        user=current_user,
        status=status,
        genre=genre,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )

@router.get("/{project_id}", response_model=Dict)
async def get_project(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目详情"""
    service = ProjectService()
    project = await service.get_project(db, project_id, current_user)
    return service._project_to_dict(project)

@router.put("/{project_id}", response_model=Dict)
async def update_project(
    project_id: str,
    request: UpdateProjectRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """更新项目"""
    service = ProjectService()
    updates = {k: v for k, v in request.dict(exclude_none=True).items()}
    project = await service.update_project(db, project_id, current_user, updates)
    return service._project_to_dict(project)

@router.delete("/{project_id}")
async def delete_project(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """删除项目"""
    service = ProjectService()
    await service.delete_project(db, project_id, current_user)
    return {"message": "项目已删除"}

@router.post("/{project_id}/collaborators")
async def add_collaborator(
    project_id: str,
    request: AddCollaboratorRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """添加协作者"""
    service = ProjectService()
    collab = await service.add_collaborator(
        db=db,
        project_id=project_id,
        owner=current_user,
        collaborator_email=request.email,
        role=request.role,
        permissions=request.permissions,
    )
    return {
        "id": str(collab.id),
        "user_id": str(collab.user_id),
        "role": collab.role.value,
        "permissions": collab.permissions,
    }

@router.get("/{project_id}/collaborators")
async def list_collaborators(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取协作者列表"""
    service = ProjectService()
    project = await service.get_project(db, project_id, current_user)
    return [
        {
            "id": str(collab.id),
            "user_id": str(collab.user_id),
            "role": collab.role.value,
            "permissions": collab.permissions,
            "joined_at": collab.joined_at.isoformat(),
        }
        for collab in project.collaborators
    ]

@router.delete("/{project_id}/collaborators/{user_id}")
async def remove_collaborator(
    project_id: str,
    user_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """移除协作者"""
    service = ProjectService()
    project = await service.get_project(db, project_id, current_user)

    if str(project.owner_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="只有项目所有者可以移除协作者")

    try:
        project_uuid = uuid.UUID(project_id)
        user_uuid = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的ID格式")

    result = await db.execute(
        select(ProjectCollaborator).where(
            ProjectCollaborator.project_id == project_uuid,
            ProjectCollaborator.user_id == user_uuid,
        )
    )
    collab = result.scalar_one_or_none()
    if not collab:
        raise HTTPException(status_code=404, detail="协作者不存在")

    await db.delete(collab)
    await db.commit()

    return {"message": "协作者已移除"}

@router.get("/{project_id}/stats")
async def get_project_stats(
    project_id: str,
    period: str = Query("weekly", regex="^(daily|weekly|monthly|yearly)$"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目写作统计"""
    service = ProjectService()
    return await service.get_writing_stats(db, project_id, current_user, period)


@router.get("/{project_id}/settings")
async def get_project_settings(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目 settings。"""
    service = ProjectService()
    project = await service.get_project(db, project_id, current_user)
    return {"settings": dict(project.settings or {})}


@router.put("/{project_id}/settings")
async def update_project_settings(
    project_id: str,
    request: ProjectSettingsRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """增量更新项目 settings（递归合并）。"""
    service = ProjectService()
    project = await service.get_project(db, project_id, current_user)

    if not await service._check_edit_permission(db, project, current_user):
        raise HTTPException(status_code=403, detail="无权编辑此项目")

    next_settings = _deep_merge_dict(dict(project.settings or {}), request.settings or {})
    project.settings = next_settings
    await db.commit()

    return {
        "message": "项目设置已保存",
        "settings": next_settings,
    }


@router.get("/{project_id}/overview-state")
async def get_overview_state(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目全览页状态（筛选器、因果边）"""
    service = ProjectService()
    project = await service.get_project(db, project_id, current_user)

    settings = dict(project.settings or {})
    state = settings.get("overview_state") or {}

    return {
        "filters": state.get("filters") or {},
        "causal_edges": state.get("causal_edges") or [],
    }


@router.put("/{project_id}/overview-state")
async def update_overview_state(
    project_id: str,
    request: OverviewStateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """更新项目全览页状态（筛选器、因果边）"""
    service = ProjectService()
    project = await service.get_project(db, project_id, current_user)

    if not await service._check_edit_permission(db, project, current_user):
        raise HTTPException(status_code=403, detail="无权编辑此项目")

    causal_edges = request.causal_edges or []
    if len(causal_edges) > 500:
        raise HTTPException(status_code=400, detail="因果边数量超限（最多500条）")

    state = {
        "filters": request.filters or {},
        "causal_edges": causal_edges,
    }

    settings = dict(project.settings or {})
    settings["overview_state"] = state
    project.settings = settings

    await db.commit()

    return {
        "message": "全览状态已保存",
        "filters": state["filters"],
        "causal_edges": state["causal_edges"],
    }