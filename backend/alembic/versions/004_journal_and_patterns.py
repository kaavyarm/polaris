"""Journal entries and detected patterns tables

Revision ID: 004
Revises: 003
Create Date: 2026-08-12
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision: str = "004"
down_revision: Union[str, None] = "003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "journal_entries",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("child_id", UUID(as_uuid=True), sa.ForeignKey("children.id", ondelete="CASCADE"), nullable=False),
        sa.Column("domain_tag", sa.String(50), nullable=False),
        sa.Column("intensity", sa.SmallInteger, nullable=False),
        sa.Column("free_text", sa.Text, nullable=True),
        sa.Column("structured_fields", JSONB, nullable=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_journal_entries_child_id", "journal_entries", ["child_id"])
    op.create_index("ix_journal_entries_occurred_at", "journal_entries", ["child_id", "occurred_at"])

    op.create_table(
        "detected_patterns",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("child_id", UUID(as_uuid=True), sa.ForeignKey("children.id", ondelete="CASCADE"), nullable=False),
        sa.Column("domain_tag", sa.String(50), nullable=False),
        sa.Column("entry_count", sa.Integer, nullable=False),
        sa.Column("avg_intensity", sa.Float, nullable=False),
        sa.Column("window_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("window_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("detected_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("child_id", "domain_tag", name="uq_pattern_child_domain"),
    )
    op.create_index("ix_detected_patterns_child_id", "detected_patterns", ["child_id"])


def downgrade() -> None:
    op.drop_index("ix_detected_patterns_child_id", "detected_patterns")
    op.drop_table("detected_patterns")
    op.drop_index("ix_journal_entries_occurred_at", "journal_entries")
    op.drop_index("ix_journal_entries_child_id", "journal_entries")
    op.drop_table("journal_entries")
