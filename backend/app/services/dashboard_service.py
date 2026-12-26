from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.logic.recommendations import AGGREGATE_DOMAIN_KEYS, RESOURCE_LIBRARY
from app.models.interaction import InteractionState
from app.repositories.child_repository import ChildRepository
from app.repositories.interaction_repository import InteractionRepository
from app.repositories.journal_repository import PatternRepository
from app.repositories.progress_repository import ProgressRepository

FULL_REASSESSMENT_DAYS = 30
DOMAIN_REFRESH_DAYS = 21
TREND_THRESHOLD = 5  # point swing needed to count as improving/declining

ABBREV_TO_DOMAIN = {
    "COM": "Communication",
    "SOC": "Social Interaction",
    "RRB": "Repetitive Behaviors",
    "SEN": "Sensory Processing",
    "EMO": "Emotional Regulation",
    "DLY": "Daily Function",
}

_RESOURCE_MAP = {r["id"]: r for r in RESOURCE_LIBRARY}


def _resource_domains(resource_id: str) -> set[str]:
    resource = _RESOURCE_MAP.get(resource_id)
    if not resource:
        return set()
    return {k for k in resource["domainUnlocks"] if k not in AGGREGATE_DOMAIN_KEYS}


def _compute_domain_trends(snapshots: list) -> dict:
    if not snapshots:
        return {}
    latest = snapshots[-1].domain_scores
    if len(snapshots) < 2:
        return {d: {"current": s, "previous": None, "direction": "new"} for d, s in latest.items()}

    previous = snapshots[-2].domain_scores
    trends = {}
    for domain, current in latest.items():
        prev = previous.get(domain)
        if prev is None:
            direction = "new"
        elif current - prev > TREND_THRESHOLD:
            direction = "improving"
        elif prev - current > TREND_THRESHOLD:
            direction = "declining"
        else:
            direction = "stable"
        trends[domain] = {"current": current, "previous": prev, "direction": direction}
    return trends


def _compute_outcome_rates(interactions: list) -> dict:
    counts: dict[str, dict] = {}
    for interaction in interactions:
        if interaction.state not in (InteractionState.helpful, InteractionState.tried):
            continue
        for domain in _resource_domains(interaction.resource_id):
            if domain not in counts:
                counts[domain] = {"helpful": 0, "tried": 0}
            if interaction.state == InteractionState.helpful:
                counts[domain]["helpful"] += 1
            else:
                counts[domain]["tried"] += 1

    result = {}
    for domain, c in counts.items():
        total = c["helpful"] + c["tried"]
        result[domain] = {
            "helpful": c["helpful"],
            "tried": c["tried"],
            "rate": round(c["helpful"] / total, 2) if total > 0 else None,
        }
    return result


def _compute_reassessment_prompts(
    latest_assessment,
    snapshots: list,
    patterns: list,
) -> list[dict]:
    prompts: list[dict] = []
    now = datetime.now(UTC)

    # Full reassessment if >30 days since last universal assessment
    if latest_assessment and latest_assessment.completed_at:
        completed = latest_assessment.completed_at
        if completed.tzinfo is None:
            completed = completed.replace(tzinfo=UTC)
        days_since = (now - completed).days
        if days_since > FULL_REASSESSMENT_DAYS:
            prompts.append(
                {
                    "type": "full",
                    "domain": None,
                    "days_since": days_since,
                    "reason": f"Your last full assessment was {days_since} days ago. A refresh helps track progress.",
                }
            )

    # Domain deep-dive prompts from active patterns
    if patterns:
        domains_with_sub_data: set[str] = set()
        if snapshots:
            for code in snapshots[-1].subdomain_scores:
                prefix = code.split(".")[0]
                domain = ABBREV_TO_DOMAIN.get(prefix)
                if domain:
                    domains_with_sub_data.add(domain)

        for pattern in patterns:
            domain = pattern.domain_tag
            if domain not in domains_with_sub_data:
                prompts.append(
                    {
                        "type": "domain",
                        "domain": domain,
                        "days_since": None,
                        "reason": (
                            f"You've logged a recurring pattern in {domain}. "
                            "A deep-dive assessment would unlock more targeted support."
                        ),
                    }
                )

    return prompts


def _days_since(latest_assessment) -> int | None:
    if not latest_assessment or not latest_assessment.completed_at:
        return None
    completed = latest_assessment.completed_at
    if completed.tzinfo is None:
        completed = completed.replace(tzinfo=UTC)
    return (datetime.now(UTC) - completed).days


class DashboardService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_dashboard(self, child_id: uuid.UUID) -> dict:
        progress_repo = ProgressRepository(self.db)
        int_repo = InteractionRepository(self.db)
        pattern_repo = PatternRepository(self.db)
        child_repo = ChildRepository(self.db)

        snapshots = await progress_repo.list_for_child(child_id)
        interactions = await int_repo.list_for_child(child_id)
        patterns = await pattern_repo.list_for_child(child_id)
        latest_assessment = await child_repo.get_latest_completed_assessment(child_id)

        return {
            "trajectory": snapshots,
            "domain_trends": _compute_domain_trends(snapshots),
            "outcome_rates": _compute_outcome_rates(interactions),
            "reassessment_prompts": _compute_reassessment_prompts(
                latest_assessment, snapshots, patterns
            ),
            "active_patterns": patterns,
            "days_since_last_assessment": _days_since(latest_assessment),
        }
