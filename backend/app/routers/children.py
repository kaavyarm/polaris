import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import current_user_id
from app.repositories.child_repository import ChildRepository
from app.schemas.child import ChildCreate, ChildResponse, ChildUpdate, DomainScoreSummary

router = APIRouter(prefix="/children", tags=["children"])


async def _build_response(child, repo: ChildRepository) -> ChildResponse:
    latest = await repo.get_latest_completed_assessment(child.id)
    domain_scores = []
    latest_at = None
    if latest:
        latest_at = latest.completed_at
        domain_scores = [
            DomainScoreSummary(domain=ds.domain, score=ds.score) for ds in latest.domain_scores
        ]
    return ChildResponse(
        id=child.id,
        name=child.name,
        date_of_birth=child.date_of_birth,
        created_at=child.created_at,
        latest_assessment_completed_at=latest_at,
        domain_scores=domain_scores,
    )


@router.post("", response_model=ChildResponse, status_code=status.HTTP_201_CREATED)
async def create_child(
    body: ChildCreate,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    repo = ChildRepository(db)
    child = await repo.create(user_id, body.name, body.date_of_birth)
    await db.commit()
    return await _build_response(child, repo)


@router.get("", response_model=list[ChildResponse])
async def list_children(
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    repo = ChildRepository(db)
    children = await repo.list_for_user(user_id)
    return [await _build_response(c, repo) for c in children]


@router.get("/{child_id}", response_model=ChildResponse)
async def get_child(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    repo = ChildRepository(db)
    child = await repo.get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")
    return await _build_response(child, repo)


@router.patch("/{child_id}", response_model=ChildResponse)
async def update_child(
    child_id: uuid.UUID,
    body: ChildUpdate,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    repo = ChildRepository(db)
    child = await repo.get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")
    child = await repo.update(child, body.name, body.date_of_birth)
    await db.commit()
    return await _build_response(child, repo)


@router.delete("/{child_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_child(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    repo = ChildRepository(db)
    child = await repo.get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")
    await repo.delete(child)
    await db.commit()
