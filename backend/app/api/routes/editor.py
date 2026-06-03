# backend/app/api/routes/editor.py

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, Dict, List
import uuid
import re
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from app.core.database import get_db
from app.models.user import User
from app.models.content import Chapter
from app.models.project import Project, ProjectCollaborator
from app.services.auth_service import get_current_active_user

router = APIRouter(prefix="/api/editor", tags=["editor"])

class SaveChapterRequest(BaseModel):
    project_id: str
    chapter_id: Optional[str] = None
    title: str
    content: str
    chapter_number: int
    sort_order: Optional[int] = None
    volume_number: int = 1
    notes: Optional[str] = None


class ReorderChaptersRequest(BaseModel):
    chapter_ids: List[str]

class AnalyzeRequest(BaseModel):
    project_id: str
    chapter_id: str
    content: str


class ChapterCoCreateRequest(BaseModel):
    project_id: str
    messages: List[Dict]


class WritingAssistantRequest(BaseModel):
    project_id: str
    instruction: str
    content: str
    conversation_history: Optional[List[Dict]] = None
    selected_text: Optional[str] = None
    rewrite_mode: str = "full"  # full/selection
    style_writer_id: Optional[str] = None


class RevisionApplyRequest(BaseModel):
    issue_id: str
    chapter_id: str
    original: str
    suggestion: str


def _to_uuid(value: str, field_name: str = "id") -> uuid.UUID:
    try:
        return uuid.UUID(value)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"无效的{field_name}格式")


def _uuid_query_candidates(value: str, field_name: str = "id") -> List[str]:
    parsed = _to_uuid(value, field_name)
    canonical = str(parsed)
    compact = canonical.replace("-", "")
    raw = str(value)
    return list({raw, canonical, compact})


async def _check_project_access(
    db: AsyncSession,
    project: Project,
    current_user: User,
    require_edit: bool = False,
) -> bool:
    if str(project.owner_id) == str(current_user.id):
        return True

    collab_result = await db.execute(
        select(ProjectCollaborator).where(
            ProjectCollaborator.project_id == project.id,
            ProjectCollaborator.user_id == current_user.id,
        )
    )
    collaborator = collab_result.scalar_one_or_none()
    if not collaborator:
        return False

    if require_edit:
        return bool(collaborator.permissions.get("can_edit", False))
    return True

@router.post("/chapter/save")
async def save_chapter(
    request: SaveChapterRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """保存章节"""
    # 验证 project_id 是有效的 UUID 格式（允许带或不带连字符）
    # 注意：数据库中以 String(36) 存储无连字符格式，所以直接使用原始字符串查询
    try:
        uuid.UUID(request.project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")

    project_result = await db.execute(
        select(Project).where(
            Project.id == request.project_id,
            Project.is_deleted == False,
        )
    )
    project = project_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    can_edit = str(project.owner_id) == str(current_user.id)
    if not can_edit:
        collab_result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == current_user.id,
            )
        )
        collaborator = collab_result.scalar_one_or_none()
        can_edit = bool(collaborator and collaborator.permissions.get("can_edit", False))

    if not can_edit:
        raise HTTPException(status_code=403, detail="无权编辑此项目")

    chapter = None
    if request.chapter_id:
        chapter_id_candidates = _uuid_query_candidates(request.chapter_id, "chapter_id")
        chapter_result = await db.execute(
            select(Chapter).where(
                and_(
                    Chapter.id.in_(chapter_id_candidates),
                    Chapter.project_id == project.id,
                )
            )
        )
        chapter = chapter_result.scalar_one_or_none()

    content = request.content or ""
    word_count = len([w for w in content.strip().split() if w])

    if chapter:
        chapter.title = request.title
        chapter.content = content
        chapter.chapter_number = request.chapter_number
        if request.sort_order is not None:
            chapter.sort_order = request.sort_order
        chapter.volume_number = request.volume_number
        chapter.notes = request.notes
        chapter.word_count = word_count
    else:
        chapter = Chapter(
            project_id=project.id,
            title=request.title,
            content=content,
            chapter_number=request.chapter_number,
            volume_number=request.volume_number,
            notes=request.notes,
            word_count=word_count,
            sort_order=request.sort_order if request.sort_order is not None else request.chapter_number,
        )
        db.add(chapter)

    await db.flush()

    stats_result = await db.execute(
        select(Chapter).where(Chapter.project_id == project.id)
    )
    chapters = stats_result.scalars().all()
    project.total_chapters = len(chapters)
    project.total_words = sum(ch.word_count or 0 for ch in chapters)

    await db.commit()
    await db.refresh(chapter)

    return {
        "message": "章节已保存",
        "chapter_id": str(chapter.id),
        "word_count": chapter.word_count,
    }

