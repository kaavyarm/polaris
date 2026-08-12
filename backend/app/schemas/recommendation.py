import uuid
from datetime import datetime

from pydantic import BaseModel


class RecommendedResource(BaseModel):
    id: str
    type: str
    title: str
    reason: str | None = None


class RecommendationSections(BaseModel):
    assessments: list[RecommendedResource]
    professionals: list[RecommendedResource]
    interventions: list[RecommendedResource]
    daily_tools: list[RecommendedResource]


class RecommendationSnapshotOut(BaseModel):
    id: uuid.UUID
    assessment_id: uuid.UUID
    generated_at: datetime
    algorithm_version: str
    sections: RecommendationSections

    model_config = {"from_attributes": True}
