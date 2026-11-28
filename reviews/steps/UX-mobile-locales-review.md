# UX mobile locales: independent review

- **Branch:** `feat/ui-mobile-locales` against `origin/main`.
- **Read:** the whole diff (5 files, +64/-22), `button.tsx` and `button.test.tsx`, the `segment` and `link-action` utilities in `globals.css`, `card.tsx`, `i18n/request.ts` and `resolve-locale.ts`, `setGlobalProfile` in the e2e support code, `layout.tsx` (`<html lang>`), and the full `mobile-screens.spec.ts`. Grepped for other `nowrap` users and for tests that rely on class names.
- **Not run:** the e2e spec, the build, and unit tests (no browser or database in this review). Everything below comes from reading, so the layout claims are untested. The implementer must attach a green run of the new `320 px, light, nl` case.

**Verdict:** `PASS` (no BLOCKER or HIGH). Two MEDIUM items should be fixed or consciously accepted before merge.

## Findings

### M1 (MEDIUM) `overflow-wrap: anywhere` lets buttons shrink to one letter in non-wrapping flex rows

`button.tsx` line 76 and `link-action` in `globals.css` (about line 263). Unlike `break-word`, `anywhere` lowers the element's min-content size. The old `nowrap` made a button's automatic minimum width equal to its label, so in a `flex` row without `flex-wrap` (for example `my-join-requests.tsx:84`, `flex items-center gap-3`, a status span next to a Button) the button kept its size and the row overflowed or the other item shrank. Now the button is free to shrink and a label can collapse into a column of a few characters per line, which is worse to read than a slightly wide row. The same applies to `link-action` links, to buttons in grid items with `auto` tracks, and to table cells (auto table layout squeezes the column down to one character). `max-w-full` does not prevent this.
Remediation: use `overflow-wrap: break-word` (min-content stays the longest word, so words are preserved) and keep `anywhere` only where a single unbreakable token exceeds the box. If the intent is a last resort, `break-word` plus `min-w-0` on the parents is enough, and the new text-overflow check catches the remainder. At minimum, add `shrink-0` on short action buttons in toolbars, or sample the Dutch screenshots (`MOBILE_AUDIT_DIR`) for tables and toolbars and attach them.

### M2 (MEDIUM) The new e2e checks have blind spots that can hide the exact bug they target

`tests/e2e/specs/mobile-screens.spec.ts`:

- The text-overflow loop skips `nav.fixed` and every `position: fixed` element. The mobile bottom bar is where long Dutch labels are most likely to clip, and it is now excluded from both the page-overflow loop and the text loop. The comment says the bar "is never the cause" of page overflow, which is true, but that is not a reason to skip its own text check. Dialogs, toasts and sheets are also fixed, so they are no longer checked either (before the change they were).
- `el.clientWidth > 0` is false for inline `a` and `span`, so inline links and spans are never measured; only block, inline-block and flex elements are. Many Dutch labels are inline spans inside buttons, so a span-level spill is invisible, though the parent `button` is caught if it has a box.
- Nothing proves the Dutch run is Dutch. The cookie is set after `signIn`; it works only because `setGlobalProfile` leaves `user_preferences.locale` null and `resolveLocale` prefers the account value over the cookie (`i18n/request.ts`). If a fixture ever stores a locale, the run silently turns English and still passes. Add `await expect(page.locator("html")).toHaveAttribute("lang", language)` once per run.
- `clipped()` skips anything with an `overflow-x: auto/hidden` ancestor, so a long word in a card with `overflow-hidden` is not reported even though it is cut off for the user.
- The cookie `url` falls back to a hard-coded `http://127.0.0.1:3100`; `baseURL` is always set by the config, so this is harmless but dead code.
  Remediation: keep the `nav.fixed` exclusion only for the page-width loop, assert `lang`, and use `getBoundingClientRect().width` instead of `clientWidth` for inline elements (or measure their closest block parent).

### L1 (LOW) Runtime

