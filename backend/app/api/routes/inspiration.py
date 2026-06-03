# backend/app/api/routes/inspiration.py

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete

from app.core.database import get_db
from app.models.user import User
from app.models.project import Project, ProjectCollaborator
from app.models.content import Chapter
from app.services.auth_service import get_current_active_user
from app.services.world_service import WorldService
from app.services.character_service import CharacterService
from app.core.llm_errors import LLMServiceError
from app.models.inspiration import InspirationChatMessage, InspirationCardRecord, InspirationSyncTask

router = APIRouter(prefix="/api/inspiration", tags=["inspiration"])


def _raise_http_from_llm_error(error: LLMServiceError) -> None:
    raise HTTPException(status_code=error.status_code, detail=error.to_http_detail())


def _normalize_card(card: Dict) -> Dict:
    card_id = str(card.get("id") or uuid.uuid4())
    return {
        "id": card_id,
        "title": card.get("title", "灵感卡片"),
        "hook": card.get("hook", ""),
        "core_conflict": card.get("core_conflict", ""),
        "genre_tags": card.get("genre_tags", []),
        "novelty_score": int(card.get("novelty_score", 75) or 75),
        "feasibility_score": int(card.get("feasibility_score", 75) or 75),
        "mood": card.get("mood", "中性"),
        "category": card.get("category", "hook"),
    }


async def _persist_cards(db: AsyncSession, project_uuid: uuid.UUID, cards: List[Dict]) -> List[Dict]:
    persisted: List[Dict] = []
    for raw in cards:
        card = _normalize_card(raw)
        existing = await db.get(InspirationCardRecord, card["id"])
        if existing and str(existing.project_id) != str(project_uuid):
            card["id"] = str(uuid.uuid4())
            existing = None

        if existing:
            existing.title = card["title"]
            existing.hook = card["hook"]
            existing.core_conflict = card["core_conflict"]
            existing.genre_tags = card["genre_tags"]
            existing.novelty_score = card["novelty_score"]
            existing.feasibility_score = card["feasibility_score"]
            existing.mood = card["mood"]
            existing.category = card["category"]
            existing.raw_payload = raw
            existing.updated_at = datetime.utcnow()
        else:
            db.add(
                InspirationCardRecord(
                    id=card["id"],
                    project_id=project_uuid,
                    title=card["title"],
                    hook=card["hook"],
                    core_conflict=card["core_conflict"],
                    genre_tags=card["genre_tags"],
                    novelty_score=card["novelty_score"],
                    feasibility_score=card["feasibility_score"],
                    mood=card["mood"],
                    category=card["category"],
                    raw_payload=raw,
                )
            )
        persisted.append(card)
    await db.commit()
    return persisted

class GenerateCardsRequest(BaseModel):
    project_id: str
    keywords: List[str]
    category: str = "hook"
    card_count: int = 5

class ConnectCardsRequest(BaseModel):
    project_id: str
    card_ids: List[str]

class BranchInspirationRequest(BaseModel):
    project_id: str
    source_text: str
    branch_type: str = "reversal"
    branch_count: int = 3

class DailyDigestRequest(BaseModel):
    project_id: str
    user_preferences: Optional[Dict] = None

class InspirationChatRequest(BaseModel):
    project_id: str
    message: str
    conversation_history: Optional[List[Dict]] = None

class ConversationSummarizeRequest(BaseModel):
    project_id: str
    conversation_history: List[Dict]
    card_count: int = 5


class ChatHistoryRequest(BaseModel):
    project_id: str
    messages: List[Dict]


class ConfirmSyncRequest(BaseModel):
    project_id: str
    message_content: str
    conversation_history: List[Dict]
    card_count: int = 5


class ChatIntentRequest(BaseModel):
    project_id: str
    message: str
    conversation_history: Optional[List[Dict]] = None
    forced_intent: Optional[str] = None


class ChatTaskRequest(BaseModel):
    project_id: str
    message: str
    intent: str = "general"
    conversation_history: Optional[List[Dict]] = None
    options: Optional[Dict] = None


class ChatApplyRequest(BaseModel):
    project_id: str
    intent: str
    draft: Dict
    overwrite_strategy: str = "merge"  # skip/merge/replace
    source_trace_id: Optional[str] = None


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


