import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies import current_user_id
from app.limiter import limiter
from app.models.journal import DOMAIN_TAGS, ENTRY_TYPES, VALENCES
from app.repositories.child_repository import ChildRepository
from app.repositories.journal_repository import JournalRepository, PatternRepository
from app.schemas.journal import (
    JournalEntryCreate,
    JournalEntryResponse,
    JournalListResponse,
    JournalSuggestionRequest,
    JournalSuggestionResponse,
    PatternListResponse,
    PatternResponse,
)
from app.services import journal_ai_service

router = APIRouter(prefix="/children", tags=["journal"])
suggestions_router = APIRouter(prefix="/journal", tags=["journal"])


@suggestions_router.post("/suggest", response_model=JournalSuggestionResponse)
@limiter.limit(lambda: settings.rate_limit_ai if settings.rate_limit_enabled else "10000/minute")
async def suggest_entry_details(
    request: Request,
    body: JournalSuggestionRequest,
    user_id: uuid.UUID = Depends(current_user_id),
):
    """Suggest an area, intensity and summary. Saves nothing; the parent confirms first."""
    if not journal_ai_service.is_enabled():
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Suggestions are turned off")
    try:
        async with journal_ai_service.make_client() as client:
            result = await journal_ai_service.suggest(client, body.text)
    except journal_ai_service.SuggestionUnavailable:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "No suggestion available")
    return JournalSuggestionResponse(**result.suggestion.model_dump())


async def _assert_child_owned(child_id: uuid.UUID, user_id: uuid.UUID, db: AsyncSession) -> None:
    child = await ChildRepository(db).get_by_id(child_id, user_id)
    if not child:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Child not found")


@router.post(
    "/{child_id}/journal",
    response_model=JournalEntryResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_journal_entry(
    child_id: uuid.UUID,
    body: JournalEntryCreate,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)

    if body.domain_tag not in DOMAIN_TAGS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"domain_tag must be one of: {', '.join(DOMAIN_TAGS)}",
        )
    if body.valence and body.valence not in VALENCES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"valence must be one of: {', '.join(VALENCES)}",
        )
    if body.entry_type and body.entry_type not in ENTRY_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"entry_type must be one of: {', '.join(ENTRY_TYPES)}",
        )

    journal_repo = JournalRepository(db)
    entry = await journal_repo.create(
        child_id=child_id,
        domain_tag=body.domain_tag,
        intensity=body.intensity,
        valence=body.valence,
        entry_type=body.entry_type,
        free_text=body.free_text,
        structured_fields=body.structured_fields,
        occurred_at=body.occurred_at,
    )
    await db.commit()
    await db.refresh(entry)

    # Re-detect patterns after each new entry (eager, synchronous for now)
    pattern_repo = PatternRepository(db)
    await pattern_repo.detect_and_upsert(child_id)
    await db.commit()

    return JournalEntryResponse(
        id=entry.id,
        domain_tag=entry.domain_tag,
        intensity=entry.intensity,
        valence=entry.valence,
        entry_type=entry.entry_type,
        free_text=entry.free_text,
        structured_fields=entry.structured_fields,
        occurred_at=entry.occurred_at,
        created_at=entry.created_at,
    )


@router.get("/{child_id}/journal", response_model=JournalListResponse)
async def list_journal_entries(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)
    repo = JournalRepository(db)
    entries = await repo.list_for_child(child_id)
    return JournalListResponse(
        entries=[
            JournalEntryResponse(
                id=e.id,
                domain_tag=e.domain_tag,
                intensity=e.intensity,
                valence=e.valence,
                entry_type=e.entry_type,
                free_text=e.free_text,
                structured_fields=e.structured_fields,
                occurred_at=e.occurred_at,
                created_at=e.created_at,
            )
            for e in entries
        ]
    )


@router.delete("/{child_id}/journal/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_journal_entry(
    child_id: uuid.UUID,
    entry_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)
    repo = JournalRepository(db)
    deleted = await repo.delete(entry_id, child_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entry not found")
    await db.commit()

    # Re-run pattern detection after deletion
    pattern_repo = PatternRepository(db)
    await pattern_repo.detect_and_upsert(child_id)
    await db.commit()


@router.get("/{child_id}/patterns", response_model=PatternListResponse)
async def list_patterns(
    child_id: uuid.UUID,
    user_id: uuid.UUID = Depends(current_user_id),
    db: AsyncSession = Depends(get_db),
):
    await _assert_child_owned(child_id, user_id, db)
    repo = PatternRepository(db)
    patterns = await repo.list_for_child(child_id)
    return PatternListResponse(
        patterns=[
            PatternResponse(
                domain_tag=p.domain_tag,
                entry_count=p.entry_count,
                avg_intensity=p.avg_intensity,
                window_start=p.window_start,
                window_end=p.window_end,
                detected_at=p.detected_at,
            )
            for p in patterns
        ]
    )
