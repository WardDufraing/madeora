# S50 · Health endpoint — brief

**Branch:** `feat/health-endpoint`. **Model:** Sonnet is enough (one small public route, no auth or RLS logic).
**Source:** `docs/release-readiness.md` (monitoring plan, "`/api/health` endpoint (new small step)"); S49 brief ("Each would be its own small step"); architecture observability strategy B (health checks).
**Done when:** `GET /api/health` returns 200 `{"status":"ok"}` while Supabase answers and 503 `{"status":"unavailable"}` otherwise; no details leak; tests, format, lint, typecheck pass; one independent review; PR open, CI green, not merged.

## Scope

- `apps/web/src/app/api/health/route.ts`: public, anonymous, `no-store`. Calls Supabase Auth's public `/auth/v1/health` with the publishable key and a 4 s timeout; also answers HEAD.
- Unit tests: up, upstream error (no leaked detail), unreachable (no leaked host).
- `docs/release-readiness.md`: monitoring row now names the endpoint; setting up the external monitor stays Ward's one-time task.

## Decisions (defaults picked)

- It checks Supabase Auth, not PostgreSQL directly: no migration, no new function, no data read. It proves Supabase Auth is reachable, not the database layer, and is not verified to prevent the free-plan idle pause; a database-level check would need a migration (a possible later step).
- The response carries only up or down, never versions, hostnames, timings or error text.
- No rate limit: the route reads nothing private and does one small upstream call; an uptime monitor calls it every few minutes.

## Not in scope

Privacy notice page, retention jobs, staging, wiring a monitor (Ward: free uptime tool signup, see release-readiness).

## Review (reviews/steps/S50-review.md): PASS, 0 BLOCKER/HIGH

- MEDIUM-1 fixed (env read inside the try, so invalid config answers 503). MEDIUM-2 fixed (comment, brief and release-readiness no longer claim a database check or idle-pause prevention). LOW-1 HEAD test added.
- LOW-2 accepted: no rate limit or cache; one small upstream call per hit. LOW-3 accepted.