async def _build_project_context_blob(
    db: AsyncSession,
    project: Project,
    project_id: str,
    state_bus,
) -> str:
    chapters_result = await db.execute(
        select(Chapter)
        .where(Chapter.project_id == project.id)
        .order_by(Chapter.chapter_number.desc())
        .limit(5)
    )
    chapters = chapters_result.scalars().all()

    chapter_brief = [
        {
            "chapter_number": item.chapter_number,
            "title": item.title,
            "summary": (item.summary or item.notes or "")[:200],
            "content_excerpt": (item.content or "")[:500],
        }
        for item in chapters
    ]

    characters = await state_bus.get_all_characters(project_id)
    world_settings = await state_bus.get_all_world_settings(project_id)

    context = {
        "project": {
            "title": project.title,
            "genre": project.genre,
            "description": (project.description or "")[:300],
            "tags": project.tags or [],
        },
        "chapters": chapter_brief,
        "characters": [
            {
                "name": item.get("name", ""),
                "role": item.get("role") or item.get("type", "supporting"),
                "summary": (item.get("summary", "") or "")[:200],
            }
            for item in characters[:20]
        ],
        "world_settings": [
            {
                "name": item.get("name", ""),
                "category": item.get("category", "other"),
                "description": (item.get("description", "") or "")[:200],
            }
            for item in world_settings[:20]
        ],
    }
    return str(context)

@router.post("/cards/generate")
async def generate_inspiration_cards(
    request: GenerateCardsRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """生成灵感卡片"""
    from app.core.agent_registry import get_inspiration_service

    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=True)
    
    service = get_inspiration_service()
    result = await service.create_inspiration_cards(
        project_id=request.project_id,
        keywords=request.keywords,
        category=request.category,
        card_count=request.card_count,
    )
    persisted_cards = await _persist_cards(db, project.id, result.get("cards", []))
    return {"cards": persisted_cards}

@router.post("/cards/connect")
async def connect_inspiration_cards(request: ConnectCardsRequest):
    """连接灵感卡片并孵化"""
    from app.core.agent_registry import get_inspiration_service
    
    service = get_inspiration_service()
    result = await service.connect_and_incubate(
        project_id=request.project_id,
        card_ids=request.card_ids,
    )
    return result

@router.post("/branch")
async def branch_inspiration(request: BranchInspirationRequest):
    """生成分支灵感"""
    from app.core.agent_registry import get_inspiration_service
    
    service = get_inspiration_service()
    result = await service.get_branch_inspirations(
        project_id=request.project_id,
        source_text=request.source_text,
        branch_type=request.branch_type,
        branch_count=request.branch_count,
    )
    return result

@router.post("/daily")
async def daily_inspiration(request: DailyDigestRequest):
    """获取每日灵感推送"""
    from app.core.agent_registry import get_inspiration_service
    
    service = get_inspiration_service()
    result = await service.get_daily_digest(
        project_id=request.project_id,
        user_preferences=request.user_preferences,
    )
    return result

