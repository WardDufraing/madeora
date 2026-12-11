# Weather widget restyle (own layout from raw data)

Model verdict: Sonnet is enough (presentation only; no auth, RLS or data change).

## Ask (Ward)

Style the weather widget ourselves from the Open-Meteo numbers. Week layout: today and the following days side by side in one long horizontal widget with a minimum width and height. When taller, today becomes a larger block on top with the other days in a row below. Keep the Open-Meteo attribution.

## Done

- `apps/web/src/components/weather/weather-widget.tsx`: week layout is a new fluid `WeekLayout` (no fixed aspect ratio, fills its cell). Seven columns (today first) when short; when the card is at least 14rem high (`weather-tall` container-height variant) today becomes a wide block on top (big icon, temperature, condition, feels like, wind, high/low, rain chance) and the six other days sit in a row below. Compact and today layouts are unchanged. Credit link kept.
- `globals.css`: `@custom-variant weather-tall` (named container `weather`). On the live phone layout the container is switched off by the dashboard grid, so the one-row layout is used there.
- `variants.ts`: week default size now 6x2 (lg/md), 3 rows on phone; new `variantMinimum` (week: lg 5x2, md 4x2, sm h2) applied to the editor's resize limits only, so saved layouts stay valid (type bounds unchanged).
- Messages: `weatherToday` (en, nl).
- Tests: week row/order/credit/no-iframe/axe test; `variantMinimum` test.

## Checks

format, eslint, tsc and the weather/variants/i18n/board unit tests pass locally; full suite runs on CI. Visually checked in Chromium at 720x196, 520x196, 720x304, 380x304, 560x412 (cell px).

## Decisions

- Minimum size is enforced in the editor (resize handles), not in saved-layout validation, to avoid invalidating existing layouts.

## Review (reviews/steps/weather-restyle-review.md)

Verdict CHANGES_REQUIRED (1 HIGH, 3 MEDIUM, 3 LOW). Fixed: H1 (tall grid kept 7 columns because an inline variable beat the class; the variant now sets grid-template-columns directly), L1 (other days read "High X, low Y" for screen readers). Accepted and documented: M1 (a week widget saved narrower than the editor minimum is still valid and simply clips; no migration), M2/L2/L3 (tight height at 2 rows by design; phone uses the one-row layout).
