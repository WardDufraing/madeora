# Independent review: fix/dashboard-mini-ring-scrollbar

Verdict: CHANGES_REQUIRED

Counts: BLOCKER 0, HIGH 2, MEDIUM 2, LOW 2

## Arithmetic (from source)

Card = 2*88 + 20 = 196 px; article border 1+1 -> 194 px inside. Tokens: text-body line-height 24, text-helper line-height 20, text-section-title 28 (packages/design-tokens/tokens.css).
Content in mini-ring.tsx = ring 56 + gap-1.5 (6) + 2 helper lines (2*20 = 40) = **102 px**. The brief says "~98" (it assumed ~18 px lines); that is wrong by 4 px.

| Case (WidgetFrame, dashboard-grid.tsx)        | header | body padding | space for content | content 102                        |
| --------------------------------------------- | ------ | ------------ | ----------------- | ---------------------------------- |
| Narrow card (<16rem), 1-line title: 16+24+8+1 | 49     | 12+16        | 117               | fits (15 spare)                    |
| Wide card (>=16rem), 1-line title: 20+28+8+1  | 57     | 12+24        | **101**           | **overflows by 1 px, 2-line name** |
| Narrow card, title wraps to 2 lines           | 73     | 28           | 93                | overflows by 9 px                  |
| Wide card, title wraps to 2 lines             | 85     | 36           | 73                | overflows by 29 px                 |

Phone (<40rem): article h-auto, body overflow-visible, so no scroll. OK.
maxH 3 (3 rows = 304 px) and phone sm height are not a problem. h=2 is the default and minH, so 196 px is reachable at every desktop/tablet size.

## Findings

### HIGH

1. mini-ring.tsx:~160 / dashboard-grid.tsx:143 - Done-condition not met on the wide card variant. A card at or above 256 px wide (lg w=4 on any dashboard >= ~810 px, lg default w=2 on >= ~1640 px, md w=3, md w=2 on >= ~810 px) has 101 px for 102 px of content with a 2-line name: a 1 px scrollbar. The fix only passes in the narrow variant, and the 1 px margin is below font-rendering/rounding tolerance either way. Remediation: leave real slack (e.g. ring 48, giving ~94 px, or gap-1 plus ring 52) or render the name as one line (`truncate`, with the full name in `title`/aria).
2. widget title wrapping (widget-content.tsx mini-ring case, WidgetFrame h2 `break-words`). The card title is the user label (up to 24 chars, MINI_RING_LABEL_MAX) or "Mini ring from <Home>" for a source-Home widget. At ~118 px (narrow) or ~208 px (wide) of title width this wraps to 2+ lines, which adds 24-28 px of header and scrolls the body by 9-29 px even with the new sizes. The fix does not handle the realistic "filled-in data" case. Remediation: for mini-ring make the h2 `truncate` / `line-clamp-1` (WidgetFrame prop), or lower the label max, or make the frame body `overflow-visible`/auto-height for this widget type.

### MEDIUM

3. No automated test covers the done-condition. mini-ring.test.tsx runs in jsdom and cannot measure layout; the two-line-name case is not tested at all. Add a Playwright check (card at 196 px: `body.scrollHeight <= body.clientHeight` with a long goal name and a 24-char label, at lg/md and 320 px) or at least a unit test pinning the size constants.
4. Magic numbers: 56 px ring and gap-1.5 are tuned to 196 px, header height and padding of WidgetFrame in another file, with no shared constant or comment. The brief's arithmetic is wrong (98 vs 102), so the next tweak to the frame or tokens silently reintroduces the scrollbar. Add a comment with the budget, or derive it from ROW_HEIGHT.

### LOW

5. Ring 72 -> 56 px: text-body "100%" / "12/12" still fits (~46 px inner diameter), but is untested at 200% text zoom; the number was shrunk-ring-adjacent text and should be checked.
6. The MR bundles unrelated work (UX9 progress widget, meals, E2E seeds, reviews); the stated change is a one-line size tweak (ring/gap in mini-ring.tsx) and the diff given does not touch dashboard-grid.tsx. Hard to review as one change; CLAUDE.md asks for one change per branch.

## Checks

Requirements: partially (see HIGH). Cross-Home isolation / permissions / secrets / input validation: unchanged by the fix. Migration: none, layouts unaffected. Accessibility: ring SVG aria-hidden, check/dash have aria-labels; no regressions. Performance/maintainability: see MEDIUM.

## Remaining risks

Not measured in a real browser (no Docker/Supabase in this environment); line heights taken from design tokens, so real values could differ by 1-2 px, which is exactly the margin in finding 1.
