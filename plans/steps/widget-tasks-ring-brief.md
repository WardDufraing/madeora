# Widget redesign: tasks "due today" ring

Scope: the tasks dashboard widget (unfiltered view only) shows a small progress ring "N of M due today done" under the open-tasks headline. No migration and no new RPC: the numbers come from the existing `list_task_calendar` read (same visibility as the Tasks page), counting entries with `kind=task`, `role=due`, `date = the context's today`. Read spans yesterday..tomorrow because the Home's own "today" decides. A failed read, no due tasks, or any widget filter hides the ring. Ring is `ProgressRing` (visual only); the sentence is the readable value.

Decisions: "due today" (not "completed today") because the existing RPCs cannot filter by completion date without a migration; overdue tasks are not counted. Ward answered "Built it" to the ring question (taken as "Build it").

Files: `tasks/widget-data.ts` (+ `widget-data.test.ts`), `components/dashboard/widget-content.tsx` (+ test), i18n `TaskWidgets.dueTodayDone` en/nl.

Checks: tsc, eslint, prettier, vitest (dashboard widget-content, i18n, tasks): passed. Full suite on CI.

## Review outcome

CHANGES_REQUIRED (0 BLOCKER/HIGH, 3 MEDIUM, 4 LOW). Fixed: ring hidden when the calendar read is truncated, aria-hidden on the ring number, tests for truncation, call arguments and no-ring case. Checks green (75 tests, tsc, eslint).
