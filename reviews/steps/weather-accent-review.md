# Review: weather-accent.diff

Verdict: PASS

Counts: BLOCKER 0, HIGH 0, MEDIUM 1, LOW 2

Done-condition check

- No gradient: weatherTints and the bg-gradient classes are removed. A grep of src finds no remaining use. Panels are now flat bg-accent-subtle. OK.
- Accent tokens: text-accent-fg on bg-accent-subtle is already used in the same way in chore-schedule-widget.tsx and tabs.tsx. globals.css notes that this pair is contrast-checked, so it holds in light and dark. OK.
- Customize mode: dashboard-editor.tsx passes bare={isTitleless(...)} to WidgetFrame. isTitleless is exported and takes a Pick type, so it stays in step with the live view (widget-shell.tsx:132). The bare frame keeps the h2 sr-only and aria-label, so the accessible name is preserved. The location is the first line of the content. Home-bound weather (sourceName set) still gets a title, as before. Other widgets are unaffected, because only the titleless types change. OK.
- Tests: vitest for src/components/weather and src/components/dashboard passes (15 files, 163 tests).

Findings

MEDIUM - No test covers the changed behaviour.
Files: apps/web/src/components/dashboard/dashboard-editor.tsx:852, weather-widget.test.tsx.
The diff adds no test that the editor renders a titleless weather widget without a visible heading, with the sr-only h2 and aria-label kept, or that a Home-bound weather widget still shows its title. Nothing asserts the flat accent panel either.
Remediation: add an editor or WidgetFrame test for the bare editor frame, for both the plain and sourceName cases. Add an assertion that the weather panel has bg-accent-subtle and no gradient class.

LOW - The location line can collide with edit-mode controls.
Files: weather-widget.tsx (the now layout's pe-[max(2rem,9cqw)], the week layout's pe-20).
In the editor the floating actions can include the "hidden" badge, the "hides when empty" badge and the drag handle. Together these can be wider than the reserved end padding on narrow cards.
Remediation: check a narrow card with the badges shown, and widen the end padding or let the badges wrap if they overlap.

LOW - The pe-8 to pe-20 change in WeekLayout also applies outside the editor.
File: weather-widget.tsx WeekLayout.
The location is truncated earlier in normal view, where only a single menu button is shown.
Remediation: acceptable. Optionally make the padding conditional on edit mode.
