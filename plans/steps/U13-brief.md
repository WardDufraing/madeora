# U13 brief: empty states and onboarding (branch feat/empty-states-onboarding)

Source: reviews/ui-ux-review.md target design G step 8 and F states (loading, error with retry, offline), findings 19 and 45, "Auth, onboarding, first run". Ward: "yes fix all", merge own PR after green CI.

## Model verdict

Sonnet is enough: UI-only, no auth/RLS/DB change.

## Already in main (not redone)

Shared EmptyState with soft card and action; notifications empty state with settings link (#45); starter Home layout (#19, U4).

## Scope done

- `Skeleton` and `PageSkeleton` (`components/ui/skeleton.tsx`); `Skeleton`/`PageSkeleton` primitives (status label for screen readers, pulse off under reduced motion). A route-level `app/(app)/loading.tsx` was tried and removed: it makes Next stream the page, so `notFound()` answers 200 instead of 404 and the e2e 404 and tasks keyboard specs failed on CI. Wiring skeletons to specific client loading states is a follow-up.
- `app/(app)/error.tsx` + `RouteError`: error state with "Try again" (reset). Never shows the error message; logs only the digest.
- `OfflineBanner` in AppShell: uses the browser online flag only, hidden on server/first render (no hydration mismatch).
- `EmptyState` gets an optional `illustration` slot; the personal dashboard empty state uses Ora (static, motion none).
- `GettingStartedCard` replaces `HomeSetupCard`: optional checklist (name, accent, Home) with Ora, links to settings sections, create/join Home links; finished steps show a check and "(done)" text; card disappears when all done. Nothing is created automatically (spec: optional onboarding). Accent uses tokens only.
- nl/en strings (`States`, `Dashboard.start*`); removed unused `Dashboard.homesTitle`.

## Not in this PR

Split-screen sign-in with brand side and a forced first-run wizard redirect (changes auth flow and routing; needs Ward's decision). Per-widget skeletons (widgets render server-side without a client loading phase).

## Tests

Unit: skeleton, route-error, offline-banner, getting-started-card, states illustration, dashboard page. Local: prettier, eslint, tsc, 51+ related unit tests pass. e2e preferences spec updated to the "Getting started" region. Full suite and e2e on CI.

## Review

One independent review: PASS (0 BLOCKER, 0 HIGH). Fixed 2 MEDIUM copy items and the live-region LOW; layout-level error boundary and listMyHomes non-ok case noted as out of scope (pre-existing).
