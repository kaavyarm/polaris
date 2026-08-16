import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field


class ChildCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    date_of_birth: date | None = None


class ChildUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=100)
    date_of_birth: date | None = None


class DomainScoreSummary(BaseModel):
    domain: str
    score: int


class ChildResponse(BaseModel):
    id: uuid.UUID
    name: str
    date_of_birth: date | None
    created_at: datetime
    latest_assessment_completed_at: datetime | None = None
    domain_scores: list[DomainScoreSummary] = []

    model_config = {"from_attributes": True}
