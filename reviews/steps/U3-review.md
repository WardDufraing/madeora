# Independent review: U3 (diff reviewed statically; tests not executed)

Verdict: CHANGES_REQUIRED

Counts: BLOCKER 0, HIGH 1, MEDIUM 4, LOW 5

All five done-conditions are implemented in the diff. en/nl message keys are in parity (memberSelfNoName, selfNoName, fieldTooLongMax, fieldInvalidCharactersNamed, unitOptionChoose, fieldUnitChoose). No security or permission surface changed.

## HIGH

H1. Done-condition 5 has no test. Files: apps/web/src/components/members/members.test.tsx (around lines 211-303), apps/web/src/components/dashboard/widget-content.test.tsx (around line 101).

- Impact: both changed branches (directory and dashboard widget, `isSelf` with `name === null`) are unverified. The nested ternaries are easy to regress. The existing fixtures have no nameless self member.
- Remediation: add a nameless-self row to the directory test, asserting "You" and no "(you)" suffix and no "Member without a name". Add the same for the HomeMembers widget. Cover nl too ("Jij") if the harness supports it.

## MEDIUM

M1. Counter is not exposed to assistive tech. File: apps/web/src/components/ui/text-field.tsx (counter span, about lines 392-401).

- The counter is not part of `aria-describedby` and has no live region. Screen-reader users never learn the limit until the error appears.
- Remediation: link it via a stable id in `describedBy`, or add a visually hidden "N of 200 characters" description. Do not use `aria-live` per keystroke. Announce only when the limit is crossed.

M2. Counter and error disagree on what is counted. Files: text-field.tsx (`countCharacters(event.target.value)`), task-form.tsx (`Array.from(normalizeName(titleValue))`).

- The counter counts the raw value. The message counts the normalized value (trimmed, collapsed). Edge case: 201 characters with trailing spaces shows a red "201 / 200" while validation passes, or the message says "you typed 200".
- The counter state is internal and only updates in `onChange`. It goes stale after `form.setValue`/`reset` (programmatic changes) and when `defaultValue` changes.
- Remediation: make the count controlled by the caller (a `counter` or `count` prop fed from `useWatch` and `normalizeName`), or document and test the raw-vs-normalized rule. Prefer a single source of truth.

M3. `offendingCharacters` duplicates the rule logic of `nameProblem`. File: apps/web/src/names/visible-name.ts (lines 520-545).

- The two functions can drift. Already today it misses tags outside flags, joiner-next-to-joiner and a variation selector after a joiner. These fall back to the generic message, which is acceptable, but the JSDoc "the characters that make nameProblem answer invalid" overclaims.
- Remediation: refactor so one scan yields the offending code points and `nameProblem` derives its result from it. Alternatively add a property test asserting that `nameProblem === "invalid"` implies a non-empty result or the documented exceptions.

M4. Dialog initial focus is applied broadly and under-tested. File: apps/web/src/components/ui/dialog.tsx (lines 112-120, 231-237).

- `firstField` picks any enabled input, select or textarea in the body, including ones in collapsed or `display:none` regions (`focus()` then silently no-ops, so focus lands wherever the browser put it, usually the Close button, which is acceptable) and file inputs.
- It also steals focus into a field in dialogs where a field is not the primary action (for example confirm or filter dialogs). It opens the mobile keyboard on every form dialog.
- Tests cover only one text input. There is no test for a select-first or textarea-first dialog, a disabled first field, or a dialog without a field (Close remains focused, as before). There is no test for the discard-confirm or scroll-container path.
- Remediation: honour an explicit `[data-autofocus]` or `autoFocus` override and skip hidden or non-visible fields. Add the missing tests.

## LOW

L1. The measurable-goal unit select is now mandatory but is not marked required. File: goal-form-dialog.tsx (SelectField for unit). There is no `required` or required indicator. Also, "Choose a unit" stays selectable after a real choice; consider `disabled` or `hidden` on the placeholder option.

L2. Existing self-without-name fallbacks were not updated, so "Member without a name" can still describe the current user elsewhere. Examples: member-directory.tsx aria-labels (lines 211 and 222, manage link for self), children/new/page.tsx:71, ora-overview.tsx:311, home-profile-form.tsx:107. Align them or state the scope.

L3. Unrelated reformatting of two aria-label expressions in member-directory.tsx adds diff noise (CLAUDE.md: keep unrelated edits out). The nested ternaries in member-directory.tsx and widget-content.tsx are hard to read; extract a small `memberLabel` helper.

L4. `reserveError` reserves one line (`min-h-5`). The longer nl messages (`fieldInvalidCharactersNamed`) will wrap on narrow screens and still shift the layout. Also the empty `<span />` placeholder is cosmetic markup; use the container's `min-h` alone. The error `<p>` has no `min-w-0`, so a long unbroken message may squeeze the counter.

L5. The directory shows self without a name as plain "You", unlike the muted "(you)" suffix style, with no styling or `<bdi>`. Check the visual consistency. The task-form list fallback effect (`setValue` in an effect) causes an extra render and could be derived at default-value time. It is fine functionally and limited to create mode, and the test covers it.

## Checks

- Requirements: (1) met, (2) met (counter, named limit and count, named code points, reserved space), (3) met in create mode, (4) met (no default, validation error, test updated), (5) met but untested (H1).
- Cross-Home isolation and permissions: not affected. Secrets: none. Input validation: server and schema unchanged; client messages derive from existing schema keys.
- i18n: en/nl parity holds. The ICU placeholders match.
- Migration: none.
- Accessibility: see M1, M4, L1.
- Performance: negligible.
- Remaining test gaps: nl rendering of the new messages, counter after programmatic reset, the e2e/Playwright flows that may pick the goal unit (none found in a quick grep, but not confirmed).
