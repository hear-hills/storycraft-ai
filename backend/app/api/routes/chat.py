# backend/app/api/routes/chat.py

from fastapi import APIRouter, HTTPException, WebSocket, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional, Dict
import json
import urllib.request
from app.agents.base_agent import AgentContext
from app.core.llm_errors import LLMServiceError

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _raise_http_from_llm_error(error: LLMServiceError) -> None:
    raise HTTPException(status_code=error.status_code, detail=error.to_http_detail())

class ChatRequest(BaseModel):
    project_id: str
    message: str
    current_chapter_id: Optional[str] = None
    current_paragraph: Optional[str] = None
    selected_text: Optional[str] = None
    focus_characters: List[str] = []
    focus_element: Optional[str] = None
    conversation_history: List[Dict] = []

class GuardianInfo(BaseModel):
    name: str
    element: str
    emoji: str
    color: str
    capabilities: List[Dict]


class StyleWriterInfo(BaseModel):
    id: str
    name: str
    emoji: str
    style: str
    positioning: str
    description: str
    expertise: List[str]
    signature_traits: List[str]
    style_params: Dict


class LLMConfigUpdateRequest(BaseModel):
    backend: str
    model: str
    persist: bool = True
    api_key: Optional[str] = None


class LLMTestRequest(BaseModel):
    backend: str
    model: Optional[str] = None
    api_key: Optional[str] = None


class SMTPConfigUpdateRequest(BaseModel):
    host: str
    port: int = 587
    user: str = ""
    password: str = ""
    from_email: str = ""
    use_tls: bool = True
    persist: bool = True


def _fetch_local_ollama_models(base_url: str) -> List[str]:
    """拉取本机 Ollama 已安装模型列表。"""
    try:
        url = f"{base_url.rstrip('/')}/api/tags"
        with urllib.request.urlopen(url, timeout=3) as response:
            payload = json.loads(response.read().decode("utf-8"))
        return [item.get("name") for item in payload.get("models", []) if item.get("name")]
    except Exception:
        return []


@router.get("/llm/config")
async def get_llm_config():
    """获取当前 LLM 配置及可选模型（线上/本地）。Key 不回传明文，仅返回 has_api_key。"""
    from app.core.config import settings
    from app.core.agent_registry import get_current_llm_config, get_llm_health

    current = get_current_llm_config()
    local_models = _fetch_local_ollama_models(settings.OLLAMA_BASE_URL)
    online_models = ["deepseek-chat", "deepseek-reasoner"]
    return {
        "current": current,
        "health": get_llm_health(),
        "options": {
            "online": online_models,
            "local": local_models,
        },
        "has_api_key": bool(settings.DEEPSEEK_API_KEY),
    }


@router.put("/llm/config")
async def update_llm_config(request: LLMConfigUpdateRequest):
    """切换当前 LLM 后端与模型；可选传入 api_key（仅 deepseek）。"""
    from app.core.config import settings, persist_llm_config
    from app.core.agent_registry import get_current_llm_config, switch_llm_config

    backend = (request.backend or "").strip().lower()
    model = (request.model or "").strip()
    if backend not in {"ollama", "deepseek"}:
        raise HTTPException(status_code=400, detail="backend 仅支持 ollama/deepseek")
    if not model:
        raise HTTPException(status_code=400, detail="model 不能为空")

    new_api_key = (request.api_key or "").strip()
    previous_api_key = settings.DEEPSEEK_API_KEY
    if backend == "deepseek":
        if new_api_key:
            settings.DEEPSEEK_API_KEY = new_api_key
        if not settings.DEEPSEEK_API_KEY:
            raise HTTPException(status_code=400, detail={
                "code": "missing_api_key",
                "message": "使用 DeepSeek 需要先填写 API Key",
                "hint": "前往「设置 → API 设置」填入您的 DeepSeek API Key，或切换至本地 Ollama 模型。",
            })

    health = await switch_llm_config(backend=backend, model=model)
    if not health.get("healthy"):
        if backend == "deepseek" and new_api_key:
            settings.DEEPSEEK_API_KEY = previous_api_key
        raise HTTPException(status_code=503, detail={
            "code": health.get("code", "llm_unavailable"),
            "message": health.get("message", "模型不可用"),
            "hint": health.get("hint", "请检查模型名称与服务状态。"),
        })

    if request.persist:
        persist_llm_config(
            backend=backend,
            model=model,
            api_key=new_api_key if backend == "deepseek" and new_api_key else None,
        )

    return {
        "current": get_current_llm_config(),
        "health": health,
        "has_api_key": bool(settings.DEEPSEEK_API_KEY),
    }


