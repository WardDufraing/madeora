# U2: design foundations and accent guard (branch feat/design-foundations-tokens)

Source: `reviews/ui-ux-review.md`, target design B, findings #23, #31, #41. Wave 1 of the UI/UX fix plan; Wave 2 builds on it.

## What already existed (kept)

Accent derivation with the contrast guard (`deriveAccent`: 4.5:1 text on solid, text on tint and page, 3:1 focus ring and edge), fixed success/warning/danger/info tones that never follow the accent, elevation, radius, spacing, motion. The existing "adjusted" note in the accent picker stays.

## Root cause of #23

`bg-surface-sunken` (60 uses) and `bg-surface-muted` (1 use) named no token. Tailwind's palette is removed, so those utilities compiled to nothing: every progress track, input well and chip background was transparent, not just in dark mode.

## Changes

1. Neutral tokens `surfaceSunken` (recessed areas, text keeps 4.5:1) and `track` (empty part of a bar or ring, at least 1.6:1 against every surface, both themes). Progress bars (habit, habit summary, goal, points x2, storage) and the dashboard ring track use `bg-track` / `stroke-track`. `surface-muted` fixed to `surface-sunken`.
2. Type scale in tokens: page-title 32/40, title 24/32, section-title 18/26, item 16/24, body 16/24 (was 15), helper/meta 14/20 (was 13), badge 12/16. Within the spec's ranges (body 14 to 16, helper 12 to 14, page title 28 to 32). Test: nothing but badges below 14px.
3. Two page widths as Tailwind utilities `max-w-reading` (48rem) and `max-w-workspace` (96rem, the canvas width). The ad-hoc `max-w-2xl/3xl/4xl` wrappers on pages under `app/(app)`, the points page and the chores overview now use `max-w-reading`. Dashboard and Agenda keep the full canvas.
4. Accent guard for #41: `resemblesStatusColour` (OKLab hue within 28 degrees of the red, amber or green status colours, ignoring greys) and a picker note in en and nl saying status always comes with icon and text. Test that an accent can never override status, surface, text or track tokens.
5. Guard test `design-token-classes.test.ts`: every colour utility in the sources must name a defined token (would have caught #23).

## Decisions made without Ward (defaults)

- Body 16px and meta 14px apply app-wide through the tokens, so every screen grows slightly. Lists keep their layout; e2e or visual drift will show in CI.
- Page width pattern: lists, forms, settings = reading; boards, calendar, dashboard = workspace. Per-page header and layout work is U5/U6.
- Not changed: pill buttons (radius), the olive-on-cream tint for very light accents (it is the minimal darkening that meets 4.5:1), the 10-step neutral naming. Raise these with Ward if wanted in Wave 2.

## Local checks run

design-tokens tests (77), web accent/token/i18n/habits/points/goals/dashboard tests (334), tsc both workspaces, eslint on changed dirs, prettier. Full suite runs on CI.

## Independent review (reviews/steps/U2-review.md): CHANGES_REQUIRED, 1 HIGH, fixed

- HIGH (fill vs track): the track alone cannot be 3:1 against every possible accent fill. Now the track is a quiet tone, the bar has a 3:1 `border-line-control` outline (shows its extent, fixes #23), and the fill carries a `ring-accent-edge` outline. New test: for every palette accent in both themes the fill edge stands out 2.5:1 from the track.
- MEDIUM guard test: now also flags `bg-white`, `text-gray-500` style names, with a self-test. Remaining blind spot: class names built from template strings.
- MEDIUM widths: remaining `max-w-3xl/4xl` wrappers swapped to `max-w-reading`; `max-w-xl/2xl` inside cards stay.
- Font bump: no local visual evidence; CI e2e/axe decides. `title` and `item` tokens are added for Wave 2 (U5 components).
