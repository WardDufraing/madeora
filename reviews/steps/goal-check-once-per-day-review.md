# Independent review — `feat/goal-check-once-per-day`

Reviewer: independent review agent (fresh context; not the implementer).
Scope: `/tmp/diff.txt` (`feat/goal-check-once-per-day` vs `main`), 9 files: `mini-ring.tsx`, `multi-ring.tsx`, `ring-action.tsx`, `widget-content.tsx`, the three ring tests, and `en.json` / `nl.json`.

Done-condition reviewed against: the ring's goal check (+1 on a measurable goal) counts once per goal per day. A second tap on the same day reverses that entry instead of adding another. The change must be consistent with existing goal progress logic and must not change auth or RLS.

## Verdict: **CHANGES_REQUIRED**

| Rank    | Count |
| ------- | ----- |
| BLOCKER | 0     |
| HIGH    | 1     |
| MEDIUM  | 2     |
| LOW     | 6     |

Checks I ran myself: the three ring test files pass in Vitest (25 tests). `tsc --noEmit` for `apps/web` is clean. ESLint on the changed files is clean. `prettier --check` on the changed files is clean. I did not run RLS, E2E or the build.

---

## HIGH

### H1 — The "day" uses the dashboard/viewer timezone instead of the goal's own timezone

- **Where:** `apps/web/src/components/dashboard/widget-content.tsx:1171` and `:1209` (`ringZone = scope.kind === "home" ? scope.home.timeZone : scope.formats.timeZone`); `mini-ring.tsx:53,61` (`isoDate(..., timeZone)`); `mini-ring.tsx:215` (the `timeZone = "UTC"` default).
- **Impact:** Every goal already has its own calendar day. `GoalSummary`/`GoalDetail` carry `timeZone` and `today` (`goals/shapes.ts:57-58`), and the database derives them in `private.goal_zone` (a Home goal uses the Home's zone; a personal goal uses its stored `time_zone`). The diff ignores both and builds a separate notion of "today" from the dashboard scope:
  - **Home goal on the personal dashboard.** A personal dashboard can show a ring bound to a Home (`widget.source.homeId`, `widget-content.tsx:1194-1204` and `1232-…`). There the ring uses the viewer's _personal_ timezone, not the Home's. A viewer whose zone differs from the Home's gets a different day boundary from the goal's own. They can check twice in one goal-day, or be shown "checked" on what is already the next goal-day.
  - **Personal goal.** A personal goal keeps the timezone it was created or edited with. If the viewer's effective timezone changes (travel, preference change), the ring's day no longer matches the goal's `today`.
  - The `"UTC"` default on `readRing` hides a missing zone instead of failing.

  This breaks the done-condition's "consistent with existing goal progress logic".

- **Remediation:** Decide the day from the goal itself. Compare `isoDate(new Date(entry.recordedAt), value.timeZone) === value.today`. Both fields are already on the `GoalDetail` returned by `readGoal`. Then remove the `timeZone` plumbing: the `widget-content.tsx` `ringZone`, the `timeZone` props on `MiniRingWidget`/`MultiRingWidget`, and the `readRing` parameter with its `"UTC"` default. Add tests with a non-UTC goal zone (for example `Pacific/Auckland` or `America/Los_Angeles`) where an entry falls on the same UTC date but a different goal date, and the reverse. Include a Home goal shown on a personal dashboard.

## MEDIUM

### M1 — "Once per day" is only a UI decision; the server still accepts a second ring +1

- **Where:** `mini-ring.tsx:47-71` (the decision is made at server-render time); `ring-action.tsx` `GoalAdd` (unchanged: POST `/goals/{id}/entries` with `source: "widget"`).
- **Impact:** Nothing on the API or RPC enforces the rule. A second +1 still lands on the same day in these cases:
  - a stale tab or a second device that rendered before the first check;
  - two rings for the same goal on one dashboard (a mini-ring and a multi-ring), in the window before `router.refresh()` lands;
  - a direct API call.

  The done-condition says the check "must count once per goal per day". As built, it is a best-effort UI convention. There is no auth risk, because the database still checks contribute permission. It is a correctness gap against the stated requirement.

- **Remediation:** Either (a) enforce it server-side, or (b) have the owner explicitly accept UI-only enforcement and record it.
  - For (a): when the request comes from a ring, the add path checks whether the caller already has an active ring entry on the goal's `today`, under the goal lock already taken in `add_goal_entry`, and answers an outcome such as `already_checked` that the UI maps to a refresh. This changes an RPC, not RLS, but it is a DB migration and needs a way to tell ring adds apart (see M2), so it needs owner sign-off.
  - At minimum, after a refresh a stale `goal-add` should not silently double-add. For example, re-run the check in the route handler for ring adds.

### M2 — `source === "widget"` does not identify a ring check

- **Where:** `mini-ring.tsx:57,60`; the conflicting producer is `components/goals/goal-widget-body.tsx:78` (`<ProgressForm source="widget" …>`).
- **Impact:** The Goal widget's free-amount "Add progress" form also records `source: "widget"`. A viewer who adds exactly `1` through that form is treated as having done today's ring check: the ring flips to "Checked today… Tap to undo", and a tap reverses an entry the person made deliberately in another widget. The reverse also happens: any of the viewer's own 1-unit widget entries from today hides the +1. The heuristic (`source widget` + `quantity 1` + `contribution` + `mine` + `active`) is a guess, not an identity.
- **Remediation:** Tag ring checks explicitly. For example, add a `"ring"` value to `entrySources` (`goals/schema.ts:152`), the shape enum (`shapes.ts:213`) and the DB check constraint, in a migration that needs owner approval. Then match on that tag. If the owner prefers no schema change, document the overlap as an accepted limitation and add a test that shows the chosen behavior.

## LOW

### L1 — Only the first page of entries is inspected

- **Where:** `mini-ring.tsx:51` (`readGoalEntries(value.id, null)`; the RPC returns the newest 50, `goal_limit('page')`).
- **Impact:** On a busy shared Home goal with 50 or more newer entries since the viewer's check today, the check is not found and a second +1 is offered. This is rare, but it fails open, the unsafe direction.
- **Remediation:** While `hasMore` is true and the oldest returned entry is still on the goal's `today`, fetch the next page with `before = last.id`. Better still, use a targeted lookup (see L2). Add a test with `hasMore: true`.

### L2 — An extra, heavy read per goal ring per render

- **Where:** `mini-ring.tsx:51`; `multi-ring.tsx` (one call per item through `Promise.all`).
- **Impact:** Each goal ring now also calls `get_goal_entries`. That call builds full JSON for up to 50 entries, including a corrections subquery and `goal_person` for each row, only to find at most one entry. A multi-ring with several goals multiplies this on every dashboard render and every `router.refresh()`. The display walls refresh often.
- **Remediation:** Expose a small field such as `myRingCheckToday: { entryId } | null` on the goal read, or add a narrow RPC. This fits naturally with M1/M2 if those move server-side.

### L3 — Unhandled edge cases in the undo path

- **Where:** `mini-ring.tsx:55-62`; `ring-action.tsx:136-160`.
- **Impact:**
  - **Amended check.** If a manager amends the ring entry to another quantity, the ring offers +1 again on the same day.
  - **Negative total.** If a manager has since used "set total" to lower the total, `update_goal_entry` answers `negative_total`. The ring shows an error toast and stays "checked" with no way forward.
  - **Achieved goal.** Once the goal is achieved, no action is offered (`status === "active"` gate), so today's check cannot be taken back from the ring. This is consistent with existing gating, but it is undocumented.
  - The filter does not use the server-provided `entry.action` (`"reverse"`/`"correct"`), which already encodes "may take this back now".
- **Remediation:** Add `entry.action !== null` to the filter. Document or test the amended, negative-total and achieved behavior, and say which of these the owner wants.

### L4 — Test gaps

- **Where:** `mini-ring.test.tsx:152-201`; `ring-action.test.tsx:73-80`; `multi-ring.test.tsx`.
- **Impact:**
  - All tests use `"UTC"`. Nothing covers a day boundary in a non-UTC zone, the Home-on-personal-dashboard case, or `hasMore`.
  - The `ring-action` test mocks `useGoalMutation`, so it never asserts that the undo sends `PATCH /api/v1/goal-entries/{entryId}` with `{ action: "reverse" }` for the correct `entryId`.
  - `multi-ring` has no `goal-checked` case.
  - The `ringZone` selection in `widget-content.tsx` is untested.
  - `recordedAt: new Date().toISOString()` against the component's own `new Date()` can flake if a run crosses midnight UTC. Use fake timers.
  - No test shows a goal-widget `quantity: 1` entry (M2) being treated as a ring check.
- **Remediation:** Add the cases above with `vi.useFakeTimers()`/`vi.setSystemTime`. Test the reverse request with the real `useGoalMutation` and a mocked `fetch`/`sendGoalRequest`.

### L5 — Maintainability

- **Where:** `mini-ring.tsx:288-296` (positional `readRing(..., undefined, timeZone)`); `ring-action.tsx:22` (the doc comment line now runs past the 100-column width, and Prettier will not wrap it); `mini-ring.tsx:215` (the silent `"UTC"` default).
- **Impact:** `readRing` now takes 7 positional parameters with a placeholder `undefined`, which is error-prone. The comment reads awkwardly. A silent default hides wiring mistakes.
- **Remediation:** Switch `readRing` to an options object. Re-wrap the comment. Once H1 is fixed, the timezone parameter goes away entirely.

### L6 — Accessibility / feedback of the checked state

- **Where:** `ring-action.tsx:136-160`.
- **Impact:**
  - The "checked today" state is conveyed only through the pill's `aria-label`. With a fine pointer the pill is invisible until hover or focus, so sighted mouse users see no sign that today is already checked.
  - The undo gives no confirmation. `GoalAdd` shows a toast; `GoalChecked` shows none. Screen-reader users only hear the label change after the refresh.
- **Remediation:** Add `aria-pressed="true"` (or an equivalent toggle semantic), a small visible "checked today" indicator on the ring, and a polite success toast or announcement after the reversal. The Dutch and English strings exist and read fine.

---

## Explicit checks

| Area                     | Result                                                                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements             | Partially met: the toggle works for the simple same-zone case. The day logic is inconsistent with the goal's own day (H1). Enforcement is UI-only (M1). Ring identity is heuristic (M2).                                                                                        |
| Cross-Home isolation     | Not weakened. `readGoalEntries` uses the user-session server client and `get_goal_entries` (`goal_for` gate). The ring's existing context checks still run first.                                                                                                               |
| Permissions / auth / RLS | No auth or RLS change, as required. The reversal goes through the existing `PATCH goal-entries/{id}`, and `update_goal_entry` rechecks own-contribution plus contribute permission (or manage). `entryId` comes from the server render, and a forged one is rejected by the DB. |
| Other users' entries     | Excluded through `mine`. Confirmed by a test.                                                                                                                                                                                                                                   |
| Secrets                  | None added.                                                                                                                                                                                                                                                                     |
| Input validation         | Unchanged. The entries response is Zod-parsed (`goalEntriesSchema`).                                                                                                                                                                                                            |
| Migration safety         | No migration in the diff. M2 and M1 may need one, which needs owner approval.                                                                                                                                                                                                   |
| Test coverage            | Basic paths are covered. Gaps are listed in L4.                                                                                                                                                                                                                                 |
| Accessibility            | Labels are present in both locales. State visibility and feedback gaps are listed in L6.                                                                                                                                                                                        |
| Performance              | An extra heavy RPC per goal ring (L2).                                                                                                                                                                                                                                          |
| Maintainability          | Positional-argument creep and timezone plumbing that H1 makes unnecessary (L5).                                                                                                                                                                                                 |

## Remaining risks / decisions for the owner

1. Does "once per day" have to be enforced server-side (M1), or is a UI-level toggle acceptable?
2. Should ring checks get their own entry `source` (M2)? That is a schema and constraint migration.
3. Expected behavior when the goal is achieved, the check was amended, or reversing would give `negative_total` (L3).
