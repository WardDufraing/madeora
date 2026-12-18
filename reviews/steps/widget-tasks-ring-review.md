# Tasks widget "due today" ring: independent review

- **Scope:** `/tmp/ring.diff` (widget-data.ts, widget-content.tsx, i18n en/nl, tests, brief). Context read: `tasks/data.ts` (`personalToday`, `listTaskCalendar`, `calendarSchema`), `components/dashboard/progress-ring.tsx`, `list_task_calendar` and `private.task_today` in the migrations. Nothing was run; this is a code review only.

**Verdict:** `CHANGES_REQUIRED` (0 BLOCKER, 0 HIGH, 3 MEDIUM, 4 LOW). The MEDIUM items are small fixes; none blocks security.

## Findings

### BLOCKER

None.

### HIGH

None.

### MEDIUM

1. **Truncation ignored, so the count can be wrong.** `tasks/widget-data.ts` `readDueToday` (~line 170-180). `list_task_calendar` returns at most 500 entries ordered by date, and sets `truncated`. The window is yesterday..tomorrow, so yesterday's entries (due and start roles) rank before today's. If yesterday has many entries, today's are cut off and the ring shows a wrong, too-low count. The code never reads `read.value.truncated`. Fix: return `null` (hide the ring) when `truncated` is true. Alternatively, trim the window once `today` is known. Add a test for it.
2. **The number inside the ring is read twice by screen readers.** `widget-content.tsx` ~line 466-470. The `<span>{done}</span>` child of `ProgressRing` is not `aria-hidden` (the SVG is, the child is not). A screen reader says "1" and then "1 of 4 due today done". The done condition says the ring is visual only and the sentence is the accessible value. Fix: wrap the child in `aria-hidden="true"`, and assert in the test that the ring text is hidden from the accessibility tree. The existing axe test does not cover this state, because the fixture has `dueToday: null`.
3. **The test gaps hide the hide-conditions.** `widget-content.test.tsx`. Only the positive render is tested. Nothing checks that the component hides the ring when `dueToday` is null, or when the widget has filters (the `filters.length === 0` guard). There is no axe run with the ring visible, no `nl` render (the sentence and its RTL behaviour) and no all-done case (tone "success", fraction 1). `widget-data.test.ts` never asserts the arguments passed to `listTaskCalendar`: the range yesterday..tomorrow, `list` carried through for a list-scoped widget, and `status: "all"`. It also has no `truncated` test and no calendar read that throws. Fix: add these cases.

### LOW

1. **Redundant filter logic in two places.** `widget-content.tsx` ~line 463 guards with `filters.length === 0`, while `widget-data.ts` already returns `dueToday: null` when `filtered`. The two definitions can drift: the component's `filters` also includes missing label or member notices. Prefer rendering on `data.dueToday` alone, or document why both exist.
2. **Cost of the extra read.** `list_task_calendar` builds, per entry, subtask counts, label and assignee aggregates (up to 500 entries) only for the widget to count four fields. It runs on every render of every unfiltered tasks widget, and `personalToday()` is resolved again twice (once in `readDueToday`, once inside `listTaskCalendar`). It runs in parallel with `listTasks`, so latency is hidden. The brief ruled out a migration, so this is acceptable. Record it as accepted debt, with a follow-up count RPC if dashboards get heavy. Passing `today` along would save one timezone lookup.
3. **Planned recurring entries are excluded, which is correct but undocumented.** `advanceSeries` runs first and creates occurrences up to today, so a `planned` entry dated today should be rare (a failed advance, which is logged only). Skipping `kind: "planned"` is therefore right, because a planned entry has no task to be done. Add a one-line comment saying so.
4. **Dutch wording.** `"{done} van {total} van vandaag klaar"` reads awkwardly ("1 van 4 van vandaag klaar"). Consider "{done} van {total} taken van vandaag klaar". The English string is fine.

## Explicit checks

- **Today and timezone handling:** correct. The ring uses the RPC's own `today` (Home timezone for a Home, the clamped personal date otherwise), not the client's. The window is centred on the viewer's date. A Home date differs from that by at most one day, so yesterday..tomorrow is sufficient. `shiftDay` uses noon UTC, so DST is safe.
- **Visibility and security:** same RPC as the Tasks page (SECURITY DEFINER with caller and Home membership checks, user session), no migration, nothing new exposed. Only two numbers leave the server.
- **Cross-Home isolation:** inherited from the RPC. `homeId` passes through unchanged.
- **Input validation:** the response goes through `calendarSchema`. A parse failure hides the ring.
- **Failure mode:** a failed read returns null and the widget still renders.
- **Design tokens and RTL:** ring colours come from `stroke-track`, `stroke-accent` and `stroke-success`. `ProgressRing` mirrors with `rtl:scale-x-[-1]`, and the child is counter-mirrored. Layout uses flex and `gap`, with no physical left or right.
- **i18n:** en and nl keys exist and match. ICU numbers are used with no plural form needed.
- **Accessibility:** see MEDIUM 2.
- **Migration and secrets:** none.
