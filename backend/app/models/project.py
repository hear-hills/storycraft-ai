# backend/app/models/project.py

import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, JSON, ForeignKey, Integer, Enum, Float
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.user import UserRole
import enum

class ProjectStatus(str, enum.Enum):
    """项目状态"""
    DRAFT = "draft"
    IN_PROGRESS = "in_progress"
    REVISION = "revision"
    COMPLETED = "completed"
    PUBLISHED = "published"
    ARCHIVED = "archived"

class ProjectVisibility(str, enum.Enum):
    """项目可见性"""
    PRIVATE = "private"
    SHARED = "shared"
    PUBLIC = "public"

class Project(Base):
    """项目模型"""
    __tablename__ = "projects"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # 基本信息
    title = Column(String(200), nullable=False)
    subtitle = Column(String(500))
    description = Column(Text)
    genre = Column(String(100))
    sub_genre = Column(String(100))
    tags = Column(JSON, default=list)
    
    # 状态
    status = Column(Enum(ProjectStatus), default=ProjectStatus.DRAFT)
    visibility = Column(Enum(ProjectVisibility), default=ProjectVisibility.PRIVATE)
    current_stage = Column(String(50), default="inspiration")  # inspiration/outline/writing/revision/publication
    
    # 统计信息
    total_words = Column(Integer, default=0)
    total_chapters = Column(Integer, default=0)
    total_characters = Column(Integer, default=0)
    completion_percentage = Column(Float, default=0.0)
    
    # 封面和资源
    cover_image_url = Column(String(500))
    banner_image_url = Column(String(500))
    
    # 设置
    settings = Column(JSON, default=dict)
    
    # 导出设置
    export_settings = Column(JSON, default=dict)
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    last_written_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    
    # 软删除
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime, nullable=True)
    
    # 关系
    owner = relationship("User", back_populates="projects")
    collaborators = relationship("ProjectCollaborator", back_populates="project", cascade="all, delete-orphan")
    chapters = relationship("Chapter", back_populates="project", cascade="all, delete-orphan")
    characters = relationship("Character", back_populates="project", cascade="all, delete-orphan")
    world_settings = relationship("WorldSetting", back_populates="project", cascade="all, delete-orphan")
    writing_sessions = relationship("WritingSession", back_populates="project", cascade="all, delete-orphan")
    version_history = relationship("ProjectVersion", back_populates="project", cascade="all, delete-orphan")

class ProjectCollaborator(Base):
    """项目协作者"""
    __tablename__ = "project_collaborators"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    role = Column(Enum(UserRole), default=UserRole.EDITOR)
    permissions = Column(JSON, default=dict)
    
    joined_at = Column(DateTime, default=datetime.utcnow)
    invited_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    
    project = relationship("Project", back_populates="collaborators")
    user = relationship("User", foreign_keys=[user_id])

class ProjectVersion(Base):
    """项目版本历史"""
    __tablename__ = "project_versions"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    version_number = Column(Integer, nullable=False)
    change_description = Column(Text)
    snapshot = Column(JSON, nullable=False)  # 项目快照
    created_by = Column(String(36), ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    project = relationship("Project", back_populates="version_history")

class WritingSession(Base):
    """写作会话记录"""
    __tablename__ = "writing_sessions"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    
    start_time = Column(DateTime, default=datetime.utcnow)
    end_time = Column(DateTime, nullable=True)
    words_written = Column(Integer, default=0)
    duration_minutes = Column(Integer, default=0)
    
    project = relationship("Project", back_populates="writing_sessions")