The spec now does 4 full sweeps (about 45 screens each) in one `test` with the config default `timeout: 60_000`, and the new check adds a `querySelectorAll` plus `getComputedStyle` per text element per page. Previous runs fit, but the Dutch run renders more wrapped text and a full-page screenshot per screen when `MOBILE_AUDIT_DIR` is set. Another e2e spec in the repo uses `test.slow()`; consider it here, or split per screen. Not flaky by construction (it uses `settle`), but unconfirmed.

### L2 (LOW) `hyphens: auto` on headings

Correct for `lang="nl"`/`"en"` because `layout.tsx` sets `<html lang={locale}>`; browsers without a Dutch hyphenation dictionary fall back to `break-word`, which is what the e2e run in headless Chromium will exercise, so the test does not prove the hyphenated rendering. Accessibility is fine (hyphenation is visual only, does not change the accessible name; WCAG 1.4.4 and 1.4.12 reflow improves). User-created heading content in another language (a child's name or a chore title in English on a Dutch page) is hyphenated with the page language; minor. Headings that contain a `bdi` name are fine.

### L3 (LOW) Inconsistent utilities

`segment` still has `white-space: nowrap` (`segmented` wraps its segments, but one long Dutch segment can still be wider than 320 px). `card.tsx` wraps its `action` in `shrink-0`, so a long Button label there will not wrap and still overflows in a narrow header; the new check should flag it if it exists. Neither is touched by this change.

### L4 (LOW) `member-directory.tsx`

`min-w-40` (160 px) on the name column plus the avatar and the pills can exceed 320 px of content (320 minus padding), so the action link wraps to a second line (intended by `flex-wrap`) rather than overflowing. Fine; the status pills that lost `shrink-0` now rely on the same wrap. Verify visually.

## Explicit checks

- **Requirements:** matches the stated goal (long Dutch labels at 320 px); no spec change; the three product-specification files are untouched.
- **Target sizes:** `md` keeps `min-h-11` (44 px), `link-action` keeps `min-height: 2.5rem` (40 px, as before). The added `py-2` / `py-1.5` / `0.375rem` only raise height on wrapped text, since the min heights dominate for one line. `size=sm` keeps `min-h-9` with the `after:-inset-y-1` pseudo-element; the 44 px hit area is only guaranteed for one line, but with wrapped text the visible box is taller, so it is still at least 44 px. `button.test.tsx` asserts `min-h-9` and still passes by reading (class strings unchanged for it).
- **Loading state and icons:** the spinner or icon is a flex item; SVGs with a width attribute keep their size (automatic minimum size for replaced elements), so they are not crushed. `items-center` keeps them centred beside multi-line text.
- **Forced colors / RTL:** no colour or direction-specific property was added; `text-center`, `overflow-wrap` and logical padding work the same in RTL and forced-colors.
- **Reliance on nowrap:** no unit test, e2e spec or component depends on `whitespace-nowrap` for Button or `link-action`; the remaining `nowrap` is the nav tooltip and `segment`.
- **Isolation, permissions, secrets, input validation, migrations:** not affected; there is no data, auth or SQL change. The test uses synthetic accounts and writes no credentials.
- **Accessibility:** no change to names, roles or focus; text wrapping is an improvement for 320 px reflow (WCAG 1.4.10). `accent-picker` uses `min-[24rem]` and `min-w-0`; verified the single-column layout keeps the 44 px label rows.
- **Performance:** CSS only; negligible. The extra test sweep is the only cost (L1).
- **Maintainability:** `max-w-full ... [overflow-wrap:anywhere]` is duplicated between the Tailwind class string and the CSS utility; acceptable, but M1 suggests changing both together.

## Remaining risks and test gaps

- No evidence yet that the Dutch run passes or that the screenshots look right, and M1 means a passing run can still contain letter-by-letter wrapped buttons (the checker measures overflow, not squeezing). Add a check that fails when a button or link wraps to more than N lines, or review the screenshots.
- No unit test covers the new classes; a `button.test.tsx` assertion for `max-w-full` and the absence of `whitespace-nowrap` would prevent a regression.
- Hyphenation behaviour is browser dependent and untested.
