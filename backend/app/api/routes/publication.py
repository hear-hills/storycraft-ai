# backend/app/api/routes/publication.py

import uuid
import smtplib
from email.message import EmailMessage
from datetime import datetime
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional, Dict
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.content import Chapter, Character, WorldSetting
from app.models.project import Project, ProjectCollaborator
from app.models.user import User
from app.services.auth_service import get_current_active_user
from app.core.llm_errors import LLMServiceError

router = APIRouter(prefix="/api/publication", tags=["publication"])

class RetrospectiveRequest(BaseModel):
    project_id: str
    report_type: str = "full"

class ExportRequest(BaseModel):
    project_id: str
    export_format: str = "epub"
    include_metadata: bool = True
    include_toc: bool = True
    include_cover: bool = True

class BlurbRequest(BaseModel):
    project_id: str
    blurb_type: str = "back_cover"


class BlurbSaveRequest(BaseModel):
    project_id: str
    blurb_type: str = "back_cover"
    content: str
    title: str = ""

class ProofreadRequest(BaseModel):
    project_id: str
    proofread_level: str = "standard"

class SeriesBibleRequest(BaseModel):
    project_id: str
    future_plans: str = ""


class ExportEmailRequest(BaseModel):
    project_id: str
    recipient_email: str
    export_format: str = "docx"
    include_metadata: bool = True
    include_toc: bool = True
    include_cover: bool = True


