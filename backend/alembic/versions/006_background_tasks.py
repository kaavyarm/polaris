"""Background tasks table for Celery job tracking

Revision ID: 006
Revises: 005
Create Date: 2026-08-12
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision: str = "006"
down_revision: Union[str, None] = "005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "background_tasks",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("task_name", sa.String(100), nullable=False),
        sa.Column("status", sa.Enum("pending", "started", "success", "failure", "retry", name="task_status"), nullable=False, server_default="pending"),
        sa.Column("payload", JSONB, nullable=False, server_default="{}"),
        sa.Column("result", JSONB, nullable=True),
        sa.Column("error", sa.Text, nullable=True),
        sa.Column("assessment_id", UUID(as_uuid=True), sa.ForeignKey("assessments.id", ondelete="SET NULL"), nullable=True),
        sa.Column("child_id", UUID(as_uuid=True), sa.ForeignKey("children.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_background_tasks_assessment_id", "background_tasks", ["assessment_id"])
    op.create_index("ix_background_tasks_child_id", "background_tasks", ["child_id"])
    op.create_index("ix_background_tasks_status", "background_tasks", ["status"])


def downgrade() -> None:
    op.drop_index("ix_background_tasks_status", "background_tasks")
    op.drop_index("ix_background_tasks_child_id", "background_tasks")
    op.drop_index("ix_background_tasks_assessment_id", "background_tasks")
    op.drop_table("background_tasks")
    op.execute("DROP TYPE task_status")
