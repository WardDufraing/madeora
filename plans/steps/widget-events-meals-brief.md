# Widget redesign round 2, part C1: events headline and meals "today" look

- Upcoming events: "N events today" `WidgetStat` link to the calendar when something is on today (hidden otherwise).
  en + nl plural strings.
- Meal planner (day mode): the planned meal is the large line (section-title, semibold) under the slot's small label;
  the "Add meal" pill becomes a quiet accent text button (still a real button with its aria-label, 28px tall).

Out of scope: week mode, recipe photos, tasks/habits/goals changes (later parts).
Review: `reviews/steps/widget-events-meals-review.md` (one review).

## Review outcome

CHANGES_REQUIRED (1 HIGH, 2 MEDIUM, LOW). Fixed: tests added; multi-day events counted (`from <= today <= to`); "N+" when list is cut; label reworded to "left today". Checks: tsc, eslint, vitest (calendar, meals, i18n: 99 passed) green.