class ExportEmailRetryRequest(BaseModel):
    project_id: str
    record_id: str
    recipient_email: Optional[str] = None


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
    project_uuid = _to_uuid(project_id, "project_id")
    result = await db.execute(
        select(Project).where(Project.id == project_uuid, Project.is_deleted == False)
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


def _build_export_content(
    project: Project,
    chapters: list[Chapter],
    characters: list[Character],
    world_settings: list[WorldSetting],
    export_format: str,
    include_metadata: bool,
    include_toc: bool,
    include_cover: bool,
) -> str:
    lines: list[str] = []

    if include_cover:
        lines.append(f"# {project.title or '未命名作品'}")
        lines.append("")

    if include_metadata:
        lines.append("## 作品信息")
        lines.append(f"- 标题: {project.title or ''}")
        lines.append(f"- 题材: {project.genre or ''}")
        lines.append(f"- 标签: {', '.join(project.tags or [])}")
        lines.append(f"- 导出时间: {datetime.utcnow().isoformat()}Z")
        lines.append("")

    lines.append("## 大纲介绍")
    lines.append((project.description or "暂无项目介绍").strip())
    lines.append("")

    lines.append("## 章节大纲")
    if chapters:
        for chapter in chapters:
            chapter_title = chapter.title or f"第{chapter.chapter_number or 0}章"
            chapter_summary = (chapter.summary or chapter.notes or "").strip() or "暂无摘要"
            lines.append(f"- 第{chapter.chapter_number or 0}章 {chapter_title}")
            lines.append(f"  - 摘要: {chapter_summary}")
    else:
        lines.append("- 暂无章节")
    lines.append("")

    lines.append("## 人物设定")
    if characters:
        for index, character in enumerate(characters, start=1):
            profile = character.profile or {}
            personality = profile.get("personality", {}) if isinstance(profile, dict) else {}
            core_desire = profile.get("coreDesire") or profile.get("core_desire") or ""
            secret = profile.get("secret") or ""
            background = profile.get("background") or ""
            lines.append(f"### {index}. {character.name or '未命名角色'}")
            lines.append(f"- 角色定位: {character.role or 'supporting'}")
            if background:
                lines.append(f"- 背景: {background}")
            if core_desire:
                lines.append(f"- 核心欲望: {core_desire}")
            if secret:
                lines.append(f"- 秘密: {secret}")
            if personality:
                surface = personality.get("surface") or ""
                inner = personality.get("inner") or ""
                flaw = personality.get("flaw") or ""
                if surface:
                    lines.append(f"- 表层性格: {surface}")
                if inner:
                    lines.append(f"- 内在性格: {inner}")
                if flaw:
                    lines.append(f"- 性格缺陷: {flaw}")
            lines.append("")
    else:
        lines.append("- 暂无人设资料")
        lines.append("")

    lines.append("## 世界设计")
    if world_settings:
        for index, setting in enumerate(world_settings, start=1):
            content = setting.content or {}
            description = ""
            details = ""
            tags = []
            if isinstance(content, dict):
                description = str(content.get("description") or "")
                details = str(content.get("details") or "")
                tags = content.get("tags") or []

            lines.append(f"### {index}. {setting.name or '未命名设定'}")
            lines.append(f"- 分类: {setting.category or 'other'}")
            if description:
                lines.append(f"- 描述: {description}")
            if details:
                lines.append(f"- 细节: {details}")
            if isinstance(tags, list) and tags:
                lines.append(f"- 标签: {', '.join([str(t) for t in tags])}")
            lines.append("")
    else:
        lines.append("- 暂无世界设定")
        lines.append("")

    if include_toc:
        lines.append("## 目录")
        for chapter in chapters:
            lines.append(f"- 第{chapter.chapter_number or 0}章 {chapter.title or ''}")
        lines.append("")

    for chapter in chapters:
        title = chapter.title or f"第{chapter.chapter_number}章"
        body = chapter.content or ""
        if export_format == "markdown":
            lines.append(f"## {title}")
        else:
            lines.append(title)
            lines.append("=" * max(6, len(title)))
        lines.append("")
        lines.append(body)
        lines.append("")

    return "\n".join(lines)


async def _build_project_export(
    db: AsyncSession,
    project: Project,
    export_format: str,
    include_metadata: bool,
    include_toc: bool,
    include_cover: bool,
) -> tuple[str, bytes]:
    chapter_result = await db.execute(
        select(Chapter)
        .where(Chapter.project_id == project.id)
        .order_by(Chapter.chapter_number.asc())
    )
    chapters = chapter_result.scalars().all()

    character_result = await db.execute(
        select(Character)
        .where(Character.project_id == project.id)
        .order_by(Character.updated_at.desc(), Character.created_at.desc())
    )
    characters = character_result.scalars().all()

    world_result = await db.execute(
        select(WorldSetting)
        .where(WorldSetting.project_id == project.id)
        .order_by(WorldSetting.updated_at.desc(), WorldSetting.created_at.desc())
    )
    world_settings = world_result.scalars().all()

    normalized = (export_format or "txt").strip().lower()
    if normalized not in {"docx", "pdf", "epub", "txt", "markdown"}:
        normalized = "txt"

    if normalized == "markdown":
        extension = "md"
    else:
        extension = normalized

    content = _build_export_content(
        project=project,
        chapters=chapters,
        characters=characters,
        world_settings=world_settings,
        export_format=normalized,
        include_metadata=include_metadata,
        include_toc=include_toc,
        include_cover=include_cover,
    )

    safe_title = (project.title or "storycraft").replace(" ", "_")
    filename = f"{safe_title}.{extension}"
    return filename, content.encode("utf-8")


def _get_email_send_history(project: Project) -> list[dict]:
    export_settings = dict(project.export_settings or {})
    history = export_settings.get("email_send_history", [])
    if isinstance(history, list):
        return history
    return []


def _save_email_send_history(project: Project, history: list[dict]) -> None:
    export_settings = dict(project.export_settings or {})
    export_settings["email_send_history"] = history[-30:]
    project.export_settings = export_settings


def _send_email_attachment(
    recipient_email: str,
    subject: str,
    filename: str,
    data: bytes,
) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM or settings.SMTP_USER
    msg["To"] = recipient_email
    msg.set_content("您好，附件为 StoryCraft 导出的作品材料。")
    msg.add_attachment(data, maintype="application", subtype="octet-stream", filename=filename)

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
        if settings.SMTP_USE_TLS:
            smtp.starttls()
        if settings.SMTP_USER:
            smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        smtp.send_message(msg)


def _get_blurb_library(project: Project) -> list[dict]:
    export_settings = dict(project.export_settings or {})
    library = export_settings.get("blurb_library", [])
    if isinstance(library, list):
        return library
    return []


def _save_blurb_library(project: Project, library: list[dict]) -> None:
    export_settings = dict(project.export_settings or {})
    export_settings["blurb_library"] = library[-60:]
    project.export_settings = export_settings


def _build_content_disposition(filename: str) -> str:
    fallback = filename.encode("ascii", "ignore").decode("ascii")
    fallback = fallback or "storycraft_export.txt"
    encoded = quote(filename)
    return f"attachment; filename=\"{fallback}\"; filename*=UTF-8''{encoded}"


async def _build_blurb_fallback(
    db: AsyncSession,
    project: Project,
    blurb_type: str,
) -> Dict:
    chapter_result = await db.execute(
        select(Chapter)
        .where(Chapter.project_id == project.id)
        .order_by(Chapter.chapter_number.asc())
        .limit(3)
    )
    chapters = chapter_result.scalars().all()
    chapter_text = "；".join(
        [f"{item.title or f'第{item.chapter_number or 0}章'}：{(item.summary or item.notes or item.content or '')[:80]}" for item in chapters]
    )
    title = project.title or "这部作品"
    genre = project.genre or "小说"

    if blurb_type == "marketing":
        return {
            "blurb_type": blurb_type,
            "blurbs": {
                "marketing": {
                    "short_pitch": f"{title}：一部关于命运与选择的{genre}，冲突强烈、节奏紧凑。",
                    "taglines": [
                        f"当真相被掩埋，{title}中的每一步都在改写结局。",
                        "不是所有胜利都光明，但每次选择都算数。",
                    ],
                }
            },
            "fallback": True,
        }
    if blurb_type == "short_form":
        return {
            "blurb_type": blurb_type,
            "blurbs": {
                "short_form": f"{title}：{genre}题材高张力故事。{chapter_text[:120] or '人物关系与主线冲突持续升级。'}",
            },
            "fallback": True,
        }

    return {
        "blurb_type": blurb_type,
        "blurbs": {
            "back_cover": {
                "content": f"《{title}》是一部{genre}作品。故事围绕关键人物在压力与选择中的成长展开，主线冲突持续推进。{chapter_text[:180]}"
            }
        },
        "fallback": True,
    }

@router.post("/retrospective")
async def generate_retrospective(request: RetrospectiveRequest):
    """生成全书复盘报告"""
    from app.core.agent_registry import get_publication_service
    
    service = get_publication_service()
    result = await service.generate_retrospective_report(
        project_id=request.project_id,
        report_type=request.report_type,
    )
    return result

@router.post("/export")
async def format_for_export(request: ExportRequest):
    """格式化导出内容"""
    from app.core.agent_registry import get_publication_service
    
    service = get_publication_service()
    result = await service.format_for_export(
        project_id=request.project_id,
        export_format=request.export_format,
        include_metadata=request.include_metadata,
    )
    return result


@router.post("/export/download")
async def export_download(
    request: ExportRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """导出作品并返回下载流。"""
    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=False)
    filename, data = await _build_project_export(
        db=db,
        project=project,
        export_format=request.export_format,
        include_metadata=request.include_metadata,
        include_toc=request.include_toc,
        include_cover=request.include_cover,
    )

    headers = {
        "Content-Disposition": _build_content_disposition(filename),
    }
    return StreamingResponse(iter([data]), media_type="application/octet-stream", headers=headers)


@router.post("/export/send-email")
async def export_send_email(
    request: ExportEmailRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """将导出材料作为附件发送到指定邮箱。"""
    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=False)

    if not settings.SMTP_HOST:
        raise HTTPException(status_code=400, detail={
            "message": "SMTP 未配置",
            "hint": "请在后端 .env 配置 SMTP_HOST/SMTP_USER/SMTP_PASSWORD/SMTP_FROM。",
        })

    filename, data = await _build_project_export(
        db=db,
        project=project,
        export_format=request.export_format,
        include_metadata=request.include_metadata,
        include_toc=request.include_toc,
        include_cover=request.include_cover,
    )

    history = _get_email_send_history(project)
    now = datetime.utcnow().isoformat() + "Z"
    record = {
        "id": str(uuid.uuid4()),
        "recipient_email": request.recipient_email,
        "filename": filename,
        "status": "pending",
        "attempts": 0,
        "requested_at": now,
        "sent_at": None,
        "last_error": None,
        "payload": {
            "export_format": request.export_format,
            "include_metadata": request.include_metadata,
            "include_toc": request.include_toc,
            "include_cover": request.include_cover,
        },
    }
    history.append(record)

    try:
        _send_email_attachment(
            recipient_email=request.recipient_email,
            subject=f"StoryCraft 导出材料 - {project.title or '未命名作品'}",
            filename=filename,
            data=data,
        )
        record["status"] = "sent"
        record["attempts"] = 1
        record["sent_at"] = datetime.utcnow().isoformat() + "Z"
        _save_email_send_history(project, history)
        await db.commit()
    except Exception as exc:
        record["status"] = "failed"
        record["attempts"] = 1
        record["last_error"] = str(exc)
        _save_email_send_history(project, history)
        await db.commit()
        raise HTTPException(status_code=502, detail={
            "message": "邮件发送失败",
            "hint": str(exc),
            "record_id": record["id"],
        })

    return {
        "message": "导出材料已发送",
        "recipient_email": request.recipient_email,
        "filename": filename,
        "record_id": record["id"],
    }


@router.get("/export/send-email/history/{project_id}")
async def export_send_email_history(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取导出邮件发送历史记录。"""
    project = await _get_project_with_access(db, project_id, current_user, require_edit=False)
    history = _get_email_send_history(project)
    ordered = sorted(history, key=lambda item: item.get("requested_at") or "", reverse=True)
    return {"records": ordered}


@router.post("/export/send-email/retry")
async def export_send_email_retry(
    request: ExportEmailRetryRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """按历史记录重试发送导出邮件。"""
    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=False)

    if not settings.SMTP_HOST:
        raise HTTPException(status_code=400, detail={
            "message": "SMTP 未配置",
            "hint": "请在后端 .env 配置 SMTP_HOST/SMTP_USER/SMTP_PASSWORD/SMTP_FROM。",
        })

    history = _get_email_send_history(project)
    record = next((item for item in history if item.get("id") == request.record_id), None)
    if not record:
        raise HTTPException(status_code=404, detail="发送记录不存在")

    payload = record.get("payload") or {}
    recipient_email = (request.recipient_email or record.get("recipient_email") or "").strip()
    if not recipient_email:
        raise HTTPException(status_code=400, detail="收件邮箱为空")

    filename, data = await _build_project_export(
        db=db,
        project=project,
        export_format=payload.get("export_format", "docx"),
        include_metadata=bool(payload.get("include_metadata", True)),
        include_toc=bool(payload.get("include_toc", True)),
        include_cover=bool(payload.get("include_cover", True)),
    )

    try:
        _send_email_attachment(
            recipient_email=recipient_email,
            subject=f"StoryCraft 导出材料(重试) - {project.title or '未命名作品'}",
            filename=filename,
            data=data,
        )
        record["recipient_email"] = recipient_email
        record["filename"] = filename
        record["status"] = "sent"
        record["attempts"] = int(record.get("attempts", 0) or 0) + 1
        record["sent_at"] = datetime.utcnow().isoformat() + "Z"
        record["last_error"] = None
        _save_email_send_history(project, history)
        await db.commit()
    except Exception as exc:
        record["status"] = "failed"
        record["attempts"] = int(record.get("attempts", 0) or 0) + 1
        record["last_error"] = str(exc)
        _save_email_send_history(project, history)
        await db.commit()
        raise HTTPException(status_code=502, detail={
            "message": "邮件重试失败",
            "hint": str(exc),
            "record_id": record.get("id"),
        })

    return {
        "message": "邮件重试发送成功",
        "record_id": record.get("id"),
        "attempts": record.get("attempts"),
        "recipient_email": record.get("recipient_email"),
    }

@router.post("/blurb")
async def generate_blurb(
    request: BlurbRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """生成书籍简介"""
    from app.core.agent_registry import get_publication_service

    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=False)
    service = get_publication_service()
    try:
        result = await service.generate_blurb(
            project_id=request.project_id,
            blurb_type=request.blurb_type,
        )
        return result
    except LLMServiceError:
        return await _build_blurb_fallback(db=db, project=project, blurb_type=request.blurb_type)
    except HTTPException:
        raise
    except Exception:
        return await _build_blurb_fallback(db=db, project=project, blurb_type=request.blurb_type)


@router.post("/blurb/save")
async def save_blurb(
    request: BlurbSaveRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """保存文案助手产出到项目文案库。"""
    project = await _get_project_with_access(db, request.project_id, current_user, require_edit=False)
    content = (request.content or "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="content 不能为空")

    library = _get_blurb_library(project)
    record = {
        "id": str(uuid.uuid4()),
        "title": (request.title or request.blurb_type or "文案").strip() or "文案",
        "blurb_type": request.blurb_type,
        "content": content,
        "created_at": datetime.utcnow().isoformat() + "Z",
    }
    library.append(record)
    _save_blurb_library(project, library)
    await db.commit()

    return {
        "message": "文案已保存",
        "record": record,
    }


@router.get("/blurb/history/{project_id}")
async def get_blurb_history(
    project_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """获取项目文案库。"""
    project = await _get_project_with_access(db, project_id, current_user, require_edit=False)
    library = _get_blurb_library(project)
    ordered = sorted(library, key=lambda item: item.get("created_at") or "", reverse=True)
    return {"items": ordered}

@router.post("/chapter-summaries")
async def generate_chapter_summaries(request: Dict):
    """生成逐章摘要"""
    from app.core.agent_registry import get_publication_service
    
    service = get_publication_service()
    result = await service.generate_chapter_summaries(
        project_id=request.get("project_id"),
        summary_length=request.get("summary_length", "standard"),
    )
    return result

@router.post("/character-timeline")
async def character_timeline(request: Dict):
    """生成人物登场分析"""
    from app.core.agent_registry import get_publication_service
    
    service = get_publication_service()
    result = await service.character_appearance_timeline(
        project_id=request.get("project_id"),
    )
    return result

@router.post("/reading-guide")
async def reading_guide(request: Dict):
    """生成读者指南"""
    from app.core.agent_registry import get_publication_service
    
    service = get_publication_service()
    result = await service.generate_reading_guide(
        project_id=request.get("project_id"),
    )
    return result

@router.post("/proofread")
async def final_proofread(request: ProofreadRequest):
    """终审校对"""
    from app.core.agent_registry import get_publication_service
    
    service = get_publication_service()
    result = await service.final_proofread(
        project_id=request.project_id,
        proofread_level=request.proofread_level,
    )
    return result

@router.post("/series-bible")
async def series_bible(request: SeriesBibleRequest):
    """生成系列设定圣经"""
    from app.core.agent_registry import get_publication_service
    
    service = get_publication_service()
    result = await service.generate_series_bible(
        project_id=request.project_id,
        future_plans=request.future_plans,
    )
    return result