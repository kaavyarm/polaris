from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.logic.recommendations import ALGORITHM_VERSION, get_recommendations
from app.models.recommendation import RecommendationSnapshot
from app.repositories.recommendation_repository import RecommendationRepository


class RecommendationService:
    def __init__(self, db: AsyncSession):
        self.repo = RecommendationRepository(db)
        self.db = db

    async def generate_and_store(
        self,
        assessment_id: uuid.UUID,
        domain_scores: dict,
        subdomain_scores: dict,
        main_concern: str | None,
        child_age: str | None = None,
        diagnoses: list[str] | None = None,
    ) -> RecommendationSnapshot:
        sections = get_recommendations(
            domain_scores, subdomain_scores, main_concern, child_age, diagnoses
        )

        # Strip ranking_components from the display payload; store them separately
        def _strip(resource: dict) -> dict:
            return {k: v for k, v in resource.items() if k != "ranking_components"}

        payload = {
            "Assessments": [_strip(r) for r in sections["Assessments"]],
            "Professionals": [_strip(r) for r in sections["Professionals"]],
            "Interventions": [_strip(r) for r in sections["Interventions"]],
            "Daily Tools & Techniques": [_strip(r) for r in sections["Daily Tools & Techniques"]],
        }

        # Per-resource component breakdown keyed by resource_id
        all_resources = (
            sections["Assessments"]
            + sections["Professionals"]
            + sections["Interventions"]
            + sections["Daily Tools & Techniques"]
        )
        ranking_components = {r["id"]: r["ranking_components"] for r in all_resources}

        ranking_inputs = {
            "domain_scores": domain_scores,
            "subdomain_scores": subdomain_scores,
            "main_concern": main_concern,
            "child_age": child_age,
            "diagnoses": diagnoses,
        }

        snapshot = await self.repo.create(
            assessment_id=assessment_id,
            algorithm_version=ALGORITHM_VERSION,
            payload=payload,
            ranking_inputs=ranking_inputs,
            ranking_components=ranking_components,
        )
        await self.db.commit()
        return snapshot

    async def get_for_assessment(
        self, assessment_id: uuid.UUID
    ) -> RecommendationSnapshot | None:
        return await self.repo.get_latest_for_assessment(assessment_id)

    async def get_for_child(self, child_id: uuid.UUID) -> RecommendationSnapshot | None:
        return await self.repo.get_latest_for_child(child_id)
