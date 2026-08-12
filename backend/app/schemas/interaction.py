import uuid
from datetime import datetime
from enum import Enum

from pydantic import BaseModel


class InteractionStateEnum(str, Enum):
    viewed = "viewed"
    saved = "saved"
    tried = "tried"
    helpful = "helpful"
    dismissed = "dismissed"


class InteractionUpdate(BaseModel):
    state: InteractionStateEnum
    snapshot_id: uuid.UUID | None = None


class InteractionResponse(BaseModel):
    resource_id: str
    state: InteractionStateEnum
    snapshot_id: uuid.UUID | None
    updated_at: datetime

    model_config = {"from_attributes": True}


class InteractionListResponse(BaseModel):
    interactions: list[InteractionResponse]
