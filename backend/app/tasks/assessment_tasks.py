from __future__ import annotations

import logging
import uuid

from app.tasks.runner import run_async
from app.worker import celery_app

logger = logging.getLogger(__name__)


async def _run_assessment(
    task_self,
    assessment_id: uuid.UUID,
    task_record_id: uuid.UUID,
    main_concern: str | None,
) -> None:
    from app.database import AsyncSessionLocal
    from app.models.background_task import TaskStatus
    from app.repositories.background_task_repository import BackgroundTaskRepository
    from app.services.assessment_service import AssessmentService

    async with AsyncSessionLocal() as db:
        await BackgroundTaskRepository(db).update_status(task_record_id, TaskStatus.started)
        await db.commit()

    try:
        async with AsyncSessionLocal() as db:
            service = AssessmentService(db)
            await service.complete(assessment_id, main_concern)

        async with AsyncSessionLocal() as db:
            await BackgroundTaskRepository(db).update_status(
                task_record_id, TaskStatus.success, result={"assessment_id": str(assessment_id)}
            )
            await db.commit()

    except Exception as exc:
        next_retry = task_self.request.retries + 1
        final_status = (
            TaskStatus.failure if next_retry > task_self.max_retries else TaskStatus.retry
        )

        async with AsyncSessionLocal() as db:
            await BackgroundTaskRepository(db).update_status(
                task_record_id, final_status, error=str(exc)
            )
            await db.commit()

        raise task_self.retry(exc=exc, countdown=2**task_self.request.retries * 60)


@celery_app.task(
    bind=True,
    name="app.tasks.assessment_tasks.score_and_recommend",
    max_retries=3,
    acks_late=True,
)
def score_and_recommend(
    self,
    assessment_id_str: str,
    task_record_id_str: str,
    main_concern: str | None = None,
) -> dict:
    assessment_id = uuid.UUID(assessment_id_str)
    task_record_id = uuid.UUID(task_record_id_str)
    run_async(_run_assessment(self, assessment_id, task_record_id, main_concern))
    return {"status": "success", "assessment_id": assessment_id_str}
