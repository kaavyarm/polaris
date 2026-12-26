"""
Migration smoke tests — verify alembic migrations are consistent.

These tests skip unless INTEGRATION_TESTS=1 is set. They assume the DB
already has migrations applied (done by CI as a separate step).
"""

import os

import pytest

INTEGRATION_TESTS = os.getenv("INTEGRATION_TESTS", "0") == "1"
skip = pytest.mark.skipif(not INTEGRATION_TESTS, reason="Set INTEGRATION_TESTS=1 to run")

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


def _alembic_config():
    from alembic.config import Config

    return Config("alembic.ini")


def _expected_head() -> str:
    from alembic.script import ScriptDirectory

    return ScriptDirectory.from_config(_alembic_config()).get_current_head()


def _run(coro):
    """asyncio.run() that leaves no pooled connections bound to the closed loop."""
    from app.tasks.runner import run_async

    return run_async(coro)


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


def _downgrade_and_upgrade() -> None:
    # alembic/env.py calls asyncio.run() itself, so this must stay synchronous
    from alembic import command

    cfg = _alembic_config()
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")


@skip
def test_current_revision_is_head():
    revision = _run(_get_current_revision())
    head = _expected_head()
    assert revision == head, f"Expected revision {head!r}, got {revision!r}"


@skip
def test_all_expected_tables_exist():
    tables = _run(_get_existing_tables())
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

    views = _run(_check())
    assert "child_score_trajectory" in views
    assert "journal_weekly_intensity" in views


@skip
def test_downgrade_and_upgrade_succeeds():
    _downgrade_and_upgrade()
    revision = _run(_get_current_revision())
    assert revision == _expected_head()
