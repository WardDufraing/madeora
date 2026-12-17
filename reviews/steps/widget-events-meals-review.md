# Review: Upcoming events "N today" stat + meal widget day mode

Verdict: CHANGES_REQUIRED (no BLOCKER; one HIGH = no tests in the diff, CLAUDE.md step 4)

## Findings

- HIGH - No tests. The diff touches only 2 components; nothing covers `upcoming-stat` (shown with N>0, absent
  with 0, plural en/nl, href = calendarPath) or the meal-widget restyle. Fix: add cases to
  components/calendar/upcoming-events-widget.test.tsx (fixture with 2 today + 1 tomorrow; fixture with none
  today -> `queryByTestId("upcoming-stat")` null; nl "1 afspraak vandaag") and a meals.test.tsx assertion that
  `meal-add` keeps its aria-label in day mode.
- MEDIUM - widgets/upcoming-events-widget.tsx:100 `occurrence.from === today` misses in-progress multi-day
  events. `from`/`to` are the occurrence's own local start/end dates (calendar_occurrence_json), and
  get_calendar_upcoming keeps anything with ends_on >= today, so a trip Mon-Fri viewed on Wed has from=Mon
  and is not counted (it is also grouped under Mon). Fix: count `from <= today && to >= today`
  (confirm `to` for timed events is the local end date) and add a multi-day test.
- MEDIUM - Undercount from truncation. RPC returns at most `count` (3/5/10) rows ordered by start;
  `value.more` says if rows were cut. When more is true and the last listed item is still today, the true
  number is higher. Fix: pass `"${todayCount}+"` (WidgetStat accepts a string) in that case, and pick a
  `label` plural that fits (count still drives ICU). Otherwise the headline can read "5 events today" with a
  sixth hidden.
- LOW - Semantics: server already dropped timed events that ended before now, so the stat means "left
  today", not "today". Acceptable, but consider "events left today" copy or note it in the PR.
- LOW - `today` is recomputed with `isoDate(new Date(), value.timezone)`; the payload already carries the
  server `today` (shapes.ts upcoming schema). Prefer `value.today` so the stat, groups and "Today" label
  agree around midnight/render lag. The timezone use itself is correct (Home zone, not browser).
- LOW - Add-meal button: `py-1` + 20px line-height = 28px tall, above the 24px e2e/WCAG 2.5.8 floor, so
  the 320px "no tiny controls" check passes, but it is below the old 40px (`link-action` min-height) and
  the 44px guideline; width is label-wide. Consider `py-2` (36px) or `min-h-8`. aria-label
  (`addMealTo`) is retained (diff context) - good. No visible affordance beyond colour + hover underline;
  `text-accent-fg` on card background contrast should be checked in dark theme.
- LOW - Meal line `text-section-title` (18px/26px) in a narrow card may wrap long Dutch names; text-start
  button wraps fine, but confirm no clipping at 320px (overflow check is in the same e2e).
- LOW - WidgetStat `data-testid` pass-through is fine; stat link duplicates the widget's own calendar
  link only if one exists in the header - verify no double tab stop.

## Test gaps

Multi-day spanning today; timezone boundary (Home zone differs from server UTC date); truncated list with
`more`; zero today; Dutch plural; axe on stat; add-meal button size at 320px for nl labels.
