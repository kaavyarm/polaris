"""
Migration smoke tests — verify alembic migrations are consistent.

These tests skip unless INTEGRATION_TESTS=1 is set. They assume the DB
already has migrations applied (done by CI as a separate step).
"""

import asyncio
import os

import pytest

INTEGRATION_TESTS = os.getenv("INTEGRATION_TESTS", "0") == "1"
skip = pytest.mark.skipif(not INTEGRATION_TESTS, reason="Set INTEGRATION_TESTS=1 to run")

EXPECTED_HEAD = "006"
EXPECTED_TABLES = [
    "users",
    "magic_link_tokens",
    "refresh_tokens",
    "children",
    "assessments",
    "assessment_responses",
    "domain_scores",
    "subdomain_scores",
    "recommendation_snapshots",
    "resource_interactions",
    "journal_entries",
    "detected_patterns",
    "progress_snapshots",
    "background_tasks",
]


async def _get_current_revision() -> str | None:
    from sqlalchemy import text

    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(text("SELECT version_num FROM alembic_version LIMIT 1"))
            row = result.fetchone()
            return row[0] if row else None
        except Exception:
            return None


async def _get_existing_tables() -> list[str]:
    from sqlalchemy import text

    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            text("""
                SELECT tablename FROM pg_tables
                WHERE schemaname = 'public'
                ORDER BY tablename
            """)
        )
        return [row[0] for row in result.fetchall()]


async def _downgrade_and_upgrade() -> None:
    from alembic.config import Config

    from alembic import command

    cfg = Config("alembic.ini")
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")


@skip
def test_current_revision_is_head():
    revision = asyncio.run(_get_current_revision())
    assert revision == EXPECTED_HEAD, f"Expected revision {EXPECTED_HEAD!r}, got {revision!r}"


@skip
def test_all_expected_tables_exist():
    tables = asyncio.run(_get_existing_tables())
    for expected in EXPECTED_TABLES:
        assert expected in tables, f"Table {expected!r} not found in DB (found: {tables})"


@skip
def test_views_exist():
    async def _check():
        from sqlalchemy import text

        from app.database import AsyncSessionLocal

        async with AsyncSessionLocal() as db:
            result = await db.execute(
                text("""
                    SELECT viewname FROM pg_views
                    WHERE schemaname = 'public'
                """)
            )
            return [row[0] for row in result.fetchall()]

    views = asyncio.run(_check())
    assert "child_score_trajectory" in views
    assert "journal_weekly_intensity" in views


@skip
def test_downgrade_and_upgrade_succeeds():
    asyncio.run(_downgrade_and_upgrade())
    revision = asyncio.run(_get_current_revision())
    assert revision == EXPECTED_HEAD
