# Widget redesign: habits week dots

Scope: in the habits dashboard widget each habit row shows its week as a row of small dots (filled = done, outline = still to do, up to 7) next to the streak, instead of two text lines. The text ("1 of 3 this week") stays as the accessible name (`role="img"`) and tooltip. Habits page keeps the text variant. No new i18n keys, no new deps.

Decisions: dots only for habits with an active weekly target (`adjusted > 0`); paused weeks fall back to the text. Capped at 7 dots.

Files: `habit-today.tsx` (`HabitWeekProgress dots`), `habit-widget-body.tsx`, `habits.test.tsx`.

Checks: tsc, eslint, prettier, vitest habits + i18n (119 passed). Full suite on CI.

## Review outcome

PASS (2 MEDIUM, 3 LOW). Fixed: forced-colors border on filled dot, data-state attribute, cap and paused tests. Checks green (habits tests 78 passed, tsc, eslint).
