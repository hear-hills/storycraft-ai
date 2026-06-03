# backend/app/models/content.py

import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, JSON, ForeignKey, Integer, Float
from sqlalchemy.orm import relationship
from app.core.database import Base

class Chapter(Base):
    """章节模型"""
    __tablename__ = "chapters"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    
    title = Column(String(200), nullable=False)
    chapter_number = Column(Integer, nullable=False)
    volume_number = Column(Integer, default=1)
    
    content = Column(Text, default="")
    summary = Column(Text)
    notes = Column(Text)
    
    word_count = Column(Integer, default=0)
    status = Column(String(50), default="draft")  # draft/writing/revision/completed
    
    # AI分析数据
    analysis = Column(JSON, default=dict)
    
    # 排序
    sort_order = Column(Integer, default=0)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    project = relationship("Project", back_populates="chapters")
    revisions = relationship("ChapterRevision", back_populates="chapter", cascade="all, delete-orphan")

class ChapterRevision(Base):
    """章节修订历史"""
    __tablename__ = "chapter_revisions"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    chapter_id = Column(String(36), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False)
    
    content = Column(Text)
    word_count = Column(Integer)
    revision_number = Column(Integer)
    change_summary = Column(Text)
    
    created_by = Column(String(36), ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    
    chapter = relationship("Chapter", back_populates="revisions")

class Character(Base):
    """人物模型"""
    __tablename__ = "characters"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    
    name = Column(String(100), nullable=False)
    aliases = Column(JSON, default=list)
    role = Column(String(50))  # protagonist/antagonist/supporting/minor
    
    # 详细设定
    profile = Column(JSON, default=dict)
    
    # 弧光追踪
    arc = Column(JSON, default=dict)
    
    # 关系网络
    relationships = Column(JSON, default=list)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    project = relationship("Project", back_populates="characters")

class WorldSetting(Base):
    """世界设定模型"""
    __tablename__ = "world_settings"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    
    name = Column(String(100), nullable=False)
    category = Column(String(50))  # geography/history/culture/magic/technology/faction
    
    content = Column(JSON, default=dict)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    project = relationship("Project", back_populates="world_settings")
