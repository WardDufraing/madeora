# Independent review: UX sidebar polish and accent-driven dark glow

Branch `feat/ui-sidebar-polish` vs `origin/main` (1 commit, 10 files). Reviewer did not run the browser suite. Findings come from reading the diff plus a numeric contrast check (script in scratchpad, nothing committed).

## Verdict: CHANGES_REQUIRED

One HIGH finding (focus ring clipped on the rail). Everything else is MEDIUM or lower.

## Findings

### HIGH-1: keyboard focus ring is clipped on the left and right of every rail item

- Files: `apps/web/src/components/shell/sidebar.tsx` (nav, `px-0.5 ... overflow-x-hidden overflow-y-auto`), `apps/web/src/app/globals.css:41` (`outline: 2px; outline-offset: 2px`).
- The items are `w-full` inside a nav with only a 2px inline gutter. The global focus ring starts 2px outside the item and is 2px wide, so it occupies x = -2..0 relative to the nav padding box. The nav clips overflow, so the ring is invisible on both inline sides (only the top and bottom edges show, and those overlap the 4px gap). Before this change the nav had `px-1` or `px-3`, so the ring fitted. This is a regression.
- Impact: WCAG 2.4.7 / 2.4.11 weakened for the main navigation and the toggle. The e2e check only asserts `outline-style: solid` on the focused element, so it cannot catch this.
- Remediation: give the nav at least 4px inline padding (and reduce the icon cell accordingly), or use an inset focus ring for rail items (`focus-visible:outline-offset-[-2px]` or ring-inset). Add an e2e/visual assertion that the ring box lies inside the nav's bounding box.

### MEDIUM-1: classic scrollbar breaks the "icon never moves" invariant

- `sidebar.tsx` nav is `overflow-y-auto`. On platforms with non-overlay scrollbars and short viewports, the scrollbar eats about 15px. Items are `w-full` (42px collapsed becomes about 27px) while the icon cell is a fixed 2.625rem, so the icon is clipped by the item's `overflow-hidden` and no longer centred. Collapsed state is where this bites.
- Remediation: `scrollbar-gutter: stable` is not enough; hide the scrollbar (`scrollbar-width: none`) or reserve it on both states, and add a test at a short viewport.

### MEDIUM-2: dark glow takes any user accent, but the spec describes a purple/blue wash

- `docs/product/Project-specification.md` L3242 says "a very low-opacity, blurred purple/blue radial wash"; L3219 allows only the page background to carry a gradient; L492 asks for a safe fallback and no element-specific gradients. The change keeps the glow on the page background only, fades to transparent, and caps the accent at 14 percent, so L3219 and the "fade into the base colour" wording hold. A green or orange accent contradicts the literal "purple/blue" wording.
- This is an owner-requested deviation. It is recorded only in `docs/design/dashboard-ux-ui-redesign.md`. Remediation: the owner should confirm explicitly in the PR that the wording deviation is accepted. The spec itself must not be edited.

### MEDIUM-3: no fallback when `color-mix(in oklab, ...)` is unsupported

- `packages/design-tokens/src/css.ts` puts `color-mix` in a custom property. In a browser without support (before Chrome 111, Safari 16.2, Firefox 113) the value is invalid at computed-value time, so the whole `background-image` (including the neutral linear gradient) drops to `none`. The page keeps `background-color: var(--color-page)`, so it stays readable, but the dark page loses its gradient entirely.
- The forced-colors and reduced-transparency fallback in `globals.css:47` is intact (`background-image: none`, `background-color` kept). I checked this.
- Remediation (low effort): add `@supports not (color: color-mix(in oklab, red, blue))` in the generated CSS to set `--md-canvas-glow` back to a neutral hex, or document the support floor next to the browserslist.

### MEDIUM-4: test gaps for the rewritten rail

- `apps/web/src/components/shell/sidebar.test.tsx` is not in the diff, despite the rewrite. Nothing unit-tests: labels staying in the DOM with `opacity-0` when collapsed, the active item's `aria-current` plus start bar, the Shortcuts heading keeping its row, the toggle's new tooltip and Escape behaviour, or RTL.
- The new e2e "icons, logo and toggle stay in place" is good (it measures x/y of logo, a nav icon and the toggle across a real collapse), but it relies on structural selectors (`aside a[aria-label^="Madeora"] span span`, `nav ul li:first-child a svg`), runs only in LTR, and only for the default scrollbar situation.
- Remediation: add unit tests for the points above, an RTL case, and an assertion that the Shortcuts heading row keeps its height (the items below do not move).

### MEDIUM-5: dark-glow contrast test models sRGB, CSS blends in oklab

- `tokens.test.ts` uses `mix()` (sRGB) to model `color-mix(in oklab, ...)`. I recomputed with a real oklab blend for all palette accents plus extremes: fgMuted contrast is 5.4 to 7.8 (white and yellow accents are lowest at about 5.4), so the 4.5:1 floor holds with margin, and oklab is slightly better than the modelled value in the worst cases. The guarantee is therefore true, but the test does not prove the thing it claims.
- Remediation: compute the blend in OKLab in the test (the module already has `toOklab`), or add a comment that sRGB is a conservative stand-in.

### LOW

