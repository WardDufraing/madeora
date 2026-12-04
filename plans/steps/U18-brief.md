# U18 brief: first-run wizard (branch feat/first-run-wizard)

Source: Ward chose option 3B: split-screen sign-in on desktop plus a first-run wizard (display name, accent colour, Home).

## Model verdict

Sonnet is enough: no DB, RLS or auth-core change; a new landing page plus two post-sign-in redirects, with no gate and no loop possible.

## Already in main

Split sign-in on desktop (U12, PR 190). Getting-started card on the dashboard (U13, PR 194): stays as the fallback for anyone who skips.

## Decisions (defaults picked)

- "Forced" means: a brand-new account is sent to `/welcome` straight after its first email confirmation or first Google sign-in. It is a landing page, not a gate: no other route redirects to it, so no redirect loop and no bypass of auth (`requireIdentity` still guards it). Each step has Skip, because the spec makes onboarding optional.
- Why not a gate on `/`: 55 e2e specs open `/` with nameless fresh accounts, and a gate would trap invitees, recovery and returning users. Existing users are never touched.
- `/welcome` sends anyone with a display name or a Home to `/` (so existing users with a name are never walked through it, and it cannot loop).
- New Google account detection: `created_at` and `last_sign_in_at` within 15 s, and only when no specific `next` was requested.
- Name and accent save through the preferences API without `router.refresh()`, so the server's already-set-up check does not move the person away mid-way. Accent uses `AccentPicker` (user choice, never hardcoded purple). Home step reuses `CreateHomeForm` plus a Join link and "Do this later".
- nl/en strings under `Welcome`.

## Tests

Unit: wizard (save name + accent, skip, failure), welcome page (shows / redirects), Google callback destination. e2e: new `first-run-wizard.spec.ts`; `auth.spec.ts` and `google/google-sign-in.spec.ts` updated for the new landing. Local: prettier, eslint, tsc, related unit tests. Full suite on CI.

## Review

One independent review: `reviews/steps/U18-review.md`, CHANGES_REQUIRED (0 BLOCKER, 1 HIGH, 2 MEDIUM, 3 LOW). Fixed after verifying myself: HIGH (leaving the wizard is a full page load, so accent and name apply at once; Home creation uses `onCreated` full load), focus moves to each new step heading, welcome page fails closed when Homes cannot be read, `isNewAccount` moved to `auth/new-account.ts` with boundary tests, redundant e2e `goto` removed, new e2e for "leaving applies name and accent". Accepted: reloading mid-wizard after the name is saved goes to the dashboard (getting-started card is the fallback).
