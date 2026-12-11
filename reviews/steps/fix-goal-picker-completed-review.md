# Review: fix/goal-progress-picker-completed-today

Verdict: PASS

Scope reviewed: `git diff HEAD~1` (goal-widget-settings.tsx, new goal-widget-settings.test.tsx, brief). Client-only change, no migration.

## Correctness

- Root cause is right. `get_goals` (20261216090000_review_low_db_followup.sql): `active` keeps status active/overdue only; `completed` is `achieved and series_id is null`. An achieved period of a recurring series is in neither view, so the picker never saw it. The `series` array in the same response carries `current` (period containing today, any status), so the fix offers `current` when `status === 'achieved'`.
- No duplicates: `listed.some(id)` guards; an open current period is already in `active` and is not added (test 2). A period id can only belong to one series.
- Widget body works for a period id: `GoalProgressWidget` reads by id (`readGoal`), checks context and non-archived, and `GoalProgressWidgetBody` fetches `goalEndpoint(id)`. Achieved shows "Achieved". Checked by reading code; not run.
- Cases: archived period gives status `archived`, so not offered (matches "archived leaves widgets"). Paused/ended series: `current` is still offered when achieved, consistent with active view (goal_status ignores series state); soft-deleted series excluded by get_goals. Personal vs Home: series are filtered by the same context as the goals, so no cross-context leak. Series with no current period (`null`) handled via optional chaining.
- Option label uses series title; period goals carry the series title, and the existing `goalAchievedOption` suffix applies.

## Security

No new endpoints or data; uses data the viewer already receives from the authorized RPC. The server re-checks the chosen id on render. No issue.

## Findings

- LOW: Pre-existing semantics: the widget pins one period id, so after the period rolls it keeps showing that (now past) period. Same as for open periods; not a regression, but the picker choice is per period, not per series.
- LOW: `mini-ring-settings.tsx` has the same active-only picker and still cannot select an achieved period. Explicitly deferred in the brief (PR 216 conflict); worth a follow-up ticket.
- LOW: Doc comment line in goal-widget-settings.tsx exceeds ~100 columns after the appended text (cosmetic; prettier does not rewrap comments).
- LOW: Test does not cover a paused/ended series or an archived current period; behaviour is by design but unasserted. Test 1 also relies on `goalSeriesDetail` assuming `current` is defined.

## Checks

Requirements: met. Cross-Home isolation: unchanged. Permissions: server-side. Secrets: none. Input validation: Zod-parsed list shape. Migration safety: n/a. Tests: both new cases meaningful (value of option asserted). Accessibility: unchanged native select. Performance: O(n*m) over small lists. Maintainability: small, commented. Not run by reviewer: tests/lint (author reports pass).
