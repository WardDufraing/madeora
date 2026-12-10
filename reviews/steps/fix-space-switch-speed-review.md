# Independent review: fix-space-switch-speed

Verdict: CHANGES_REQUIRED
Counts: BLOCKER 0, HIGH 1, MEDIUM 2, LOW 5

Overall: direction is right (loading.tsx shell, prefetch on open, no refresh racing the Link navigation, optimistic label with timeout fallback). Context stays URL-derived, the pending label comes only from the server-supplied list or fixed i18n strings, and membership is still checked server-side; no auth/isolation regression. i18n keys exist in en and nl. Render-phase setState follows the existing MobileNav pattern and is pure; Date.now() is only used in effects/handlers.

## HIGH

H1. context-switcher.tsx (onPick, `currentHref`): pending is only cleared by a pathname change or the 12 s timer, but `currentHref` is "/?context=personal" for every non-Home page. Choosing "Create a Home" while on /homes/new (or "Join a Home" on /homes/join) is not equal to currentHref, so pending is set, no pathname change occurs, and the button shows "Create a Home"/"Join a Home" as the context with aria-busy and a status message for 12 s. This is exactly the "stuck state" the done-condition forbids. Also any same-path navigation (e.g. query-only) behaves the same.
Remediation: compare against the real location (pathname plus search) or skip pending when `pathname === new URL(target.href).pathname`; or clear pending on any navigation completion (useSearchParams in shownPath key). Add a test for picking the page you are already on.

## MEDIUM

M1. context-switcher.tsx (role="status" span inside the `<button>`): button children are presentational in the accessibility tree, so a live region nested in a button is generally not exposed or announced; it is also inserted together with its content (often not announced), and its text is appended to the button's accessible name ("Current context: Thuis Opening Thuis…"). The test only checks DOM text, not announcement.
Remediation: render a persistent, empty `role="status"` (or aria-live="polite") element outside the button (sibling) and fill it on pick; keep the button name as the context only.

M2. context-switcher.tsx (onPick for Create/Join Home): the optimistic label puts "Create a Home"/"Join a Home" in the "Current context" button, which is not a context and misleads (the button promises a context name). Remediation: only set the optimistic name for Personal and Home entries; for create/join rely on loading.tsx plus the status message.

## LOW

L1. context-switcher.tsx: `startTransition(() => router.refresh())` is redundant (router.refresh already runs in a transition); harmless but noise.
L2. `listAskedAt` is only updated by the component's own refreshes; a layout re-render from elsewhere (server action, other refresh) supplies a fresh `homes` prop without resetting the age, so an unnecessary refresh can still happen. Track age via an effect on `homes` identity.
L3. Prefetch loops over all Homes on every open (and Link prefetches in production once the list renders): duplicate work and unbounded for many Homes. Consider prefetching on hover/focus or once per list age, or relying on Link's own prefetch.
L4. `aria-busy` on a button and on the skeleton's `role="status"` has little/no AT effect and, on a live region, can suppress announcement of its label until cleared. Prefer dropping aria-busy on the skeleton's status or on the button and keeping the status text.
L5. Test/maintainability gaps: no test that pending clears on pathname change (the success path), none for same-page picks (H1), none for loading.tsx/PageSkeleton rendering; `currentHref` is declared after `onPick` that references it (works, but reorder for readability); the 12 s timeout is silent if a slow-but-successful navigation exceeds it (acceptable, document).

## Checks

Requirements/done-condition: instant feedback and prefetch met; no refresh/navigation race on open; stuck-state not fully met (H1). Isolation/permissions: unchanged, URL-derived, server membership checks intact. Secrets/input validation: n/a. loading.tsx semantics: placed at (app) segment, wraps page and nested layouts in Suspense, shell/layout persist; fine. i18n: keys in both locales. Performance: fine apart from L3. Remaining risk: untested screen-reader behaviour of the status message.
