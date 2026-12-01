# U2 design foundations: independent review

Verdict: CHANGES_REQUIRED (one HIGH, no BLOCKER)

## Findings

HIGH
1. Progress fill can vanish against the new track. `packages/design-tokens/src/neutral.ts` (`track` values `#adb8bd` light, `#46555d` dark) vs the derived accent fill. I computed contrast(accent solid, track) for all 12 palette accents:
   - dark/slate = 1.02 (fill indistinguishable from the empty track: a 100%-looking bar at any progress),
   - dark: blue 1.49, ochre 1.57, red 1.60, purple 1.69, pink 1.68, magenta 1.64,
   - light: amber 1.57, green 1.63, orange 1.76, teal 1.85, sky 1.97.
   Only light/slate (3.74) reaches 3:1. The done-condition says "visible progress track in both themes"; the tests prove only track vs surface (>=1.6), never fill vs track, and WCAG 1.4.11 wants 3:1 for the part of a graphic that carries the information. Bars also have no text-only fallback in several places (habit-summary bar is `aria-hidden`).
   Fix: add a guard test over all palette accents and both themes (fill vs track). Then make the track/fill pair robust: either derive a per-accent track (mix of surface and fg, adjusted to meet >=3:1 against `accent` or give the fill an outline/`accent-edge`), or raise `track` and keep fill visible by adding a 1px ring/separator. At minimum fix dark/slate.

MEDIUM
2. `apps/web/src/design-token-classes.test.ts:15-20` can false-pass. The lookbehind/variant regex misses arbitrary variants (`data-[state=open]:bg-surface-muted` returned no match in my probe), template-built classes (`bg-${x}`), and non-token colours: `tokenLike` only checks names starting with surface/fg/line/accent/focus/overlay/priority/on/success/warning/danger/info/track, so `bg-white`, `text-gray-500`, `bg-red-500`, `bg-transparent` typos like `bg-brand` pass silently (these also compile to nothing since the palette is removed). It would also false-fail on a legit non-colour utility such as `text-fg-...` (unlikely) and `accent-` prefix collisions; `.tsx?` only, so `.css`/`.mdx` ignored. The test does not prove "no hardcoded colours". Fix: also flag any `bg|text|border|...-<palette-name>(-<n>)?` and `#hex`/`rgb(` literals in TSX (allowlist), handle `[...]:` variants in the prefix group, and add a self-test with positive/negative strings (`bg-surface-muted` must be reported).
3. Page-width replacement is incomplete and inconsistent with the brief/test claims. Ad-hoc widths remain: `components/chores/{chore-proposals-page,home-history-page,chore-approvals-page,chore-manage-page,chore-detail}.tsx`, `components/tasks/task-manage-page.tsx` (`max-w-3xl/4xl`), `goals-view.tsx`, `goal-detail.tsx`, `goal-links.tsx` (`max-w-xl`), `activity-filters.tsx`. The brief says the old wrappers were replaced "under app/(app), the points page and the chores overview", so this is defensible, but the same feature areas now mix `max-w-reading` (48rem) with 3xl (48rem) and 4xl (56rem) pages, and nothing enforces "never an ad-hoc width". Fix: add a lint/guard test listing allowed `max-w-*` on page wrappers, or finish the swap (reading == 3xl exactly, so a mechanical change; 4xl/2xl pages narrow or widen, call out in PR).
4. Spec silently approached at the edge: section title is 18px and body 16px (within ranges), but the app-wide jump (body 15->16, helper 13->14, +7%) is a global layout change with no visual/e2e regression evidence in the commit. The brief says "e2e or visual drift will show in CI"; Playwright screenshots/axe on at least dashboard, a list and a dense table should be confirmed green before merge. Dense widgets (dashboard tiles, display widgets, calendar chips) are the likeliest to wrap or clip in nl (long words) at 14px helper text.
5. `text-title` and `text-item` tokens are added but I found no usages (`grep` of `text-title`/`text-item` is not asserted by any test); "page title on a phone 24px" is documented in a comment only, nothing makes page titles responsive. Dead tokens invite drift. Either use them (U5) or note as intentionally unused.

LOW
6. `apps/web/src/accent/accent.ts:84-105` `resemblesStatusColour`: hue window 28 degrees on OKLab hue around the light solid tones; blue/sky/teal/purple pass, but yellow-green/lime/orange borders are judgemental. Custom accent `#ffe600` etc. is in the "flags" side only implicitly (not tested). Compares only against light-theme tones (dark tones have the same hue family, so fine). MIN_CHROMA 0.06 treats pastel reds (pink) as grey: pale red `#f4a0a0` has chroma ~0.09 so still flagged, ok. Add a test for a yellow and a pink so the boundaries are documented.
7. `accent-picker.tsx` import order: `resemblesStatusColour` is placed between `accentFill` and `accentPalette`, breaking alphabetical order (prettier will not complain; trivial).
8. The note span has no `aria-live`/role; it appears when the user picks a colour, so screen-reader users of the picker may not hear it. The existing "adjusted" note has the same behaviour, so consistent, but a `role="status"` on the container would fix both. Also the nl/en text uses curly quotes, fine; nl "pictogram" matches existing terminology, and wording is correct in both languages (checked key parity, both files have `statusLookalike`).
9. `personal-accent.test.ts` regex requires every emitted `--md-color-*` name to be in an allowlist, which is a good guard, but it only inspects the CSS variable names. It does not prove the semantic components never read `--md-color-accent`, which is the actual coupling risk.
10. `tokens.test.ts` "no repeated size" test asserts sizes strictly descend with `title` between 32 and 18 but excludes `item` (equal to `body`), so item/body identical is untested/accepted; fine, but the title says "without repeating a size and line-height pair" while the check is only on size.

## What I checked
- Read the full diff (63 files), brief, CLAUDE.md rules. Ran `vitest` for `design-token-classes.test.ts` and `src/accent`: 21 passed. Probed the guard regex with sample class strings and computed fill/track contrast for all palette accents in both themes (script removed; no repo files changed except this report).
- Token wiring: `neutral.ts` -> `css.ts` -> `tokens.css`/`tailwind.css` all updated consistently (generated files match; `--color-surface-sunken`, `--color-track`, `--container-reading/workspace`, `--text-title/item/badge`). Tailwind v4 `--container-*` correctly produces `max-w-reading`/`max-w-workspace`. `bg-surface-muted` removed; no occurrences remain.
- Semantic colours: accent CSS emits only accent-family variables (test covers); success/warning/danger/info untouched.
- Root cause of #23 is correct (undefined utilities compiled to nothing), and fix covers both themes. Surface-sunken keeps fg/fg-muted >=4.5:1 (tested).
- Hardcoded colours: grep of TSX for palette utilities / hex literals found none. Remaining raw sizes (`text-[4.5rem]` etc.) are display-only large type, not below spec.
- No `text-xs`/`text-sm` usage; badge size 12px is the only sub-14px token, within spec helper range 12-14.
- Security/i18n: no new inputs, no secrets, no server logic. en/nl keys paired.

## Remaining risks
- Fill/track contrast (finding 1) is the main product-visible gap.
- App-wide font bump untested visually; CI e2e/axe must be green.
- Guard test is a heuristic, not proof of "no hardcoded colours".
- Page widths half-migrated.
