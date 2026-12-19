# Review: widget-skeletons (app/(app)/loading.tsx)

**Verdict: PASS** (0 BLOCKER, 0 HIGH, 2 MEDIUM, 2 LOW)

Done-condition met: loading.tsx renders existing PageSkeleton (role=status, aria-busy, sr-only label), pulse is `motion-reduce:animate-none`, States.loading in en + nl, test with axe.

## Impact analysis

- loading.tsx at (app) wraps `page.tsx` and all child segments in Suspense _inside_ `(app)/layout.tsx`. The layout (requireIdentity, AppShell, header, sidebar, banner) is outside the boundary, so shell never flashes and unauthenticated redirects from the layout stay real HTTP redirects. The OraRoot Suspense (fallback null) is a sibling, unaffected.
- No other loading.tsx exists; error.tsx/not-found.tsx at the same segment still work. `(auth)`, `(child)`, `(display)` groups are not under (app).
- E2E (tests/e2e/specs): `getByRole("status")` uses are text-filtered or on auth pages (outside (app)), so the transient skeleton status cannot cause strict-mode collisions. shell.spec checks layout-rendered HTML only. Status-code asserts are on API routes. No breakage found.

## Findings

- **MEDIUM** `apps/web/src/app/(app)/loading.tsx` (whole file): once a page suspends under a loading boundary, the response streams with 200 before the page resolves. Page-level `redirect()` (non-member of Home, etc.) becomes a client-side/meta redirect and `notFound()` becomes a 200 with noindex rather than 307/404. Not a security issue (data is still server-checked; layout redirect is intact) but behavior changes for app-wide pages. Fix: note in brief; optionally add an E2E asserting a non-member Home URL ends on the redirected page / not-found UI.
- **MEDIUM** `loading.test.tsx`: tests only the component. Does not assert that the nl string resolves, nor that every key exists in both locales via an explicit check (an existing i18n parity test is cited in the brief, 45 passed, so acceptable). Fix: add a one-line nl assertion or rely on parity test explicitly.
- **LOW** `loading.tsx`: `homes/[homeId]/layout.tsx` awaits data (home context) and renders AccentStyle; with the boundary above it, the Home accent override may apply after the skeleton shows (skeleton in global accent briefly). Cosmetic.
- **LOW** `loading.tsx`: skeleton is generic (header + 4 cards) for every route, including `meals/print` and detail/form pages; layout shift on arrival is possible. Acceptable per brief's stated decision; the `role=status` live region is announced on each navigation, which is desired.
- Positive: `export default async` using `getTranslations` works in loading; label is in the user's locale; no new deps; brief documents why per-widget Suspense was not done.
