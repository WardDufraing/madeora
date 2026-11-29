# Independent review: UX dashboard mobile (feat/ui-dashboard-mobile)

Verdict: PASS (no BLOCKER or HIGH findings). Two MEDIUM and three LOW items recommended.

Scope: dashboard-grid.tsx, starter.ts, tests/e2e/specs/dashboard-mobile.spec.ts. Vitest `src/dashboard src/components/dashboard`: 16 files, 198 tests passed. The e2e spec was not run by the reviewer.

## Findings

### MEDIUM-1 WidgetFrame density change leaks into edit mode (dashboard-grid.tsx WidgetFrame, ~L136-145)

WidgetFrame is shared by the editor (dashboard-editor.tsx:73), widget-shell and /dev/shell. The new `@min-[16rem]/widget:` rules (16 px padding and body-size title when the widget is under 256 px wide) are container-based, not phone-based. In edit mode on tablet/desktop, a narrow widget (e.g. 2 of 12 columns at 1024 px, about 150 px) now renders with smaller title and padding than before. The brief says edit mode must be unaffected; the 1-col sm layout in the editor is fine (full width, above 256 px), but narrow desktop widgets change. Remediation: accept and say so, or scope the compact styles through a prop or class passed only by DashboardGrid. Check any editor snapshot or visual test.

### MEDIUM-2 Lone small card leaves a half-row hole (dashboard-grid.tsx L43-50, L85-89)

Hidden-when-empty uses `display:none`, so a hidden item leaves the flow and the next small card fills its slot, so there is no gap from a hide on its own. A hole does appear when a small card is followed by a wide card, or is last, with an odd number of small cards (for example the tasks and events pair with one hidden, or three small cards). The small card then sits at half width with an empty half row. This is cosmetic and ragged, not broken. Remediation (optional): CSS cannot know the neighbour, so either accept it, or compute in the grid which small cards are unpaired among visible entries and span 2 for them. The visibility is only known via `:has`, so the full fix needs CSS. The existing comment "the position stays reserved" (L87) is now misleading on phones; update it.

### LOW-1 Habit widget list is hard-coded by type (L18, `PHONE_WIDE`)

Three type strings are duplicated, with no type check against the widget registry, so a rename silently drops the rule. Remediation: key it off a flag in the widget definitions in `dashboard/widgets`, or type it as `WidgetType`. The `?? 6` fallback for a missing md placement makes unknown widgets wide, which is a safe default.

### LOW-2 E2E clipping check is partly vacuous (spec ~L63-68)

On phones the body gets `overflow-visible`, so `scrollHeight > clientHeight` is rarely true. Only the horizontal check plus the page-level overflow check give real protection, and clipping from `overflow-hidden` on the article is not covered. Also, "two widgets share a row" depends on the personal starter's tasks and events both rendering. If events is empty with `hide`, the test fails. The seeds (habits, goals) do not create events or tasks; verify in CI. The test is slow (3 minute timeout, 4 cases) and takes screenshots only when DASHBOARD_SHOTS is set, which is fine.

### LOW-3 Starter change affects unsaved dashboards and tablet order (starter.ts L55-67)

`starterFor` serves the current starter to anyone without a saved layout, so existing users with no saved layout see notifications move below tasks and events on tablet and phone. This is intended and the starter tests pass. Saved layouts and the "starter-personal" template content are not migrated, so users who saved earlier keep the old stacking (still valid, since md w=6 means wide). The lg layout is unchanged. Mention it in the PR notes.

## Explicit checks

- Requirements: phone grid is 2 columns and small means md w <= 3. Habit widgets are full width. Pass.
- Edit mode: the editor does not use DashboardGrid; its sm layout is still 1 column. Only the shared WidgetFrame density rule leaks (MEDIUM-1). Pass with note.
- Accessibility, reading order: DOM order is the sm order and the grid at <640 px uses auto-placement, so visual order equals DOM order. At 640 px and above, md/lg placements are explicit as before. The new starter md layout matches the sm order, so reading order is consistent. Focus: no tabindex or order changes. Pass.
- Empty-widget hide: see MEDIUM-2. `:hidden` still works and the unit test asserts the class. Pass.
- 320 px clipping: `min-w-0` on li, `minmax` columns, `break-words` titles, 16 px padding and the 12 px gap give half cards of about 138 px. Overflow is not provable without running e2e. Residual risk below.
- Starter vs saved layouts and tests: starter.test and the dashboard suites pass; layout validation unaffected (w <= 6).
- Security, isolation, permissions, secrets, input validation, migrations: no change (CSS and static layout data). N/A.
- Performance: negligible (isSmall is O(1) per item).
- Maintainability: see LOW-1 and the stale comment.

## Remaining risks and test gaps

- No unit test for the isSmall and col-span logic, or for PHONE_WIDE (no assertion for `col-span-1` or `col-span-2` classes in dashboard-board.test.tsx). Add a quick assertion.
- Whether 138 px cards fit the content of every widget type at 320 px relies on e2e only, and only for the widgets in the seeded data. Other widgets (calendar, goals) in a half card are unverified.
- Container-query variants (`@max-[39.99rem]`) cannot be verified in jsdom.