@router.post("/llm/test")
async def test_llm_connection(request: LLMTestRequest):
    """真实测试 LLM 连接（不修改持久化配置）。"""
    from app.core.config import settings
    from openai import AsyncOpenAI

    backend = (request.backend or "").strip().lower()
    if backend not in {"ollama", "deepseek"}:
        raise HTTPException(status_code=400, detail="backend 仅支持 ollama/deepseek")

    if backend == "deepseek":
        key = (request.api_key or "").strip() or settings.DEEPSEEK_API_KEY
        if not key:
            raise HTTPException(status_code=400, detail={
                "code": "missing_api_key",
                "message": "请先填写 DeepSeek API Key",
            })
        model = (request.model or "").strip() or settings.DEEPSEEK_MODEL
        client = AsyncOpenAI(api_key=key, base_url="https://api.deepseek.com/v1", timeout=15)
    else:
        model = (request.model or "").strip() or settings.OLLAMA_MODEL
        client = AsyncOpenAI(api_key="ollama", base_url=f"{settings.OLLAMA_BASE_URL}/v1", timeout=15)

    try:
        resp = await client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": "ping"}],
            max_tokens=4,
            temperature=0,
        )
        return {
            "ok": True,
            "backend": backend,
            "model": model,
            "sample": (resp.choices[0].message.content or "")[:32],
        }
    except Exception as error:  # 暴露给前端的简短诊断
        from app.core.llm_errors import map_openai_error, LLMServiceError
        try:
            mapped = map_openai_error(error, model)
            if isinstance(mapped, LLMServiceError):
                raise HTTPException(status_code=mapped.status_code, detail=mapped.to_http_detail())
        except HTTPException:
            raise
        except Exception:
            pass
        raise HTTPException(status_code=502, detail={
            "code": "llm_test_failed",
            "message": "连接失败",
            "hint": str(error)[:200],
        })


@router.get("/smtp/config")
async def get_smtp_config():
    """获取 SMTP 配置（密码不回传明文）。"""
    from app.core.config import settings

    return {
        "host": settings.SMTP_HOST,
        "port": settings.SMTP_PORT,
        "user": settings.SMTP_USER,
        "from_email": settings.SMTP_FROM,
        "use_tls": settings.SMTP_USE_TLS,
        "has_password": bool(settings.SMTP_PASSWORD),
    }


@router.put("/smtp/config")
async def update_smtp_config(request: SMTPConfigUpdateRequest):
    """更新 SMTP 配置并可持久化到 .env。"""
    from app.core.config import settings, persist_smtp_config

    host = (request.host or "").strip()
    from_email = (request.from_email or "").strip()
    if not host:
        raise HTTPException(status_code=400, detail="SMTP host 不能为空")
    if request.port <= 0:
        raise HTTPException(status_code=400, detail="SMTP port 无效")

    password_to_use = request.password if request.password else settings.SMTP_PASSWORD

    settings.SMTP_HOST = host
    settings.SMTP_PORT = request.port
    settings.SMTP_USER = (request.user or "").strip()
    settings.SMTP_PASSWORD = password_to_use
    settings.SMTP_FROM = from_email
    settings.SMTP_USE_TLS = bool(request.use_tls)

    if request.persist:
        persist_smtp_config(
            host=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            user=settings.SMTP_USER,
            password=settings.SMTP_PASSWORD,
            from_email=settings.SMTP_FROM,
            use_tls=settings.SMTP_USE_TLS,
        )

    return {
        "message": "SMTP 配置已更新",
        "config": {
            "host": settings.SMTP_HOST,
            "port": settings.SMTP_PORT,
            "user": settings.SMTP_USER,
            "from_email": settings.SMTP_FROM,
            "use_tls": settings.SMTP_USE_TLS,
            "has_password": bool(settings.SMTP_PASSWORD),
        },
    }

