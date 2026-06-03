from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.agent_registry import get_state_bus
from app.core.database import get_db
from app.models.user import User
from app.services.auth_service import get_current_active_user
from app.services.character_service import CharacterService

router = APIRouter(prefix="/api/character", tags=["character"])


class CharacterCreateRequest(BaseModel):
    project_id: str
    character: Dict[str, Any]


class CharacterUpdateRequest(BaseModel):
    project_id: str
    character: Dict[str, Any]


@router.post("")
async def create_character(
    request: CharacterCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CharacterService()
    character = await service.create_character(
        db=db,
        project_id=request.project_id,
        user=current_user,
        payload=request.character,
    )

    # 同步到状态总线，方便 Agent 侧读取人物数据
    state_bus = get_state_bus()
    await state_bus.save_character(request.project_id, service.to_dict(character))

    return {"characters": [service.to_dict(character)]}


@router.get("/{project_id}")
async def list_characters(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CharacterService()
    characters = await service.list_characters(db, project_id, current_user)
    return {"characters": [service.to_dict(c) for c in characters]}


@router.get("/{project_id}/{character_id}")
async def get_character(
    project_id: str,
    character_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CharacterService()
    character = await service.get_character(db, project_id, character_id, current_user)
    return {"character": service.to_dict(character)}


@router.put("/{project_id}/{character_id}")
async def update_character(
    project_id: str,
    character_id: str,
    request: CharacterUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CharacterService()
    character = await service.update_character(
        db=db,
        project_id=project_id,
        character_id=character_id,
        user=current_user,
        updates=request.character,
    )

    # 同步到状态总线
    state_bus = get_state_bus()
    await state_bus.update_character(character_id, service.to_dict(character))

    return {"character": service.to_dict(character)}


@router.delete("/{project_id}/{character_id}")
async def delete_character(
    project_id: str,
    character_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CharacterService()
    await service.delete_character(
        db=db,
        project_id=project_id,
        character_id=character_id,
        user=current_user,
    )

    # 同步到状态总线
    state_bus = get_state_bus()
    await state_bus.delete_character(character_id)

    return {"message": "人物已删除"}
