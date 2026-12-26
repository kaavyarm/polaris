import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class JournalEntryCreate(BaseModel):
    domain_tag: str = Field(..., min_length=1, max_length=100)
    intensity: int = Field(..., ge=1, le=5)
    valence: str | None = Field(None, max_length=50)
    entry_type: str | None = Field(None, max_length=50)
    free_text: str | None = Field(None, max_length=5000)
    structured_fields: dict | None = None
    occurred_at: datetime | None = None


class JournalSuggestionRequest(BaseModel):
    text: str = Field(..., min_length=10, max_length=5000)


class JournalSuggestionResponse(BaseModel):
    domain_tag: str
    intensity: int
    summary: str


class JournalEntryResponse(BaseModel):
    id: uuid.UUID
    domain_tag: str
    intensity: int
    valence: str | None
    entry_type: str | None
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
