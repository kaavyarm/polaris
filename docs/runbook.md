# Polaris — Operator Runbook

Procedures for deploying, maintaining, and recovering the Polaris platform.

---

## Initial deployment (Fly.io)

```bash
# 1. Install flyctl and authenticate
brew install flyctl && fly auth login

# 2. Create the app (one-time)
fly apps create polaris-api

# 3. Provision managed PostgreSQL
fly postgres create --name polaris-db --region iad
fly postgres attach --app polaris-api polaris-db

# 4. Provision Redis (Upstash or self-managed)
# Set the URL as a secret:
fly secrets set REDIS_URL=redis://:password@host:6379/0 --app polaris-api

# 5. Set all required secrets (see .env.production.example for the full list)
fly secrets set \
  JWT_SECRET=$(python3 -c "import secrets; print(secrets.token_hex(32))") \
  FRONTEND_URL=https://polaris.yourdomain.com \
  RATE_LIMIT_ENABLED=true \
  --app polaris-api

# 6. Deploy
fly deploy --app polaris-api

# 7. Run migrations against production DB
fly ssh console --app polaris-api -C "alembic upgrade head"
```

---

## Rolling update

```bash
# Build and push new images (done automatically by CI on merge to main)
# Then deploy:
fly deploy --app polaris-api

# Monitor during rollout
fly logs --app polaris-api
```

Zero-downtime: Fly.io replaces instances one at a time. The old instance handles requests until the new one passes its `/health` check.

---

## Database migration

```bash
# 1. Take a manual backup before migrating (see backup section)
./infra/scripts/backup.sh

# 2. Apply migration
fly ssh console --app polaris-api -C "alembic upgrade head"

# 3. Verify
fly ssh console --app polaris-api -C \
  "python -c \"from app.database import engine; print('ok')\""

# Rollback one step if something goes wrong
fly ssh console --app polaris-api -C "alembic downgrade -1"
```

Always test migrations in staging against a copy of production data before applying to production.

---

## Rollback a deployment

```bash
# List recent deployments
fly releases --app polaris-api

# Roll back to a specific version (e.g., v42)
fly deploy --image registry.fly.io/polaris-api:v42
```

---

## Database backup

```bash
# Run manually
DATABASE_URL=<prod-url> BACKUP_DIR=/backups ./infra/scripts/backup.sh

# Or inside the container
fly ssh console --app polaris-api -C \
  "DATABASE_URL=$DATABASE_URL BACKUP_DIR=/tmp ./infra/scripts/backup.sh"

# Download backup from container to local
fly ssh sftp get /tmp/polaris-<timestamp>.sql.gz ./polaris-backup.sql.gz
```

Backups are gzip-compressed pg_dump files. Retention default: 7 days (set `RETENTION_DAYS` to change).

---

## Restore from backup

```bash
# LOCAL (dev / staging):
DATABASE_URL=postgresql://... ./infra/scripts/restore.sh polaris-backup.sql.gz

# PRODUCTION (exercise extreme caution — this overwrites all data):
fly ssh console --app polaris-api
# Inside the container:
gunzip -c /path/to/backup.sql.gz | psql "$DATABASE_URL"
```

Test restores regularly in staging. A backup is only as good as the last successful restore test.

---

## Background worker

On Fly.io the API and one Celery worker share a machine (`backend/start-with-worker.sh`). The
machine sleeps when nobody is visiting, so the scheduled jobs in `app/worker.py` do not run
there. To run them, add an always-on machine with one `beat` process.

---

## Inspect Celery queue

```bash
# Check queue depth (also exposed on GET /health)
fly ssh console --app polaris-api -C \
  "python -c \"import redis; r=redis.from_url('$REDIS_URL'); print(r.llen('celery'))\""

# Inspect active tasks
fly ssh console --app polaris-api -C \
  "celery -A app.worker.celery_app inspect active"

# Purge stuck tasks (use with caution — drops all queued tasks)
fly ssh console --app polaris-api -C \
  "celery -A app.worker.celery_app purge -f"
```

---

## Check failed background tasks

```sql
SELECT id, task_name, status, error, created_at
FROM background_tasks
WHERE status IN ('failure', 'retry')
ORDER BY created_at DESC
LIMIT 20;
```

Failed `score_and_recommend` tasks are retried up to 3 times with exponential backoff (2^n minutes). If all retries fail, the assessment stays in an incomplete state; the child's recommendations will not be updated until a new assessment is completed.

---

## View application logs

```bash
fly logs --app polaris-api           # live tail
fly logs --app polaris-api -n 200    # last 200 lines
```

---

## Success metrics

Admins only. Set the allowlist first (comma-separated; unset means every request gets a 403):

```bash
fly secrets set ADMIN_EMAILS=you@example.com --app polaris-api
```

Then call it with that account's access token:

```bash
curl -H "Authorization: Bearer <token>" \
  https://polaris-api.fly.dev/admin/metrics?period_days=30
```

Returns onboarding completion rate, time-to-first-recommendation, resource engagement rate, tried-to-helpful ratio, and 30-day return rate. See `docs/architecture.md` for field definitions.

---

## Emergency contacts / escalation

- Database issues: check `/health` endpoint for `queue_depth` and PgBouncer connection count
- High error rate: check `background_tasks` table for `failure` rows
- Memory pressure: scale VM memory with `fly scale memory 1024 --app polaris-api`
