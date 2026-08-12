import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel


class AssessmentCreate(BaseModel):
    child_id: uuid.UUID


class ResponseSubmit(BaseModel):
    question_id: str
    answer: Any


class BatchResponseSubmit(BaseModel):
    responses: list[ResponseSubmit]


class DomainScoreOut(BaseModel):
    domain: str
    score: int


class SubdomainScoreOut(BaseModel):
    subdomain_code: str
    score: int


class AssessmentOut(BaseModel):
    id: uuid.UUID
    child_id: uuid.UUID
    phase: str
    algorithm_version: str
    started_at: datetime
    completed_at: datetime | None
    domain_scores: list[DomainScoreOut] = []
    subdomain_scores: list[SubdomainScoreOut] = []

    model_config = {"from_attributes": True}


class AssessmentCompleteOut(AssessmentOut):
    recommendation_snapshot_id: uuid.UUID | None = None


class TaskAcceptedOut(BaseModel):
    task_id: uuid.UUID
    status: str = "pending"
    message: str = "Assessment scoring queued. Poll /task-status for completion."


class TaskStatusOut(BaseModel):
    task_id: uuid.UUID
    assessment_id: uuid.UUID | None
    status: str
    created_at: datetime
    error: str | None = None
