import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, SmallInteger, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

DOMAIN_TAGS = [
    "Communication",
    "Social Interaction",
    "Repetitive Behaviors",
    "Sensory Processing",
    "Emotional Regulation",
    "Daily Function",
    "Other",
]

ENTRY_TYPES = ["observation", "therapy_session", "milestone", "behavior"]
VALENCES = ["positive", "negative", "neutral"]


class JournalEntry(Base):
    __tablename__ = "journal_entries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    child_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("children.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    domain_tag: Mapped[str] = mapped_column(String(50), nullable=False)
    intensity: Mapped[int] = mapped_column(SmallInteger, nullable=False)  # 1–5
    valence: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )  # positive | negative | neutral
    entry_type: Mapped[str | None] = mapped_column(
        String(30), nullable=True
    )  # observation | therapy_session | milestone | behavior
    free_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    structured_fields: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    child: Mapped["Child"] = relationship("Child")


class DetectedPattern(Base):
    __tablename__ = "detected_patterns"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    child_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("children.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    domain_tag: Mapped[str] = mapped_column(String(50), nullable=False)
    entry_count: Mapped[int] = mapped_column(Integer, nullable=False)
    avg_intensity: Mapped[float] = mapped_column(Float, nullable=False)
    window_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    window_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    child: Mapped["Child"] = relationship("Child")
