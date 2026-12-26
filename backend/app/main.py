import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.config import settings
from app.limiter import limiter
from app.middleware import SecurityHeadersMiddleware
from app.routers import (
    admin,
    assessments,
    auth,
    children,
    interactions,
    journal,
    progress,
    recommendations,
)

logger = logging.getLogger(__name__)

app = FastAPI(title="Polaris API", version="0.1.0")

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(admin.router)
app.include_router(auth.router)
app.include_router(children.router)
app.include_router(assessments.router)
app.include_router(recommendations.router)
app.include_router(interactions.router)
app.include_router(journal.router)
app.include_router(journal.suggestions_router)
app.include_router(progress.router)


@app.get("/health")
async def health():
    queue_depth: int | None = None
    try:
        import redis.asyncio as aioredis

        r = aioredis.from_url(settings.redis_url)
        queue_depth = int(await r.llen("celery"))
        await r.aclose()
    except Exception:
        logger.warning("Health check: could not reach Redis", exc_info=True)
    return {"status": "ok", "queue_depth": queue_depth}
