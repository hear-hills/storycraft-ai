"""
license_service.py — 离线机器码授权核心逻辑

机器码：UUID(MAC) + hostname → SHA256 前 16 hex，写入 Windows 注册表持久化
激活码：HMAC-SHA256(LICENSE_SECRET_KEY, machine_id) 前 24 hex，格式 XXXXXX-XXXXXX-XXXXXX-XXXXXX
试用期：双重存储（SQLite + 注册表），冲突取更早日期，防止用户删库重置
"""

import hashlib
import hmac
import uuid
import platform
import logging
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.license import LicenseInfo

logger = logging.getLogger(__name__)

TRIAL_DAYS = 30
REG_KEY_PATH = r"Software\StoryCraft-AI"
REG_MACHINE_ID = "machine_id"
REG_TRIAL_START = "trial_start"
REG_TRIAL_SIG = "trial_start_sig"
REG_LICENSE_KEY = "license_key"
REG_ACTIVATED_AT = "activated_at"
REG_ACTIVATED_SIG = "activated_sig"

# 公开的默认密钥——仅用于开发；正式分发必须在构建时通过环境变量
# LICENSE_SECRET_KEY 覆盖，否则任何人都能用源码里的默认值伪造激活码。
_DEFAULT_INSECURE_SECRET = "SC-OFFLINE-LICENSE-2024"
_secret_warning_emitted = False


# ---------------------------------------------------------------------------
# 注册表辅助（Windows only；其他平台优雅降级）
# ---------------------------------------------------------------------------

def _reg_available() -> bool:
    try:
        import winreg  # noqa: F401
        return True
    except ImportError:
        return False


def _reg_read(value_name: str) -> Optional[str]:
    try:
        import winreg
        key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, REG_KEY_PATH, 0, winreg.KEY_READ)
        val, _ = winreg.QueryValueEx(key, value_name)
        winreg.CloseKey(key)
        return str(val)
    except Exception:
        return None


def _reg_write(values: dict[str, str]) -> None:
    try:
        import winreg
        key = winreg.CreateKey(winreg.HKEY_CURRENT_USER, REG_KEY_PATH)
        for name, val in values.items():
            winreg.SetValueEx(key, name, 0, winreg.REG_SZ, val)
        winreg.CloseKey(key)
    except Exception as e:
        logger.warning("写入注册表失败: %s", e)


# ---------------------------------------------------------------------------
# 机器码
# ---------------------------------------------------------------------------

def _compute_machine_id() -> str:
    """从 MAC + hostname 派生稳定的 16 位 hex 机器码"""
    raw = f"{uuid.getnode()}-{platform.node()}"
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


def get_machine_id() -> str:
    """获取机器码（优先读注册表，否则计算后写入注册表）"""
    cached = _reg_read(REG_MACHINE_ID)
    if cached and len(cached) == 16:
        return cached
    mid = _compute_machine_id()
    _reg_write({REG_MACHINE_ID: mid})
    return mid


def format_machine_code(machine_id: str) -> str:
    """将 16 hex 格式化为 XXXX-XXXX-XXXX-XXXX 供用户展示"""
    s = machine_id.upper()
    return f"{s[0:4]}-{s[4:8]}-{s[8:12]}-{s[12:16]}"


# ---------------------------------------------------------------------------
# 激活码
# ---------------------------------------------------------------------------

def _secret_key() -> str:
    from app.core.config import settings
    secret = settings.LICENSE_SECRET_KEY
    global _secret_warning_emitted
    if secret == _DEFAULT_INSECURE_SECRET and not _secret_warning_emitted:
        _secret_warning_emitted = True
        logger.warning(
            "LICENSE_SECRET_KEY 仍为公开默认值；正式发布前必须在构建时通过环境变量"
            " LICENSE_SECRET_KEY 设置独有密钥，否则激活码可被任意伪造。"
        )
    return secret


def generate_license_key(machine_id: str) -> str:
    """生成与机器码绑定的激活码（XXXXXX-XXXXXX-XXXXXX-XXXXXX）"""
    digest = hmac.new(
        _secret_key().encode(),
        machine_id.lower().encode(),
        hashlib.sha256,
    ).hexdigest()[:24].upper()
    return f"{digest[0:6]}-{digest[6:12]}-{digest[12:18]}-{digest[18:24]}"


