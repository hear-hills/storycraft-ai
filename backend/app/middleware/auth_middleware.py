# backend/app/middleware/auth_middleware.py

from fastapi import Request, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp, Message, Scope, Receive, Send
from app.services.auth_service import AuthService
from app.core.database import AsyncSessionLocal
from app.models.user import User
from sqlalchemy import select
import time
import logging

logger = logging.getLogger(__name__)

class AuthMiddleware(BaseHTTPMiddleware):
    """认证中间件 — 跳过 WebSocket 连接"""
    
    def __init__(self, app, exclude_paths: list = None):
        super().__init__(app)
        self.exclude_paths = exclude_paths or [
            "/api/auth/login",
            "/api/auth/desktop-login",
            "/api/auth/register",
            "/api/auth/refresh",
            "/api/auth/forgot-password",
            "/api/auth/reset-password",
            "/api/ws",
            "/api/health",
            "/docs",
            "/openapi.json",
        ]
    
    async def dispatch(self, request: Request, call_next):
        # **关键**: 对 WebSocket 升级请求，直接转发，不经过任何中间件处理
        if request.scope["type"] == "websocket":
            return await call_next(request)
            
        # WebSocket 连接不需要中间件处理
        if request.url.path.startswith("/api/ws"):
            return await call_next(request)
            
        # 检查是否排除认证
        for path in self.exclude_paths:
            if request.url.path.startswith(path):
                return await call_next(request)
        
        # 获取令牌
        auth_header = request.headers.get("Authorization")
        if not auth_header or not auth_header.startswith("Bearer "):
            return await call_next(request)
        
        token = auth_header.replace("Bearer ", "")
        
        try:
            auth_service = AuthService()
            payload = auth_service.decode_token(token, "access")
            
            # 将用户信息添加到请求状态
            request.state.user_id = payload.get("sub")
            request.state.user_role = payload.get("role")
            request.state.token_jti = payload.get("jti")
            
        except Exception as e:
            # 不阻断请求，让具体的路由处理认证
            pass
        
        # 记录请求
        start_time = time.time()
        response = await call_next(request)
        process_time = time.time() - start_time
        
        response.headers["X-Process-Time"] = str(process_time)
        
        return response

class RateLimitMiddleware(BaseHTTPMiddleware):
    """速率限制中间件"""
    
    def __init__(self, app, redis_client=None, max_requests: int = 100, window_seconds: int = 60):
        super().__init__(app)
        self.redis = redis_client
        self.max_requests = max_requests
        self.window_seconds = window_seconds
    
    async def dispatch(self, request: Request, call_next):
        if not self.redis:
            return await call_next(request)
        
        # 获取客户端标识
        client_id = request.state.user_id if hasattr(request.state, 'user_id') else request.client.host
        key = f"rate_limit:{client_id}"
        
        # 检查限制
        current = await self.redis.get(key)
        if current and int(current) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="请求过于频繁，请稍后重试"
            )
        
        # 增加计数
        pipe = self.redis.pipeline()
        pipe.incr(key)
        pipe.expire(key, self.window_seconds)
        await pipe.execute()
        
        return await call_next(request)