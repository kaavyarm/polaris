import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class JournalEntryCreate(BaseModel):
    domain_tag: str
    intensity: int = Field(..., ge=1, le=5)
    free_text: str | None = None
    structured_fields: dict | None = None
    occurred_at: datetime | None = None


class JournalEntryResponse(BaseModel):
    id: uuid.UUID
    domain_tag: str
    intensity: int
    free_text: str | None
    structured_fields: dict | None
    occurred_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}


class JournalListResponse(BaseModel):
    entries: list[JournalEntryResponse]


class PatternResponse(BaseModel):
    domain_tag: str
    entry_count: int
    avg_intensity: float
    window_start: datetime
    window_end: datetime
    detected_at: datetime

    model_config = {"from_attributes": True}


class PatternListResponse(BaseModel):
    patterns: list[PatternResponse]
