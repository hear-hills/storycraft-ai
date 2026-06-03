# backend/main.py (更新)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from datetime import datetime
from app.core.database import init_db, close_db, AsyncSessionLocal
from app.core.agent_registry import init_agents, get_llm_health
from app.core.config import settings
from app.middleware.auth_middleware import AuthMiddleware, RateLimitMiddleware
from app.middleware.license_middleware import LicenseCheckMiddleware
from app.api.routes import auth, project, chat, editor, character, inspiration, publication, world, plot
from app.api.routes import license as license_route
from app.api.routes import backup as backup_route
from app.api import websocket
from app.seed import seed_demo_user
from app.services.license_service import init_license
from app.services import backup_service
import app.models.license  # noqa: F401 — 确保 LicenseInfo 表在 init_db 时创建
import asyncio
import redis.asyncio as redis

@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时初始化
    await init_db()
    await seed_demo_user()  # 确保 demo 用户存在
    await init_agents()
    # Redis 为可选依赖：连接为惰性建立，缺失时不影响核心功能（限流等会自动跳过）
    try:
        app.state.redis = redis.from_url(settings.REDIS_URL, decode_responses=True)
    except Exception:
        app.state.redis = None
    # 初始化授权状态（写入 app.state 缓存）
    async with AsyncSessionLocal() as db:
        app.state.license_status = await init_license(db)
    # 启动时备份一次并启动后台定时备份任务
    await asyncio.to_thread(backup_service.startup_backup)
    app.state.backup_task = asyncio.create_task(backup_service.scheduled_backup_loop())
    yield
    # 关闭时清理
    backup_task = getattr(app.state, "backup_task", None)
    if backup_task is not None:
        backup_task.cancel()
    await close_db()
    if getattr(app.state, "redis", None) is not None:
        try:
            await app.state.redis.close()
        except Exception:
            pass

app = FastAPI(
    title="故事工坊 API",
    description="StoryCraft AI - AI辅助小说创作系统",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 认证中间件
app.add_middleware(AuthMiddleware)

# 授权检查中间件（在认证之后注册，即先于认证执行）
app.add_middleware(LicenseCheckMiddleware)

# 注册路由
app.include_router(license_route.router)
app.include_router(backup_route.router)
app.include_router(auth.router)
app.include_router(project.router)
app.include_router(chat.router)
app.include_router(editor.router)
app.include_router(character.router)
app.include_router(inspiration.router)
app.include_router(publication.router)
app.include_router(world.router)
app.include_router(plot.router)
app.include_router(websocket.router, prefix="/api")

@app.get("/")
async def root():
    return {"message": "故事工坊 API", "version": "1.0.0"}

@app.get("/api/health")
async def health_check():
    llm_health = get_llm_health()
    return {
        "status": "healthy" if llm_health.get("healthy") else "degraded",
        "timestamp": datetime.utcnow().isoformat(),
        "llm": llm_health,
    }