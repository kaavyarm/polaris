from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.journal import DetectedPattern, JournalEntry

PATTERN_WINDOW_DAYS = 14
PATTERN_MIN_ENTRIES = 3
PATTERN_MIN_INTENSITY = 3


class JournalRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        child_id: uuid.UUID,
        domain_tag: str,
        intensity: int,
        valence: str | None = None,
        entry_type: str | None = None,
        free_text: str | None = None,
        structured_fields: dict | None = None,
        occurred_at: datetime | None = None,
    ) -> JournalEntry:
        entry = JournalEntry(
            child_id=child_id,
            domain_tag=domain_tag,
            intensity=intensity,
            valence=valence,
            entry_type=entry_type,
            free_text=free_text,
            structured_fields=structured_fields,
            occurred_at=occurred_at or datetime.now(UTC),
        )
        self.db.add(entry)
        await self.db.flush()
        return entry

    async def list_for_child(
        self, child_id: uuid.UUID, limit: int = 60
    ) -> list[JournalEntry]:
        result = await self.db.execute(
            select(JournalEntry)
            .where(JournalEntry.child_id == child_id)
            .order_by(JournalEntry.occurred_at.desc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def delete(self, entry_id: uuid.UUID, child_id: uuid.UUID) -> bool:
        result = await self.db.execute(
            delete(JournalEntry).where(
                JournalEntry.id == entry_id,
                JournalEntry.child_id == child_id,
            )
        )
        return result.rowcount > 0


class PatternRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def detect_and_upsert(self, child_id: uuid.UUID) -> list[DetectedPattern]:
        """
        Detect active patterns (≥3 entries with intensity ≥3 in last 14 days)
        and upsert into detected_patterns. Returns all patterns for this child.
        """
        window_start = datetime.now(UTC) - timedelta(days=PATTERN_WINDOW_DAYS)

        # Aggregate qualifying entries per domain
        rows = await self.db.execute(
            select(
                JournalEntry.domain_tag,
                func.count().label("entry_count"),
                func.avg(JournalEntry.intensity).label("avg_intensity"),
                func.min(JournalEntry.occurred_at).label("window_start"),
                func.max(JournalEntry.occurred_at).label("window_end"),
            )
            .where(
                JournalEntry.child_id == child_id,
                JournalEntry.occurred_at >= window_start,
                JournalEntry.intensity >= PATTERN_MIN_INTENSITY,
            )
            .group_by(JournalEntry.domain_tag)
            .having(func.count() >= PATTERN_MIN_ENTRIES)
        )
        detected = rows.all()

        # Upsert each detected pattern
        for row in detected:
            stmt = (
                insert(DetectedPattern)
                .values(
                    id=uuid.uuid4(),
                    child_id=child_id,
                    domain_tag=row.domain_tag,
                    entry_count=row.entry_count,
                    avg_intensity=float(row.avg_intensity),
                    window_start=row.window_start,
                    window_end=row.window_end,
                )
                .on_conflict_do_update(
                    constraint="uq_pattern_child_domain",
                    set_={
                        "entry_count": row.entry_count,
                        "avg_intensity": float(row.avg_intensity),
                        "window_start": row.window_start,
                        "window_end": row.window_end,
                        "detected_at": func.now(),
                    },
                )
            )
            await self.db.execute(stmt)

        # Remove stale patterns (domains that no longer qualify)
        active_domains = {row.domain_tag for row in detected}
        if active_domains:
            await self.db.execute(
                delete(DetectedPattern).where(
                    DetectedPattern.child_id == child_id,
                    DetectedPattern.domain_tag.notin_(active_domains),
                )
            )
        else:
            # No active patterns — clear all for this child
            await self.db.execute(
                delete(DetectedPattern).where(DetectedPattern.child_id == child_id)
            )

        await self.db.flush()
        return await self.list_for_child(child_id)

    async def list_for_child(self, child_id: uuid.UUID) -> list[DetectedPattern]:
        result = await self.db.execute(
            select(DetectedPattern)
            .where(DetectedPattern.child_id == child_id)
            .order_by(DetectedPattern.avg_intensity.desc())
        )
        return list(result.scalars().all())
