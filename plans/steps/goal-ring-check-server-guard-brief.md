# Goal ring check: server-side once-per-day guard

Model verdict: Opus-level care wanted for DB logic, but the change is a thin wrapper with tests; Sonnet is enough.

## Scope (Ward: "do the server side guard")

Follow-up to the ring check PR (review findings M1/M2). The ring check is now enforced in the database and identified explicitly.

- Migration `20261226090000_goal_ring_check.sql`: entry source `ring` added to the check constraint; `public.add_goal_entry` wrapped. A `ring` call must be an add of exactly 1 with no note (22023 otherwise). Under the goal lock, a second active ring check by the same person on the goal's own day (`goal_zone`/`goal_today`) answers `already_checked` and records nothing. Otherwise the earlier function runs and the new entry is tagged `ring`. Reversing the entry frees the day.
- API: `source: "ring"` accepted; `already_checked` maps to `409 already-checked`; UI toast "Already checked today." and the page refreshes to the checked state.
- Rings send `ring`; the ring reads "checked today" from `source === "ring"` entries (no more guessing from widget entries of 1). The Goal widget form keeps `widget`.

## Decisions

- Entries made before the release keep `widget` and are not counted: the first ring check after release adds normally.
- Per person: another member's check is independent.
- No backfill; rollback note is in the migration header (forward-only).

## Tests

DB: `tests/db/rls/goal-ring-check.test.sql` (new, runs on CI; not runnable locally, no Postgres here). Unit: goals API route, mini ring, ring action. Local: tsc, eslint, relevant vitest.

## Review (reviews/steps/goal-ring-check-server-guard-review.md)

Verdict PASS (0 BLOCKER, 0 HIGH). Fixed M1 (far-timezone day boundary test). Not done: M2 (a parallel-session concurrency test; the guard relies on the goal row lock `goal_lock ... for update`, same as the other goal writes), and the LOW findings (see report).
