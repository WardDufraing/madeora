# Widget redesign polish: loading skeleton

Scope: `app/(app)/loading.tsx` shows the existing `PageSkeleton` (header and card shapes, pulse off under reduced motion, label for screen readers only) while any signed-in page renders on the server, so the dashboard no longer shows a blank page first. i18n `States.loading` en + nl. No new components, no new deps.

Decision: per-widget streaming (Suspense around each widget) was not done: the widgets are loaded together in `renderWidgets` and their titles, links and "hide when empty" state depend on the loaded data, so streaming them separately is an architectural change, not polish.

Files: `app/(app)/loading.tsx`, `loading.test.tsx`, i18n.
Checks: tsc, eslint, prettier, vitest loading + skeleton + i18n (45 passed). Full suite and E2E on CI.

## Review outcome

PASS (2 MEDIUM, 2 LOW), no changes needed. Known trade-off (MEDIUM 1): with a loading boundary the page streams with status 200, so a page-level redirect() or notFound() becomes a client-side redirect / 200 not-found UI instead of an HTTP 307/404 (layout redirects for signed-out users stay real redirects; data stays server-checked). Accepted as the normal Next.js behaviour of loading.tsx; revert this PR if unwanted. LOW: Home accent may apply a moment after the skeleton shows.
