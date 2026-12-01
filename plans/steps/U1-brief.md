# U1 brief: fix stale lists after create

Branch `fix/stale-lists-after-create`. Source: `docs/ui-ux-review.md` findings #1, #2, #4, #20 (and #6 as the cause of a silent task failure).

## Cause

Create dialogs (shopping list, habit, pet, medical entry, care activity, goal, goal series) called `router.push(newPage)` in `onSuccess`, and the mutation hook then called `router.refresh()` in the same tick. A refresh sent right after a push can cancel the push, so the old page stayed on screen. Meals, rewards and vacations only refresh and never push, which is why they worked.

## Changes

- `use-{habit,pet,goal,shopping}-mutation.ts`: `onSuccess` may return a path; the hook then invalidates the query cache and opens the path (in a transition) instead of refreshing. No path: refresh as before.
- Callers return the path instead of pushing; unused `useRouter` removed.
- `shopping/quick-add.tsx`: the field is cleared when the add starts (restored on failure or duplicate), so a second item typed while the first saves can no longer merge into it; the item id is kept for a retry of the same name (failed or "add anyway"); the button no longer locks, adds queue per list.
- `tasks/new-task.tsx`: the form is keyed on the default list, so after the first list is created the list select is preselected (an empty list id made the task fail on the server with no visible cause).

## Not changed / defaults picked

- Chores create stays on the list and refreshes already (no push); nothing found to fix there without a running app.
- No new Playwright test: existing create specs cover the flows and cannot run here (no database). Unit tests added: pet create opens the profile without a refresh; quick-add field is clear while the first add is pending.

## Local checks

prettier, eslint (changed files), tsc, vitest for shopping, pets, habits, goals, tasks components: all pass. Full suite runs on CI.

## Review (reviews/steps/U1-review.md): CHANGES_REQUIRED, 0 blocker, 2 high

Fixed: quick-add now keeps the full typed item (quantity, unit) for "Add anyway" and for failures, tracks retry ids per item payload inside `mutationFn` (so queued adds are covered), restores the fields on failure. Tests added for both. Accepted as-is: path-returning `onSuccess` typed as `unknown` (LOW), single-purpose form key remount (LOW), shared-layout staleness after push (LOW, no shared layout shows counts for these modules; to confirm in the PR preview).
