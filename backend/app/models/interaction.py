import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class InteractionState(str, enum.Enum):
    viewed = "viewed"
    saved = "saved"
    tried = "tried"
    helpful = "helpful"
    dismissed = "dismissed"


class ResourceInteraction(Base):
    __tablename__ = "resource_interactions"
    __table_args__ = (
        UniqueConstraint("child_id", "resource_id", name="uq_interaction_child_resource"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    child_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("children.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    resource_id: Mapped[str] = mapped_column(String(20), nullable=False)
    snapshot_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("recommendation_snapshots.id", ondelete="SET NULL"),
        nullable=True,
    )
    state: Mapped[InteractionState] = mapped_column(
        Enum(InteractionState, name="interaction_state"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    child: Mapped["Child"] = relationship("Child")