def verify_license_key(machine_id: str, key: str) -> bool:
    """校验激活码（使用恒定时间比较防时序攻击）"""
    expected = generate_license_key(machine_id)
    # 统一格式：去掉横线，大写
    return hmac.compare_digest(
        expected.replace("-", "").upper(),
        key.replace("-", "").upper(),
    )


# ---------------------------------------------------------------------------
# 注册表试用期存储
# ---------------------------------------------------------------------------

def _make_trial_sig(ts_iso: str) -> str:
    return hmac.new(
        _secret_key().encode(),
        ts_iso.encode(),
        hashlib.sha256,
    ).hexdigest()


def _read_registry_trial_start() -> Optional[datetime]:
    ts_str = _reg_read(REG_TRIAL_START)
    sig = _reg_read(REG_TRIAL_SIG)
    if not ts_str or not sig:
        return None
    expected_sig = _make_trial_sig(ts_str)
    if not hmac.compare_digest(sig, expected_sig):
        logger.warning("注册表试用期签名验证失败，可能被篡改")
        return None
    try:
        return datetime.fromisoformat(ts_str)
    except ValueError:
        return None


def _write_registry_trial_start(dt: datetime) -> None:
    ts_str = dt.isoformat()
    sig = _make_trial_sig(ts_str)
    _reg_write({REG_TRIAL_START: ts_str, REG_TRIAL_SIG: sig})


# ---------------------------------------------------------------------------
# 注册表激活持久化（DB↔注册表一致性，防删库丢激活 / 防篡改伪造）
# ---------------------------------------------------------------------------

def _make_activation_sig(machine_id: str, key: str, activated_iso: str) -> str:
    payload = f"{machine_id.lower()}|{key.upper()}|{activated_iso}"
    return hmac.new(
        _secret_key().encode(),
        payload.encode(),
        hashlib.sha256,
    ).hexdigest()


def _write_registry_activation(machine_id: str, key: str, activated_at: datetime) -> None:
    activated_iso = activated_at.isoformat()
    sig = _make_activation_sig(machine_id, key, activated_iso)
    _reg_write({
        REG_LICENSE_KEY: key.upper(),
        REG_ACTIVATED_AT: activated_iso,
        REG_ACTIVATED_SIG: sig,
    })


def _read_registry_activation(machine_id: str) -> Optional[tuple[str, datetime]]:
    """读取并校验注册表中的激活记录。

    通过签名 + 激活码与本机机器码绑定双重校验，确保：
    - 注册表被篡改（伪造激活）→ 签名失败，拒绝。
    - 激活记录从其他机器拷贝过来 → 激活码无法通过 verify_license_key，拒绝。
    """
    key = _reg_read(REG_LICENSE_KEY)
    activated_iso = _reg_read(REG_ACTIVATED_AT)
    sig = _reg_read(REG_ACTIVATED_SIG)
    if not key or not activated_iso or not sig:
        return None
    expected_sig = _make_activation_sig(machine_id, key, activated_iso)
    if not hmac.compare_digest(sig, expected_sig):
        logger.warning("注册表激活签名验证失败，可能被篡改")
        return None
    if not verify_license_key(machine_id, key):
        logger.warning("注册表激活码与本机机器码不匹配，忽略")
        return None
    try:
        return key.upper(), datetime.fromisoformat(activated_iso)
    except ValueError:
        return None


# ---------------------------------------------------------------------------
# 状态计算
# ---------------------------------------------------------------------------

def _compute_status(machine_id: str, record: LicenseInfo) -> dict:
    is_activated = record.activated_at is not None
    if is_activated:
        return {
            "machine_code": format_machine_code(machine_id),
            "is_activated": True,
            "trial_days_left": None,
            "is_expired": False,
        }

    now = datetime.utcnow()
    delta = now - record.first_launch_at
    days_used = delta.days
    trial_days_left = max(0, TRIAL_DAYS - days_used)
    is_expired = trial_days_left == 0

    return {
        "machine_code": format_machine_code(machine_id),
        "is_activated": False,
        "trial_days_left": trial_days_left,
        "is_expired": is_expired,
    }


