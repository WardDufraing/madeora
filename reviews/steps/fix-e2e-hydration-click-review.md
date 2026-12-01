# Review: fix/e2e-adult-security-reauth (E2E hydration click)

Verdict: CHANGES_REQUIRED

## HIGH

1. tests/e2e/specs/adult-security.spec.ts (password-change tests, the second "Change password" click in each): clickUntilVisible is used on the SUBMIT button, with the current-password field as the "shown" locator.
   - The helper's own doc says "never for one that changes data". Submit and opener share the accessible name "Change password".
   - Impact (success test): password-setting.tsx closes the panel on success (setOpen(false)), so the password field disappears and the opener button reappears. If that happens inside the 1s visibility window, toPass retries and clicks the opener (not a double submit, but it reopens the panel and silently re-enters the loop). Any retry of a real submit risks double-submit.
   - Impact (wrong-password test): the field stays visible, so the wait is vacuous. It adds nothing and hides that no hydration guard is needed there (the form is already interactive).
   - Remediation: restore plain `.click()` for both submit clicks. The panel is already open and hydrated at that point.

## MEDIUM

2. browser.ts clickUntilVisible: the 1s inner visibility timeout is short for a retry loop. If the click did work but the panel renders late (slow CI), the next iteration clicks again. For the password/email openers the button unmounts once open, so the retry just times out (2s) and the test fails rather than toggling, but a slow render could produce a spurious failure. Consider a slightly longer inner timeout, or waiting for hydration deterministically (as other specs do, e.g. waiting for an enabled control).
3. Root cause is only partly removed: the helper retries clicks instead of awaiting hydration. It is consistent with the existing pattern at adult-security.spec.ts:254 (toPass loop), so acceptable, but a shared "hydrated" signal would be cleaner. Not blocking.

## LOW

4. Other pre-hydration clicks in this spec (e.g. "Continue", "Create new codes", "Send confirmation link", "Turn off two-factor sign-in") are after reauth fill, which implies hydration, so fine.
5. The change-email call duplicates the locator `page.getByLabel(/^New email address/)`; small readability point.
6. The brief file is fine; "Checks (local)" claims are unverifiable from the diff.

## Checks

- No runner retries, skips or timeout increases: confirmed. Assertions unchanged (tests still check the same outcomes): confirmed except for finding 1, where the added wait is vacuous.
- Opener toggling closed: not possible for Change password (button unmounts when open); the same shape is assumed for the other openers but was only verified for password-setting.tsx.
- Masking real bugs: a real bug where the click never opens the panel still fails after 30s, so not masked.
