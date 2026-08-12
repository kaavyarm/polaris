import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.recommendation import RecommendationSnapshot


class RecommendationRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        assessment_id: uuid.UUID,
        algorithm_version: str,
        payload: dict,
        ranking_inputs: dict,
        ranking_components: dict | None = None,
    ) -> RecommendationSnapshot:
        snapshot = RecommendationSnapshot(
            assessment_id=assessment_id,
            algorithm_version=algorithm_version,
            payload=payload,
            ranking_inputs=ranking_inputs,
            ranking_components=ranking_components,
        )
        self.db.add(snapshot)
        await self.db.flush()
        return snapshot

    async def get_latest_for_assessment(
        self, assessment_id: uuid.UUID
    ) -> RecommendationSnapshot | None:
        result = await self.db.execute(
            select(RecommendationSnapshot)
            .where(RecommendationSnapshot.assessment_id == assessment_id)
            .order_by(RecommendationSnapshot.generated_at.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()

    async def get_latest_for_child(self, child_id: uuid.UUID) -> RecommendationSnapshot | None:
        from app.models.assessment import Assessment

        result = await self.db.execute(
            select(RecommendationSnapshot)
            .join(Assessment, RecommendationSnapshot.assessment_id == Assessment.id)
            .where(Assessment.child_id == child_id)
            .order_by(RecommendationSnapshot.generated_at.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()
