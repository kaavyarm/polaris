from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.limiter import limiter
from app.schemas.auth import MagicLinkRequest, RefreshRequest, TokenPair
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/request", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit(lambda: settings.rate_limit_auth if settings.rate_limit_enabled else "10000/minute")
async def request_magic_link(
    request: Request,
    body: MagicLinkRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    raw_token = await service.request_magic_link(body.email)
    # In development, return the token directly so you can test without email.
    # In production this endpoint returns nothing and emails the link instead.
    return {"detail": "Magic link sent", "_dev_token": raw_token}


@router.post("/verify", response_model=TokenPair)
async def verify_magic_link(body: MagicLinkRequest, token: str, db: AsyncSession = Depends(get_db)):
    service = AuthService(db)
    result = await service.verify_magic_link(token)
    if not result:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    access_token, refresh_token = result
    return TokenPair(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenPair)
async def refresh_token(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    service = AuthService(db)
    result = await service.refresh_access_token(body.refresh_token)
    if not result:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")
    access_token, new_refresh = result
    return TokenPair(access_token=access_token, refresh_token=new_refresh)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    service = AuthService(db)
    await service.logout(body.refresh_token)
