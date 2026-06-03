import json
import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger(__name__)

# 不受授权检查限制的路径前缀
_BYPASS_PREFIXES = (
    "/api/license",
    "/api/auth",
    "/api/health",
    "/api/backup",
    "/api/ws",
    "/docs",
    "/openapi.json",
    "/redoc",
    "/",          # 根路径健康检查
)


class LicenseCheckMiddleware(BaseHTTPMiddleware):
    """
    检查授权状态。
    - 已激活 → 放行
    - 试用期内 → 放行
    - 试用期过期且未激活 → 返回 HTTP 402，body 包含 machine_code 供前端展示
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        # WebSocket 直接放行
        if request.scope.get("type") == "websocket":
            return await call_next(request)

        path = request.url.path

        # 豁免路径
        for prefix in _BYPASS_PREFIXES:
            if path == prefix or path.startswith(prefix + "/") or path.startswith(prefix + "?"):
                return await call_next(request)

        # 读取缓存的授权状态（由 lifespan 写入 app.state）
        status = getattr(request.app.state, "license_status", None)

        # 状态未初始化（启动中）→ 放行，避免误拦截
        if status is None:
            return await call_next(request)

        # 已激活 → 放行
        if status.get("is_activated"):
            return await call_next(request)

        # 试用期未过期 → 放行
        if not status.get("is_expired"):
            return await call_next(request)

        # 试用期已过且未激活 → 拦截
        body = json.dumps(
            {
                "code": "LICENSE_EXPIRED",
                "message": "试用期已结束，请激活软件后继续使用",
                "machine_code": status.get("machine_code", ""),
            },
            ensure_ascii=False,
        ).encode("utf-8")

        return Response(
            content=body,
            status_code=402,
            media_type="application/json",
        )
