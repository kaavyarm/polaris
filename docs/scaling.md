# Polaris — Scaling Strategy

This document describes when and how to scale each part of the system as the user base grows.

---

## Current bottlenecks (by user count)

| Scale | Likely bottleneck | Action |
|---|---|---|
| < 1 000 children | None | Default config is fine |
| 1 000 – 10 000 | Full recommendation re-computation on every API call | Enable recommendation cache |
| 10 000 – 100 000 | PostgreSQL query time on large `journal_entries` / `resource_interactions` | Materialise views, add table partitioning |
| > 100 000 | Single PostgreSQL instance | Read replicas, connection pooling (PgBouncer already in prod) |

---

## Recommendation caching

**When:** When `GET /recommendations/children/{id}` takes > 100ms at P95.

**How:** Set `RECOMMENDATION_CACHE_TTL=300` (5 minutes) in production env. The router checks Redis before computing. The cache is keyed by `{child_id}:{snapshot_id}` and only applies when there are no feedback interactions (most common case for new users).

**Invalidation:** Cache expires naturally via TTL. When a new assessment completes (new snapshot_id), the old cache key is never hit again. For users with active interactions, re-ranking is always live (cache bypassed).

```bash
# Enable in production
RECOMMENDATION_CACHE_TTL=300
```

---

## Materialising PostgreSQL views

The views `child_score_trajectory` and `journal_weekly_intensity` are computed on every query. At scale, materialise them:

```sql
-- Run once to create the materialised view
CREATE MATERIALIZED VIEW child_score_trajectory_mat AS
  SELECT * FROM child_score_trajectory;

CREATE UNIQUE INDEX ON child_score_trajectory_mat (child_id, snapshot_date);

-- Refresh on a schedule (add to Celery beat)
REFRESH MATERIALIZED VIEW CONCURRENTLY child_score_trajectory_mat;
```

Add a `refresh_materialized_views` Celery beat task (daily) in `backend/app/tasks/scheduled_tasks.py`. The `CONCURRENTLY` flag allows reads during refresh (requires the unique index).

---

## Table partitioning

**`journal_entries`** — partition by `created_at` month when row count > 5M:

```sql
-- New partitioned table (requires data migration)
CREATE TABLE journal_entries_new (
  LIKE journal_entries INCLUDING ALL
) PARTITION BY RANGE (created_at);

CREATE TABLE journal_entries_2026_01
  PARTITION OF journal_entries_new
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
-- ... add partitions via Celery beat task monthly
```

**`assessment_responses`** — partition by `assessment_id` range if assessments exceed 10M rows.

---

## API horizontal scaling

The FastAPI app is stateless — scale horizontally behind a load balancer. The Celery worker is also stateless; add more worker replicas by scaling the `worker` service in docker-compose or adding machines on Fly.io:

```bash
fly scale count worker=4
```

Celery beat must remain a **single instance** (one scheduler per cluster). On Fly.io, use `fly scale count beat=1` and ensure it is never auto-stopped.

---

## PgBouncer tuning

Current production settings: `pool_mode = session`, `max_client_conn = 100`, `default_pool_size = 20`.

If API worker count grows past 8, bump `default_pool_size`:

```ini
default_pool_size = 40
max_client_conn = 200
```

Switch to `pool_mode = transaction` for higher throughput, but add `?prepared_statement_cache_size=0` to the DATABASE_URL (already included in the production template).

---

## Read replica

When the primary PostgreSQL instance CPU > 70% sustained:

1. Create a read replica (Railway / RDS / Fly Postgres supports this)
2. Add `DATABASE_URL_REPLICA` to config
3. Route read-only queries (GET endpoints) to the replica via a second SQLAlchemy engine

The admin metrics endpoint (`GET /admin/metrics`) is the first candidate for replica routing since it does only aggregate reads.
