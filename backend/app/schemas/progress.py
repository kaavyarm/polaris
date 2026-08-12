import uuid
from datetime import datetime

from pydantic import BaseModel


class ProgressSnapshotResponse(BaseModel):
    id: uuid.UUID
    assessment_id: uuid.UUID | None
    snapshot_date: datetime
    domain_scores: dict[str, int]
    subdomain_scores: dict[str, int]

    model_config = {"from_attributes": True}


class DomainTrend(BaseModel):
    current: int
    previous: int | None
    direction: str  # "improving" | "declining" | "stable" | "new"


class OutcomeRate(BaseModel):
    helpful: int
    tried: int
    rate: float | None


class ReassessmentPrompt(BaseModel):
    type: str  # "full" | "domain"
    domain: str | None
    days_since: int | None
    reason: str


class PatternSummary(BaseModel):
    domain_tag: str
    entry_count: int
    avg_intensity: float

    model_config = {"from_attributes": True}


class DashboardResponse(BaseModel):
    trajectory: list[ProgressSnapshotResponse]
    domain_trends: dict[str, DomainTrend]
    outcome_rates: dict[str, OutcomeRate]
    reassessment_prompts: list[ReassessmentPrompt]
    active_patterns: list[PatternSummary]
    days_since_last_assessment: int | None