@router.get("/chapter/{chapter_id}")
async def get_chapter(
    chapter_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取章节"""
    chapter_id_candidates = _uuid_query_candidates(chapter_id, "chapter_id")
    result = await db.execute(
        select(Chapter, Project)
        .join(Project, Project.id == Chapter.project_id)
        .where(Chapter.id.in_(chapter_id_candidates), Project.is_deleted == False)
    )
    row = result.first()

    if not row:
        raise HTTPException(status_code=404, detail="章节不存在")

    chapter, project = row
    can_access = str(project.owner_id) == str(current_user.id)
    if not can_access:
        collab_result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == current_user.id,
            )
        )
        can_access = collab_result.scalar_one_or_none() is not None

    if not can_access:
        raise HTTPException(status_code=403, detail="无权访问此章节")

    return {
        "chapter_id": str(chapter.id),
        "project_id": str(chapter.project_id),
        "title": chapter.title,
        "content": chapter.content,
        "summary": chapter.summary,
        "chapter_number": chapter.chapter_number,
        "volume_number": chapter.volume_number,
        "notes": chapter.notes,
        "word_count": chapter.word_count,
        "status": chapter.status,
    }

@router.post("/chapter/analyze")
async def analyze_chapter(
    request: AnalyzeRequest,
    current_user: User = Depends(get_current_active_user),
):
    """分析章节要素"""
    from app.services.writing_service import WritingService
    from app.core.agent_registry import get_writing_service
    
    service = get_writing_service()
    result = await service.analyze_chapter_elements(
        chapter_id=request.chapter_id,
        chapter_content=request.content,
        project_id=request.project_id,
    )
    return result

@router.get("/project/{project_id}/chapters")
async def list_chapters(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目章节列表"""
    # 验证 project_id 是有效的 UUID 格式
    try:
        uuid.UUID(project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")
    project_result = await db.execute(
        select(Project).where(Project.id == project_id, Project.is_deleted == False)
    )
    project = project_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    can_access = str(project.owner_id) == str(current_user.id)
    if not can_access:
        collab_result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == current_user.id,
            )
        )
        can_access = collab_result.scalar_one_or_none() is not None

    if not can_access:
        raise HTTPException(status_code=403, detail="无权访问此项目")

    result = await db.execute(
        select(Chapter)
        .where(Chapter.project_id == project.id)
        .order_by(Chapter.volume_number.asc(), Chapter.sort_order.asc(), Chapter.chapter_number.asc())
    )
    chapters = result.scalars().all()

    return {
        "chapters": [
            {
                "id": str(chapter.id),
                "title": chapter.title,
                "chapter_number": chapter.chapter_number,
                "sort_order": chapter.sort_order,
                "volume_number": chapter.volume_number,
                "summary": chapter.summary,
                "notes": chapter.notes,
                "word_count": chapter.word_count,
                "status": chapter.status,
                "updated_at": chapter.updated_at.isoformat() if chapter.updated_at else None,
            }
            for chapter in chapters
        ]
    }


@router.post("/project/{project_id}/chapters/reorder")
async def reorder_chapters(
    project_id: str,
    request: ReorderChaptersRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """重排章节顺序并持久化到sort_order"""
    if not request.chapter_ids:
        return {"message": "无变更"}

    # 验证 project_id 是有效的 UUID 格式
    try:
        uuid.UUID(project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")

    project_result = await db.execute(
        select(Project).where(Project.id == project_id, Project.is_deleted == False)
    )
    project = project_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    can_edit = str(project.owner_id) == str(current_user.id)
    if not can_edit:
        collab_result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == current_user.id,
            )
        )
        collaborator = collab_result.scalar_one_or_none()
        can_edit = bool(collaborator and collaborator.permissions.get("can_edit", False))

    if not can_edit:
        raise HTTPException(status_code=403, detail="无权编辑此项目")

    chapters_result = await db.execute(
        select(Chapter).where(Chapter.project_id == project.id)
    )
    chapter_map = {str(ch.id): ch for ch in chapters_result.scalars().all()}

    for index, chapter_id in enumerate(request.chapter_ids, start=1):
        chapter = chapter_map.get(chapter_id)
        if chapter:
            chapter.sort_order = index
            chapter.chapter_number = index

    await db.commit()
    return {"message": "章节顺序已更新"}


