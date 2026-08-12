import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import current_user_id
from app.repositories.child_repository import ChildRepository
from app.repositories.progress_repository import ProgressRepository
from app.schemas.progress import (
    DashboardResponse,
    DomainTrend,
    OutcomeRate,
    PatternSummary,
    ProgressSnapshotResponse,
    ReassessmentPrompt,
)
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/children", tags=["progress"])


async def _assert_child_owned(child_id: uuid.UUID, user_id: uuid.UUID, db: AsyncSession) -> None:
    child = await ChildRepository(db).get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")


@router.get("/{child_id}/progress", response_model=list[ProgressSnapshotResponse])
async def get_progress(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)
    repo = ProgressRepository(db)
    snapshots = await repo.list_for_child(child_id)
    return [
        ProgressSnapshotResponse(
            id=s.id,
            assessment_id=s.assessment_id,
            snapshot_date=s.snapshot_date,
            domain_scores=s.domain_scores,
            subdomain_scores=s.subdomain_scores,
        )
        for s in snapshots
    ]


@router.get("/{child_id}/dashboard", response_model=DashboardResponse)
async def get_dashboard(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)
    service = DashboardService(db)
    data = await service.get_dashboard(child_id)

    return DashboardResponse(
        trajectory=[
            ProgressSnapshotResponse(
                id=s.id,
                assessment_id=s.assessment_id,
                snapshot_date=s.snapshot_date,
                domain_scores=s.domain_scores,
                subdomain_scores=s.subdomain_scores,
            )
            for s in data["trajectory"]
        ],
        domain_trends={
            domain: DomainTrend(**trend)
            for domain, trend in data["domain_trends"].items()
        },
        outcome_rates={
            domain: OutcomeRate(**rate)
            for domain, rate in data["outcome_rates"].items()
        },
        reassessment_prompts=[
            ReassessmentPrompt(**p) for p in data["reassessment_prompts"]
        ],
        active_patterns=[
            PatternSummary(
                domain_tag=p.domain_tag,
                entry_count=p.entry_count,
                avg_intensity=p.avg_intensity,
            )
            for p in data["active_patterns"]
        ],
        days_since_last_assessment=data["days_since_last_assessment"],
    )
