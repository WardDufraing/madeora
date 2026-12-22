# Household balance chart (adults only)

Ward, 2026-12-22: "Build all" (decision 4 of the dashboard reel brief: adults-only balance chart).

## Scope / decisions

- New Home dashboard widget `household-balance` (Home and source-Home surfaces; never a Household Display widget).
- Shows, per adult member, completed chores of the current week or month (setting: week default, month) with a
  share bar (largest-remainder whole percents, add up to 100). Members listed by name, never by count; no ranks,
  no points, no trend, wording "a split, not a score". Zero is shown.
- Adults only: `public.get_household_balance` answers a child viewer with `visible:false` and no numbers; the widget
  shows "Only for adults". Only adult (non-child) members are counted and listed, so no child workload is exposed.
- Counts = completed chore occurrences credited to the contributor (same source as the leaderboard's "completed").
- Spec note: the chore history section says "Not included: workload comparisons" for the history feature; this
  widget is a separate, owner-approved dashboard addition (Ward), kept neutral and adult-only.
- Deferred/not built: children's view, guardian-only narrowing (adult = any non-child member), points-based balance.

## Files

- supabase/migrations/20261228090000_household_balance.sql, tests/db/rls/household_balance.test.sql
- apps/web/src/points/balance.ts(+test), data.ts, components/points/points-widgets.tsx (+ test)
- registry/labels/settings/preview/sizing wiring, en/nl messages, database.types.ts

## Tests (local, relevant only)

tsc, prettier, eslint clean; vitest dashboard/points/i18n/components: pass. DB test runs on CI.

## Review (reviews/steps/household-balance-review.md): PASS, 0 blocker/high

- MEDIUM opt-out: fixed, members who opted out of points comparisons (leaderboard participation) are left out.
- MEDIUM test gaps (period boundary, deleted chores, left members): accepted, listed as follow-up.
