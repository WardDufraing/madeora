# Mini ring widget

**Ask (Ward):** small dashboard cards next to each other on mobile, e.g. one goal or habit as just a circular progress ring with a number.

**Done when:** a "Mini ring" widget shows one chosen goal or habit as a ring plus number and its name; it is a small card (two per row on a phone, PR #169); works on personal, Home and source-Home dashboards; light/dark/RTL via existing ring and tokens; configurable (goal or habit, which one, optional short label); added to the Habits-and-goals layouts; tests, lint, typecheck pass.

## Decisions

- New widget type `mini-ring`, config `{ source: goal|habit, targetId: uuid|null, label: string(<=24) }`. Additive; no DB change (layouts are validated by the registry only).
- Sizes: lg 2x2 (up to 4x3), md 2x2 (up to 3), phone height 3. md width <= 3 makes it a "small card" for the phone grid, so no grid change was needed.
- Reuses `ProgressRing`, `readGoal`/`readHabit` (viewer's own session, same context/archived checks as Goal progress widget).
- Number: measurable goal = percent; completion goal = check once achieved, dash otherwise; numeric habit = today's percent; weekly-target habit = "done/target"; daily habit = check/dash for today.
- Card title = the label when set, else "Mini ring".
- Personal growth layout and Home growth layout get a row of four mini rings (2 goal, 2 habit; show "choose" until configured).

## Files

`dashboard/widgets.ts`, `dashboard/basic-layouts.ts`, `components/dashboard/mini-ring.tsx`, `mini-ring-settings.tsx`, `widget-content.tsx`, `widget-settings.tsx`, `widget-preview.tsx`, `use-widget-labels.ts`, en/nl messages, tests.

## Tests

Local: format, lint, typecheck, dashboard + i18n unit tests (257 pass). Full suite on CI.