- LOW-1, `nav-link.tsx` (`iconCell`, `w-[2.625rem]`): the number is derived by hand from `shell["sidebar-collapsed"]`, the `p-3` padding, the border and the nav gutter. Nothing enforces the coupling, and the 2px border and gutters do not scale with the root font size (about half a pixel of drift at 20px). Remediation: expose it as a token, or add a unit test that derives the cell width from `shell`.
- LOW-2, `nav-link.tsx` tooltip: `ms-3` leaves a 12px gap between the item and the tooltip. The tooltip lives inside the link, but the pointer loses hover while crossing the gap, so the "hoverable" part of WCAG 1.4.13 is not really met. This is not a regression (the pattern pre-exists), but the comment claims it is.
- LOW-3: the toggle moved to the foot of the nav, so a keyboard user needs about 10 tab stops to collapse the sidebar. Acceptable and the e2e was updated, but the owner should know the tab order changed (brand, nav, toggle). A skip link already exists.
- LOW-4, `scale.ts` doc comment: one very long line, and the doc says "capped at 14 percent so muted text keeps 4.5:1 even on pure white or yellow", which is correct, but prettier-wrapped text would read better.
- LOW-5: the doc comment on `renderAccentCss` says the background already follows the accent; before this change only the dark glow did not. Cosmetic.

## Explicit checks

- Requirements: partly met. The glow follows the accent and the jump is fixed by construction (constant padding, fixed cells). The spec wording deviation needs owner confirmation (MEDIUM-2).
- Cross-Home isolation: not affected. No data, queries or permissions changed.
- Permissions, secrets, input validation: not affected. No new inputs. The accent still reaches CSS only through the validated `accentVariables` path.
- Hex or palette use outside tokens: none found. New classes use semantic tokens. `Highlight` and `HighlightText` system keywords are the repo's existing forced-colors pattern. `canvasAccentWash` lives in `scale.ts`.
- Accessibility:
  - Labels stay in the DOM, so accessible names are intact. The tooltip is `aria-hidden`. The `opacity-0` labels are not announced as hidden, which is the intent. axe skips `opacity:0` text for contrast.
  - Forced colours: the active item gets `Highlight` / `HighlightText` plus a `HighlightText` bar on a `Highlight` fill, so the cue survives. The inactive hover state loses its tint, as everywhere in the app. Fine.
  - Reduced motion: the width and opacity transitions are guarded by `motion-safe:`, and duration tokens go to 0. Fine.
  - RTL: `start-1`, `end-0`, `ms-3`, `pe-4` and the mirrored toggle icon are all logical. The e2e does not exercise RTL.
  - Tooltip: `fixed` inside `overflow-hidden` ancestors is not clipped, because no ancestor creates a containing block (no transform, filter or backdrop-filter). The Escape logic is unchanged and the toggle now takes part through `showTooltips`.
  - Focus ring clipping: see HIGH-1.
- Mobile nav: `mobile-nav.tsx` still uses the non-rail `NavLink` branch, which is unchanged. No regression found.
- Performance: no new JS cost. Two radial gradients plus a linear gradient on the body is cheap; the `transition: width` on a sticky aside is pre-existing.
- Maintainability: the rail logic is shared through `railItemClass` and `RailContent` and reads well. The only fragile part is the hard-coded cell width (LOW-1).
- Tests: token tests are good (accent only in the dark glow, light stays neutral, extremes covered). See MEDIUM-4 and MEDIUM-5 for the gaps. Pre-existing run claims (4017 web tests, 70 token tests, 74 browser tests) were not re-run by this reviewer.

## Remaining risks

- The ring clipping is deduced from CSS geometry, not seen in a browser; the implementer should confirm and fix it, then prove it with a bounding-box assertion.
- Older browsers lose the dark gradient (MEDIUM-3).
- Owner sign-off on the purple/blue wording deviation is still needed.

## Re-review of the final diff (head 468fa61)

### Verdict: PASS

- HIGH-1 (focus ring clipped): resolved. `railItemClass` now adds `focus-visible:-outline-offset-2`, so the ring is drawn inside the item and cannot be clipped by the nav gutter. The e2e test now checks all four sides of the ring against the nav box.
- MEDIUM-1 (scrollbar): resolved for the invariant. The nav has `[scrollbar-width:none]`, so no scrollbar width eats into the items. The nav still scrolls by wheel, touch and keyboard focus. Residual LOW: a mouse-only user has no visible scroll indicator on very short viewports.
- MEDIUM-4 (tests): addressed with new unit tests in `sidebar.test.tsx` (faded labels stay in the DOM, Shortcuts heading row, active bar, toggle last in nav with tooltip when collapsed). RTL is still not covered (LOW).
- MEDIUM-5 (contrast model): addressed by a comment; the guarantee itself was verified earlier with a real oklab blend (at least 5.4:1).
- MEDIUM-2 (spec wording "purple/blue"): intentionally unchanged. Needs the owner's explicit acknowledgement in the PR; not a code defect.
- MEDIUM-3 (no `color-mix` fallback): intentionally unchanged. The page keeps its solid `background-color`, so it is readable; only the dark gradient is lost in old browsers. Accepted as a documented risk.
- LOW items (2.625rem coupling, tooltip gap) unchanged and accepted.

Remaining BLOCKER or HIGH findings: none. The reviewer did not re-run the browser suites; the implementer reports 59 browser tests green.
