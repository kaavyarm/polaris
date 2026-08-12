# Polaris — Architecture

## System overview

```
Browser (React + Vite)
    │
    │  HTTPS / JSON API
    ▼
FastAPI (uvicorn, 2 workers)
    │           │
    │           ▼
    │       Celery Worker ──► Celery Beat (scheduled tasks)
    │           │
    ▼           ▼
PostgreSQL 16         Redis 7
(primary store)       (Celery broker + result backend
                       + optional recommendation cache)
```

The frontend is **offline-first**: localStorage is the primary store for the current assessment session. The backend is additive — it persists assessments, runs the scoring pipeline in the background, and provides longitudinal progress tracking. The two can diverge and reconcile gracefully.

---

## Components

### Frontend (`frontend/`)

| Layer | Technology |
|---|---|
| Framework | React 19 + Vite 8 |
| State | `useState` / `useEffect` / custom hooks |
| Persistence | localStorage (primary), REST API (sync) |
| Analytics | PostHog (opt-in via `VITE_POSTHOG_KEY`) |
| E2E tests | Playwright |

Key hooks: `useAssessment`, `useAuth`, `useInteractions`, `useJournal`, `useProgress`.

### Backend (`backend/`)

| Layer | Technology |
|---|---|
| Framework | FastAPI 0.115+ |
| ORM | SQLAlchemy 2.0 async (asyncpg driver) |
| Migrations | Alembic |
| Auth | Magic-link email → JWT + refresh token rotation |
| Task queue | Celery 5.4 + Redis |
| Rate limiting | slowapi (per-IP) |
| Linting | ruff |

Layer ordering: **Routers → Services → Repositories → Models**.  
Routers never touch the ORM directly; repositories never contain business logic.

### Database (`PostgreSQL 16`)

Migration head: `006_background_tasks`

**Core tables:** `users`, `children`, `assessments`, `assessment_responses`, `domain_scores`, `subdomain_scores`, `recommendation_snapshots`, `resource_interactions`, `journal_entries`, `detected_patterns`, `progress_snapshots`, `background_tasks`, `refresh_tokens`

**Views:** `child_score_trajectory`, `journal_weekly_intensity`

### Infrastructure

- **Dev:** `docker-compose.yml` — PostgreSQL + Redis + API + Celery worker + Celery beat
- **Production:** `docker-compose.prod.yml` — adds PgBouncer, non-root app user, named volumes
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`) — lint, unit tests, integration tests (real DB), E2E (Playwright), Docker build; Docker push to ghcr.io on merge to main
- **Deployment targets:** Fly.io (`fly.toml`) + Vercel for frontend (`frontend/vercel.json`)

---

## Data flow: assessment completion

```
Browser                    FastAPI               Celery Worker
   │                          │                       │
   │─── POST /assessments ───►│                       │
   │◄── 201 {id} ────────────│                       │
   │                          │                       │
   │─── POST /responses ─────►│                       │
   │◄── 200 ─────────────────│                       │
   │                          │                       │
   │─── POST /complete ──────►│                       │
   │                          │── enqueue task ──────►│
   │◄── 202 {task_id} ───────│                       │── score()
   │                          │                       │── get_recommendations()
   │─── GET /task-status ────►│                       │── create progress_snapshot
   │◄── {status: "pending"} ─│                       │
   │                          │                       │── update background_task
   │─── GET /task-status ────►│                       │   status → success
   │◄── {status: "success"} ─│                       │
   │                          │                       │
   │─── GET /dashboard ──────►│                       │
   │◄── longitudinal data ───│                       │
```

---

## Algorithm versioning

The algorithm version string (currently `"2.0.0"`) is stored in every `recommendation_snapshot` row. Bump it in `backend/app/logic/recommendations.py` (`ALGORITHM_VERSION`) and `frontend/src/logic/recommendationEngine.js` (doc comment) whenever ranking weights or component definitions change. This allows longitudinal comparison of snapshots across algorithm versions.
