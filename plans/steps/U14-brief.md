# U14 – Motion polish (branch feat/motion-polish)

Source: ui-ux-review.md finding 10 and target design G step 9 (motion: 120-240 ms, spring for check marks and ring fills, all off under `prefers-reduced-motion`).

## Scope

- New token `--md-motion-pop-scale` (0.6; 1 under reduced motion) in `packages/design-tokens`, `tokens.css` regenerated.
- New CSS utilities in `globals.css`: `animate-pop` (check-mark spring), `bar-fill` (width transition), `ring-fill` (stroke-dasharray transition). All built on duration/motion tokens, so they are 0ms / no travel under reduced motion.
- Applied to: Checkbox check mark, habit completion check, progress bars (goal, habit, habit summary, subtasks, points x2, dashboard overview, storage usage), ProgressRing.
- Already existing and left as is: press feedback, card lift, overlay enter, Ora celebrations.

## Decisions

- No new reward screens for creating a Home/goal/recipe: that adds product behaviour; left to Ward. Existing toast + Ora celebrations cover it.
- No new dependency (CSS only; Motion for React not needed).
- Review LOWs: comment fixed, redundant transition removed; pop also plays on first render of already-done items and rings do not animate from 0 on first paint (accepted polish limits).

## Tests

Design-token tests (79) and web tests for dashboard, habits, goals, ui, points, storage, tasks (497) pass locally; prettier, eslint, tsc clean. Full suite on CI.
