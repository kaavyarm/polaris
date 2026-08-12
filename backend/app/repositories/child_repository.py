import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.assessment import Assessment
from app.models.child import Child


class ChildRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, child_id: uuid.UUID, user_id: uuid.UUID) -> Child | None:
        result = await self.db.execute(
            select(Child).where(Child.id == child_id, Child.user_id == user_id)
        )
        return result.scalar_one_or_none()

    async def list_for_user(self, user_id: uuid.UUID) -> list[Child]:
        result = await self.db.execute(
            select(Child).where(Child.user_id == user_id).order_by(Child.created_at)
        )
        return list(result.scalars().all())

    async def create(self, user_id: uuid.UUID, name: str, date_of_birth: date | None) -> Child:
        child = Child(user_id=user_id, name=name, date_of_birth=date_of_birth)
        self.db.add(child)
        await self.db.flush()
        return child

    async def update(
        self, child: Child, name: str | None, date_of_birth: date | None
    ) -> Child:
        if name is not None:
            child.name = name
        if date_of_birth is not None:
            child.date_of_birth = date_of_birth
        await self.db.flush()
        return child

    async def delete(self, child: Child) -> None:
        await self.db.delete(child)
        await self.db.flush()

    async def get_latest_completed_assessment(self, child_id: uuid.UUID) -> Assessment | None:
        result = await self.db.execute(
            select(Assessment)
            .where(Assessment.child_id == child_id, Assessment.completed_at.isnot(None))
            .order_by(Assessment.completed_at.desc())
            .limit(1)
            .options(selectinload(Assessment.domain_scores))
        )
        return result.scalar_one_or_none()
