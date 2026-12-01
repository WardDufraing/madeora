# U3 brief: forms and dialogs (branch fix/forms-and-dialogs)

Source: `reviews/ui-ux-review.md` findings #4, #5, #6, #7, #8, #17, #34.

## Done

- **#7** `Dialog` now starts focus in the first text-like field of the body (Close button stays the start for dialogs without a field). Test in `dialog.test.tsx`.
- **#4** Task title shows a live `n / 200` counter (`TextField` gains `counterLimit`) and a "use at most 200, you typed N" error.
- **#5** Invalid characters are named (`offendingCharacters`, `U+XXXX` for invisible ones); the title reserves one line for its error (`TextField` `reserveError`) so the form does not jump.
- **#6** `TaskForm` falls back to the first list when the chosen list is not among the choices.
- **#17** New measurable goals have no default unit; a "Kies een eenheid" option and an error on the unit select when none is chosen.
- **#34** and the display-only part of **#8**: the nameless owner shows "Jij" (Members directory, Members widget) instead of "Lid zonder naam".

## Decision for Ward (not built)

- **#8** asking for a display name on first sign-in or Home creation is new product behaviour (onboarding step). Not added; the fallback above removes the ugly label. Say if you want the prompt.

## Not reproduced

- #4 "silent failure at ~100 chars": the schema limit is 200 and failures already show a form alert; added the counter/error, could not find a silent path.

## Checks run locally

prettier, eslint, tsc, vitest for ui, tasks, goals, members, dashboard, names, i18n. Full suite runs on CI.

## Review (reviews/steps/U3-review.md): CHANGES_REQUIRED, 0 BLOCKER, 1 HIGH, 4 MEDIUM, 5 LOW

Fixed: H1 (tests for nameless self in directory and widget), M1 (counter linked via aria-describedby), M2 (counter counts trimmed text), M4 (data-autofocus override, file inputs skipped, extra dialog tests).
Left as is (accepted): M3 (offendingCharacters falls back to the generic message for rare cases), L1 to L5 (polish).
