# Mini ring square (brief)

Ward: the Mini ring should scale as a square (was always wider than tall); one widget holding several mini rings.

## Decisions

- Model: Sonnet is enough (CSS/sizing change, no auth/RLS).
- The Multi ring widget already exists (`multi-ring`, settings, gallery, tests) so no new widget is built. Nothing changed there.
- Mini ring card is now the largest square fitting its grid cell (tablet/desktop), centred, via `square` prop on `WidgetFrame` (size container wrapper, `min(100cqw,100cqh)`). On phone it keeps content height.
- Ring scales with the card (`36cqw`) instead of fixed 56px.
- Default size 2x2 (was 3x2), min width 2 (was 3); max unchanged except lg maxH 3→4, so earlier saved 3-wide rings stay valid.
- Edit mode (RGL frame) unchanged: still shows the cell shape with title.

## Files

dashboard-grid.tsx, widget-shell.tsx, mini-ring.tsx, widgets.ts, geometry.test.ts, layout.test.ts.

## Tests

Local: tsc, eslint, prettier, vitest (src/dashboard, src/components/dashboard) pass. Not checked visually in a browser.

## Part 2: progress from the ring (Ward, 2026-12-11)

Ward: progress a habit or goal from the ring, in Mini ring and Multi ring. Goal: day counter, hover shows a check to complete it for today. Habit: a plus that adds a basic step, shows how much it adds, percentage/unit switch in settings.

Readings chosen (the goal model has no per-day concept, so this is the closest fit):

- Measurable goal: counter is `total/target` (unit display); the hover/focus pill adds +1 of the goal's unit (existing add-progress API, Undo toast). Completion goal: the check marks it achieved.
- Numeric habit: plus pill adds the first quick-add amount, else the whole daily target; label shows the amount. Habit completed once / weekly: plus completes today.
- Pill shows on hover/focus with a mouse, always on touch. Hidden when the viewer may only view, or already done today.
- New widget setting `display` (percent | unit) on both widgets, default percent.
- Mini/Multi ring pickers now also list a recurring goal's achieved current period (same gap PR 217 fixed for Goal progress).
- Not done: one-per-day guard for goal check (no per-day data in the goal model).

Files: ring-action.tsx(+test), mini-ring.tsx, multi-ring.tsx, both settings, widgets.ts, goal-progress.tsx (hook type), en/nl messages, tests.

Review (reviews/steps/mini-ring-progress-review.md): CHANGES_REQUIRED with 2 HIGH, both fixed and checked by me (no second review round): failures and goal-achieve success now toast; unit text is locale-formatted via ICU numbers. Also swapped icons (plus adds, check completes), pill sits on the ring's lower edge on touch. Left as is: percent/unit setting does not change once-a-day/weekly habit rings; no e2e.

## Part 3: Multi ring on mobile (Ward)

Full width on a phone (added to the phone-wide list), at most 2 rings per row, centred odd last ring (flex-wrap + justify-center, item width `100%/--cols`), height follows from a phone-specific aspect ratio (`ScaledBox` got `phoneRatio`). Tablet/desktop unchanged (up to 4 per row). Not checked in a browser. Checked by me, not re-reviewed.
