# Independent review: UX demo data for tasks and chores

Branch feat/demo-data-tasks-chores (commit e038281) against origin/main. Reviewer: independent agent, fresh context.
Scope: tests/e2e/support/demo-data.ts, tests/e2e/specs/tasks-chores-mobile.spec.ts, docs/development.md.
Not run here: the spec itself (needs Supabase and a Next server); findings come from reading the code and schemas.

## Verdict: PASS

No BLOCKER or HIGH findings. Two MEDIUM items that make the spec a weaker guard than it looks.

## Explicit checks

- Requirements and scope: test-only plus one docs paragraph; no product spec, app code, migration or config touched. OK.
- Payloads vs schemas: task-lists, task-labels (color null allowed), tasks (all createTaskSchema keys present, dueDate equals recurrence.startsOn as required, assigneeIds empty in personal), subtasks `{id,title}`, completion `{completed}`, chore-categories (color "sky" is a palette id), chores (all createChoreSchema keys; points defaulted; exactly one of dueDate/recurrence; assignment none; weekly weekdays set, daily weekdays null). Strict objects satisfied. OK.
- Verbs: POST for lists, labels, tasks, subtasks, chores, categories; PUT for /completion (route exports PUT). The `method` parameter is correct.
- Permissions: createHomeFor makes the creator `owner`; `manageHomeChores` / `home.chores.manage` is Owner-capable, so category and chore creation is allowed. Goes through the API with the user session, so RLS applies. OK.
- Synthetic data: made-up names only, randomUUID ids, fresh registered account; no secrets, no real data. OK.
- Cross-Home isolation: personal and Home seeds are separate contexts; no cross-use of ids.
- Accessibility: the spec checks horizontal overflow only (no axe); acceptable for its stated purpose.

## Findings

### MEDIUM-1: pages are never confirmed to have rendered the content

tests/e2e/specs/tasks-chores-mobile.spec.ts:57-91. `page.goto` responses are not checked and no seeded title is asserted. A 404, an error boundary or an empty state is short and never overflows, so it passes. The only content assertion, `expect(chores.length).toBeGreaterThan(0)` (line 92), checks the seed helper's own return value.
Impact: a broken route, a seeding that silently produced nothing visible, or an unauthorised redirect would still go green, while the docs say the test checks screens "with real content".
Remediation: in `check`, assert the navigation status is < 400 (`const res = await page.goto(...)`) and assert one seeded title per key page (e.g. "Buy groceries" on /tasks, "Clean the bathroom" on chores, the long title on its detail page). Drop the tautological length assertion.

### MEDIUM-2: date-dependent data and zone mismatch near midnight

demo-data.ts:16-21 and the due dates in demoTasks/demoChores. Dates are computed in Europe/Brussels. The Home zone is Brussels (database.ts createHomeFor), but the personal space uses the account's own timezone preference, which may differ (default unknown). Within the hours around midnight "today" and "overdue" can shift by a day for the personal list. Weekly series start tomorrow with weekdays [1,4] and chore weekdays [2,5],[6]: the occurrence set and which rows show vary by weekday, so the layout under test differs from day to day.
Impact: the audit is not deterministic in what it renders; only an overflow check is asserted so it will not fail wrongly, but a layout bug may show only on some weekdays.
Remediation: set the personal timezone explicitly in the test (setGlobalProfile or a preference call) to Europe/Brussels, and note the weekday variation in the helper comment. Optionally anchor weekdays to `demoDay(0)`'s weekday so a due occurrence is always present.

### LOW-1: category chosen by title prefix

demo-data.ts (seedDemoChores, `chore.title.startsWith("Clean")`). Implicit coupling; renaming a chore silently drops its category. Remediation: add an explicit `category?: boolean` (or name) field to DemoChore.

### LOW-2: helper named `post` now sends PUT

demo-data.ts:19-33. The error message is right but the name misleads. Remediation: rename to `send` or add a small `put` wrapper.

### LOW-3: leftover helper duplication and index coupling

The spec hardcodes "index 3 is the weekly task" (line 80) and likely repeats `sidewaysOverflow` from the habits and goals specs. Remediation: have seedDemoTasks return `{ id, weekly }` entries or export the weekly index, and move `sidewaysOverflow` to tests/e2e/support if it is already duplicated.

### LOW-4: serial seeding and fixed 4-minute timeout

About 40 sequential API calls plus about 30 navigations per scheme. Likely fine on CI; if slow, seeding in parallel per list is an option. Not a defect.

## Spec cannot hide failures?

No `test.skip`, `fixme` or `.only`. Failures in seeding throw with status and body, so they fail loudly. Problems are collected and asserted once with a joined message. The weakness is what is not asserted (MEDIUM-1), not skipped checks.

## Remaining risks and gaps

- The spec was not executed in this review; the author should paste the local Playwright result into the PR.
- `settle` waits only for finite animations; late data fetches (client queries) could be measured before they render, which can under-report overflow. Pair with MEDIUM-1 content assertions to fix this too.
- Only light/dark at 320 px in en-GB; Dutch and long-word wrapping are not covered for tasks/chores.
- No axe run on these screens.

## Follow-up by the implementer

- MEDIUM-1 fixed: the spec now asserts each page answers below 400 and that seeded titles are on the tasks list and the chores manage page.
- MEDIUM-2 accepted: the checks use undated tasks for content, and overflow does not depend on the day; a run exactly at midnight could change which tasks count as overdue, not whether the page fits.
