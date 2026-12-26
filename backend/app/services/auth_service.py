"""
Magic-link auth flow:
1. POST /auth/request  → create token, email link via Resend
2. POST /auth/verify   → validate token → return JWT + refresh token
3. POST /auth/refresh  → rotate refresh token → return new JWT
4. POST /auth/logout   → revoke refresh token
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.repositories.user_repository import UserRepository
from app.services.email_service import send_magic_link


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _make_access_token(user_id: uuid.UUID) -> str:
    expire = datetime.now(UTC) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode(
        {"sub": str(user_id), "exp": expire},
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )


def decode_access_token(token: str) -> uuid.UUID | None:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        user_id = payload.get("sub")
        return uuid.UUID(user_id) if user_id else None
    except (JWTError, ValueError):
        return None


class AuthService:
    def __init__(self, db: AsyncSession):
        self.repo = UserRepository(db)
        self.db = db

    async def request_magic_link(self, email: str) -> str:
        """Create a magic-link token and return the raw token (to be emailed)."""
        user, _ = await self.repo.get_or_create(email)

        raw_token = secrets.token_urlsafe(32)
        token_hash = _hash_token(raw_token)
        expires_at = datetime.now(UTC) + timedelta(minutes=settings.magic_link_expire_minutes)
        await self.repo.create_magic_link_token(user.id, token_hash, expires_at)
        await self.db.commit()

        send_magic_link(user.email, raw_token)
        return raw_token

    async def verify_magic_link(self, raw_token: str) -> tuple[str, str] | None:
        """Exchange a raw magic-link token for an access token + refresh token."""
        token_hash = _hash_token(raw_token)
        record = await self.repo.get_magic_link_token(token_hash)

        if not record:
            return None
        if record.used_at is not None:
            return None
        if record.expires_at < datetime.now(UTC):
            return None

        await self.repo.consume_magic_link_token(record)

        access_token = _make_access_token(record.user_id)
        raw_refresh = secrets.token_urlsafe(32)
        refresh_expires = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)
        await self.repo.create_refresh_token(
            record.user_id, _hash_token(raw_refresh), refresh_expires
        )
        await self.db.commit()

        return access_token, raw_refresh

    async def refresh_access_token(self, raw_refresh: str) -> tuple[str, str] | None:
        """Rotate a refresh token and return a new access + refresh token pair."""
        record = await self.repo.get_refresh_token(_hash_token(raw_refresh))

        if not record:
            return None
        if record.revoked_at is not None:
            return None
        if record.expires_at < datetime.now(UTC):
            return None

        await self.repo.revoke_refresh_token(record)

        access_token = _make_access_token(record.user_id)
        raw_new_refresh = secrets.token_urlsafe(32)
        new_expires = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)
        await self.repo.create_refresh_token(
            record.user_id, _hash_token(raw_new_refresh), new_expires
        )
        await self.db.commit()

        return access_token, raw_new_refresh

    async def logout(self, raw_refresh: str) -> bool:
        record = await self.repo.get_refresh_token(_hash_token(raw_refresh))
        if not record or record.revoked_at is not None:
            return False
        await self.repo.revoke_refresh_token(record)
        await self.db.commit()
        return True

    async def delete_account(self, user_id: uuid.UUID) -> None:
        """Permanently delete the user and everything recorded about their children."""
        await self.repo.delete_with_all_data(user_id)
        await self.db.commit()
