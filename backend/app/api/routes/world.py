from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, validator
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.agent_registry import get_state_bus
from app.core.database import get_db
from app.models.user import User
from app.services.auth_service import get_current_active_user
from app.services.world_service import WorldService


router = APIRouter(prefix="/api/world", tags=["world"])


class WorldSettingCreateRequest(BaseModel):
    project_id: str
    name: str
    category: Optional[str] = "other"
    description: Optional[str] = ""
    details: Optional[str] = ""
    parent_id: Optional[str] = None
    tags: Optional[List[str]] = None

    @validator("name")
    def validate_name(cls, v: str):
        if not v or not v.strip():
            raise ValueError("名称不能为空")
        return v.strip()


class WorldSettingUpdateRequest(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    details: Optional[str] = None
    parent_id: Optional[str] = None
    tags: Optional[List[str]] = None


@router.get("/{project_id}")
async def list_world_settings(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WorldService()
    settings = await service.list_world_settings(db, project_id, current_user)
    return {"items": [service.to_dict(item) for item in settings]}


@router.get("/{project_id}/{setting_id}")
async def get_world_setting(
    project_id: str,
    setting_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WorldService()
    setting = await service.get_world_setting(db, project_id, setting_id, current_user)
    return service.to_dict(setting)


@router.post("")
async def create_world_setting(
    request: WorldSettingCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WorldService()
    setting = await service.create_world_setting(
        db=db,
        project_id=request.project_id,
        user=current_user,
        payload={
            "name": request.name,
            "category": request.category,
            "description": request.description,
            "details": request.details,
            "parent_id": request.parent_id,
            "tags": request.tags or [],
        },
    )

    # 同步到状态总线，方便 Agent 侧读取世界设定
    state_bus = get_state_bus()
    await state_bus.save_world_setting(
        request.project_id,
        {
            "id": str(setting.id),
            "name": setting.name,
            "category": setting.category,
            **(setting.content or {}),
        },
    )

    return service.to_dict(setting)


@router.put("/{project_id}/{setting_id}")
async def update_world_setting(
    project_id: str,
    setting_id: str,
    request: WorldSettingUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WorldService()
    updates = {k: v for k, v in request.dict(exclude_none=True).items()}
    setting = await service.update_world_setting(
        db=db,
        project_id=project_id,
        setting_id=setting_id,
        user=current_user,
        updates=updates,
    )

    # 同步到状态总线
    state_bus = get_state_bus()
    await state_bus.update_world_setting(
        setting_id,
        {
            "id": str(setting.id),
            "name": setting.name,
            "category": setting.category,
            **(setting.content or {}),
        },
    )

    return service.to_dict(setting)


@router.delete("/{project_id}/{setting_id}")
async def delete_world_setting(
    project_id: str,
    setting_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WorldService()
    await service.delete_world_setting(
        db=db,
        project_id=project_id,
        setting_id=setting_id,
        user=current_user,
    )

    state_bus = get_state_bus()
    await state_bus.delete_world_setting(setting_id)

    return {"message": "世界设定已删除"}
