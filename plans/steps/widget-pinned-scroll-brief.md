# Widget pinned actions, round checkboxes, calm scrollbars

Scope (Ward, 2026-12-11): in list widgets, notices and action buttons stay visible and only the list scrolls; all checkboxes round; scrollbars thin and themed.

- New `widget-layout.tsx` (`WidgetLayout`, `WidgetPinned`, `WidgetScroll`). The scrollable widget frame body is now a flex column (`overflow-y-auto`); a widget using the layout fills the card, so only `WidgetScroll` scrolls. Widgets not converted still scroll as a whole.
- Converted: Upcoming events (sync hint + add/more pinned), Shopping (unavailable/stale notices, quick add, open list pinned), Tasks and My/Home chores (scope/warnings and open link pinned).
- Also converted: notifications, home members, meals, pets, goals, habits, recipes. Left as is (short summaries, no list+actions split): points widgets, habit insights/progress, goal progress, chore schedule.
- globals.css base layer: `scrollbar-width: thin` + `scrollbar-color` token for all scrollers; plain `input[type=checkbox]` drawn round (accent, check mark, forced-colors safe). `Checkbox` component uses `rounded-full`.
- Tests: frame test updated, new layout test; dashboard/shopping/ui/calendar vitest (433) pass, tsc + eslint clean. Full suite on CI.

Review (reviews/steps/widget-pinned-scroll-review.md): HIGH fixed by leaving the frame body unchanged (WidgetLayout uses h-full); empty pinned gap, switch checkboxes and gap override fixed.
