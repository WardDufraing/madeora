# Review: fix/e2e-habit-title-race

Verdict: PASS

Scope: one commit, `tests/e2e/support/browser.ts` (`axeViolations`): wait up to 5 s for a non-empty title, errors swallowed, then run axe.

## Explicit checks

- Requirements / scope: test-support only; no product, spec, migration, secret or permission change. OK.
- Weakening: `toHaveTitle(/.+/)` does not match an empty title, and a timeout is caught, not skipped. axe still runs afterwards on the same page, so a page that really has no title still gets `document-title` reported (cost: 5 s extra on that failing test). The check is not removed or relaxed. OK.
- Cross-Home / permissions / input validation / migration: not affected.
- Accessibility: the title-presence rule stays enforced; only its timing moves.

## Findings

- LOW, tests/e2e/support/browser.ts:77-79: swallowing the timeout is acceptable here because axe is the real assertion and reports the same fact with its own rule id. Remediation (optional): none needed; do not replace `catch` with a fixed sleep.
- LOW, same lines: 5 s is reasonable. It is below the default 30 s test timeout and well above the observed streaming gap (failures passed on re-run). Costs a full 5 s only when a title is genuinely missing. Remediation: none; raise only with new evidence.
- LOW, product note, apps/web/src/app/(app)/habits/[habitId]/page.tsx:12-15 and apps/web/src/components/habits/habit-page.tsx:25-29: the title comes from async `generateMetadata`, which runs `readHabit` (a database read) and is streamed by Next 16. `habitPageTitle` always returns a non-empty string (habit name or the translated fallback), so the final title is never empty and there is no code path that leaves it empty. A real user can however see the title briefly absent or stale while the metadata stream resolves after a refresh (tab title only; screen readers announce title on navigation, so impact is small). No default `title` was found in the root layout (grep of apps/web/src/app/layout.tsx and the (app) layout showed none), so nothing covers that gap. Remediation (follow-up, not blocking): set a static default title in the root layout (or `title.template` with a default) so the title is never absent, which would also remove the flake source at the root. Worth a note; do not block this PR since the fix is a separate product change needing its own PR and tests.

## Remaining risks / test gaps

- Other specs that call axe right after a refresh on pages with async `generateMetadata` (homes/[homeId]/habits/[habitId] and others) are now covered too, since the wait is in the shared helper; a different late-streaming element (not the title) could still flake and is not addressed.
- The wait proves the title exists, not that it is the correct one; title content is not asserted here.
- Not run by this reviewer: CI or the E2E suite; this is a diff and code reading review.
