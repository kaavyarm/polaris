import json
import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

logger = logging.getLogger(__name__)
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies import current_user_id
from app.logic.recommendations import (
    compute_feedback_boosts,
    compute_journal_boosts,
    get_recommendations,
)
from app.models.interaction import InteractionState
from app.repositories.child_repository import ChildRepository
from app.repositories.interaction_repository import InteractionRepository
from app.repositories.journal_repository import PatternRepository
from app.schemas.recommendation import (
    RecommendationSections,
    RecommendationSnapshotOut,
    RecommendedResource,
)
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


async def _cache_get(key: str) -> str | None:
    if not settings.recommendation_cache_ttl:
        return None
    try:
        import redis.asyncio as aioredis

        r = aioredis.from_url(settings.redis_url)
        data = await r.get(key)
        await r.aclose()
        return data.decode() if data else None
    except Exception:
        logger.warning("Cache get failed for key %s", key, exc_info=True)
        return None


async def _cache_set(key: str, value: str) -> None:
    if not settings.recommendation_cache_ttl:
        return
    try:
        import redis.asyncio as aioredis

        r = aioredis.from_url(settings.redis_url)
        await r.setex(key, settings.recommendation_cache_ttl, value)
        await r.aclose()
    except Exception:
        logger.warning("Cache set failed for key %s", key, exc_info=True)


def _resources_from_sections(sections: dict) -> list[RecommendedResource]:
    def to_list(lst):
        return [
            RecommendedResource(
                id=r["id"], type=r["type"], title=r["title"], reason=r.get("reason")
            )
            for r in lst
        ]

    return (
        to_list(sections.get("Assessments", []))
        + to_list(sections.get("Professionals", []))
        + to_list(sections.get("Interventions", []))
        + to_list(sections.get("Daily Tools & Techniques", []))
    )


def _snapshot_out(snapshot, sections: dict | None = None) -> RecommendationSnapshotOut:
    p = sections or snapshot.payload

    def to_resources(lst: list) -> list[RecommendedResource]:
        return [
            RecommendedResource(
                id=r["id"], type=r["type"], title=r["title"], reason=r.get("reason")
            )
            for r in lst
        ]

    return RecommendationSnapshotOut(
        id=snapshot.id,
        assessment_id=snapshot.assessment_id,
        generated_at=snapshot.generated_at,
        algorithm_version=snapshot.algorithm_version,
        sections=RecommendationSections(
            assessments=to_resources(p.get("Assessments", [])),
            professionals=to_resources(p.get("Professionals", [])),
            interventions=to_resources(p.get("Interventions", [])),
            daily_tools=to_resources(p.get("Daily Tools & Techniques", [])),
        ),
    )


@router.get("/children/{child_id}", response_model=RecommendationSnapshotOut)
async def get_recommendations_for_child(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    child_repo = ChildRepository(db)
    child = await child_repo.get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")

    service = RecommendationService(db)
    snapshot = await service.get_for_child(child_id)
    if not snapshot:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No recommendations yet — complete an assessment first",
        )

    # Apply feedback re-ranking + journal boosts
    int_repo = InteractionRepository(db)
    interactions = await int_repo.list_for_child(child_id)
    pattern_repo = PatternRepository(db)
    patterns = await pattern_repo.list_for_child(child_id)

    dismissed_ids = {i.resource_id for i in interactions if i.state == InteractionState.dismissed}
    helpful_ids = {i.resource_id for i in interactions if i.state == InteractionState.helpful}
    feedback_boosts = compute_feedback_boosts(helpful_ids) if helpful_ids else {}
    pattern_domains = {p.domain_tag for p in patterns}
    journal_boosts = compute_journal_boosts(pattern_domains) if pattern_domains else {}

    if not dismissed_ids and not helpful_ids and not pattern_domains:
        # Try cache before returning the snapshot as-is
        cache_key = f"recs:{child_id}:{snapshot.id}"
        cached = await _cache_get(cache_key)
        if cached:
            return RecommendationSnapshotOut.model_validate(json.loads(cached))
        result = _snapshot_out(snapshot)
        await _cache_set(cache_key, result.model_dump_json())
        return result

    ri = snapshot.ranking_inputs
    live_sections = get_recommendations(
        ri.get("domain_scores", {}),
        ri.get("subdomain_scores", {}),
        ri.get("main_concern"),
        child_age=ri.get("child_age"),
        diagnoses=ri.get("diagnoses"),
        dismissed_ids=dismissed_ids,
        feedback_boosts=feedback_boosts,
        journal_boosts=journal_boosts,
    )

    # Strip ranking_components for the response payload
    def _strip(lst):
        return [
            {"id": r["id"], "type": r["type"], "title": r["title"], "reason": r.get("reason")}
            for r in lst
        ]

    display = {
        "Assessments": _strip(live_sections["Assessments"]),
        "Professionals": _strip(live_sections["Professionals"]),
        "Interventions": _strip(live_sections["Interventions"]),
        "Daily Tools & Techniques": _strip(live_sections["Daily Tools & Techniques"]),
    }
    return _snapshot_out(snapshot, display)
