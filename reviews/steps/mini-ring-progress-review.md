# Review: progress from Mini ring / Multi ring (diff2.patch)

Verdict: CHANGES_REQUIRED (no BLOCKER; 2 HIGH)

Requirements: all four actions and the display setting are present. Server decides the action from the viewer's access and the DB re-checks. Existing hooks are reused, so mutation scoping gives double-submit protection through `busy`. en and nl keys are paired.

## HIGH

1. ring-action.tsx (Pill, GoalAdd, GoalAchieve, HabitAdd, HabitCheck): failures are invisible. No component reads `mutation.error` or shows a toast on error. `useGoalMutation` and `useHabitMutation` only refresh the page for non-network/invalid/failed errors, so a network error, validation failure, forbidden or stale revision leaves the pill silently doing nothing. The goal-achieve and habit-check paths show no success feedback either, and the check pill vanishes (focus lost) once it succeeds. Remedy: show the shared failure message (`texts.failure(...)` as in goal-progress.tsx, the habit equivalents) via toast or a live region on error, and move focus sensibly when the pill disappears. Add tests for the error path.
2. mini-ring.tsx readGoalRing/readHabitRing "unit" text: `${String(total)}/${String(target)}` is not locale formatted and has no unit. Goal totals/targets are decimals; habit `progress.total` is a float, so `0.1+0.2` can print `0.30000000000000004`, and nl users get a dot decimal. Use the existing `number()`/amount formatters (useGoalTexts / useNumericTexts equivalents on the server via getTranslations/Intl) and round. Ward's "unit" setting is the point of the feature, so this must be right.

## MEDIUM

3. ring-action.tsx Pill className: on touch the pill is permanently centred over the ring, covering the number/percentage (in a Multi ring with 6 small rings, "250 ml" with whitespace-nowrap will overflow the ring). Consider placing it at the ring edge or sizing to the ring in multi-ring. Not verified visually.
4. ring-action.tsx: `disabled:opacity-60` conflicts with the hover-device `opacity-0` rule, so a not-yet-hydrated pill has unpredictable visibility. Fine in practice, but order or scope the variants explicitly.
5. mini-ring.tsx checkAction/habit-add: the "weekly target" and "once a day" ring ignores `display` (always `x/y` or check). The percent setting has no effect there. Acceptable, but then hide or disable the setting for those targets, or document it.
6. Goal add uses `CheckIcon` with "+1 unit"; mixed icon semantics (check for add, plus for check-in) is confusing to sighted users. Swap: plus for add, check for complete/achieve.
7. No Playwright/e2e or integration coverage; ring-action.test.tsx mocks every hook, so wiring (revision, onDate, source) is checked only by argument shape. At least add a test for the busy/double-click guard, hover-only visibility class, and the error path. Test for viewer-without-contribute is present for goals/habits only at the server-reading level (fine).

## LOW

8. Pickers (mini-ring-settings.tsx, multi-ring-settings.tsx) duplicate the same "series achieved current" flatMap; extract a helper. The chosen recurring-goal period id goes stale when the next period starts (same as before, now more visible). The option label shows the series title with no hint it is the achieved period.
9. widgets.ts doc comments were extended into very long lines (Prettier may reflow; run format check).
10. mini-ring.tsx: stray blank line added inside the import group (lint/import-order style).
11. Goal achievement for the "goal check on hover completes it for today" ask is only provided for completion goals; recurring measurable goals add +1 unit. This matches the stated intent but confirm with Ward that "+1 day" counters are the expected behaviour.

## Checks

- Permissions: PASS (server derives action, DB re-checks; no client trust). Cross-Home: PASS (home equality check kept).
- Idempotency: goal add creates a new id per click (not retry-safe, guarded only by `busy`); habit add also makes a fresh id per click. Acceptable, with Undo.
- A11y: aria-label names the action and amount; focus reveals the pill; failure announcement missing (HIGH 1).
- i18n: PASS en/nl keys.
