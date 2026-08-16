"""Journal entry enhancements: valence, entry_type columns

Revision ID: 007
Revises: 006
Create Date: 2026-08-15
"""

from alembic import op
import sqlalchemy as sa

revision = "007"
down_revision = "006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "journal_entries",
        sa.Column("valence", sa.String(20), nullable=True),
    )
    op.add_column(
        "journal_entries",
        sa.Column("entry_type", sa.String(30), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("journal_entries", "entry_type")
    op.drop_column("journal_entries", "valence")
