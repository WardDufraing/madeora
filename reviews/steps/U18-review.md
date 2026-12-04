# U18 review: first-run wizard

Verdict: CHANGES_REQUIRED (0 BLOCKER, 1 HIGH, 2 MEDIUM, 3 LOW)

Reviewed: reviews/steps/U18.diff plus surrounding code (`(app)/layout.tsx`, `auth/identity.ts`, `accent-setting.tsx`, `create-home-form.tsx`, `ui/button.tsx`).

## Checks

- Requirements: landing after first email confirm and first Google sign-in, every step skippable, nl/en present. Met, with the HIGH below.
- Redirect loop: none. No other route redirects to `/welcome`, and `/welcome` redirects only to `/`.
- Auth bypass: `requireIdentity()` guards the page and sits under the `(app)` layout. Child, display, deactivated and 2FA states are handled by the existing identity layer. The e2e covers signed-out redirect.
- Open redirect: `next` still goes through `safeNextPath`. `WELCOME_PATH` is a constant. No issue.
- Existing users: a name or a Home sends the user to `/`. Google detection requires `next === "/"` and `created_at` within 15s of `last_sign_in_at`. Acceptable heuristic.
- Accent: user-chosen via `AccentPicker`, null means default token. Nothing hardcoded outside tests.
- Secrets, RLS, migrations: no DB change. Not applicable.

## Findings

### HIGH-1: accent and name do not apply after the wizard (stale shared layout)

`components/welcome/welcome-wizard.tsx` lines 363-398 and 466-479. The wizard saves preferences without `router.refresh()`, on purpose (brief and doc comment). The `(app)/layout.tsx` is shared by `/welcome` and `/`, so it is not re-rendered on soft navigation. `AccentStyle`, `AccountMemory` and the shell `displayName` are all read in that layout.

Impact: a user who picks Teal and types a name finishes with the old purple accent and no name in the shell or greeting chrome until a hard reload. That defeats the point of the wizard. The Home step's `router.push("/homes/<id>")` and the "Do this later" `<Link href="/">` are both soft navigations. The e2e hides this because it uses `page.goto`, which is a full load.

Remediation: do not rely on a stale layout. Options are `router.refresh()` only on leaving the wizard, or a full navigation (`window.location.assign`) for "Do this later". For the Home step, add an `onCreated` hook that refreshes before `router.push`. Alternatively, move the "already set up" guard out of the render path so that a refresh mid-wizard is harmless, for example by deciding "first run" from a flag carried in the URL or a one-shot cookie. Add a Playwright assertion after clicking "Do this later" that the accent CSS variable and the name are updated without `goto`.

### MEDIUM-1: reload mid-wizard abandons it and loses the remaining steps

`app/(app)/welcome/page.tsx` line 87. Once the name is saved, any reload or back-navigation to `/welcome` redirects to `/`, so accent and Home are never offered. The brief accepts this ("once") and the dashboard getting-started card is the fallback. Document it, or key the guard on something that survives the steps. Minor if HIGH-1 is fixed via a different approach.

### MEDIUM-2: accessibility of step changes

`welcome-wizard.tsx` lines 370-373 and 415. When the user activates Continue or Skip, the clicked button unmounts and focus drops to `<body>`. The step indicator `<p data-testid="welcome-step">` is not an `aria-live` region, and focus is not moved to the new card heading.

Impact: keyboard and screen-reader users lose their place on every step.

Remediation: move focus to the new step's heading (`tabIndex={-1}` plus a ref) on step change, or make the step text a polite live region. Add a test for it. The axe checks do not catch this.

### LOW-1: weak tests around the key risks

- `welcome/page.test.tsx` mocks everything, which is fine for the guard, but no test covers `listMyHomes` returning an error status (the wizard would then show for a user who has Homes). Decide and test the intended behaviour: failing closed to `/` is probably safer.
- `isNewAccount` has only the two cases. Add the boundary at 15s, missing timestamps and an invalid date.
- No test that a Google sign-in with an explicit `next` keeps it.
- No nl rendering test, and no e2e for name validation or save failure (unit covers failure).

### LOW-2: e2e first-run test relies on `registerConfirmed` plus `signIn`

`tests/e2e/specs/first-run-wizard.spec.ts` lines 651-678. It does not go through the real email confirmation landing (that is covered in `auth.spec.ts`), which is acceptable. It also does two redundant `page.goto` calls (lines 673-674). Tidy.

### LOW-3: heuristic and layering

`isNewAccount` is exported from a `"use client"` component file. Move it to `auth/` (pure helper) so it can be unit-tested without the component. The 15s window is a heuristic. Note in the code that a slow Google consent flow does not matter, because both timestamps are set at the exchange.
