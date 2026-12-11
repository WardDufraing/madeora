# Review: weather week layout restyle (commit 1f3f5d5, feat/weather-week-layout)

Verdict: CHANGES_REQUIRED

Counts: BLOCKER 0, HIGH 1, MEDIUM 3, LOW 3

Vitest for src/components/weather and src/dashboard/variants.test.ts: 12 passed. Layout was judged by reading the code. I did not render it.

## HIGH

H1. Tall layout leaves an empty column (weather-widget.tsx, `<ul>` class and `style`).

- The ul sets `--weather-columns` inline (`String(columns)`, 7).
- The `weather-tall:[--weather-columns:var(--weather-others)]` class tries to override it with 6. An inline style beats a class rule, so the override never applies.
- In tall mode the grid keeps 7 columns. Today spans the full row, but the six other days fill only 6 of 7 columns and leave a gap at the end. This breaks the "other days in a row below" requirement.
- Fix: drop the inline custom property. Use two Tailwind classes driven by a count, for example `grid-template-columns: repeat(var(--weather-columns), ...)` with `--weather-columns` set only in the class. Alternatively make `weather-tall:` set `grid-template-columns` directly from a second inline variable (`--weather-others`) with `!`. Add a test that asserts the CSS contract, even if only that the inline style does not define the same property the variant overrides.

## MEDIUM

M1. Saved layouts below the new minimum render poorly (variants.ts `variantMinimum`, dashboard-editor.tsx rglLayouts).

- The minimum (lg 5x2, md 4x2) is only an editor resize limit. The type bounds still allow minW 2.
- Existing saved week widgets at, say, 2-3 columns stay valid, as the done-condition requires. They are not corrected on load.
- They will now render seven fixed-size columns (2rem icons, text-helper) into a very narrow box. `minmax(0,1fr)` plus `overflow-hidden` clips or truncates silently.
- Remediation: either accept this and document it, or degrade gracefully with a container width query (for example, fewer days under a width threshold). Another option is a one-time editor normalisation to the minimum.

M2. Height budget at the minimum size is tight and clips silently.

- ROW_HEIGHT is 88 and the gap is 20, so h=2 is 196px including card padding and header.
- The short row needs about 160px of content: place line, 2rem icon, weekday, high and low lines at 1.25rem line-height each, the credit line and the gaps.
- The `<ul>` is `overflow-hidden` with `min-h-0`, so any shortfall (larger user font size, a long locale weekday, a wrapped credit) cuts off the low temperature without any signal.
- The old widget scaled everything with cqw and so could not do this.
- Remediation: verify at 200% text zoom and in nl. Consider a minimum h of 3 for week, or lay out the day column more densely.

M3. Test coverage is thin for the risky parts.

- The new test is titled "large-today variant in CSS" but asserts nothing about the tall variant. jsdom cannot evaluate container queries.
- Nothing covers the H1 bug, the editor wiring of `variantMinimum` (no test that rglLayouts uses it), or fewer than 7 days (the `Math.max(..., 1)` path).
- Nothing covers a null `today` or a missing rain chance, now moved into the `details` filter.
- Remediation: add a Playwright or visual check of the short and tall layouts, which should have caught H1. Add unit tests for the editor min merge and for the forecast with fewer days.

## LOW

L1. Accessibility: high and low are bare numbers with no "High"/"Low" words for screen readers (both today's short-mode block and the other days). The brief asks for words, not only icons. `weatherHighLow` exists for today in tall mode (via `details`), but the other days read "8°" "3°". Add sr-only prefixes or reuse a per-day high/low message. The sr-only condition text is good.

L2. Accessibility and duplication: today's block holds two WeatherIcon copies plus duplicated texts, switched by `display:none`. That is safe for screen readers. Confirm that WeatherIcon is `aria-hidden` or decorative, since axe in the test ran only at the short layout state. Also `hidden` and `weather-tall:inline` rely on the container query, which is false on phone (container-type forced to normal), so that layout always uses the short row. The short row is a 7-column layout on a phone-width card. Please state that this is intended.

L3. Maintainability: the week layout drops `ScaledBox` and re-implements the `data-scaled-outer`/`data-scaled-inner` contract by hand, with a comment-only coupling to dashboard-grid.tsx line 99 (`container-type:normal!`). The custom variant lives in globals.css while the container is declared in the component. Magic numbers are `14rem`, `2rem`, `3.75rem` and `2.75rem`. Hard-coded `text-[0.625rem]` for the credit is below the design-token helper size; `weatherRatios` still has an unused-feeling `today`/`compact` doc. Consider a small shared constant or comment linking the 14rem threshold to the grid row heights (3 rows is 304px).

## Checks passed

- Open-Meteo attribution link is kept, and the test asserts it.
- No iframe or script; data is rendered from raw forecast values. No new data, auth, RLS, or secret surface.
- Compact and today layouts are unchanged: same ratios, same markup, with only the details string refactored into a variable.
- Saved layouts stay valid: the type bounds, the Zod `layout` enum and the default are unchanged. Only the variant's default size and the editor minimum changed. `variantMinimum` is tested.
- i18n keys are added in both en and nl.
- No scrollbars: containers use overflow-hidden and min-h-0.

## Remaining risks

- Visual behaviour (H1, M1, M2) is untested in CI. The author says it was checked manually in Chromium, but H1 contradicts that for the tall state, or the check missed the empty column.
- Browser support of `@container` height queries and `[container:weather/size]` is fine on current browsers, but there is no fallback for older ones.
