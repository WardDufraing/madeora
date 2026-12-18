# Widget redesign: tasks "completed today" count

Scope: new RPC `public.count_tasks_done_today(p_home_id, p_timezone)` (migration `20261227090000_tasks_done_today.sql`): number of tasks completed on the context's current day, same visibility as `list_tasks` (Personal space or a Home the caller belongs to, `require_task_context`); a Home uses its own time zone, Personal uses the caller's zone passed as an IANA name (validated against `pg_timezone_names`, UTC if omitted). Only a number is returned. The tasks widget (unfiltered, no list chosen) shows a quiet line "N tasks completed today" when N > 0.

Not verifiable locally (no Docker/Supabase): the SQL tests (`tests/db/rls/tasks.test.sql`) and the hand-added entry in `packages/database/src/database.types.ts` (`pnpm db:types --check`) are first run by CI; fix on the PR if CI differs.

Rollback: additive function only; drop it to roll back.

Checks: tsc, eslint, prettier, vitest widget-data, widget-content, i18n (77 passed).

## Review outcome

CHANGES_REQUIRED (1 BLOCKER, 2 MEDIUM, 3 LOW). Fixed: test used the wrong SQLSTATE (now follows the shopping_today pattern: an unknown or overlong zone counts UTC, no error, test updated); no pg_timezone_names lookup, 64-char cap; instant range instead of a per-row date cast; archived lists left out as in list_tasks; comment says the zone is ignored for a Home. Not done: SQL tests for a Home count (cannot run SQL locally; CI is the first run).
