# U12 independent review (feat/recipes-displays-misc-ui-pass)

Verdict: PASS

Counts: BLOCKER 0, HIGH 0, MEDIUM 2, LOW 6

Scope checked: diff against main (47 files), plans/steps/U12-brief.md, CLAUDE.md rules. Full test suite not run (per instruction).

## Explicit checks

- Requirements (#27-#30, notifications, members, auth): met. #36 and data-backed items deferred with reasons.
- Cross-Home isolation / title leak: OK. `homePageTitle` uses `getHomeContext`, which checks the caller's membership against the database; non-members, invalid ids, unauthenticated and "unavailable" all fall back to "Page · Madeora". It is request-cached (React `cache`), so metadata plus page body cost one lookup.
- Accent colour: no hardcoded colours; only tokens (accent-subtle, accent-fg, accent-edge).
- i18n nl/en: new keys exist in both files. RTL: `border-e`, `me-1`, `ps-5` used.
- Secrets / input validation: nothing new.

## Findings

### MEDIUM

1. apps/web/src/components/recipes/recipe-editor.tsx:612 - the sticky save bar uses a hardcoded `bottom-[4.5rem]` to clear the phone bottom nav (mobile-nav.tsx:181 adds `pb-[env(safe-area-inset-bottom)]`). On devices with a home-indicator inset the nav is taller than 4.5rem and overlaps the save buttons; any nav height change silently breaks it. No test or visual check covers it. Fix: share the nav height via a CSS variable/token (including the safe-area inset), or use `calc(var(--nav-h)+env(safe-area-inset-bottom))`; assert the bar in an E2E/visual check at phone width.
2. apps/web/src/components/recipes/recipe-editor.tsx:612 - `sticky` only works if no ancestor has overflow other than visible, and `z-10` plus opaque `bg-page` can hide content or clash with dialogs. Only `data-testid` exists; behaviour is unverified. Fix: confirm in browser on the editor and on the draft/edit routes, and add a smoke assertion.

### LOW

1. apps/web/src/components/recipes/recipe-cover.test.tsx:17 - `toHaveTextContent("")` matches any content, so the "falls back to the icon" test proves nothing. Assert the icon svg exists and no letter span.
2. apps/web/src/components/recipes/recipe-cover.tsx:500 - `toLocaleUpperCase()` without locale (Turkish dotted i etc.) and `Array.from` takes a single code point (splits combined emoji/ZWJ). Pass the active locale or use Intl.Segmenter. Also the `size` prop no longer affects the placeholder; `frame` is built but unused on that path (dead branching, tidy up).
3. apps/web/src/i18n/page-title.ts:2 - missing blank line between the next-intl and @/ imports (repo convention elsewhere); the 28 pages each repeat a 5-line `generateMetadata({params})` signature. Consider a small `homeMetadata(page)` helper to reduce drift.
4. apps/web/src/i18n/page-title.test.ts - covers only the helper with mocks; nothing guards that Home pages keep using it (a future page can silently drop the Home name). Acceptable, optionally add a lint/grep guard. Also no case for `unavailable`.
5. apps/web/src/components/members/member-directory.tsx:186 - role badge and `data-testid="member-role"` have no test (owner accent vs others, child). Add a short assertion.
6. apps/web/src/app/(auth)/layout.tsx - the new split layout and `brandTagline` have no test (axe/landmarks: aside is aria-hidden and outside `main`, which is fine). The tagline is decorative copy flagged for rewording by the owner; nl text "Jullie huishouden" is fine. Notifications: the changed test comment says today's reminder now lists first, i.e. grouping can reorder relative to the source order; confirm the data source is already sorted by createdAt desc so grouping is stable.

## Remaining risks / test gaps

- Visual behaviour of sticky bar and split auth screen is untested in a browser.
- Display address copy button reuses the `Invitations` namespace for its status text (works, slight coupling); copy action itself not tested.

## Accessibility

Notification groups use section + labelled h2 and ordered lists (good). Address field is labelled and read-only with a Copy button and live status. Recipe initial is aria-hidden decoration; name remains beside it. Role badge conveys role as text, not only colour.
