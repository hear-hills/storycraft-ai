"""
backup_service.py — 本地 SQLite 数据库自动备份

为单机售卖的桌面软件提供数据安全保障：
- 启动时自动备份一次
- 后台按固定间隔定时备份
- 仅保留最近 N 份，自动清理旧备份
- 提供应用内导出（列出 / 下载）与恢复能力

备份使用 SQLite 在线备份 API（sqlite3.Connection.backup），
即使数据库正在被使用也能得到一致快照。
"""

from __future__ import annotations

import asyncio
import logging
import shutil
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse, unquote

from app.core.config import settings

logger = logging.getLogger(__name__)

BACKUP_DIR_NAME = "backups"
BACKUP_PREFIX = "storycraft_"
BACKUP_SUFFIX = ".db"
DEFAULT_KEEP = 10
# 定时备份间隔（秒）：默认 24 小时
DEFAULT_INTERVAL_SECONDS = 24 * 60 * 60


def _sqlite_path() -> Optional[Path]:
    """从 DATABASE_URL 解析出 SQLite 文件的本地路径；非 sqlite 返回 None。"""
    url = settings.DATABASE_URL
    if not url.startswith("sqlite"):
        return None
    # 形如 sqlite+aiosqlite:///C:/path/to.db 或 sqlite:////abs/path.db
    _, _, path_part = url.partition(":///")
    if not path_part:
        return None
    path_part = unquote(path_part)
    return Path(path_part)


def _backup_dir() -> Path:
    db_path = _sqlite_path()
    base = db_path.parent if db_path else Path.home() / "StoryCraftAI"
    d = base / BACKUP_DIR_NAME
    d.mkdir(parents=True, exist_ok=True)
    return d


def create_backup(reason: str = "manual") -> Optional[Path]:
    """创建一次数据库备份，返回备份文件路径；失败返回 None。"""
    db_path = _sqlite_path()
    if db_path is None:
        logger.info("非 SQLite 数据库，跳过文件级备份")
        return None
    if not db_path.exists():
        logger.warning("数据库文件不存在，跳过备份：%s", db_path)
        return None

    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_reason = "".join(c for c in reason if c.isalnum() or c in "-_") or "manual"
    dest = _backup_dir() / f"{BACKUP_PREFIX}{ts}_{safe_reason}{BACKUP_SUFFIX}"

    try:
        src = sqlite3.connect(str(db_path))
        try:
            dst = sqlite3.connect(str(dest))
            try:
                src.backup(dst)
            finally:
                dst.close()
        finally:
            src.close()
    except Exception as e:  # noqa: BLE001 - 备份失败不应影响主流程
        logger.error("数据库备份失败：%s", e)
        # 清理可能产生的不完整文件
        try:
            if dest.exists():
                dest.unlink()
        except OSError:
            pass
        return None

    logger.info("数据库已备份：%s", dest.name)
    return dest


def list_backups() -> list[dict]:
    """列出现有备份（按时间倒序）。"""
    d = _backup_dir()
    items: list[dict] = []
    for f in d.glob(f"{BACKUP_PREFIX}*{BACKUP_SUFFIX}"):
        try:
            stat = f.stat()
        except OSError:
            continue
        items.append(
            {
                "filename": f.name,
                "size_bytes": stat.st_size,
                "created_at": datetime.fromtimestamp(stat.st_mtime).isoformat(),
            }
        )
    items.sort(key=lambda x: x["created_at"], reverse=True)
    return items


def prune_backups(keep: int = DEFAULT_KEEP) -> int:
    """仅保留最近 keep 份备份，删除其余。返回删除数量。"""
    if keep < 1:
        keep = 1
    d = _backup_dir()
    files = sorted(
        d.glob(f"{BACKUP_PREFIX}*{BACKUP_SUFFIX}"),
        key=lambda f: f.stat().st_mtime if f.exists() else 0,
        reverse=True,
    )
    removed = 0
    for f in files[keep:]:
        try:
            f.unlink()
            removed += 1
        except OSError as e:
            logger.warning("删除旧备份失败 %s：%s", f.name, e)
    if removed:
        logger.info("已清理 %d 份旧备份（保留 %d 份）", removed, keep)
    return removed


def resolve_backup_path(filename: str) -> Optional[Path]:
    """将用户提供的备份文件名安全地解析为绝对路径，防止路径穿越。"""
    # 仅接受纯文件名，拒绝任何路径分隔符
    if "/" in filename or "\\" in filename or ".." in filename:
        return None
    if not (filename.startswith(BACKUP_PREFIX) and filename.endswith(BACKUP_SUFFIX)):
        return None
    candidate = (_backup_dir() / filename).resolve()
    if candidate.parent != _backup_dir().resolve():
        return None
    if not candidate.exists():
        return None
    return candidate


def restore_backup(filename: str) -> dict:
    """从指定备份恢复数据库。

    恢复前先对当前数据库做一次 pre-restore 备份，避免误操作不可逆。
    返回 {'success': bool, 'message': str}。
    """
    src = resolve_backup_path(filename)
    if src is None:
        return {"success": False, "message": "备份文件不存在或文件名非法"}

    db_path = _sqlite_path()
    if db_path is None:
        return {"success": False, "message": "当前数据库非 SQLite，无法文件级恢复"}

    # 恢复前先备份当前数据库
    create_backup(reason="prerestore")

    try:
        shutil.copy2(str(src), str(db_path))
    except Exception as e:  # noqa: BLE001
        logger.error("恢复数据库失败：%s", e)
        return {"success": False, "message": f"恢复失败：{e}"}

    logger.info("已从备份恢复数据库：%s（需重启应用生效）", filename)
    return {
        "success": True,
        "message": "恢复成功，请重启应用以加载恢复后的数据。",
    }


def startup_backup(keep: int = DEFAULT_KEEP) -> None:
    """应用启动时调用：备份一次并清理旧备份。"""
    create_backup(reason="startup")
    prune_backups(keep=keep)


async def scheduled_backup_loop(
    interval_seconds: int = DEFAULT_INTERVAL_SECONDS,
    keep: int = DEFAULT_KEEP,
) -> None:
    """后台定时备份循环，由 lifespan 作为 task 启动。"""
    while True:
        try:
            await asyncio.sleep(interval_seconds)
            await asyncio.to_thread(create_backup, "scheduled")
            await asyncio.to_thread(prune_backups, keep)
        except asyncio.CancelledError:
            break
        except Exception as e:  # noqa: BLE001 - 定时任务不应崩溃
            logger.error("定时备份出错：%s", e)
