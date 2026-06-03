# backend/app/seed.py
# 数据库种子脚本 — 创建 demo 用户用于开发和测试

import asyncio
import uuid
from datetime import datetime
from sqlalchemy import select
from app.core.database import AsyncSessionLocal, init_db
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


async def seed_demo_user():
    """创建 demo 用户（如果不存在）"""
    await init_db()

    db = AsyncSessionLocal()
    try:
        # 检查 demo 用户是否已存在
        result = await db.execute(
            select(User).where(User.email == "demo@storyd.com")
        )
        existing = result.scalar_one_or_none()
        auth_service = AuthService()

        if existing:
            needs_update = False

            if not auth_service.verify_password("Demo123!@#", existing.hashed_password):
                existing.hashed_password = auth_service.hash_password("Demo123!@#")
                needs_update = True

            if not existing.is_active:
                existing.is_active = True
                needs_update = True

            if not existing.is_verified:
                existing.is_verified = True
                needs_update = True

            if needs_update:
                existing.updated_at = datetime.utcnow()
                await db.commit()
                print(f"[seed] Demo 用户已存在，已刷新默认登录凭据 (id={existing.id})")
            else:
                print(f"[seed] Demo 用户已存在 (id={existing.id})")
            return

        demo_user = User(
            id=str(uuid.uuid4()),
            email="demo@storyd.com",
            username="demo",
            display_name="Demo 作者",
            hashed_password=auth_service.hash_password("Demo123!@#"),
            is_active=True,
            is_verified=True,
            role=UserRole.AUTHOR,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )

        db.add(demo_user)
        await db.commit()
        print(f"[seed] ✅ Demo 用户创建成功!")
        print(f"       邮箱: demo@storyd.com")
        print(f"       密码: Demo123!@#")
    except Exception as e:
        await db.rollback()
        print(f"[seed] ❌ 创建失败: {e}")
        raise
    finally:
        await db.close()


if __name__ == "__main__":
    asyncio.run(seed_demo_user())
