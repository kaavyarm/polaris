import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.assessment import (
    Assessment,
    AssessmentResponse,
    DomainScore,
    SubdomainScore,
)


class AssessmentRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, child_id: uuid.UUID) -> Assessment:
        assessment = Assessment(child_id=child_id)
        self.db.add(assessment)
        await self.db.flush()
        return assessment

    async def get_by_id(self, assessment_id: uuid.UUID) -> Assessment | None:
        result = await self.db.execute(
            select(Assessment)
            .where(Assessment.id == assessment_id)
            .options(
                selectinload(Assessment.responses),
                selectinload(Assessment.domain_scores),
                selectinload(Assessment.subdomain_scores),
            )
            # Callers re-read after writing; refresh collections already loaded in this session
            .execution_options(populate_existing=True)
        )
        return result.scalar_one_or_none()

    async def list_for_child(self, child_id: uuid.UUID) -> list[Assessment]:
        result = await self.db.execute(
            select(Assessment)
            .where(Assessment.child_id == child_id)
            .order_by(Assessment.started_at.desc())
            .options(
                selectinload(Assessment.domain_scores),
                selectinload(Assessment.subdomain_scores),
            )
        )
        return list(result.scalars().all())

    async def add_responses(
        self, assessment_id: uuid.UUID, responses: list[dict]
    ) -> list[AssessmentResponse]:
        records = [
            AssessmentResponse(
                assessment_id=assessment_id,
                question_id=r["question_id"],
                answer=r["answer"],
            )
            for r in responses
        ]
        self.db.add_all(records)
        await self.db.flush()
        return records

    async def save_domain_scores(self, assessment_id: uuid.UUID, scores: dict[str, int]) -> None:
        records = [
            DomainScore(assessment_id=assessment_id, domain=domain, score=score)
            for domain, score in scores.items()
        ]
        self.db.add_all(records)
        await self.db.flush()

    async def save_subdomain_scores(self, assessment_id: uuid.UUID, scores: dict[str, int]) -> None:
        records = [
            SubdomainScore(assessment_id=assessment_id, subdomain_code=code, score=score)
            for code, score in scores.items()
        ]
        self.db.add_all(records)
        await self.db.flush()

    async def complete(self, assessment: Assessment) -> Assessment:
        assessment.phase = "complete"
        assessment.completed_at = datetime.now(UTC)
        await self.db.flush()
        return assessment
