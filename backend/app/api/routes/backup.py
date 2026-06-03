"""backup 路由 — 应用内数据备份导出 / 恢复。"""

from fastapi import APIRouter
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from app.services import backup_service

router = APIRouter(prefix="/api/backup", tags=["backup"])


class RestoreRequest(BaseModel):
    filename: str


@router.get("/list")
async def backup_list():
    """列出现有备份。"""
    return {"backups": backup_service.list_backups()}


@router.post("/create")
async def backup_create():
    """立即创建一次备份。"""
    path = backup_service.create_backup(reason="manual")
    if path is None:
        return JSONResponse(status_code=500, content={"detail": "备份失败"})
    backup_service.prune_backups()
    return {"message": "备份成功", "filename": path.name}


@router.get("/download/{filename}")
async def backup_download(filename: str):
    """下载指定备份文件。"""
    path = backup_service.resolve_backup_path(filename)
    if path is None:
        return JSONResponse(status_code=404, content={"detail": "备份文件不存在"})
    return FileResponse(
        str(path),
        media_type="application/octet-stream",
        filename=filename,
    )


@router.post("/restore")
async def backup_restore(body: RestoreRequest):
    """从指定备份恢复数据库（恢复前自动备份当前库，需重启生效）。"""
    result = backup_service.restore_backup(body.filename)
    if not result["success"]:
        return JSONResponse(status_code=400, content={"detail": result["message"]})
    return {"message": result["message"]}
