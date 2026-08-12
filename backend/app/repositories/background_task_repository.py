from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.background_task import BackgroundTask, TaskStatus


class BackgroundTaskRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        task_name: str,
        payload: dict,
        assessment_id: uuid.UUID | None = None,
        child_id: uuid.UUID | None = None,
        task_id: uuid.UUID | None = None,
    ) -> BackgroundTask:
        record = BackgroundTask(
            id=task_id or uuid.uuid4(),
            task_name=task_name,
            status=TaskStatus.pending,
            payload=payload,
            assessment_id=assessment_id,
            child_id=child_id,
        )
        self.db.add(record)
        await self.db.flush()
        return record

    async def get(self, task_id: uuid.UUID) -> BackgroundTask | None:
        result = await self.db.execute(
            select(BackgroundTask).where(BackgroundTask.id == task_id)
        )
        return result.scalar_one_or_none()

    async def get_latest_for_assessment(
        self, assessment_id: uuid.UUID
    ) -> BackgroundTask | None:
        result = await self.db.execute(
            select(BackgroundTask)
            .where(BackgroundTask.assessment_id == assessment_id)
            .order_by(BackgroundTask.created_at.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()

    async def update_status(
        self,
        task_id: uuid.UUID,
        status: TaskStatus,
        error: str | None = None,
        result: dict | None = None,
    ) -> BackgroundTask | None:
        record = await self.get(task_id)
        if not record:
            return None
        record.status = status
        if error is not None:
            record.error = error
        if result is not None:
            record.result = result
        await self.db.flush()
        return record