@router.post("/chat/message")
async def inspiration_chat_message(
    request: InspirationChatRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """灵感广场共创对话"""
    from app.core.agent_registry import get_inspiration_service

    await _get_project_with_access(db, request.project_id, current_user, require_edit=False)

    service = get_inspiration_service()
    try:
        result = await service.chat_inspiration(
            project_id=request.project_id,
            message=request.message,
            conversation_history=request.conversation_history,
        )
        return result
    except LLMServiceError as error:
        _raise_http_from_llm_error(error)


@router.post("/chat/intent")
async def route_chat_intent(
    request: ChatIntentRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """识别灵感对话意图（人物/世界/情节/自由共创）。"""
    from app.core.agent_registry import get_inspiration_service

    await _get_project_with_access(db, request.project_id, current_user, require_edit=False)

    service = get_inspiration_service()
    result = service.route_intent(request.message, request.forced_intent)
    return result


@router.post("/chat/task")
async def run_chat_task(
    request: ChatTaskRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """按意图执行灵感任务，返回结构化草案。"""
    from app.core.agent_registry import get_inspiration_service, get_state_bus

    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=False)
    service = get_inspiration_service()
    state_bus = get_state_bus()
    context_blob = await _build_project_context_blob(db, project, request.project_id, state_bus)

    try:
        result = await service.run_task_chat(
            project_id=request.project_id,
            message=request.message,
            intent=request.intent,
            conversation_history=request.conversation_history,
            context_blob=context_blob,
            options=request.options,
        )
        return result
    except LLMServiceError as error:
        _raise_http_from_llm_error(error)


@router.post("/chat/apply")
async def apply_chat_task(
    request: ChatApplyRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """将任务草案确认写入项目资料。"""
    from app.core.agent_registry import get_state_bus

    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=True)
    state_bus = get_state_bus()
    world_service = WorldService()

    strategy = (request.overwrite_strategy or "merge").strip().lower()
    if strategy not in {"skip", "merge", "replace"}:
        raise HTTPException(status_code=400, detail="overwrite_strategy 仅支持 skip/merge/replace")

    task = InspirationSyncTask(
        project_id=project.id,
        source_message=f"task_apply:{request.intent}",
        requested_card_count=0,
        status="running",
        failure_details=[{"trace_id": request.source_trace_id}] if request.source_trace_id else [],
    )
    db.add(task)
    await db.flush()

    synced_world = 0
    synced_characters = 0
    synced_plot = 0
    failures: List[Dict] = []

    intent = (request.intent or "").strip().lower()

    character_service = CharacterService()
    if intent == "character":
        # 从 SQLAlchemy 获取已有角色，按名称去重
        existing_characters = await character_service.list_characters(db, request.project_id, current_user)
        by_name = {str(item.name).strip(): item for item in existing_characters if item.name}

        for item in request.draft.get("characters", [])[:12]:
            name = str(item.get("name", "")).strip() or "未命名角色"
            existing = by_name.get(name)
            payload = {
                "name": name,
                "role": item.get("role", "supporting"),
                "type": item.get("role", "supporting"),
                "profile": {
                    "summary": item.get("summary", ""),
                    "traits": item.get("traits", []),
                    "goal": item.get("goal", ""),
                    "conflict": item.get("conflict", ""),
                },
                "details": {
                    "summary": item.get("summary", ""),
                    "traits": item.get("traits", []),
                    "goal": item.get("goal", ""),
                    "conflict": item.get("conflict", ""),
                },
            }

            try:
                if existing and strategy == "skip":
                    failures.append({"type": "character", "name": name, "reason": "duplicate_skipped"})
                    continue
                if existing:
                    character = await character_service.update_character(
                        db=db,
                        project_id=request.project_id,
                        character_id=str(existing.id),
                        user=current_user,
                        updates=payload,
                    )
                    # 同步到状态总线
                    await state_bus.update_character(str(character.id), character_service.to_dict(character))
                    synced_characters += 1
                else:
                    character = await character_service.create_character(
                        db=db,
                        project_id=request.project_id,
                        user=current_user,
                        payload=payload,
                    )
                    # 同步到状态总线
                    await state_bus.save_character(request.project_id, character_service.to_dict(character))
                    synced_characters += 1
            except Exception:
                failures.append({"type": "character", "name": name, "reason": "save_failed"})

    elif intent == "world":
        existing_world = await world_service.list_world_settings(db, request.project_id, current_user)
        by_name = {str(item.name).strip(): item for item in existing_world if item.name}

        for item in request.draft.get("world_settings", [])[:12]:
            name = str(item.get("name", "")).strip() or "未命名世界设定"
            existing = by_name.get(name)
            payload = {
                "name": name,
                "category": item.get("category", "other"),
                "description": item.get("description", ""),
                "details": item.get("details", ""),
                "tags": ["ai-task", "inspiration"],
            }
            try:
                if existing and strategy == "skip":
                    failures.append({"type": "world", "name": name, "reason": "duplicate_skipped"})
                    continue
                if existing:
                    updated = await world_service.update_world_setting(
                        db=db,
                        project_id=request.project_id,
                        setting_id=str(existing.id),
                        user=current_user,
                        updates=payload,
                    )
                    await state_bus.update_world_setting(
                        str(updated.id),
                        {
                            "id": str(updated.id),
                            "name": updated.name,
                            "category": updated.category,
                            **(updated.content or {}),
                        },
                    )
                    synced_world += 1
                else:
                    created = await world_service.create_world_setting(
                        db=db,
                        project_id=request.project_id,
                        user=current_user,
                        payload=payload,
                    )
                    await state_bus.save_world_setting(
                        request.project_id,
                        {
                            "id": str(created.id),
                            "name": created.name,
                            "category": created.category,
                            **(created.content or {}),
                        },
                    )
                    synced_world += 1
            except Exception:
                failures.append({"type": "world", "name": name, "reason": "save_failed"})

    elif intent == "plot":
        chapters_result = await db.execute(
            select(Chapter)
            .where(Chapter.project_id == project.id)
            .order_by(Chapter.chapter_number.asc())
        )
        existing_chapters = chapters_result.scalars().all()
        title_map = {str(item.title).strip(): item for item in existing_chapters if item.title}
        current_max = max([item.chapter_number or 0 for item in existing_chapters], default=0)

        for item in request.draft.get("plot_outline", [])[:20]:
            title = str(item.get("title", "")).strip() or f"剧情节点 {current_max + 1}"
            summary = str(item.get("summary", ""))
            existing = title_map.get(title)

            try:
                if existing and strategy == "skip":
                    failures.append({"type": "plot", "name": title, "reason": "duplicate_skipped"})
                    continue
                if existing and strategy in {"merge", "replace"}:
                    existing.summary = summary
                    existing.notes = summary
                    existing.updated_at = datetime.utcnow()
                    synced_plot += 1
                    continue

                current_max += 1
                chapter = Chapter(
                    project_id=project.id,
                    title=title,
                    content="",
                    summary=summary,
                    notes=summary,
                    chapter_number=current_max,
                    sort_order=current_max,
                    volume_number=1,
                    word_count=0,
                    status="draft",
                )
                db.add(chapter)
                synced_plot += 1
            except Exception:
                failures.append({"type": "plot", "name": title, "reason": "save_failed"})

    else:
        raise HTTPException(status_code=400, detail="intent 仅支持 character/world/plot")

    if synced_plot > 0:
        await db.flush()
        chapters_result = await db.execute(select(Chapter).where(Chapter.project_id == project.id))
        chapters = chapters_result.scalars().all()
        project.total_chapters = len(chapters)
        project.total_words = sum(ch.word_count or 0 for ch in chapters)

    task.synced_world_settings = synced_world
    task.synced_characters = synced_characters
    task.synced_plot_outline = synced_plot
    task.failure_details = failures
    total_synced = synced_world + synced_characters + synced_plot
    if failures and total_synced > 0:
        task.status = "partial"
    elif failures:
        task.status = "failed"
    else:
        task.status = "success"

    await db.commit()

    return {
        "task": {
            "id": str(task.id),
            "status": task.status,
            "failures": failures,
        },
        "synced": {
            "world_settings": synced_world,
            "characters": synced_characters,
            "plot_outline": synced_plot,
        },
    }

@router.post("/chat/summarize-to-cards")
async def summarize_conversation_to_cards(
    request: ConversationSummarizeRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """将灵感对话摘要并生成卡片"""
    from app.core.agent_registry import get_inspiration_service

    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=True)

    service = get_inspiration_service()
    try:
        result = await service.conversation_to_cards(
            project_id=request.project_id,
            conversation_history=request.conversation_history,
            card_count=request.card_count,
        )
        persisted_cards = await _persist_cards(db, project.id, result.get("cards", []))
        return {"cards": persisted_cards}
    except LLMServiceError as error:
        _raise_http_from_llm_error(error)


@router.get("/chat/history/{project_id}")
async def get_chat_history(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取灵感对话历史（项目级持久化）"""
    project = await _get_project_with_access(db, project_id, current_user, require_edit=False)
    result = await db.execute(
        select(InspirationChatMessage)
        .where(InspirationChatMessage.project_id == project.id)
        .order_by(InspirationChatMessage.sequence.asc(), InspirationChatMessage.created_at.asc())
    )
    rows = result.scalars().all()
    history = [
        {
            "id": row.message_id or str(row.id),
            "role": row.role,
            "content": row.content,
        }
        for row in rows
    ]
    return {"messages": history}


@router.put("/chat/history")
async def save_chat_history(
    request: ChatHistoryRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """保存灵感对话历史（项目级持久化）"""
    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=True)

    # 保留最近 80 条，限制存储量
    normalized_messages = [
        {
            "id": msg.get("id"),
            "role": msg.get("role"),
            "content": str(msg.get("content", ""))[:5000],
        }
        for msg in (request.messages or [])[-80:]
        if msg.get("role") in {"user", "assistant"}
    ]
    await db.execute(delete(InspirationChatMessage).where(InspirationChatMessage.project_id == project.id))
    for idx, msg in enumerate(normalized_messages):
        db.add(
            InspirationChatMessage(
                project_id=project.id,
                message_id=msg.get("id"),
                role=msg.get("role"),
                content=msg.get("content", ""),
                sequence=idx,
            )
        )
    await db.commit()

    return {"message": "聊天记录已保存", "count": len(normalized_messages)}


@router.post("/chat/confirm-sync")
async def confirm_and_sync(
    request: ConfirmSyncRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """将用户确认内容自动同步到人物/世界/情节并生成卡片"""
    from app.core.agent_registry import get_inspiration_service, get_state_bus

    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=True)
    service = get_inspiration_service()
    state_bus = get_state_bus()

    task = InspirationSyncTask(
        project_id=project.id,
        source_message=request.message_content,
        requested_card_count=request.card_count,
        status="running",
    )
    db.add(task)
    await db.flush()

    try:
        extracted = await service.extract_confirmed_content(
            project_id=request.project_id,
            confirmed_content=request.message_content,
            conversation_history=request.conversation_history,
        )
    except LLMServiceError as error:
        task.status = "failed"
        task.failure_details = [{"type": "extract", "reason": error.code}]
        await db.commit()
        _raise_http_from_llm_error(error)

    world_service = WorldService()
    synced_world = 0
    synced_characters = 0
    synced_plot = 0
    failures: List[Dict] = []

    for item in extracted.get("world_settings", [])[:3]:
        try:
            await world_service.create_world_setting(
                db=db,
                project_id=request.project_id,
                user=current_user,
                payload={
                    "name": item.get("name", "未命名世界设定"),
                    "category": item.get("category", "other"),
                    "description": item.get("description", ""),
                    "details": item.get("details", ""),
                    "tags": ["ai-sync", "inspiration"],
                },
            )
            synced_world += 1
        except Exception:
            failures.append({"type": "world", "name": item.get("name", ""), "reason": "create_failed"})
            continue

    character_service = CharacterService()
    for item in extracted.get("characters", [])[:4]:
        try:
            character = await character_service.create_character(
                db=db,
                project_id=request.project_id,
                user=current_user,
                payload={
                    "name": item.get("name", "未命名角色"),
                    "role": item.get("role", "supporting"),
                    "type": item.get("role", "supporting"),
                    "profile": {
                        "summary": item.get("summary", ""),
                        "traits": item.get("traits", []),
                        "goal": item.get("goal", ""),
                        "conflict": item.get("conflict", ""),
                    },
                    "details": {
                        "summary": item.get("summary", ""),
                        "traits": item.get("traits", []),
                        "goal": item.get("goal", ""),
                        "conflict": item.get("conflict", ""),
                    },
                },
            )
            # 同步到状态总线，方便 Agent 侧读取
            await state_bus.save_character(request.project_id, character_service.to_dict(character))
            synced_characters += 1
        except Exception:
            failures.append({"type": "character", "name": item.get("name", ""), "reason": "save_failed"})
            continue

    max_chapter_result = await db.execute(
        select(func.max(Chapter.chapter_number)).where(Chapter.project_id == project.id)
    )
    current_max_chapter = max_chapter_result.scalar() or 0

    for index, item in enumerate(extracted.get("plot_outline", [])[:6], start=1):
        try:
            chapter_no = current_max_chapter + index
            db.add(
                Chapter(
                    project_id=project.id,
                    title=item.get("title", f"剧情节点 {chapter_no}"),
                    content="",
                    summary=item.get("summary", ""),
                    notes=item.get("summary", ""),
                    chapter_number=chapter_no,
                    sort_order=chapter_no,
                    volume_number=1,
                    word_count=0,
                    status="draft",
                )
            )
            synced_plot += 1
        except Exception:
            failures.append({"type": "plot", "name": item.get("title", ""), "reason": "save_failed"})
            continue

    if synced_plot > 0:
        await db.flush()
        chapters_result = await db.execute(select(Chapter).where(Chapter.project_id == project.id))
        chapters = chapters_result.scalars().all()
        project.total_chapters = len(chapters)
        project.total_words = sum(ch.word_count or 0 for ch in chapters)

    await db.commit()

    try:
        cards_result = await service.conversation_to_cards(
            project_id=request.project_id,
            conversation_history=request.conversation_history,
            card_count=request.card_count,
        )
        cards = await _persist_cards(db, project.id, cards_result.get("cards", []))
    except LLMServiceError as error:
        task.status = "failed"
        task.failure_details = failures + [{"type": "cards", "reason": error.code}]
        await db.commit()
        _raise_http_from_llm_error(error)

    task.synced_world_settings = synced_world
    task.synced_characters = synced_characters
    task.synced_plot_outline = synced_plot
    task.failure_details = failures
    if failures and (synced_world + synced_characters + synced_plot) > 0:
        task.status = "partial"
    elif failures:
        task.status = "failed"
    else:
        task.status = "success"
    await db.commit()

    return {
        "synced": {
            "world_settings": synced_world,
            "characters": synced_characters,
            "plot_outline": synced_plot,
        },
        "task": {
            "id": str(task.id),
            "status": task.status,
            "failures": failures,
        },
        "cards": cards,
    }

@router.get("/cards/{project_id}")
async def get_inspiration_cards(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目的所有灵感卡片"""
    project = await _get_project_with_access(db, project_id, current_user, require_edit=False)
    result = await db.execute(
        select(InspirationCardRecord)
        .where(InspirationCardRecord.project_id == project.id)
        .order_by(InspirationCardRecord.updated_at.desc(), InspirationCardRecord.created_at.desc())
    )
    rows = result.scalars().all()
    cards = [
        {
            "id": row.id,
            "title": row.title,
            "hook": row.hook,
            "core_conflict": row.core_conflict,
            "genre_tags": row.genre_tags or [],
            "novelty_score": row.novelty_score,
            "feasibility_score": row.feasibility_score,
            "mood": row.mood,
            "category": row.category,
        }
        for row in rows
    ]
    return {"cards": cards}

@router.delete("/cards/{card_id}")
async def delete_inspiration_card(
    card_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """删除灵感卡片"""
    card = await db.get(InspirationCardRecord, card_id)
    if not card:
        return {"status": "deleted"}

    project_id = str(card.project_id)
    await _get_project_with_access(db, project_id, current_user, require_edit=True)
    await db.delete(card)
    await db.commit()
    return {"status": "deleted"}

@router.put("/cards/{card_id}")
async def update_inspiration_card(
    card_id: str,
    card_data: Dict,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """更新灵感卡片"""
    card = await db.get(InspirationCardRecord, card_id)
    if not card:
        raise HTTPException(status_code=404, detail="卡片不存在")

    project_id = str(card.project_id)
    await _get_project_with_access(db, project_id, current_user, require_edit=True)

    merged = _normalize_card({
        "id": card_id,
        "title": card_data.get("title", card.title),
        "hook": card_data.get("hook", card.hook),
        "core_conflict": card_data.get("core_conflict", card.core_conflict),
        "genre_tags": card_data.get("genre_tags", card.genre_tags or []),
        "novelty_score": card_data.get("novelty_score", card.novelty_score),
        "feasibility_score": card_data.get("feasibility_score", card.feasibility_score),
        "mood": card_data.get("mood", card.mood),
        "category": card_data.get("category", card.category),
    })

    card.title = merged["title"]
    card.hook = merged["hook"]
    card.core_conflict = merged["core_conflict"]
    card.genre_tags = merged["genre_tags"]
    card.novelty_score = merged["novelty_score"]
    card.feasibility_score = merged["feasibility_score"]
    card.mood = merged["mood"]
    card.category = merged["category"]
    card.raw_payload = {**(card.raw_payload or {}), **card_data}
    card.updated_at = datetime.utcnow()
    await db.commit()
    return {"status": "updated"}


@router.get("/chat/sync-tasks/{project_id}")
async def get_sync_tasks(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """查看最近的灵感同步任务（用于失败排查与重试提示）"""
    project = await _get_project_with_access(db, project_id, current_user, require_edit=False)
    result = await db.execute(
        select(InspirationSyncTask)
        .where(InspirationSyncTask.project_id == project.id)
        .order_by(InspirationSyncTask.created_at.desc())
        .limit(20)
    )
    rows = result.scalars().all()
    return {
        "tasks": [
            {
                "id": str(row.id),
                "status": row.status,
                "requested_card_count": row.requested_card_count,
                "synced": {
                    "world_settings": row.synced_world_settings,
                    "characters": row.synced_characters,
                    "plot_outline": row.synced_plot_outline,
                },
                "failures": row.failure_details or [],
                "created_at": row.created_at.isoformat() if row.created_at else None,
                "updated_at": row.updated_at.isoformat() if row.updated_at else None,
            }
            for row in rows
        ]
    }