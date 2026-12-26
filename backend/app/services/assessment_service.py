from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.logic.scoring import (
    UNIVERSAL_QUESTIONS,
    calculate_section_scores,
    calculate_subdomain_scores,
)
from app.models.assessment import Assessment
from app.repositories.assessment_repository import AssessmentRepository
from app.repositories.progress_repository import ProgressRepository
from app.repositories.recommendation_repository import RecommendationRepository
from app.services.recommendation_service import RecommendationService


class AssessmentService:
    def __init__(self, db: AsyncSession):
        self.repo = AssessmentRepository(db)
        self.rec_repo = RecommendationRepository(db)
        self.db = db

    async def start(self, child_id: uuid.UUID) -> Assessment:
        assessment = await self.repo.create(child_id)
        await self.db.commit()
        return await self.repo.get_by_id(assessment.id)

    async def submit_responses(self, assessment_id: uuid.UUID, responses: list[dict]) -> Assessment:
        assessment = await self.repo.get_by_id(assessment_id)
        if not assessment or assessment.completed_at is not None:
            raise ValueError("Assessment not found or already completed")

        await self.repo.add_responses(assessment_id, responses)
        await self.db.commit()
        return await self.repo.get_by_id(assessment_id)

    async def complete(
        self,
        assessment_id: uuid.UUID,
        main_concern: str | None = None,
        child_age: str | None = None,
        diagnoses: list[str] | None = None,
    ) -> Assessment:
        assessment = await self.repo.get_by_id(assessment_id)
        if not assessment:
            raise ValueError("Assessment not found")
        if assessment.completed_at is not None:
            return assessment

        answers = {r.question_id: r.answer for r in assessment.responses}
        domain_scores = calculate_section_scores(UNIVERSAL_QUESTIONS, answers)
        await self.repo.save_domain_scores(assessment_id, domain_scores)

        await self.repo.complete(assessment)
        await self.db.commit()

        rec_service = RecommendationService(self.db)
        await rec_service.generate_and_store(
            assessment_id=assessment_id,
            domain_scores=domain_scores,
            subdomain_scores={},
            main_concern=main_concern,
            child_age=child_age,
            diagnoses=diagnoses,
        )

        progress_repo = ProgressRepository(self.db)
        await progress_repo.create(
            child_id=assessment.child_id,
            domain_scores=domain_scores,
            subdomain_scores={},
            assessment_id=assessment_id,
        )
        await self.db.commit()

        return await self.repo.get_by_id(assessment_id)

    async def complete_domain(
        self,
        assessment_id: uuid.UUID,
        domain: str,
        indexed_answers: dict[int, str],
        main_concern: str | None = None,
        child_age: str | None = None,
        diagnoses: list[str] | None = None,
    ) -> Assessment:
        assessment = await self.repo.get_by_id(assessment_id)
        if not assessment:
            raise ValueError("Assessment not found")

        subdomain_scores = calculate_subdomain_scores(domain, indexed_answers)
        await self.repo.save_subdomain_scores(assessment_id, subdomain_scores)
        await self.db.commit()

        existing_domain_scores = {ds.domain: ds.score for ds in assessment.domain_scores}
        all_sub_scores = {ss.subdomain_code: ss.score for ss in assessment.subdomain_scores}
        all_sub_scores.update(subdomain_scores)

        rec_service = RecommendationService(self.db)
        await rec_service.generate_and_store(
            assessment_id=assessment_id,
            domain_scores=existing_domain_scores,
            subdomain_scores=all_sub_scores,
            main_concern=main_concern,
            child_age=child_age,
            diagnoses=diagnoses,
        )

        progress_repo = ProgressRepository(self.db)
        await progress_repo.create(
            child_id=assessment.child_id,
            domain_scores=existing_domain_scores,
            subdomain_scores=all_sub_scores,
            assessment_id=assessment_id,
        )
        await self.db.commit()

        return await self.repo.get_by_id(assessment_id)
