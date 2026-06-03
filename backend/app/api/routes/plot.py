import json
import uuid
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base_agent import AgentContext
from app.core.agent_registry import get_chief_editor, get_state_bus
from app.core.database import get_db
from app.models.project import Project, ProjectCollaborator
from app.models.user import User
from app.services.auth_service import get_current_active_user

router = APIRouter(prefix="/api/plot", tags=["plot"])


class WhatIfRequest(BaseModel):
    project_id: str
    decision_point: str
    possible_choices: List[str]


class RegisterForeshadowingRequest(BaseModel):
    project_id: str
    content: str
    plant_chapter: str


def _to_uuid(value: str, field_name: str = "id") -> uuid.UUID:
    try:
        return uuid.UUID(value)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"无效的{field_name}格式")


async def _get_project_with_access(
    db: AsyncSession,
    project_id: str,
    user: User,
    require_edit: bool = False,
) -> Project:
    # 验证 project_id 是有效的 UUID 格式（允许带或不带连字符）
    # 注意：数据库中以 String(36) 存储无连字符格式，所以直接使用原始字符串查询
    try:
        uuid.UUID(project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.is_deleted == False)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    if str(project.owner_id) == str(user.id):
        return project

    collab_result = await db.execute(
        select(ProjectCollaborator).where(
            ProjectCollaborator.project_id == project.id,
            ProjectCollaborator.user_id == user.id,
        )
    )
    collaborator = collab_result.scalar_one_or_none()
    if not collaborator:
        raise HTTPException(status_code=403, detail="无权访问此项目")

    if require_edit and not collaborator.permissions.get("can_edit", False):
        raise HTTPException(status_code=403, detail="无权编辑此项目")

    return project


@router.post("/what-if")
async def run_what_if_simulation(
    request: WhatIfRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """章节决策点变体推演"""
    await _get_project_with_access(db, request.project_id, current_user, require_edit=False)

    if len(request.possible_choices) < 2:
        raise HTTPException(status_code=400, detail="至少提供2个分支选项")

    plot_guardian = get_chief_editor().guardians["plot"]
    result = await plot_guardian.branch_prediction(
        decision_point=request.decision_point,
        possible_choices=request.possible_choices[:6],
        context=AgentContext(project_id=request.project_id),
    )
    return result


@router.post("/foreshadowings")
async def register_foreshadowing(
    request: RegisterForeshadowingRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """注册伏笔并自动生成回收计划"""
    await _get_project_with_access(db, request.project_id, current_user, require_edit=True)

    plot_guardian = get_chief_editor().guardians["plot"]
    result = await plot_guardian.register_foreshadowing(
        content=request.content,
        plant_chapter=request.plant_chapter,
        context=AgentContext(project_id=request.project_id),
    )
    return result


@router.get("/foreshadowings/{project_id}/checklist")
async def get_foreshadowing_checklist(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """生成伏笔回收清单"""
    await _get_project_with_access(db, project_id, current_user, require_edit=False)

    state_bus = get_state_bus()
    pending = await state_bus.get_pending_foreshadowings(project_id)

    items: List[Dict] = []
    for item in pending:
        plan = item.get("reveal_plan") or []
        items.append(
            {
                "foreshadowing_id": item.get("foreshadowing_id"),
                "content": item.get("content", ""),
                "plant_chapter": item.get("plant_chapter", ""),
                "final_reveal_chapter": item.get("final_reveal_chapter", ""),
                "status": item.get("status", "active"),
                "steps_count": len(plan),
                "next_reveal_hint": plan[0].get("reveal_content", "") if plan else "",
                "surprise_element": item.get("surprise_element", ""),
            }
        )

    return {
        "summary": {
            "total": len(items),
            "active": len([x for x in items if x.get("status") == "active"]),
        },
        "items": items,
    }
