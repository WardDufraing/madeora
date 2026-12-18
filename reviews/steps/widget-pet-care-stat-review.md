# Review: Pet care widget headline stat

Verdict: CHANGES_REQUIRED

Scope reviewed: /tmp/pet.diff (pet-care-widget-body.tsx, care.test.tsx, en/nl messages, brief). Context read: `list_home_pet_care` in `supabase/migrations/20261117090000_pet_care.sql`, `care-shapes.ts`, `widget-stat.tsx`, `shopping-widget-body.tsx`.

## What the rows contain (verified)

`public.list_home_pet_care` returns only `status = 'open'` occurrences of active, non-deleted activities, ordered by `due_on, at_time`. It is filtered by the widget's days / who / pet settings and capped at `p_limit` (5/10/15 via `petCareCounts`) with `hasMore = (limit+1 rows fetched)`. Statuses seen by the client are therefore effectively `overdue | due | upcoming`. The filtering on `completed/skipped/paused` is already done server-side.

## Findings

### HIGH-1: The number is a lower bound when `hasMore` is true, but is shown as exact

`pet-care-widget-body.tsx` L46-47, L62-74. The query is capped at 5/10/15 rows, ordered oldest first, so a Home with many overdue tasks shows e.g. "10 care tasks overdue" when 40 are overdue. With `hasMore`, `overdue` is only a lower bound. (If `overdue === 0` and `hasMore`, `dueNow` is a lower bound too.) This is a wrong headline number, the exact case the done-condition calls out. `WidgetStat` already accepts text such as "50+" for this ("only known up to a limit").
Fix: when `care.hasMore`, pass `value={`${n}+`}` (use a string and keep the plural keyed on the count). Add a lower-bound variant if the plural needs ("10+ care tasks overdue" should use the `other` form). Optionally state in the brief that the count is limited by the widget's count setting.

### MEDIUM-1: Missing tests for the risky paths

`care.test.tsx` L357-386. Only one English test with two cases. Missing:

- `hasMore: true` (the lower-bound output; this would have caught HIGH-1);
- no overdue/due rows (only `upcoming`) renders no stat;
- the stat links to `petsPath(HOME)` (assert `href`);
- the Dutch strings and plural (`1 verzorgingstaak te laat` vs `2 verzorgingstaken …`) and singular English "1 care task overdue" (only "1 care task due" is covered);
- concealed rows (`activity.title = null`, `concealed: true`) are counted without any title leakage into the stat.
  The test also builds ids via `base.id.slice(0,-1)+index`, which is brittle; use a helper with explicit uuids.

### MEDIUM-2: Headline reflects the widget filters without saying so

L46-47. The rows are filtered by who (`me`/`unassigned`), pet and days, so "N care tasks overdue" may mean "N of mine". Acceptable if intended, but the link goes to the unfiltered Pets page, so the number the user sees can differ from the page they land on. Document this in the brief, or confirm it is the intended behaviour with the owner.

### LOW-1: `overdue`/`dueNow` computed with two passes and a duplicated ternary

L46-47, L62-74. Compute once, e.g. `const [value, key] = overdue > 0 ? [overdue, "widgetCareOverdue"] : [dueNow, "widgetCareDue"]` (or a small pure helper `careHeadline(rows)` that is easy to unit test and can return `{count, kind, atLeast}`).

### LOW-2: Link name / duplicate destination

`WidgetStat` renders as one link whose accessible name is "{n} care tasks overdue" (number + label), which is fine and not colour-only. But the same destination is repeated by "More in Pets" when `hasMore`. Not blocking; consider hiding the stat link from tab order duplication only if the design system does so elsewhere (shopping widget does the same, so consistent).

### LOW-3: Dutch wording

`widgetCareDue` nl "verzorgingstaak aan de beurt" is understandable; confirm with product copy that "aan de beurt" (rather than "nu te doen"/"vandaag") matches the app's `due` status text (`careStatus("due")`) so the headline and the row badges use the same term. The `en` "due" is consistent with the status badge by name.

## Checks

- Privacy (concealed / medical): PASS. The count derives only from rows the server already returned to this caller (concealed activities keep status and are counted; no title/category is exposed by the stat).
- Statuses: PASS. `upcoming` is excluded, `overdue` takes priority over `due`; the server never returns completed/skipped/paused here.
- Accessibility: PASS. Real link inside a `<p>`, text label, no colour-only cue; hooks are called before the early return (rules of hooks OK).
- i18n: PASS in structure. en + nl keys added with ICU plurals, placed beside the other widget keys. The en/nl parity test was reported passing; I did not run it.
- Tests: INSUFFICIENT (see MEDIUM-1).
- Maintainability: OK, follows the shopping widget pattern (`WidgetPinned` + `WidgetStat` + `data-testid`). Brief is clear.

I did not execute tests; code reading only.

Counts: BLOCKER 0, HIGH 1, MEDIUM 2, LOW 3.
