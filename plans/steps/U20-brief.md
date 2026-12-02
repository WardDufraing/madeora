# U20 – Creation reward moment (branch feat/creation-reward-moment)

Ward chose option 5A: a short celebratory moment when a Home, a goal or a recipe is created.

## Scope

- `components/ui/creation-reward.tsx`: `celebrateCreation(kind)` plus `CreationRewardHost`, mounted in `AppToasts` (the shell, so it survives the redirect after creating).
- A check mark pops (`animate-pop`) in a ring using the accent tokens (`bg-accent`, `ring-accent-subtle`), never a hardcoded colour; one line of text; gone after 2.2 s.
- Triggered after the server confirmed: create Home (`create-home-form`), create goal and goal series (not edits, not series preview), publish a recipe from a new or draft recipe (not edits of a published one).
- Strings in `Components.creationReward` (en, nl).

## Decisions

- Polite `role="status"`, no focus, `pointer-events-none`, never blocks navigation. Reduced motion: pop and enter are 0 ms through the existing motion tokens, only the message shows.
- Recipe "creation" = first publish; a private draft save is not a reward.
- No new dependency (CSS + existing utilities).

## Tests

New `creation-reward.test.tsx` (each kind, auto-hide, timer restart, no focus, axe, unmount); messages test (no unused keys) passes. Prettier, eslint, tsc clean locally. Full suite on CI.

## Review (reviews/steps/U20-review.md): PASS, 0 BLOCKER/HIGH

- MEDIUM 1 fixed: the `role="status"` region is now always mounted and empty, text is added inside it.
- MEDIUM 2 accepted: an idempotent replay (retry after a lost answer) may celebrate again; creation did happen and the harm is nil.
- LOW 1 documented in the component comment; LOW 2 (visual check, reduced motion not unit-testable) left to CI/visual review.
