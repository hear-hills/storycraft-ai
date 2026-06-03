from datetime import datetime
from sqlalchemy import Column, String, DateTime, Integer
from app.core.database import Base


class LicenseInfo(Base):
    """机器授权信息表（全局唯一一行）"""
    __tablename__ = "license_info"

    id = Column(Integer, primary_key=True, default=1)
    machine_id = Column(String(64), nullable=False)
    first_launch_at = Column(DateTime, nullable=False)
    activated_at = Column(DateTime, nullable=True)
    license_key = Column(String(128), nullable=True)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
