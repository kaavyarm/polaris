# Polaris

Personalised support plans for families of neurodivergent children.

Parents answer a 20-question adaptive assessment about their child's needs across six developmental domains. Polaris scores each domain, ranks a curated resource library against the results, and produces a structured support plan — a prioritised list of professionals, assessments, interventions, and daily tools matched to the child's specific profile.

**Live:** [polaris-pi-one.vercel.app](https://polaris-pi-one.vercel.app)

| Support plan | What to do next |
|---|---|
| ![Support plan with three suggested first steps](docs/screenshots/support-plan.png) | ![Resource details with steps for finding local help and trusted links](docs/screenshots/resource.png) |
| **Welcome** | **Journal** |
| ![Welcome screen](docs/screenshots/welcome.png) | ![Journal entry form](docs/screenshots/journal.png) |

---

## What it does

1. **Adaptive assessment** — 20 questions across Communication, Social Interaction, Sensory Processing, Repetitive Behaviours, Emotional Regulation, and Daily Function. Questions branch based on prior answers. No diagnosis required.

2. **Ranked recommendations** — Resources are scored against domain results, journal signal, interaction history, and explicit feedback (tried / helpful / dismissed). The ranking weights are tunable and ablation-tested.

3. **Observation journal** — Parents log moments (good and hard) with intensity ratings. The backend detects patterns over 14-day rolling windows and surfaces them on the dashboard and in the recommendation ranking.

   Signed-in parents can also describe a moment in their own words and have Claude suggest the area, intensity and a summary, which they check before saving. See the [test set and scorer](backend/evals/journal/README.md).

4. **Progress tracking** — Each completed assessment creates a snapshot. Domain trends (improving / stable / declining) are computed across snapshots and shown on a progress dashboard.

5. **Magic-link auth** — Passwordless sign-in via Resend. JWT access tokens (60 min) with rotating refresh tokens (30 days).

---

## Architecture

```
Browser (React + Vite)  ──HTTPS/JSON──►  FastAPI (Fly.io)
                                              │           │
                                              ▼           ▼
                                         PostgreSQL    Redis
                                                         │
                                                         ▼
                                                   Celery Worker
                                                   (scoring pipeline)
```

The frontend is **offline-first**: localStorage is the primary store for the active session. The backend is additive — it persists assessments, runs scoring in the background, and provides longitudinal tracking. The two reconcile gracefully.

See [`docs/architecture.md`](docs/architecture.md) for a full breakdown.

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8 |
| Backend | FastAPI, SQLAlchemy 2.0 (async), Alembic |
| Database | PostgreSQL 16 |
| Queue | Celery + Redis |
| Auth | Magic links, JWT, rotating refresh tokens |
| Email | Resend |
| Analytics | PostHog |
| Frontend hosting | Vercel |
| Backend hosting | Fly.io |

---

## Repository layout

```
backend/          FastAPI application
  app/
    models/       SQLAlchemy ORM models
    schemas/      Pydantic request/response schemas
    routers/      API route handlers
    services/     Business logic (auth, email, recommendations)
    repositories/ Database access layer
    logic/        Pure scoring and ranking functions
    tasks/        Celery background tasks
  alembic/        Database migrations
  tests/          Unit + integration test suite

frontend/         React application
  src/
    components/   Shared UI components
    hooks/        Data-fetching hooks
    pages/        Page-level components
    services/     API client
    logic/        Client-side scoring engine
    data/         Resource library, question bank

docs/             Architecture, algorithm design, responsible design notes
tests/            Cross-cutting integration tests
```

---

## Local development

### Prerequisites

- Python 3.12+
- Node.js 20+
- Docker (for PostgreSQL + Redis)

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # edit DATABASE_URL, JWT_SECRET etc.
docker compose up -d db redis
alembic upgrade head
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env.local
npm run dev
```

### Tests

```bash
# Backend unit tests (no DB required)
cd backend && pytest tests/ -k "not integration"

# Frontend unit tests
cd tests && npm test

# Browser and accessibility tests
cd frontend && npx playwright install chromium && VITE_AI_SUGGESTIONS=true npm run build && npm run test:e2e
```

---

## Design notes

- [`docs/algorithm.md`](docs/algorithm.md) — how resources are ranked and how journal signal feeds into ranking
- [`docs/responsible_design.md`](docs/responsible_design.md) — how the app avoids diagnostic overreach and protects user data
- [`docs/architecture.md`](docs/architecture.md) — full system design and component breakdown
