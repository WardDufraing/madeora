# fix/space-switch-speed — faster, reliable Personal <-> Home switching

Ward: "switching from personal to home and back is very slow and sometimes doesn't work good."
Model: Sonnet (client switcher + render pipeline; no auth/RLS logic changed).

## Causes found
1. No `loading.tsx` anywhere: a switch left the old page frozen until the server finished the whole
   render (layout: 5 queries, then page waterfalls), with zero feedback.
2. Opening the switcher always called `router.refresh()`, re-rendering the entire layout on every
   open. A quick pick right after opening raced that refresh (navigation superseded / stale list),
   the "sometimes doesn't work" symptom.
3. The links sit in a `hidden` panel, so nothing was prefetched.
4. No pending state: no indication a choice was registered; a failed navigation left no trace.

## Changes
- `app/(app)/loading.tsx`: skeleton inside the shell, so the click answers instantly.
- `context-switcher.tsx`: optimistic pending context (button shows the chosen name, `aria-busy`,
  sr-only status), auto-reverts after 12 s if the navigation never lands; prefetch all contexts on
  open; refresh on open only when the list is older than 60 s and inside `startTransition`.
- i18n keys `Shell.switchingTo`, `Shell.loadingPage` (en, nl).
- Tests: prefetch on open, no refresh when fresh / refresh when stale, optimistic state and
  revert after failed navigation.

## Not changed (deliberately)
- `recordHomeVisit` stays awaited in the Home layout: `after()` cannot use `cookies()` in a Server
  Component, which the Supabase client needs.
- Home layout/page query waterfalls left for a separate perf step (needs measuring).

## Checks run locally
prettier, eslint (shell), tsc, vitest shell + i18n: pass. Full suite on CI.