@router.post("/message")
async def send_message(request: ChatRequest):
    """发送消息给Agent（非流式）"""
    from app.core.agent_registry import get_writing_service
    
    service = get_writing_service()
    context = AgentContext(
        project_id=request.project_id,
        current_chapter_id=request.current_chapter_id,
        current_paragraph=request.current_paragraph,
        selected_text=request.selected_text,
        focus_characters=request.focus_characters,
        focus_element=request.focus_element,
        conversation_history=request.conversation_history,
    )
    
    try:
        response = await service.get_suggestion(request.message, context)
        return response
    except LLMServiceError as error:
        _raise_http_from_llm_error(error)

@router.post("/message/stream")
async def send_message_stream(request: ChatRequest):
    """发送消息给Agent（流式）"""
    from app.core.agent_registry import get_writing_service
    
    service = get_writing_service()
    context = AgentContext(
        project_id=request.project_id,
        current_chapter_id=request.current_chapter_id,
        current_paragraph=request.current_paragraph,
        selected_text=request.selected_text,
        focus_characters=request.focus_characters,
        focus_element=request.focus_element,
        conversation_history=request.conversation_history,
    )
    
    async def event_generator():
        try:
            async for chunk in service.get_suggestion_stream(request.message, context):
                yield f"data: {chunk}\n\n"
        except LLMServiceError as error:
            payload = {
                "type": "error",
                "code": error.code,
                "message": error.message,
                "hint": error.hint,
            }
            yield f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
        except Exception:
            payload = {
                "type": "error",
                "code": "stream_unknown_error",
                "message": "流式生成失败",
                "hint": "请稍后重试。",
            }
            yield f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
    
    return StreamingResponse(event_generator(), media_type="text/event-stream")

@router.get("/guardians")
async def get_guardians(
    include_support: bool = Query(default=False),
) -> List[GuardianInfo]:
    """获取所有要素守护者信息"""
    from app.core.agent_registry import get_chief_editor
    from app.core.agent_settings import CORE_AGENT_ORDER, SUPPORT_AGENT_ORDER
    
    editor = get_chief_editor()
    selected_order = list(CORE_AGENT_ORDER)
    if include_support:
        selected_order.extend(SUPPORT_AGENT_ORDER)

    guardians = []
    for element in selected_order:
        guardian = editor.guardians.get(element)
        if guardian:
            guardians.append(GuardianInfo(**guardian.to_dict()))
    
    # 添加主编
    guardians.insert(0, GuardianInfo(**editor.to_dict()))
    
    return guardians


@router.get("/style-writers")
async def get_style_writers() -> List[StyleWriterInfo]:
    """获取预设风格作家（10位）"""
    from app.agents.style_writers import list_style_writers

    return [StyleWriterInfo(**item) for item in list_style_writers()]

@router.post("/character/generate")
async def generate_character(request: Dict):
    """生成人物设定"""
    from app.core.agent_registry import get_writing_service
    
    service = get_writing_service()
    result = await service.generate_character_suggestions(
        tags=request.get("tags", []),
        story_context=request.get("story_context", ""),
        project_id=request.get("project_id", ""),
    )
    return result

@router.post("/chapter/analyze")
async def analyze_chapter(request: Dict):
    """分析章节要素"""
    from app.core.agent_registry import get_writing_service
    
    service = get_writing_service()
    result = await service.analyze_chapter_elements(
        chapter_id=request.get("chapter_id", ""),
        chapter_content=request.get("chapter_content", ""),
        project_id=request.get("project_id", ""),
    )
    return result

@router.post("/project/consistency-check")
async def consistency_check(request: Dict):
    """项目一致性校验"""
    from app.core.agent_registry import get_writing_service
    
    service = get_writing_service()
    result = await service.run_project_consistency_check(
        project_id=request.get("project_id", ""),
    )
    return result

@router.websocket("/ws/{project_id}")
async def websocket_endpoint(websocket: WebSocket, project_id: str):
    """WebSocket实时通信"""
    await websocket.accept()
    
    from app.core.agent_registry import get_writing_service
    service = get_writing_service()
    
    try:
        while True:
            data = await websocket.receive_text()
            request_data = json.loads(data)
            
            context = AgentContext(
                project_id=project_id,
                current_chapter_id=request_data.get("current_chapter_id"),
                selected_text=request_data.get("selected_text"),
                focus_characters=request_data.get("focus_characters", []),
                conversation_history=request_data.get("conversation_history", []),
            )
            
            async for chunk in service.get_suggestion_stream(
                request_data.get("message", ""), context
            ):
                await websocket.send_text(chunk)
    
    except Exception as e:
        await websocket.close(code=1000)