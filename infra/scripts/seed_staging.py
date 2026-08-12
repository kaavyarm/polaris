#!/usr/bin/env python3
"""Seed the staging database with synthetic test users and children.

Usage:
    DATABASE_URL=postgresql+asyncpg://... python infra/scripts/seed_staging.py
"""

import asyncio
import os
import uuid
from datetime import UTC, datetime

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql+asyncpg://polaris:polaris@localhost:5432/polaris",
)

STAGING_USERS = [
    {"email": "alice@staging.polaris.test", "child_name": "Alice's Child", "age_months": 48},
    {"email": "bob@staging.polaris.test", "child_name": "Bob's Child", "age_months": 36},
    {"email": "carol@staging.polaris.test", "child_name": "Carol's Child", "age_months": 72},
]


async def seed() -> None:
    engine = create_async_engine(DATABASE_URL, echo=False)
    now = datetime.now(UTC)

    async with engine.begin() as conn:
        for row in STAGING_USERS:
            result = await conn.execute(
                text("SELECT id FROM users WHERE email = :email"),
                {"email": row["email"]},
            )
            if result.fetchone():
                print(f"  skip (exists): {row['email']}")
                continue

            user_id = uuid.uuid4()
            child_id = uuid.uuid4()

            await conn.execute(
                text(
                    "INSERT INTO users (id, email, created_at, updated_at) "
                    "VALUES (:id, :email, :ts, :ts)"
                ),
                {"id": user_id, "email": row["email"], "ts": now},
            )
            await conn.execute(
                text(
                    "INSERT INTO children "
                    "(id, user_id, name, age_months, diagnosis_confirmed, created_at, updated_at) "
                    "VALUES (:id, :user_id, :name, :age_months, true, :ts, :ts)"
                ),
                {
                    "id": child_id,
                    "user_id": user_id,
                    "name": row["child_name"],
                    "age_months": row["age_months"],
                    "ts": now,
                },
            )
            print(f"  created: {row['email']} → child {child_id}")

    await engine.dispose()
    print("Staging seed complete.")


if __name__ == "__main__":
    asyncio.run(seed())
