# Polaris — Frontend

React + Vite single-page application. Deployed to Vercel.

## Stack

- **React 18** — component model, hooks
- **Vite 6** — dev server, production bundler
- **PostHog** — product analytics (opt-in, GDPR-compliant)

## Key design decisions

**Offline-first.** `localStorage` is the primary store during an active assessment session. The backend is additive — it persists data and provides longitudinal progress, but the core flow works without an account.

**No router.** The app is a single linear flow (onboarding → recommendations → journal/dashboard). Page state is managed with a single `page` string in `App.tsx`, which keeps the bundle small and avoids over-engineering a mostly sequential UX.

**Optimistic updates.** Journal entries and resource interactions update local state immediately and sync to the backend in the background. Failed syncs are logged but don't surface as errors to the user — the local state is always the source of truth for the current session.

## Local development

```bash
npm install
npm run dev        # starts on http://localhost:5173
```

Requires `VITE_API_URL` in `.env.local` pointing at a running backend (default: `http://localhost:8000`).

## Structure

```
src/
  components/     # Shared UI components
  hooks/          # Data-fetching and state hooks
  pages/          # Page-level components (one per route)
  services/       # API client + token store
  logic/          # Pure functions: scoring, recommendations, patterns
  data/           # Static data: resource library, question bank, domain colours
```
