# S50 · Health endpoint — brief

**Branch:** `feat/health-endpoint`. **Model:** Sonnet is enough (one small public route, no auth or RLS logic).
**Source:** `docs/release-readiness.md` (monitoring plan, "`/api/health` endpoint (new small step)"); S49 brief ("Each would be its own small step"); architecture observability strategy B (health checks).
**Done when:** `GET /api/health` returns 200 `{"status":"ok"}` while Supabase answers and 503 `{"status":"unavailable"}` otherwise; no details leak; tests, format, lint, typecheck pass; one independent review; PR open, CI green, not merged.

## Scope

- `apps/web/src/app/api/health/route.ts`: public, anonymous, `no-store`. Calls Supabase Auth's public `/auth/v1/health` with the publishable key and a 4 s timeout; also answers HEAD.
- Unit tests: up, upstream error (no leaked detail), unreachable (no leaked host).
- `docs/release-readiness.md`: monitoring row now names the endpoint; setting up the external monitor stays Ward's one-time task.

## Decisions (defaults picked)

- It checks Supabase Auth, not PostgreSQL directly: no migration, no new function, no data read. It counts as API activity for the free-plan idle pause but does not prove the database layer; a database-level check would need a migration (a possible later step).
- The response carries only up or down, never versions, hostnames, timings or error text.
- No rate limit: the route reads nothing private and does one small upstream call; an uptime monitor calls it every few minutes.

## Not in scope

Privacy notice page, retention jobs, staging, wiring a monitor (Ward: free uptime tool signup, see release-readiness).