# ---------------------------------------------------------------------------
# 主入口
# ---------------------------------------------------------------------------

async def init_license(db: AsyncSession) -> dict:
    """
    应用启动时调用：初始化或恢复授权状态，返回 status dict 供缓存到 app.state。
    双重存储防篡改：取 DB 与注册表中的更早日期。
    """
    machine_id = get_machine_id()

    result = await db.execute(select(LicenseInfo).limit(1))
    record: Optional[LicenseInfo] = result.scalar_one_or_none()

    now = datetime.utcnow()

    if record is None:
        # 首次启动
        record = LicenseInfo(
            id=1,
            machine_id=machine_id,
            first_launch_at=now,
            updated_at=now,
        )
        db.add(record)
        await db.commit()
        await db.refresh(record)
        _write_registry_trial_start(now)
        logger.info("首次启动，试用期开始：%s", now.isoformat())
    else:
        # 已有记录：与注册表对比取更早日期（防删库重置）
        reg_start = _read_registry_trial_start()
        effective_start = record.first_launch_at

        if reg_start and reg_start < effective_start:
            logger.warning(
                "检测到注册表试用起始日期(%s)早于数据库(%s)，使用注册表日期",
                reg_start.isoformat(), effective_start.isoformat()
            )
            effective_start = reg_start
            record.first_launch_at = effective_start
            record.updated_at = now
            await db.commit()

        # 同步注册表（确保注册表始终持有正确签名）
        _write_registry_trial_start(effective_start)

        # 更新 DB 中的 machine_id（若机器重装后硬件变化）
        if record.machine_id != machine_id:
            record.machine_id = machine_id
            record.updated_at = now
            await db.commit()

    # 激活状态 DB↔注册表 一致性校正
    reg_activation = _read_registry_activation(machine_id)
    if record.activated_at is None and reg_activation is not None:
        # DB 丢失激活（如用户删库重置），但注册表持有有效签名激活记录 → 恢复
        reg_key, reg_activated_at = reg_activation
        record.activated_at = reg_activated_at
        record.license_key = reg_key
        record.updated_at = now
        await db.commit()
        logger.info("从注册表恢复激活状态，机器码：%s", format_machine_code(machine_id))
    elif record.activated_at is not None and reg_activation is None and record.license_key:
        # DB 有激活但注册表缺失（如旧版升级）→ 回写注册表
        _write_registry_activation(machine_id, record.license_key, record.activated_at)

    return _compute_status(machine_id, record)


async def get_license_status(db: AsyncSession) -> dict:
    """获取当前授权状态（不走缓存，直接查 DB）"""
    machine_id = get_machine_id()
    result = await db.execute(select(LicenseInfo).limit(1))
    record: Optional[LicenseInfo] = result.scalar_one_or_none()
    if record is None:
        return await init_license(db)
    return _compute_status(machine_id, record)


async def activate_license(db: AsyncSession, key: str) -> dict:
    """
    激活授权。
    返回 {'success': bool, 'message': str, 'status': dict}
    """
    machine_id = get_machine_id()

    if not verify_license_key(machine_id, key):
        return {"success": False, "message": "激活码无效，请检查后重试"}

    result = await db.execute(select(LicenseInfo).limit(1))
    record: Optional[LicenseInfo] = result.scalar_one_or_none()

    now = datetime.utcnow()
    if record is None:
        record = LicenseInfo(
            id=1,
            machine_id=machine_id,
            first_launch_at=now,
            activated_at=now,
            license_key=key.upper(),
            updated_at=now,
        )
        db.add(record)
    else:
        record.activated_at = now
        record.license_key = key.upper()
        record.updated_at = now

    await db.commit()
    await db.refresh(record)

    # 同步激活记录到注册表（防删库丢激活）
    _write_registry_activation(machine_id, record.license_key, record.activated_at)

    status = _compute_status(machine_id, record)
    logger.info("授权激活成功，机器码：%s", format_machine_code(machine_id))
    return {"success": True, "message": "激活成功！感谢您的支持。", "status": status}
