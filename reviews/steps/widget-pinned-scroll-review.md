# Review: widget pinned scroll, round checkboxes, thin scrollbars

Verdict: CHANGES_REQUIRED (no BLOCKER; 1 HIGH)

Method: diff read plus spot checks of surrounding code (cx, HydrationGate, WidgetFrame, WidgetEmpty, checkbox users). Nothing was executed or rendered; findings are from code reading.

## Done-condition check

- Pinned notices/actions, only list scrolls: the flex chain is correct (article `h-full flex-col`, body `min-h-0 flex-1 flex flex-col`, `WidgetLayout` `min-h-0 flex-1`, `WidgetScroll` `min-h-0 flex-1 overflow-y-auto`). HydrationGate uses `display: contents`, so the chain is not broken for shopping. Meets the condition for the four widgets.
- Round checkboxes: component and global CSS are done, but see HIGH-1 and MEDIUM-1.
- Thin themed scrollbars: done via `*`; see LOW-2.

## HIGH

1. HIGH - dashboard-grid.tsx ~L205: the frame body change is global to every non-converted widget. `overflow-auto` became `flex flex-col overflow-y-auto overflow-x-hidden`.
   - (a) overflow-x is now clipped, where before wide content scrolled sideways. Notifications, habits, meals, pets, points, chore-schedule and other widgets with wide rows or tables may lose content with no way to reach it.
   - (b) A widget root that returns a fragment or loose inline content (text plus `<a>`, spans) is now blockified into column flex items. Inline runs stack, and vertical margins stop collapsing.
   - The brief claims "widgets not converted still scroll as a whole", but that is not verified. Fix: keep the old body classes (`overflow-auto`) for unconverted widgets and opt in only for converted ones, e.g. a `layout` prop or a `has-[...]` / data attribute on the frame. Alternatively keep `overflow-x-auto`, and add a test or screenshot pass over every list widget (notifications, habits, meals, goals, pets, recipes, points, members) at narrow and wide sizes.

## MEDIUM

1. MEDIUM - globals.css `input[type="checkbox"]:not(.peer)`: it also restyles the 5+ `role="switch"` checkboxes (ora-settings-form.tsx L106/138/195/224, all-modules.tsx L99). They now render as round check circles while announcing as switches, a visual and semantic mismatch. Many of them also carry `accent-accent`, which `appearance:none` makes useless. Fix: exclude `[role="switch"]`, or deliberately give them a switch design. Also `appearance:none` drops the indeterminate state (none is used today; note it).
2. MEDIUM - widget-layout.tsx / upcoming-events-widget.tsx: `WidgetPinned` always renders a div, even when it is empty. `SyncHint` returns null when there are no warnings, so an empty `shrink-0` div takes a flex gap slot. This adds a stray 12-16px at the top of every upcoming-events widget (empty and non-empty), which is a visual regression. Tasks already uses `empty:hidden`. Fix: put `empty:hidden` in `WidgetPinned` itself, or render it conditionally.
3. MEDIUM - widget-layout.tsx: `cx` is not tailwind-merge. `WidgetLayout` always has `gap-3`, and upcoming passes `gap-4`, so both classes are emitted and the result depends on CSS order. It works today only because gap-4 is sorted after gap-3. Fix: do not default the gap in `WidgetLayout` (let callers choose), or use a variant prop.
4. MEDIUM - focus clipping: `WidgetScroll` is `overflow-y-auto`, which also clips x. Global focus outlines (offset 2px) and the shopping row/QuickComplete controls at the list edges will be cut off. Add small inline padding or negative-margin compensation (e.g. `px-1 -mx-1`) on `WidgetScroll`, and verify keyboard focus on first and last rows. Also consider `tabIndex={0}` plus a label on the scroll region. Chromium and Firefox now make scrollers focusable, but Safari does not, so keyboard users there cannot scroll a list that has no focusable rows.

## LOW

1. LOW - Tests are thin. `widget-layout.test.tsx` and the frame test only assert class strings (not behavior; jsdom cannot test layout). There is no test for:
   - the empty-pinned case;
   - the converted widgets (the existing widget-content / calendar / shopping tests were only run, not extended);
   - the global checkbox CSS.
     Add a Playwright check (CLAUDE.md requires E2E and axe coverage) that, in a small card with many rows, the "open" link stays in the viewport and only the list scrolls. Also add an axe/visual check for round checkboxes in light, dark and forced-colors.
2. LOW - `* { scrollbar-width; scrollbar-color }`: in Chromium 121+ this disables `::-webkit-scrollbar` styling everywhere. Check that nothing else uses it (grep shows only sidebar `[scrollbar-width:none]`, which still wins by specificity). `var(--color-line-control)` on a transparent track may be low contrast in dark mode and under WCAG 1.4.11 for the scrollbar thumb. Verify it. In forced-colors mode the `scrollbar-color` is ignored, which is fine.
3. LOW - Checkbox CSS maintainability: the `:not(.peer)` exclusion couples global CSS to a Tailwind utility class name used inside one component. Prefer an explicit opt-out (`data-native` or similar) or move the shared round styling into one place so the component and the global CSS cannot drift. Unchecked state under forced-colors is not covered by a rule (the browser default applies, which is acceptable). The 20px target is unchanged from before and below 24px (WCAG 2.2 AA 2.5.8), but the label gives a larger hit area where used. RTL: logical properties are used and the check mark is symmetric, so there is no issue.
4. LOW - Shopping `WidgetScroll` places the "N more" text inside the scrolling list, while the other widgets pin the "open all" link. This is reasonable, but the "more" hint can be scrolled out of view. Consider pinning it.
5. LOW - Upcoming events empty state: `WidgetEmpty` is not inside `WidgetScroll`. In a very small card, full-mode `EmptyState` plus the pinned parts are clipped by the frame (x hidden, y scroll at the body level). The body still scrolls, so no content is lost. It is acceptable but inconsistent with the tasks and chores widgets.
6. LOW - The chores re-indentation of the large JSX block makes the diff noisy. Keeping the row in a small component would help future review.

## Compliance notes

- No spec files touched, no dependencies added, no paid services. Plan brief added under `plans/steps/`, which matches the process.
- The independent reviewer verdict and the CI result are still to be recorded in the PR.
- The brief says tsc, eslint and 433 vitest tests passed. This review did not re-run them.
