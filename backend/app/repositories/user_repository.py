import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.background_task import BackgroundTask
from app.models.child import Child
from app.models.user import MagicLinkToken, RefreshToken, User


class UserRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_email(self, email: str) -> User | None:
        result = await self.db.execute(select(User).where(User.email == email))
        return result.scalar_one_or_none()

    async def get_by_id(self, user_id: uuid.UUID) -> User | None:
        result = await self.db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def create(self, email: str) -> User:
        user = User(email=email)
        self.db.add(user)
        await self.db.flush()
        return user

    async def get_or_create(self, email: str) -> tuple[User, bool]:
        user = await self.get_by_email(email)
        if user:
            return user, False
        user = await self.create(email)
        return user, True

    async def delete_with_all_data(self, user_id: uuid.UUID) -> None:
        # Task records only lose their child_id on cascade, so remove them explicitly
        children = select(Child.id).where(Child.user_id == user_id)
        await self.db.execute(delete(BackgroundTask).where(BackgroundTask.child_id.in_(children)))
        # Everything else is removed by ON DELETE CASCADE from users
        await self.db.execute(delete(User).where(User.id == user_id))

    async def create_magic_link_token(
        self, user_id: uuid.UUID, token_hash: str, expires_at: datetime
    ) -> MagicLinkToken:
        token = MagicLinkToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
            created_at=datetime.now(UTC),
        )
        self.db.add(token)
        await self.db.flush()
        return token

    async def get_magic_link_token(self, token_hash: str) -> MagicLinkToken | None:
        result = await self.db.execute(
            select(MagicLinkToken).where(MagicLinkToken.token_hash == token_hash)
        )
        return result.scalar_one_or_none()

    async def consume_magic_link_token(self, token: MagicLinkToken) -> None:
        token.used_at = datetime.now(UTC)
        await self.db.flush()

    async def create_refresh_token(
        self, user_id: uuid.UUID, token_hash: str, expires_at: datetime
    ) -> RefreshToken:
        token = RefreshToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
            created_at=datetime.now(UTC),
        )
        self.db.add(token)
        await self.db.flush()
        return token

    async def get_refresh_token(self, token_hash: str) -> RefreshToken | None:
        result = await self.db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        )
        return result.scalar_one_or_none()

    async def revoke_refresh_token(self, token: RefreshToken) -> None:
        token.revoked_at = datetime.now(UTC)
        await self.db.flush()
