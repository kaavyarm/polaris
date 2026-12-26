import asyncio
from collections.abc import Coroutine
from typing import Any


def run_async(coro: Coroutine[Any, Any, Any]) -> Any:
    """
    Run a coroutine from a synchronous Celery task.

    Each asyncio.run() creates a new event loop, but pooled asyncpg connections stay
    bound to the loop that opened them. Dispose of the pool before the loop closes so
    the next task in this worker process doesn't pick up a dead connection.
    """

    async def _main() -> Any:
        from app.database import engine

        try:
            return await coro
        finally:
            await engine.dispose()

    return asyncio.run(_main())
