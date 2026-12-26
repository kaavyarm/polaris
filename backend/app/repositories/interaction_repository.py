from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.interaction import InteractionState, ResourceInteraction


class InteractionRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def upsert(
        self,
        child_id: uuid.UUID,
        resource_id: str,
        state: InteractionState,
        snapshot_id: uuid.UUID | None = None,
    ) -> ResourceInteraction:
        stmt = (
            insert(ResourceInteraction)
            .values(
                id=uuid.uuid4(),
                child_id=child_id,
                resource_id=resource_id,
                snapshot_id=snapshot_id,
                state=state,
            )
            .on_conflict_do_update(
                constraint="uq_interaction_child_resource",
                set_={
                    "state": state,
                    "snapshot_id": snapshot_id,
                    "updated_at": __import__("sqlalchemy").func.now(),
                },
            )
            .returning(ResourceInteraction)
        )
        result = await self.db.execute(stmt)
        return result.scalar_one()

    async def list_for_child(self, child_id: uuid.UUID) -> list[ResourceInteraction]:
        result = await self.db.execute(
            select(ResourceInteraction).where(ResourceInteraction.child_id == child_id)
        )
        return list(result.scalars().all())

    async def get(self, child_id: uuid.UUID, resource_id: str) -> ResourceInteraction | None:
        result = await self.db.execute(
            select(ResourceInteraction).where(
                ResourceInteraction.child_id == child_id,
                ResourceInteraction.resource_id == resource_id,
            )
        )
        return result.scalar_one_or_none()

    async def delete(self, child_id: uuid.UUID, resource_id: str) -> None:
        row = await self.get(child_id, resource_id)
        if row:
            await self.db.delete(row)
