from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.progress import ProgressSnapshot


class ProgressRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        child_id: uuid.UUID,
        domain_scores: dict,
        subdomain_scores: dict,
        assessment_id: uuid.UUID | None = None,
    ) -> ProgressSnapshot:
        snapshot = ProgressSnapshot(
            child_id=child_id,
            assessment_id=assessment_id,
            snapshot_date=datetime.now(UTC),
            domain_scores=domain_scores,
            subdomain_scores=subdomain_scores,
        )
        self.db.add(snapshot)
        await self.db.flush()
        return snapshot

    async def list_for_child(
        self, child_id: uuid.UUID, limit: int = 20
    ) -> list[ProgressSnapshot]:
        result = await self.db.execute(
            select(ProgressSnapshot)
            .where(ProgressSnapshot.child_id == child_id)
            .order_by(ProgressSnapshot.snapshot_date.asc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def get_latest_for_child(self, child_id: uuid.UUID) -> ProgressSnapshot | None:
        result = await self.db.execute(
            select(ProgressSnapshot)
            .where(ProgressSnapshot.child_id == child_id)
            .order_by(ProgressSnapshot.snapshot_date.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()
