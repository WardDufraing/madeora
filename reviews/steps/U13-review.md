# U13 independent review (empty states, onboarding, loading/error/offline)

Verdict: PASS (0 BLOCKER, 0 HIGH, 2 MEDIUM, 3 LOW)

## Findings

### MEDIUM

1. apps/web/src/i18n/messages/{en,nl}.json (States.errorDescription): "Your data is safe" / "Je gegevens zijn veilig" is a reassurance the app cannot guarantee for an arbitrary route failure (for example a failed save). Product-copy invention. Fix: drop the sentence, or use neutral wording ("Try again, or come back in a moment").
2. apps/web/src/components/shell/offline-banner.tsx:33 and en/nl `States.offline`: the text "Changes can't be saved until your connection is back" asserts behaviour (no offline queue) that is not verified here. navigator.onLine is also only a hint. Fix: soften to "You're offline. Some things may not work until your connection is back." Not blocking.

### LOW

1. offline-banner.tsx:28: the `role="status"` node is mounted together with its text. Live regions are announced reliably only when the region already exists. Fix: render a persistent empty `role="status"` wrapper and conditionally render the text and the visual bar inside it.
2. apps/web/src/app/(app)/error.tsx: a segment error boundary does not catch errors thrown in the (app) layout itself, and there is no `global-error.tsx`. Out of scope, but note it as a gap.
3. apps/web/src/app/(app)/page.tsx:~112: `hasHome` is false when `listMyHomes()` returns a non-ok status, so the Create/Join prompt can show to a person who does have Homes. The old code behaved the same (pre-existing). Consider hiding the Home step when status is not "ok".

## Explicit checks

- Hardcoded colours: none. Only token utilities (bg-line, bg-accent, text-on-accent, bg-warning-subtle, border-line-control). Accent follows the user's choice. Ora uses the default palette via design tokens. PASS.
- Accessibility: PageSkeleton is `role=status` with `aria-busy` and an sr-only label; blocks are `aria-hidden`; pulse is off under `motion-reduce`. RouteError uses `role=alert` through ErrorState(announce) and a real button. Done steps are conveyed by a check icon plus sr-only "(done)" text, not by colour alone. Ora is decorative and `aria-hidden`. Card is a labelled region. axe tests are present. PASS (see LOW 1).
- Error-detail leak: the message is never rendered, only the digest is logged (the test asserts this). PASS.
- Hydration safety: useSyncExternalStore with a server snapshot of `false`, so there is no mismatch. PASS.
- i18n nl/en parity: States.* (5 keys) and Dashboard.start* (5 keys) are present in both. homesTitle was removed from both, and the Card title now comes from startTitle. The e2e and unit tests were updated to the new region name. Settings anchors `#profile` and `#appearance` exist (settings/page.tsx:114,129). PASS.
- Nothing auto-created, all steps optional, card hides when complete. PASS.
- Tests are meaningful for behaviour (links, done state, disappearing card, offline toggle, reset and digest logging). Missing: the nl render of the new strings (covered by a parity check, if one exists); the EmptyState illustration test only checks presence.
- Scope: no auth/RLS/DB/dependency changes. The spec files are untouched. PASS.

## Remaining risks

- Copy claims (MEDIUM 1 and 2).
- Banner announcement reliability.
- Layout-level errors are not covered by the new boundary.
- Local runs were reported only for the related tests. Full suite and e2e depend on CI.
