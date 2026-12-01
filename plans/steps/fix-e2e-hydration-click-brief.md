# fix/e2e-adult-security-reauth — brief

**Scope.** Recurring E2E flake: `adult-security.spec.ts` "a trusted browser confirms a change with the password and a code" timed out at `reauthenticate` (`Your current password` never appeared). Cause: the test clicked a server-rendered button (`New recovery codes`) before React hydrated, so the click did nothing and nothing retried it.

**Axe title race.** Already fixed on main (29 Nov): `axeViolations` waits for a non-empty title before every scan, and all axe specs use it. No CI failure in the last ~40 runs shows `document-title`. No change.

**Fix.** New shared helper `clickUntilVisible(trigger, shown)` in `tests/e2e/support/browser.ts` (retries the click until the opened panel is visible; for controls that open something only). Used for every reauthentication-opening button in `adult-security.spec.ts` (turn on, new recovery codes x2, turn off, change password, change email). No retries added to the test runner, no timeouts raised.

**Other flakes seen.** Tasks keyboard-focus was fixed in #170; dashboard widget cut-off and focus failures were on branches since fixed/merged. Latest main CI is green.

**Checks (local).** prettier, eslint, tsc on the e2e workspace pass. Full suite runs on CI.

**Review.** One independent review (reviews/steps/fix-e2e-hydration-click-review.md): 1 HIGH (the two "Change password" submit clicks were wrapped in the helper; could reopen the panel) fixed by plain clicks; MEDIUM inner timeouts widened (5 s click, 3 s visible). Fixes verified by me; no second round.
