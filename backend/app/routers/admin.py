import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import current_user_id
from app.schemas.admin import (
    EngagementMetrics,
    OnboardingMetrics,
    OutcomeMetrics,
    RetentionMetrics,
    SuccessMetricsOut,
    TimeToRecommendationMetrics,
)

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/metrics", response_model=SuccessMetricsOut)
async def get_success_metrics(
    period_days: int = 30,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    """Aggregate success metrics for the platform. Requires authentication."""
    now = datetime.now(UTC)
    since = now - timedelta(days=period_days)

    onb = (
        (
            await db.execute(
                text("""
            SELECT
                COUNT(*) AS total_started,
                COUNT(completed_at) AS total_completed
            FROM assessments
            WHERE started_at >= :since
        """),
                {"since": since},
            )
        )
        .mappings()
        .one()
    )

    ttr = (
        (
            await db.execute(
                text("""
            SELECT
                AVG(EXTRACT(EPOCH FROM (completed_at - started_at)) / 60)               AS avg_minutes,
                PERCENTILE_CONT(0.5) WITHIN GROUP
                    (ORDER BY EXTRACT(EPOCH FROM (completed_at - started_at)) / 60)     AS p50_minutes,
                PERCENTILE_CONT(0.9) WITHIN GROUP
                    (ORDER BY EXTRACT(EPOCH FROM (completed_at - started_at)) / 60)     AS p90_minutes
            FROM assessments
            WHERE completed_at IS NOT NULL
              AND started_at >= :since
        """),
                {"since": since},
            )
        )
        .mappings()
        .one()
    )

    eng = (
        (
            await db.execute(
                text("""
            SELECT
                COUNT(DISTINCT ri.child_id) AS with_interactions,
                (SELECT COUNT(*) FROM children) AS total_children
            FROM resource_interactions ri
        """),
            )
        )
        .mappings()
        .one()
    )

    out = (
        (
            await db.execute(
                text("""
            SELECT
                COUNT(*) FILTER (WHERE state IN ('tried', 'helpful')) AS total_tried,
                COUNT(*) FILTER (WHERE state = 'helpful')             AS total_helpful
            FROM resource_interactions
        """),
            )
        )
        .mappings()
        .one()
    )

    ret = (
        (
            await db.execute(
                text("""
            WITH recent AS (
                SELECT DISTINCT child_id FROM resource_interactions WHERE updated_at >= :since
                UNION
                SELECT DISTINCT child_id FROM journal_entries WHERE created_at >= :since
            ),
            prior AS (
                SELECT DISTINCT child_id FROM resource_interactions WHERE updated_at < :since
                UNION
                SELECT DISTINCT child_id FROM journal_entries WHERE created_at < :since
            )
            SELECT
                COUNT(DISTINCT CASE WHEN r.child_id IS NOT NULL THEN p.child_id END) AS active_last_30d,
                COUNT(DISTINCT p.child_id)                                           AS total_with_history
            FROM prior p
            LEFT JOIN recent r ON r.child_id = p.child_id
        """),
                {"since": since},
            )
        )
        .mappings()
        .one()
    )

    total_started = onb["total_started"] or 0
    total_completed = onb["total_completed"] or 0
    completion_rate = total_completed / total_started if total_started else None

    with_interactions = eng["with_interactions"] or 0
    total_children = eng["total_children"] or 0
    engagement_rate = with_interactions / total_children if total_children else None

    total_tried = out["total_tried"] or 0
    total_helpful = out["total_helpful"] or 0
    tried_ratio = total_helpful / total_tried if total_tried else None

    active_last_30d = ret["active_last_30d"] or 0
    total_with_history = ret["total_with_history"] or 0
    return_rate = active_last_30d / total_with_history if total_with_history else None

    return SuccessMetricsOut(
        as_of=now,
        period_days=period_days,
        onboarding=OnboardingMetrics(
            total_started=total_started,
            total_completed=total_completed,
            completion_rate=completion_rate,
        ),
        time_to_recommendation=TimeToRecommendationMetrics(
            avg_minutes=ttr["avg_minutes"],
            p50_minutes=ttr["p50_minutes"],
            p90_minutes=ttr["p90_minutes"],
        ),
        engagement=EngagementMetrics(
            children_with_interactions=with_interactions,
            total_children=total_children,
            engagement_rate=engagement_rate,
        ),
        outcomes=OutcomeMetrics(
            total_tried=total_tried,
            total_helpful=total_helpful,
            tried_to_helpful_ratio=tried_ratio,
        ),
        retention=RetentionMetrics(
            active_last_30d=active_last_30d,
            total_with_history=total_with_history,
            return_rate_estimate=return_rate,
        ),
    )
