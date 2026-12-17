# Goal ring check once per day

Model verdict: Sonnet is enough (small UI/server-read change, no auth/RLS/DB change).

## Scope

The ring widgets (mini ring, multi ring) added +1 per tap to a measurable goal. Now the check counts once per goal per day: after the viewer has added one from a ring today, the pill becomes "Checked today ... Tap to undo" and tapping it reverses that entry (existing `PATCH entries/:id {action: reverse}`), after which it can be added again.

## Decisions / defaults

- "Today" = the goal's own day (`goal.timeZone` / `goal.today`), same as the rest of goal logic (review H1 fixed).
- Counts only the viewer's own active `contribution` entries with `source = widget` and quantity 1. Adds made in the Goals app do not block the ring.
- If the entries cannot be read, no ring action is shown (never risk a second add).
- No DB/RLS change: reversal is the existing own-entry reverse, checked again by the database.
- Habits and completion goals (achieve) unchanged.

## Files

ring-action.tsx (new `goal-checked` action), mini-ring.tsx (reads newest entries, `timeZone` prop), multi-ring.tsx, widget-content.tsx, en/nl messages, tests (mini-ring, multi-ring, ring-action).

## Tests (local, relevant only)

tsc, eslint, vitest dashboard + i18n: 216 passed.

## Review (reviews/steps/goal-check-once-per-day-review.md)

Fixed: H1 (goal's own day, timezone plumbing removed), L3 (only entries the viewer may still reverse).
Accepted, needs Ward's decision (would need a DB migration): M1 once-per-day is enforced in the UI only (a stale tab can still add twice); M2 a ring check is recognised as "my active widget entry of exactly 1 today", so a 1-unit add from the Goal widget form counts as the check. A dedicated `ring` entry source + server-side check would fix both. L1 (first 50 entries only), L2 (extra read), L6 (checked-state feedback) left as is.
