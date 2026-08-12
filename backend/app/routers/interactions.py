import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import current_user_id
from app.models.interaction import InteractionState
from app.repositories.child_repository import ChildRepository
from app.repositories.interaction_repository import InteractionRepository
from app.schemas.interaction import InteractionListResponse, InteractionResponse, InteractionUpdate

router = APIRouter(prefix="/children", tags=["interactions"])


async def _assert_child_owned(child_id: uuid.UUID, user_id: uuid.UUID, db: AsyncSession) -> None:
    child = await ChildRepository(db).get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")


@router.put(
    "/{child_id}/resources/{resource_id}/interaction",
    response_model=InteractionResponse,
)
async def set_interaction(
    child_id: uuid.UUID,
    resource_id: str,
    body: InteractionUpdate,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)
    repo = InteractionRepository(db)
    interaction = await repo.upsert(
        child_id=child_id,
        resource_id=resource_id,
        state=InteractionState(body.state),
        snapshot_id=body.snapshot_id,
    )
    await db.commit()
    await db.refresh(interaction)
    return InteractionResponse(
        resource_id=interaction.resource_id,
        state=interaction.state,
        snapshot_id=interaction.snapshot_id,
        updated_at=interaction.updated_at,
    )


@router.get(
    "/{child_id}/resource-interactions",
    response_model=InteractionListResponse,
)
async def list_interactions(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)
    repo = InteractionRepository(db)
    rows = await repo.list_for_child(child_id)
    return InteractionListResponse(
        interactions=[
            InteractionResponse(
                resource_id=r.resource_id,
                state=r.state,
                snapshot_id=r.snapshot_id,
                updated_at=r.updated_at,
            )
            for r in rows
        ]
    )
