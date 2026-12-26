import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies import current_user_id
from app.limiter import limiter
from app.models.assessment import Assessment
from app.repositories.assessment_repository import AssessmentRepository
from app.repositories.background_task_repository import BackgroundTaskRepository
from app.repositories.child_repository import ChildRepository
from app.schemas.assessment import (
    AssessmentCreate,
    AssessmentOut,
    BatchResponseSubmit,
    DomainScoreOut,
    SubdomainScoreOut,
    TaskAcceptedOut,
    TaskStatusOut,
)
from app.services.assessment_service import AssessmentService

router = APIRouter(prefix="/assessments", tags=["assessments"])


def _assessment_out(a) -> AssessmentOut:
    return AssessmentOut(
        id=a.id,
        child_id=a.child_id,
        phase=a.phase,
        algorithm_version=a.algorithm_version,
        started_at=a.started_at,
        completed_at=a.completed_at,
        domain_scores=[DomainScoreOut(domain=ds.domain, score=ds.score) for ds in a.domain_scores],
        subdomain_scores=[
            SubdomainScoreOut(subdomain_code=ss.subdomain_code, score=ss.score)
            for ss in a.subdomain_scores
        ],
    )


async def _get_owned_assessment(
    assessment_id: uuid.UUID, user_id: uuid.UUID, db: AsyncSession
) -> Assessment:
    """404 (not 403) when the assessment belongs to someone else, so IDs can't be probed."""
    assessment = await AssessmentRepository(db).get_by_id(assessment_id)
    if not assessment or not await ChildRepository(db).get_by_id(assessment.child_id, user_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
    return assessment


@router.post("", response_model=AssessmentOut, status_code=status.HTTP_201_CREATED)
async def start_assessment(
    body: AssessmentCreate,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    child_repo = ChildRepository(db)
    child = await child_repo.get_by_id(body.child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")

    service = AssessmentService(db)
    assessment = await service.start(body.child_id)
    return _assessment_out(assessment)


@router.get("/children/{child_id}", response_model=list[AssessmentOut])
async def list_assessments_for_child(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    child_repo = ChildRepository(db)
    child = await child_repo.get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")

    repo = AssessmentRepository(db)
    assessments = await repo.list_for_child(child_id)
    return [_assessment_out(a) for a in assessments]


@router.post("/{assessment_id}/responses", response_model=AssessmentOut)
async def submit_responses(
    assessment_id: uuid.UUID,
    body: BatchResponseSubmit,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _get_owned_assessment(assessment_id, user_id, db)
    service = AssessmentService(db)
    try:
        assessment = await service.submit_responses(
            assessment_id,
            [{"question_id": r.question_id, "answer": r.answer} for r in body.responses],
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return _assessment_out(assessment)


@router.post(
    "/{assessment_id}/complete",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=TaskAcceptedOut,
)
@limiter.limit(
    lambda: settings.rate_limit_complete if settings.rate_limit_enabled else "10000/minute"
)
async def complete_assessment(
    request: Request,
    assessment_id: uuid.UUID,
    main_concern: str | None = None,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    assessment = await _get_owned_assessment(assessment_id, user_id, db)
    if assessment.completed_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Assessment already completed"
        )

    task_id = uuid.uuid4()
    bg_repo = BackgroundTaskRepository(db)
    task_record = await bg_repo.create(
        task_name="score_and_recommend",
        payload={"main_concern": main_concern},
        assessment_id=assessment_id,
        child_id=assessment.child_id,
        task_id=task_id,
    )
    await db.commit()

    from app.tasks.assessment_tasks import score_and_recommend

    score_and_recommend.apply_async(
        args=[str(assessment_id), str(task_record.id), main_concern],
        task_id=str(task_record.id),
    )

    return TaskAcceptedOut(task_id=task_record.id)


@router.get("/{assessment_id}/task-status", response_model=TaskStatusOut)
async def get_task_status(
    assessment_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    bg_repo = BackgroundTaskRepository(db)
    task = await bg_repo.get_latest_for_assessment(assessment_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No task found for this assessment"
        )

    child = await ChildRepository(db).get_by_id(task.child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    return TaskStatusOut(
        task_id=task.id,
        assessment_id=task.assessment_id,
        status=task.status.value,
        created_at=task.created_at,
        error=task.error,
    )


@router.post("/{assessment_id}/complete-domain", response_model=AssessmentOut)
async def complete_domain_assessment(
    assessment_id: uuid.UUID,
    domain: str,
    indexed_answers: dict[int, str],
    main_concern: str | None = None,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _get_owned_assessment(assessment_id, user_id, db)
    service = AssessmentService(db)
    try:
        assessment = await service.complete_domain(
            assessment_id, domain, indexed_answers, main_concern
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return _assessment_out(assessment)
