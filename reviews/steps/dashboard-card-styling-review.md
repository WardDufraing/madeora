# Review: dashboard card styling (feat/dashboard-card-styling, diff /tmp/1a.diff)

Verdict: CHANGES_REQUIRED

Scope check: visual-only; no data, auth, RLS or API surface touched. No hard-coded colours (all tokens exist in packages/design-tokens). No security concerns. The new components are not adopted anywhere yet (only the dev demo references ListRow), so regressions are limited to WidgetFrame chip and WidgetStat numeral size.

## BLOCKER

None.

## HIGH

1. **WidgetStat unit/total do not read sensibly for screen readers** (widget-stat.tsx). Output is `4` `/8` `done today` with no separators. Screen readers say "4 slash 8 done today" (or "48" in some combinations), and a unit renders as "3h"/"3 h" depending on the reader. The new test only asserts `toHaveTextContent("4/8 done today")`, which proves visual text, not the accessible reading. Fix: render the total with a visually hidden localized " of " (for example `<span aria-hidden>/8</span><span className="sr-only"> of 8</span>`, text from next-intl, not a hard-coded English string), or give the number group an explicit accessible text. Also add a test for the unit case and for the linked case (link name "4 of 8 done today"). Note `unit` is a caller-supplied string, so units must be localized by the caller; document that.
2. **RoundButton touch target is 40px, not 44px** (round-button.tsx). `size-8` (32px) plus `after:-inset-1` (4px each side) gives 40px. The doc comment and the done condition say 44px. Fix: `after:-inset-1.5` (44px) or use a 44px hit area token, and check it does not overlap neighbouring controls (a -/+ pair gap must be at least 0 between hit areas). Also add a test or a documented visual baseline for the hit area, because the test only checks the accessible name.

## MEDIUM

1. **Empty-track contrast** (mini-visual.tsx). `bg-line-control/30` (#6b777d at 30%) on the card is well under 3:1, so the empty part of the bar and dots is hard to see (WCAG 1.4.11), and in dark mode this is unverified. The comment says "visible neutral token", which is not demonstrated. Use a solid neutral surface/line token that is contrast-checked in both themes, or measure and document it. The text label saves the meaning, so this is not HIGH.
2. **Mini visual label contract is not enforced and has little test coverage.** `label` is a free string with no guidance to compute it from the same numbers (risk of the label and the bar disagreeing, e.g. `value=9,max=8` clamps the bar but the label may say 9 of 8). MiniBars lacks tests for empty array, negative or NaN values (`Math.max(1, ...[])` is fine, NaN would give `NaN%`). MiniDots clamps `total` to 24 silently while the label can claim more; fractional `value` is untested. Consider a non-finite guard and a dev-time note.
3. **`role="img"` on `div` with no `aria-hidden` children** is fine, but the progress bar might be better as `role="progressbar"` with aria-valuenow when it represents a real progress. Acceptable by the spec given, but state the choice. (Judgement call.)
4. **Test gaps:** no test for the `divided` ListRow prop, for the WidgetFrame chip, for RoundButton `tone="solid"`, disabled state, or `type="button"` default; no axe check on the new components; no light/dark visual baseline (notes say it is deferred to CI, but not listed in the diff).
5. **WidgetStat bigger numeral (`text-4xl`)** can overflow narrow widgets with long values such as "50+" and a unit plus total; flex-wrap helps, but there is no `min-w-0`/truncation check at the narrowest container breakpoint. Verify in the narrow state.

## LOW

1. RTL: `ms-0.5` is logical (good), but the literal "/" before the total does not mirror in RTL; consider a number-pair format via `Intl`/next-intl.
2. `RoundButton` omits `className` from props by design (good, keeps the look consistent) but then `rest.disabled` styling is applied while `disabled:` variant would be simpler; `rest` spreads before `type`/`aria-label`/`className`, so those cannot be overridden (good).
3. MiniBars/MiniDots use array index as key; fine for static presentation.
4. `ListRow` `divided` uses `last:border-b-0`; correct only when rows are siblings in the same list, which holds for `li`.
5. The plans/steps file appends a build-notes block starting with a blank line and `---`; check the file ends consistently. The diff shows a new file even though the notes say "feat/..." appended to a brief; make sure it is the intended path.
6. Notes claim "307 tests, tsc and eslint clean locally" but full suite and visual baselines are unverified in this review; I did not run them.

## Explicit checks

- Requirements: chip, numeral/unit/total, mini visuals with role=img + label, round button, divider all present. Two done-condition items (screen-reader reading, 44px) are not met.
- Cross-Home isolation / permissions / secrets / input validation / migrations: not applicable (no change).
- Tokens only: pass.
- Accessibility: see HIGH 1 and 2, MEDIUM 1.
- i18n: components take already-translated strings; the unit/total separator needs localization (HIGH 1).
- Performance: negligible.
- Maintainability: small, readable, documented; reasonable.

## Remaining risks

Unadopted components may drift before 1b; visual baselines are not part of this diff.
