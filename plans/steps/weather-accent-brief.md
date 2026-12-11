# Weather widget: accent colour instead of gradient, location instead of title

Model verdict: Sonnet is enough (presentation only).

## Ask (Ward)

Remove the gradient from the weather widget and use the user's accent colour instead. Drop the widget's title and show the location in that spot.

## Done

- `weather-widget.tsx`: the gradient panels (today block / today layout) are now flat `bg-accent-subtle`; the temperature uses `text-accent-fg`. `weatherTints` (per-condition gradients) removed from `weather-icon.tsx`.
- Title: in normal use the weather card was already title-less (location is the first line). The title still showed in Customize mode, so the editor now uses the same bare frame for title-less types (`isTitleless` exported from `widget-shell.tsx`); the title stays as the accessible name and a screen-reader heading. The location line leaves more room (`pe-20`) for the edit controls floating in the corner.
- Assumption: Ward means the Customize-mode title (a Home-bound weather widget keeps its source-Home title, as before).

## Checks

format, eslint, tsc, weather/editor/frame/board unit tests pass locally; full suite on CI.

## Review (reviews/steps/weather-accent-review.md)

PASS (0 BLOCKER/HIGH, 1 MEDIUM, 2 LOW). MEDIUM fixed with a unit test for `isTitleless`; the two LOWs (edit badges can touch the location on very narrow cards, `pe-20` also applies outside the editor) are accepted.
