from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.services.license_service import get_license_status, activate_license

router = APIRouter(prefix="/api/license", tags=["license"])


class ActivateRequest(BaseModel):
    license_key: str


@router.get("/status")
async def license_status(request: Request, db: AsyncSession = Depends(get_db)):
    """获取当前机器的授权状态"""
    status = await get_license_status(db)
    return status


@router.post("/activate")
async def license_activate(
    body: ActivateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """激活授权码"""
    result = await activate_license(db, body.license_key)
    if not result["success"]:
        return JSONResponse(
            status_code=400,
            content={"detail": result["message"]},
        )
    # 激活成功后更新 app.state 缓存，立即生效
    request.app.state.license_status = result["status"]
    return {"message": result["message"], "status": result["status"]}
