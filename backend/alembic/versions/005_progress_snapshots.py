"""Progress snapshots table and longitudinal views

Revision ID: 005
Revises: 004
Create Date: 2026-08-12
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision: str = "005"
down_revision: Union[str, None] = "004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "progress_snapshots",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("child_id", UUID(as_uuid=True), sa.ForeignKey("children.id", ondelete="CASCADE"), nullable=False),
        sa.Column("assessment_id", UUID(as_uuid=True), sa.ForeignKey("assessments.id", ondelete="SET NULL"), nullable=True),
        sa.Column("snapshot_date", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("domain_scores", JSONB, nullable=False, server_default="{}"),
        sa.Column("subdomain_scores", JSONB, nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_progress_snapshots_child_id", "progress_snapshots", ["child_id"])
    op.create_index("ix_progress_snapshots_date", "progress_snapshots", ["child_id", "snapshot_date"])

    # View: ordered score trajectory per child
    op.execute("""
        CREATE VIEW child_score_trajectory AS
        SELECT
            id,
            child_id,
            assessment_id,
            snapshot_date,
            domain_scores,
            subdomain_scores
        FROM progress_snapshots
        ORDER BY child_id, snapshot_date
    """)

    # View: weekly journal intensity aggregated per child and domain
    op.execute("""
        CREATE VIEW journal_weekly_intensity AS
        SELECT
            child_id,
            domain_tag,
            date_trunc('week', occurred_at AT TIME ZONE 'UTC') AS week_start,
            AVG(intensity)::FLOAT AS avg_intensity,
            COUNT(*)::INT AS entry_count
        FROM journal_entries
        GROUP BY child_id, domain_tag, date_trunc('week', occurred_at AT TIME ZONE 'UTC')
    """)


def downgrade() -> None:
    op.execute("DROP VIEW IF EXISTS journal_weekly_intensity")
    op.execute("DROP VIEW IF EXISTS child_score_trajectory")
    op.drop_index("ix_progress_snapshots_date", "progress_snapshots")
    op.drop_index("ix_progress_snapshots_child_id", "progress_snapshots")
    op.drop_table("progress_snapshots")