@router.delete("/chapter/{chapter_id}")
async def delete_chapter(
    chapter_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """删除章节"""
    chapter_id_candidates = _uuid_query_candidates(chapter_id, "chapter_id")
    result = await db.execute(
        select(Chapter, Project)
        .join(Project, Project.id == Chapter.project_id)
        .where(Chapter.id.in_(chapter_id_candidates), Project.is_deleted == False)
    )
    row = result.first()

    if not row:
        raise HTTPException(status_code=404, detail="章节不存在")

    chapter, project = row

    can_edit = str(project.owner_id) == str(current_user.id)
    if not can_edit:
        collab_result = await db.execute(
            select(ProjectCollaborator).where(
                ProjectCollaborator.project_id == project.id,
                ProjectCollaborator.user_id == current_user.id,
            )
        )
        collaborator = collab_result.scalar_one_or_none()
        can_edit = bool(collaborator and collaborator.permissions.get("can_edit", False))

    if not can_edit:
        raise HTTPException(status_code=403, detail="无权编辑此项目")

    await db.delete(chapter)
    await db.flush()

    stats_result = await db.execute(select(Chapter).where(Chapter.project_id == project.id))
    chapters = stats_result.scalars().all()
    project.total_chapters = len(chapters)
    project.total_words = sum(ch.word_count or 0 for ch in chapters)

    await db.commit()

    return {"message": "章节已删除"}


@router.post("/chapter/{chapter_id}/co-create")
async def co_create_chapter_intro(
    chapter_id: str,
    request: ChapterCoCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """通过对话共创章节内容介绍，并同步保存到数据库"""
    from app.core.agent_registry import get_deepseek_client

    chapter_uuid = _to_uuid(chapter_id, "chapter_id")
    # 验证 project_id 是有效的 UUID 格式
    try:
        uuid.UUID(request.project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")

    result = await db.execute(
        select(Chapter, Project)
        .join(Project, Project.id == Chapter.project_id)
        .where(
            Chapter.id == chapter_uuid,
            Chapter.project_id == request.project_id,
            Project.is_deleted == False,
        )
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="章节不存在")

    chapter, project = row
    if not await _check_project_access(db, project, current_user, require_edit=True):
        raise HTTPException(status_code=403, detail="无权编辑此章节")

    history = [
        {
            "role": item.get("role"),
            "content": str(item.get("content", ""))[:4000],
        }
        for item in (request.messages or [])[-20:]
        if item.get("role") in {"user", "assistant"}
    ]

    if not history:
        raise HTTPException(status_code=400, detail="请先输入共创对话")

    client = get_deepseek_client()
    schema = {
        "assistant_reply": "str - 对用户本轮输入的回应",
        "chapter_summary": "str - 章节内容简介（120-220字）",
        "outline_intro": "str - 对应大纲说明（80-180字）",
    }

    llm_result = await client.structured_output(
        messages=[
            {
                "role": "system",
                "content": "你是小说章节共创助手。基于用户与AI对话，生成可落地的章节简介与大纲说明。",
            },
            {
                "role": "user",
                "content": (
                    f"章节标题：{chapter.title}\n"
                    f"当前章节内容：{(chapter.content or '')[:2000]}\n"
                    f"当前章节备注：{(chapter.notes or '')[:1200]}\n"
                    f"对话历史：{history}"
                ),
            },
        ],
        output_schema=schema,
        temperature=0.5,
    )

    chapter.summary = llm_result.get("chapter_summary", "")
    chapter.notes = llm_result.get("outline_intro", "")
    await db.commit()

    return {
        "assistant_reply": llm_result.get("assistant_reply", ""),
        "chapter_summary": chapter.summary,
        "outline_intro": chapter.notes,
    }


@router.post("/chapter/{chapter_id}/assistant")
async def writing_assistant_rewrite(
    chapter_id: str,
    request: WritingAssistantRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """写作助手：根据指示修改/扩写章节正文"""
    from app.core.agent_registry import get_deepseek_client
    from app.agents.style_writers import build_style_prompt

    chapter_uuid = _to_uuid(chapter_id, "chapter_id")
    # 验证 project_id 是有效的 UUID 格式
    try:
        uuid.UUID(request.project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")

    result = await db.execute(
        select(Chapter, Project)
        .join(Project, Project.id == Chapter.project_id)
        .where(
            Chapter.id == chapter_uuid,
            Chapter.project_id == request.project_id,
            Project.is_deleted == False,
        )
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="章节不存在")

    chapter, project = row
    if not await _check_project_access(db, project, current_user, require_edit=True):
        raise HTTPException(status_code=403, detail="无权编辑此章节")

    if not request.instruction.strip():
        raise HTTPException(status_code=400, detail="instruction不能为空")

    source_content = request.content or chapter.content or ""
    history = [
        {
            "role": item.get("role"),
            "content": str(item.get("content", ""))[:3000],
        }
        for item in (request.conversation_history or [])[-12:]
        if item.get("role") in {"user", "assistant"}
    ]

    rewrite_mode = request.rewrite_mode if request.rewrite_mode in {"full", "selection"} else "full"
    selection_text = (request.selected_text or "").strip()
    style_writer_id = (request.style_writer_id or "").strip()
    if rewrite_mode == "selection" and not selection_text:
        rewrite_mode = "full"

    style_prompt = build_style_prompt(style_writer_id)

    client = get_deepseek_client()
    schema = {
        "assistant_reply": "str - 对本次修改请求的说明",
        "revised_content": "str - 修改/扩写后的章节正文",
        "rewritten_selection": "str - 若为selection模式，仅输出改写后的选中段落",
    }

    llm_result = await client.structured_output(
        messages=[
            {
                "role": "system",
                "content": (
                    "你是小说写作助手。仅根据用户指令修改或扩写文本，保持原有人物与设定一致。"
                    + (f"\n\n{style_prompt}" if style_prompt else "")
                ),
            },
            {
                "role": "user",
                "content": (
                    f"章节标题：{chapter.title}\n"
                    f"章节简介：{chapter.summary or ''}\n"
                    f"大纲说明：{chapter.notes or ''}\n"
                    f"历史对话：{history}\n"
                    f"改写模式：{rewrite_mode}\n"
                    f"风格作家：{style_writer_id or '未指定'}\n"
                    f"选中片段：{selection_text}\n"
                    f"用户指令：{request.instruction}\n"
                    f"当前正文：{source_content}"
                ),
            },
        ],
        output_schema=schema,
        temperature=0.6,
    )

    revised_content = llm_result.get("revised_content", source_content)
    rewritten_selection = llm_result.get("rewritten_selection", "")

    if rewrite_mode == "selection" and selection_text and rewritten_selection:
        if selection_text in source_content:
            revised_content = source_content.replace(selection_text, rewritten_selection, 1)

    return {
        "assistant_reply": llm_result.get("assistant_reply", ""),
        "revised_content": revised_content,
        "rewrite_mode": rewrite_mode,
        "rewritten_selection": rewritten_selection,
        "style_writer_id": style_writer_id or None,
    }


def _build_revision_issues(chapters: List[Chapter]) -> List[Dict]:
    issues: List[Dict] = []

    for chapter in chapters:
        content = chapter.content or ""
        if not content.strip():
            continue

        chapter_title = chapter.title or f"第{chapter.chapter_number}章"

        ages = re.findall(r"(\d{1,3})岁", content)
        unique_ages = list(dict.fromkeys(ages))
        if len(unique_ages) >= 2:
            inconsistent_age = unique_ages[-1]
            canonical_age = unique_ages[0]
            issues.append({
                "id": f"{chapter.id}_age",
                "chapter_id": str(chapter.id),
                "chapter_title": chapter_title,
                "chapter_index": chapter.chapter_number or 0,
                "level": "error",
                "category": "一致性",
                "description": f"年龄表述可能冲突：出现了 {canonical_age} 岁 与 {inconsistent_age} 岁。",
                "original": f"{inconsistent_age}岁",
                "suggestion": f"{canonical_age}岁",
                "is_resolved": False,
            })

        for repeated_word in ["立刻", "突然", "然后"]:
            count = content.count(repeated_word)
            if count >= 6:
                issues.append({
                    "id": f"{chapter.id}_repeat_{repeated_word}",
                    "chapter_id": str(chapter.id),
                    "chapter_title": chapter_title,
                    "chapter_index": chapter.chapter_number or 0,
                    "level": "suggestion",
                    "category": "语言",
                    "description": f"词语“{repeated_word}”出现 {count} 次，建议替换部分重复表达。",
                    "original": repeated_word,
                    "suggestion": "可替换为：随即/旋即/当即/刹那等。",
                    "is_resolved": False,
                })

        paragraphs = [p.strip() for p in content.split("\n\n") if p.strip()]
        long_paragraph = next((p for p in paragraphs if len(p) > 280), None)
        if long_paragraph:
            issues.append({
                "id": f"{chapter.id}_rhythm",
                "chapter_id": str(chapter.id),
                "chapter_title": chapter_title,
                "chapter_index": chapter.chapter_number or 0,
                "level": "warning",
                "category": "节奏",
                "description": "存在较长段落，建议拆分以增强节奏与可读性。",
                "original": long_paragraph[:140],
                "suggestion": "将该段拆分为2-3段，并插入动作/对白锚点。",
                "is_resolved": False,
            })

    return issues


@router.post("/project/{project_id}/revision/analyze")
async def analyze_project_revision(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """基于已写章节生成可操作的修订问题清单。"""
    # 验证 project_id 是有效的 UUID 格式
    try:
        uuid.UUID(project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")

    project_result = await db.execute(
        select(Project).where(Project.id == project_id, Project.is_deleted == False)
    )
    project = project_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    if not await _check_project_access(db, project, current_user, require_edit=False):
        raise HTTPException(status_code=403, detail="无权访问此项目")

    chapters_result = await db.execute(
        select(Chapter)
        .where(Chapter.project_id == project.id)
        .order_by(Chapter.chapter_number.asc())
    )
    chapters = chapters_result.scalars().all()

    issues = _build_revision_issues(chapters)

    return {
        "issues": issues,
        "stats": {
            "total": len(issues),
            "error": len([i for i in issues if i["level"] == "error"]),
            "warning": len([i for i in issues if i["level"] == "warning"]),
            "suggestion": len([i for i in issues if i["level"] == "suggestion"]),
        },
    }


@router.post("/project/{project_id}/revision/apply")
async def apply_revision_issue(
    project_id: str,
    request: RevisionApplyRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """将修订建议应用到对应章节。"""
    # 验证 project_id 是有效的 UUID 格式
    try:
        uuid.UUID(project_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="无效的project_id格式")
    chapter_uuid = _to_uuid(request.chapter_id, "chapter_id")

    project_result = await db.execute(
        select(Project).where(Project.id == project_id, Project.is_deleted == False)
    )
    project = project_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    if not await _check_project_access(db, project, current_user, require_edit=True):
        raise HTTPException(status_code=403, detail="无权编辑此项目")

    chapter_result = await db.execute(
        select(Chapter).where(
            and_(
                Chapter.id == chapter_uuid,
                Chapter.project_id == project.id,
            )
        )
    )
    chapter = chapter_result.scalar_one_or_none()
    if not chapter:
        raise HTTPException(status_code=404, detail="章节不存在")

    original = (request.original or "").strip()
    suggestion = (request.suggestion or "").strip()
    if not suggestion:
        raise HTTPException(status_code=400, detail="suggestion不能为空")

    body = chapter.content or ""
    if original and original in body:
        updated = body.replace(original, suggestion, 1)
    else:
        updated = f"{body}\n\n[修订建议]\n{suggestion}".strip()

    chapter.content = updated
    chapter.word_count = len([w for w in updated.strip().split() if w])

    await db.commit()

    return {
        "message": "修订建议已应用",
        "issue_id": request.issue_id,
        "chapter_id": str(chapter.id),
        "updated_content_preview": updated[:400],
    }