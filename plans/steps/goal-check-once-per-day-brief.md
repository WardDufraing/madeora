# Goal ring check once per day

Model verdict: Sonnet is enough (small UI/server-read change, no auth/RLS/DB change).

## Scope
The ring widgets (mini ring, multi ring) added +1 per tap to a measurable goal. Now the check counts once per goal per day: after the viewer has added one from a ring today, the pill becomes "Checked today ... Tap to undo" and tapping it reverses that entry (existing `PATCH entries/:id {action: reverse}`), after which it can be added again.

## Decisions / defaults
- "Today" = calendar day in the Home's timezone (Home dashboard) or the viewer's timezone (personal dashboard).
- Counts only the viewer's own active `contribution` entries with `source = widget` and quantity 1. Adds made in the Goals app do not block the ring.
- If the entries cannot be read, no ring action is shown (never risk a second add).
- No DB/RLS change: reversal is the existing own-entry reverse, checked again by the database.
- Habits and completion goals (achieve) unchanged.

## Files
ring-action.tsx (new `goal-checked` action), mini-ring.tsx (reads newest entries, `timeZone` prop), multi-ring.tsx, widget-content.tsx, en/nl messages, tests (mini-ring, multi-ring, ring-action).

## Tests (local, relevant only)
tsc, eslint, vitest dashboard + i18n: 216 passed.
