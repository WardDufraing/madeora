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

## Review (reviews/steps/fix-space-switch-speed-review.md)

Verdict CHANGES_REQUIRED (0 BLOCKER, 1 HIGH, 2 MEDIUM, 5 LOW). Fixed and verified locally, no second full review:

- H1: no pending state when the picked page is the one already open; tests added (same page, success path).
- M1: live status region moved out of the button (persistent sibling, filled on pick).
- M2: Create/Join no longer shown as the "current context".
- L1: redundant startTransition removed; L5 tests added. L2-L4 left as low-risk (prefetch cost, aria-busy).

## Loading boundary dropped (CI)

A `loading.tsx` skeleton (first at `(app)`, then `homes/[homeId]`) streamed a heading-less, title-less
placeholder first, which broke E2E status/heading/axe checks (404 as 200, no h1, no document title).
Removed; instant feedback now comes from the optimistic switcher state, plus prefetch. A loading
boundary with a proper heading/title can be a separate step.
