# Review: fix/widget-button-consistency

Verdict: PASS

## Correctness

- Tailwind v4.3.3 supports arbitrary variants; `[&_.link-action]:w-fit` generates `.\[\&_\.link-action\]\:w-fit .link-action { width: fit-content }`. Specificity (0,2,0) beats the `@utility link-action` rule, which sets no width (only `max-width:100%`, `display:inline-flex`). An explicit width overrides flex `align-items: stretch` in `flex-col` parents, so the stretch case is fixed. `max-width:100%` still caps long Dutch labels, so wrapping behaviour is preserved.
- Inline-in-text uses (pet-care widget links inside a `<p>`) are `inline-flex`; `fit-content` is a no-op there. Row layouts (`flex-wrap`, `self-start`) are unaffected. No widget link-action uses `w-full`/`flex-1`/`grow` (only the staff page, which is not in a widget). `!min-w` etc. are not in widgets. The rule is not scoped to WidgetFrame descendants only by DOM, but any portal/popover outside the body is unaffected, which is acceptable.
- Habits widget: per-habit link hidden only for `source === "widget"`. `source="app"` (list/detail) keeps it. Access remains via the habit-name link (widget row) and the footer link; the numeric `QuickAddButtons` remain. No a11y loss of the only path.

## Findings

- MEDIUM: the new test asserts only a class-name string on the parent; jsdom has no Tailwind CSS, so it cannot prove widths. It is a regression guard on the rule, not on behaviour. Consider a Playwright/computed-style check or accept as documented limitation.
- MEDIUM: no test for the NumericToday change (widget omits `habit-open`; app keeps it). `habit-open` has no assertions anywhere; add two small RTL cases.
- LOW: `!` utilities on link-action elsewhere (`calendar-view` navClass) are outside widgets, fine; but a widget link needing full width now cannot opt out except with `!w-full`. Acceptable; note in the brief.
- LOW: the `may &&` guard for the widget case also hides the link for view-only users in the app as before; unchanged.
- LOW: brief file lives in `plans/steps/` as a one-off; OK.

## Checks

Requirements: met. Cross-Home/permissions/secrets/validation/migrations: not applicable. Performance: negligible. Maintainability: one central rule, good. Accessibility: no path removed; accessible name of remaining links unchanged.

Residual risk: visual verification of stretched links in real browser not performed by this review (read-only).
