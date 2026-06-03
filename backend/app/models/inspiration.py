# backend/app/models/inspiration.py

import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text, JSON, ForeignKey, Integer
from app.core.database import Base


class InspirationChatMessage(Base):
    __tablename__ = "inspiration_chat_messages"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    message_id = Column(String(128), nullable=True)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    sequence = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class InspirationCardRecord(Base):
    __tablename__ = "inspiration_cards"

    id = Column(String(128), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255), nullable=False)
    hook = Column(Text, nullable=True)
    core_conflict = Column(Text, nullable=True)
    genre_tags = Column(JSON, default=list)
    novelty_score = Column(Integer, default=75)
    feasibility_score = Column(Integer, default=75)
    mood = Column(String(100), default="中性")
    category = Column(String(50), default="hook")
    raw_payload = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class InspirationSyncTask(Base):
    __tablename__ = "inspiration_sync_tasks"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    source_message = Column(Text, nullable=False)
    requested_card_count = Column(Integer, default=5)
    status = Column(String(20), default="running")  # running/success/partial/failed
    synced_world_settings = Column(Integer, default=0)
    synced_characters = Column(Integer, default=0)
    synced_plot_outline = Column(Integer, default=0)
    failure_details = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
