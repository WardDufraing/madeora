# U20 review: creation reward

Verdict: PASS (0 BLOCKER, 0 HIGH, 2 MEDIUM, 2 LOW)

Verified: call sites fire only in success callbacks (goal POST via useGoalMutation.onSuccess, series only after non-preview outcome, recipe after awaited publish requests, home in useMutation.onSuccess). Edits excluded (`!editing`; PATCH recipe path untouched). Host lives in (app)/layout via AppToasts, which also contains /homes/new, so it survives router.push. Listener set add/delete is cleaned on unmount; timer cleaned and restarted per event. Colours: bg-accent, text-on-accent, ring-accent-subtle tokens only. animate-pop/animate-enter use motion tokens (0 under reduced motion). pointer-events-none, no focus. en/nl keys present. Tests cover show/hide, restart, focus, axe, unmount.

## MEDIUM

1. creation-reward.tsx:249-253 Live region is inserted into the DOM already containing its text (and re-keyed per event). Many screen readers do not announce a role=status node that appears with content, so the "polite status" may be silent. Remediation: render a persistent empty `<div role="status">` always, and put the message inside it when active (keep visual card conditional/inside). Add a test asserting the status element exists before the event.
2. goal-form-dialog.tsx:203, 217 / recipe-editor.tsx:316 Celebrations fire on idempotent replays: a retry after a lost answer, or the recipe "already published" path, can celebrate when this session did not newly create. Low harm and arguably correct (creation did occur), but the done-condition says "after server confirmed creation"; consider documenting this or ignoring replays if the API exposes a `replayed`/created flag.

## LOW

1. creation-reward.tsx:197 Module-level listener set means events fired when no host is mounted (e.g. outside the (app) group, or before hydration) are silently dropped. Acceptable now; note in the doc comment that only the (app) shell hosts it.
2. creation-reward.tsx:253 `fixed top` card at z-50 can overlap the shell header/top content, and `inset-x-4` full-width wrapper is non-interactive (fine). Toast stack sits at bottom, so no collision, but a visual check on wall/narrow layouts is advised. Also tests do not exercise reduced-motion (token-driven in CSS, so not unit testable; confirm in Playwright if desired).

Security: no inputs, no HTML injection, text from static translations. Performance and maintainability fine; small API (`celebrateCreation`) is easy to reuse; a Zustand store was unnecessary.
