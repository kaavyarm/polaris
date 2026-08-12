"""Resource interactions table

Revision ID: 003
Revises: 002
Create Date: 2026-08-12
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = "003"
down_revision: Union[str, None] = "002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "resource_interactions",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("child_id", UUID(as_uuid=True), sa.ForeignKey("children.id", ondelete="CASCADE"), nullable=False),
        sa.Column("resource_id", sa.String(20), nullable=False),
        sa.Column("snapshot_id", UUID(as_uuid=True), sa.ForeignKey("recommendation_snapshots.id", ondelete="SET NULL"), nullable=True),
        sa.Column("state", sa.Enum("viewed", "saved", "tried", "helpful", "dismissed", name="interaction_state"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("child_id", "resource_id", name="uq_interaction_child_resource"),
    )
    op.create_index("ix_resource_interactions_child_id", "resource_interactions", ["child_id"])


def downgrade() -> None:
    op.drop_index("ix_resource_interactions_child_id", "resource_interactions")
    op.drop_table("resource_interactions")
    op.execute("DROP TYPE interaction_state")
