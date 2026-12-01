# fix/dashboard-widget-sizing (UI/UX package U4)

Source: `reviews/ui-ux-review.md` findings #3, #11, #13, #14, #18, #32, #33 and target design E (Dashboard). Model verdict: Sonnet is enough (layout constants and one pure placement function, no auth/RLS).

## Changes

- `placeNew` (geometry.ts): on desktop and tablet a new widget takes the first free spot that fits (rows top to bottom, start to end); below everything only when nothing fits; the phone list still appends (#32).
- Registry defaults (widgets.ts): Quick actions default height 3 so its chips no longer scroll (#3); Home members default height 3, min 2 (#14, #33); Mini ring default and minimum width 3 columns on lg and md (#32).
- Starters and basic layouts (starter.ts, basic-layouts.ts): Quick actions rows 3 high, Home members 3 high, following rows shifted. Saved layouts are untouched.
- Mini ring: ring 56 px, goal name may wrap to two lines (#13 partly).
- Widget gallery search matches word starts only, so "ring" no longer finds "goedkeuring" (#18).
- Edit mode: selected-widget and layout panels now sit below the grid so the grid stays in view (#11, "below" option).

## Not done (needs a decision or later package)

- #13 card title defaulting to the goal/habit name, #11 side sheet, #12 shared-vs-own choice, #19 richer starter for new Homes: need product/UX decisions (U5/U6/U13).
- Visual per-breakpoint regression tests belong to U15.

## Tests

Local: prettier, eslint, tsc, vitest on `src/dashboard` and `src/components/dashboard` (219 passed). Updated expectations in layout/suggestions tests for first-free-spot placement; added placeNew tests. Full suite on CI.

## Added after Ward's phone screenshot

- Mini ring cards are compact: no visible title (kept as accessible name, `sr-only`), menu button floats top-right, only ring and goal/habit name show.
- Widget menu was clipped by the card (`overflow-hidden` on the frame). Removed it; the body still scrolls itself. An open menu raises the card and its grid item (`z-30`) above neighbours.
- Not verified in a real browser (no seeded Supabase locally); to be checked on the Vercel preview at phone and desktop width.

## Review (reviews/steps/fix-dashboard-widget-sizing-review.md): PASS, 0 blocker/high

Addressed: tests for old 2-column mini rings (readLayout clamps them, checkLayout valid) and placeNew on tablet. Left as known LOW/MEDIUM: gallery/WidgetFrame compact component tests, `has-[aria-expanded]` also lifts cards with other disclosures, `pt-8` on compact cards without a menu, visual check on preview.
