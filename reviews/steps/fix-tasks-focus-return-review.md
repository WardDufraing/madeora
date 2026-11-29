# Review: fix/e2e-tasks-keyboard-focus

Verdict: PASS

Scope: `git diff origin/main...HEAD`, 3 files.

- `apps/web/src/components/tasks/new-task.tsx`: the `requestAnimationFrame` in `close()` now focuses the opener only when `document.activeElement` is `null` or `document.body`.
- `apps/web/src/components/tasks/tasks.test.tsx`: two new `NewTask` tests with a mocked `requestAnimationFrame`.
- `tests/e2e/specs/task-recurrence.spec.ts`: after "Open full page", the test now waits for the full-page URL and the level-1 heading before it clicks Edit.

## Reasoning check

- **The cause holds.** In `tasks.spec.ts` (lines 344-350), Escape closes the dialog and `Dialog`'s `restoreFocus` puts focus on **+ New task**, so line 345 passes. The test then focuses the row checkbox and presses Space. `close()` scheduled an unguarded frame, and on a slow runner that frame can run after line 348 and pull focus back to the opener, so line 350 fails. `task-recurrence.spec.ts:161` has the same shape: Escape, then a row link gets focus, then Enter. A frame that steals focus there would also send Enter to the wrong control. This is a real product defect, not only a flaky test: a fast keyboard user on a slow device would see the same thing.
- **`Dialog` covers the normal case.** For `placement="dialog"`, `components/ui/dialog.tsx` (lines 101-136) remembers the element that had focus at opening and refocuses it on close, through the effect that runs when `open` turns false and through the unmount cleanup. The native `<dialog>` close steps also restore the previously focused element. The guarded frame therefore does nothing in that placement, except when no opener was recorded (WebKit does not focus a button when it is clicked, so the opener recorded is `body`). In that case the guard still returns focus to + New task, which is the intended fallback.
- **The opener hidden while the dialog is open (`placement="inline"`)** is the case that actually depends on this frame, because the button is not rendered while the form is open. The form `<section>` holds focus and unmounts on close, so focus falls to `body`. The guard passes, and the button, rendered again by the time the frame runs (React commits discrete updates before the next frame), gets focus. This is not broken.
- **Focus left on an element of the closed dialog.** On close, the dialog body (`{!open ? null : ...}`) unmounts, so a focused title field or Cancel button falls to `body`. Only the dialog's own Close button stays in the DOM. It could keep focus inside the hidden `<dialog>` until the browser's focus fixup runs, which the HTML spec places after the animation-frame callbacks. In that state the guard would skip. This needs a keyboard activation of Close and also no recorded opener. That combination is unlikely, because a keyboard user reached + New task by Tab and it was therefore recorded. See the LOW finding below.
- **Side effect, an improvement.** When the dialog was opened from **From template**, the old unguarded frame overrode `Dialog`'s restore and moved focus to + New task. Focus now stays on From template, the control that opened it, as the `Dialog` contract says (WCAG 2.4.3 focus order).

## Explicit checks

- **Requirements / scope:** a client focus-management fix and test changes only. No change to the product spec, migrations, RLS, API, secrets or dependencies. OK.
- **Cross-Home isolation / permissions / input validation / migration safety:** not affected.
- **Secrets:** none.
- **Test coverage:** I applied the `origin/main` `new-task.tsx` in a throwaway worktree. There, "does not pull focus back to + New task once the person has moved on" fails, so it is a real regression test. "returns focus ... when focus was lost" passes with both versions. It guards against making the condition too strict, which is its purpose. On the branch, `npx vitest run src/components/tasks` gives 6 files and 92 tests, all passing.
- **E2E change, a legitimate wait:** the side panel URL is `/tasks?task=<id>` (`task-list.tsx:286`), and the full page is `/tasks/<id>` with a `PageHeader` `<h1>` (`shell/page-header.tsx:19`). The panel uses an `<h2>`. Neither new assertion can pass while the panel is still shown, so the test waits for the navigation the click starts. No assertion is removed or relaxed, and the flow that follows is unchanged. OK.
- **Accessibility:** focus still returns to the opener when it would otherwise be lost (WCAG 2.4.3), and it is no longer moved away from a control the person chose (avoids an unexpected context change, WCAG 3.2.1/3.2.2 in spirit). OK.
- **Performance / maintainability:** trivial. The comment states why the guard exists.

## Findings

- **MEDIUM (test gap, not blocking).** `apps/web/src/components/tasks/tasks.test.tsx:299-349`
  - Impact: both new tests use `placement="dialog"`, where `Dialog.restoreFocus` already returns focus, so the frame is only a fallback there. The path that really relies on the frame, `placement="inline"` (opener unmounted while open, `new-task.tsx:244-268`), has no unit or e2e test of focus returning to "Add a task". If someone later broke that path, for example by recording or checking the opener differently, nothing would catch it.
  - Remediation: add one inline test. Open with `inline-add-open`, then close with Cancel, flush the frames, and expect `inline-add-open` to have focus.
- **LOW.** `apps/web/src/components/tasks/new-task.tsx:154-157`
  - Impact: the guard also skips when focus stays on the closed dialog's Close button, which can stay focused inside the hidden `<dialog>` until focus fixup. This only happens when `Dialog` recorded `body` as the opener and Close was activated from the keyboard, which is rare (see the reasoning above). Focus then ends on `body` instead of + New task.
  - Remediation (optional): skip only when focus is on a connected, focusable element outside the dialog, for example also treat `active.closest("dialog:not([open])")` as lost. Not required for this PR.
- **LOW.** `apps/web/src/components/tasks/tasks.test.tsx:346-349`
  - Impact: the "focus was lost" test reaches `body` by calling `blur()` after `Dialog` has already restored focus. It does not reproduce the real way focus is lost, which is the focused element being unmounted. It is still a valid check of the condition.
  - Remediation: none required. The inline test proposed above would cover the real unmount case.

## Remaining risks / test gaps

- The fix removes one source of late focus moves. Other `requestAnimationFrame` focus calls (for example `TaskForm` `focusTitle`, `task-form.tsx:140-149`) are unguarded too, but they run only while the form is opening, so a late frame there lands focus inside the form the person just opened, which is expected.
- I did not run the E2E suite or CI. The intermittent failure could not be reproduced here, so whether the flake is gone rests on the reasoning above and on CI runs.
