from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

from app.tasks.runner import run_async
from app.worker import celery_app

logger = logging.getLogger(__name__)


async def _daily_pattern_detection() -> dict:
    from sqlalchemy import select
    from sqlalchemy.sql.expression import distinct

    from app.database import AsyncSessionLocal
    from app.models.journal import JournalEntry
    from app.repositories.journal_repository import PatternRepository

    cutoff = datetime.now(UTC) - timedelta(hours=25)

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(distinct(JournalEntry.child_id)).where(JournalEntry.created_at >= cutoff)
        )
        child_ids = list(result.scalars().all())

    processed = 0
    for child_id in child_ids:
        try:
            async with AsyncSessionLocal() as db:
                pattern_repo = PatternRepository(db)
                await pattern_repo.detect_and_upsert(child_id)
                await db.commit()
            processed += 1
        except Exception:
            logger.exception("Pattern detection failed for child %s", child_id)

    logger.info("Daily pattern detection: processed %d children", processed)
    return {"children_processed": processed}


async def _weekly_nudges() -> dict:
    from sqlalchemy import select

    from app.database import AsyncSessionLocal
    from app.models.interaction import InteractionState, ResourceInteraction

    cutoff = datetime.now(UTC) - timedelta(days=7)

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(ResourceInteraction.child_id)
            .where(
                ResourceInteraction.state.in_([InteractionState.saved, InteractionState.tried]),
                ResourceInteraction.updated_at <= cutoff,
            )
            .distinct()
        )
        child_ids = list(result.scalars().all())

    logger.info("Weekly nudges: %d children eligible for follow-up", len(child_ids))
    return {"nudge_candidates": len(child_ids)}


async def _monthly_progress_summaries() -> dict:
    from sqlalchemy import func, select

    from app.database import AsyncSessionLocal
    from app.models.progress import ProgressSnapshot

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(ProgressSnapshot.child_id)
            .group_by(ProgressSnapshot.child_id)
            .having(func.count(ProgressSnapshot.id) >= 2)
        )
        child_ids = list(result.scalars().all())

    logger.info("Monthly progress summaries: %d children have longitudinal data", len(child_ids))
    return {"summaries_eligible": len(child_ids)}


@celery_app.task(name="app.tasks.scheduled_tasks.run_daily_pattern_detection")
def run_daily_pattern_detection() -> dict:
    return run_async(_daily_pattern_detection())


@celery_app.task(name="app.tasks.scheduled_tasks.send_weekly_nudges")
def send_weekly_nudges() -> dict:
    return run_async(_weekly_nudges())


@celery_app.task(name="app.tasks.scheduled_tasks.send_monthly_progress_summaries")
def send_monthly_progress_summaries() -> dict:
    return run_async(_monthly_progress_summaries())
