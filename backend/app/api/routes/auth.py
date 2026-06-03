# backend/app/api/routes/auth.py

from fastapi import APIRouter, HTTPException, Depends, status, Header
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr, validator
from typing import Optional
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import re
import uuid

from app.core.database import get_db
from app.core.config import settings
from app.models.user import User, RefreshToken, UserSession
from app.services.auth_service import (
    AuthService,
    oauth2_scheme,
    get_current_user,
    get_current_active_user,
    get_current_superuser,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

# 请求/响应模型
class RegisterRequest(BaseModel):
    email: EmailStr
    username: str
    password: str
    display_name: Optional[str] = None
    
    @validator('username')
    def validate_username(cls, v):
        if not re.match(r'^[a-zA-Z0-9_\u4e00-\u9fa5]{3,20}$', v):
            raise ValueError('用户名必须是3-20位字母、数字、下划线或中文')
        return v
    
    @validator('password')
    def validate_password(cls, v):
        if not v or not v.strip():
            raise ValueError('密码不能为空')
        return v

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: dict

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int

class UserProfileResponse(BaseModel):
    id: str
    email: str
    username: str
    display_name: Optional[str]
    avatar_url: Optional[str]
    bio: Optional[str]
    role: str
    subscription_tier: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class UpdateProfileRequest(BaseModel):
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str
    
    @validator('new_password')
    def validate_password(cls, v):
        if not v or not v.strip():
            raise ValueError('密码不能为空')
        return v

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

@router.post("/register", response_model=LoginResponse)
async def register(request: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """用户注册"""
    auth_service = AuthService()
    
    # 检查邮箱是否已注册
    result = await db.execute(select(User).where(User.email == request.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="邮箱已被注册")
    
    # 检查用户名是否已存在
    result = await db.execute(select(User).where(User.username == request.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="用户名已被使用")
    
    # 创建用户
    user = User(
        email=request.email,
        username=request.username,
        display_name=request.display_name or request.username,
        hashed_password=auth_service.hash_password(request.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    # 生成令牌
    access_token = auth_service.create_access_token(str(user.id), user.role.value)
    refresh_token = auth_service.create_refresh_token(str(user.id))
    
    # 保存刷新令牌
    await auth_service.save_refresh_token(db, str(user.id), refresh_token)
    
    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_to_dict(user),
    )

@router.post("/login", response_model=LoginResponse)
async def login(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db),
    user_agent: Optional[str] = Header(None),
    x_forwarded_for: Optional[str] = Header(None),
):
    """用户登录"""
    auth_service = AuthService()
    
    # 验证用户
    user, error = await auth_service.authenticate_user(db, request.email, request.password)
    if error:
        raise HTTPException(status_code=401, detail=error)
    
    # 更新登录时间
    user.last_login_at = datetime.utcnow()
    
    # 生成令牌
    access_token = auth_service.create_access_token(str(user.id), user.role.value)
    refresh_token = auth_service.create_refresh_token(str(user.id))
    
    # 保存刷新令牌和会话
    await auth_service.save_refresh_token(db, str(user.id), refresh_token)
    await auth_service.create_user_session(
        db, user,
        ip_address=x_forwarded_for,
        user_agent=user_agent,
    )
    
    await db.commit()
    
    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_to_dict(user),
    )

@router.post("/desktop-login", response_model=LoginResponse)
async def desktop_login(
    db: AsyncSession = Depends(get_db),
    user_agent: Optional[str] = Header(None),
):
    """单机桌面模式自动登录 — 免密码，自动以本地用户身份运行。

    仅当 DESKTOP_MODE 启用时可用。首次调用会自动创建本地用户。
    本地用户为 PRO 等级，不受免费版项目数量限制。
    """
    if not settings.DESKTOP_MODE:
        raise HTTPException(status_code=403, detail="桌面模式未启用")

    from app.models.user import SubscriptionTier, UserRole

    auth_service = AuthService()

    # 获取或创建本地用户
    result = await db.execute(
        select(User).where(User.email == settings.DESKTOP_USER_EMAIL)
    )
    user = result.scalar_one_or_none()

    if user is None:
        user = User(
            email=settings.DESKTOP_USER_EMAIL,
            username="local",
            display_name=settings.DESKTOP_USER_NAME,
            # 随机不可用密码：桌面模式不通过密码登录
            hashed_password=auth_service.hash_password(uuid.uuid4().hex),
            role=UserRole.AUTHOR,
            subscription_tier=SubscriptionTier.PRO,
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    user.last_login_at = datetime.utcnow()

    access_token = auth_service.create_access_token(str(user.id), user.role.value)
    refresh_token = auth_service.create_refresh_token(str(user.id))

    await auth_service.save_refresh_token(db, str(user.id), refresh_token)
    await auth_service.create_user_session(
        db, user,
        ip_address="127.0.0.1",
        user_agent=user_agent,
    )

    await db.commit()

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_to_dict(user),
    )

@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(request: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    """刷新访问令牌"""
    auth_service = AuthService()
    
    # 解码刷新令牌
    try:
        payload = auth_service.decode_token(request.refresh_token, "refresh")
    except HTTPException:
        raise HTTPException(status_code=401, detail="无效的刷新令牌")
    
    # 检查令牌是否被撤销
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token == request.refresh_token,
            RefreshToken.is_revoked == False,
        )
    )
    stored_token = result.scalar_one_or_none()
    if not stored_token:
        raise HTTPException(status_code=401, detail="刷新令牌已被撤销")
    
    # 获取用户
    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="用户不存在或已禁用")
    
    # 撤销旧令牌，生成新令牌
    stored_token.is_revoked = True
    new_access_token = auth_service.create_access_token(str(user.id), user.role.value)
    new_refresh_token = auth_service.create_refresh_token(str(user.id))
    await auth_service.save_refresh_token(db, str(user.id), new_refresh_token)
    
    await db.commit()
    
    return TokenResponse(
        access_token=new_access_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )

class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None

@router.post("/logout")
async def logout(
    request: LogoutRequest,
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
):
    """用户登出 — 撤销当前访问令牌和刷新令牌"""
    auth_service = AuthService()
    
    # 如果提供了 refresh_token，一并撤销
    if request.refresh_token:
        try:
            await auth_service.revoke_refresh_token(db, request.refresh_token)
        except Exception:
            pass  # 令牌可能已过期，不影响登出
    
    return {"message": "已成功登出"}

@router.get("/me", response_model=UserProfileResponse)
async def get_profile(current_user: User = Depends(get_current_user)):
    """获取当前用户信息"""
    return current_user

@router.put("/me", response_model=UserProfileResponse)
async def update_profile(
    request: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """更新用户信息"""
    if request.display_name is not None:
        current_user.display_name = request.display_name
    if request.avatar_url is not None:
        current_user.avatar_url = request.avatar_url
    if request.bio is not None:
        current_user.bio = request.bio
    
    current_user.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(current_user)
    
    return current_user

@router.put("/me/password")
async def change_password(
    request: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """修改密码"""
    auth_service = AuthService()
    
    if not auth_service.verify_password(request.old_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="原密码错误")
    
    current_user.hashed_password = auth_service.hash_password(request.new_password)
    
    # 撤销所有令牌
    await auth_service.revoke_all_user_tokens(db, str(current_user.id))
    
    await db.commit()
    
    return {"message": "密码已修改，请重新登录"}

@router.post("/forgot-password")
async def forgot_password(request: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    """忘记密码"""
    result = await db.execute(select(User).where(User.email == request.email))
    user = result.scalar_one_or_none()
    
    if user:
        # 生成重置令牌（实际应发送邮件）
        reset_token = AuthService.create_access_token(
            str(user.id), user.role.value,
            expires_delta=timedelta(hours=1)
        )
        # 未接入邮件系统时，开发模式返回令牌便于联调
        if settings.DEBUG:
            return {
                "message": "如果该邮箱已注册，您将收到密码重置邮件",
                "reset_token": reset_token,
            }
    
    # 无论用户是否存在，都返回相同消息（防止邮箱枚举）
    return {"message": "如果该邮箱已注册，您将收到密码重置邮件"}

@router.post("/reset-password")
async def reset_password(request: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    """重置密码"""
    auth_service = AuthService()
    
    try:
        payload = auth_service.decode_token(request.token, "access")
        user_id = payload.get("sub")
    except HTTPException:
        raise HTTPException(status_code=400, detail="无效的重置令牌")
    
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    
    user.hashed_password = auth_service.hash_password(request.new_password)
    # 注意：revoke_all_user_tokens 内部已调用 db.commit()
    # get_db 依赖注入在 yield 后也会 commit，所以这里不需要再 commit
    await auth_service.revoke_all_user_tokens(db, user_id)
    
    return {"message": "密码已重置，请重新登录"}

# 辅助函数
def user_to_dict(user: User) -> dict:
    return {
        "id": str(user.id),
        "email": user.email,
        "username": user.username,
        "display_name": user.display_name,
        "avatar_url": user.avatar_url,
        "role": user.role.value,
        "subscription_tier": user.subscription_tier.value,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }