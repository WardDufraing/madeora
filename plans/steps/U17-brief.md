# U17: Multi ring card (several habits/goals as rings in one card)

Owner choice (2B): keep the Habits and Goals lists; add an option to show multiple progress rings in one card.

## Scope / decisions

- New dashboard widget `multi-ring` (personal, home, home-source surfaces), next to `mini-ring`. Additive: no migration, saved layouts untouched.
- Config: `items` (max 6, each `{source: goal|habit, targetId: uuid}`) and optional `title` (max 24). Strict Zod; validated server-side by the existing layout validator.
- Rendering reuses the Mini ring reading logic (`readRing`, `RingView` exported from `mini-ring.tsx`): viewer session, widget context only, archived/other-context items show "Unavailable" in their cell, others still render. Ring colours use accent/success tokens (no hardcoded colour).
- Settings: title, list of rings with remove buttons, add via source + select of active goals/habits not yet added; limit message at 6.
- Sizes lg 4x3 (3-8 wide), md 3x3, sm 1 col. Responsive auto-fit grid.
- i18n en + nl. Not added to starter/basic layouts (users add from the gallery).

## Tests

multi-ring.test.tsx (empty, several rings, unavailable cell, config limits); layout/catalogue and gallery tests updated. Local: prettier, eslint, tsc, dashboard vitest.

## Review

Independent review: PASS (0 BLOCKER, 0 HIGH, 2 MEDIUM, 4 LOW), reviews/steps/U17-review.md. MEDIUM-2 fixed (loading label, distinguishable remove labels); archived/failed cell tests added. Remaining: settings component test (MEDIUM-1) and LOWs left as follow-ups.
