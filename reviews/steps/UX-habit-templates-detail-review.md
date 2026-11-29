# Independent review: habit templates, collapsible detail sections, dialog focus

Branch feat/ui-habit-detail-templates vs origin/main. Reviewer: independent agent, fresh context. Source not edited; tests not re-run by the reviewer (static review of the diff).

## Verdict: PASS

No BLOCKER or HIGH findings.

## Findings

- MEDIUM: apps/web/src/components/habits/habit-form-dialog.tsx:280 - the 16 template buttons sit between the name field and the schedule/tracking fields. A keyboard user must Tab through 16 stops to reach the schedule. Remediation (follow-up): move the templates below the tracking fields or add a skip affordance. Not blocking: the name stays first after Close, and templates are optional.
- LOW: nl.json `templateGroupMind` = "Geest" reads oddly; "Mentaal" or "Hoofd en geest" is more natural Dutch. Other nl strings ("Rekoefeningen doen", "Huis en geld", "Of begin met een sjabloon") are fine and keep the informal "je" register.
- LOW: apps/web/src/components/habits/habit-templates.tsx - a template pick overwrites a name the user already typed (the form is marked dirty, nothing is saved). Acceptable and stated in the hint; consider keeping a typed name.
- LOW: detail-section.tsx - on a phone, the server render and hydration start open and then close after hydration, which can cause a brief layout shift. This is the intended hydration-safe trade-off (getServerSnapshot returns false). The onToggle guard (`next !== open`) correctly avoids recording a programmatic change as a user choice.
- LOW: detail-section.tsx - an h2 inside `<summary>` is exposed inconsistently by some screen readers (the summary's children can be flattened). Native keyboard behaviour (Enter/Space) and the section's aria-labelledby are fine. A manual VoiceOver/NVDA check is advised.
- LOW (test gap): no unit test for the Dialog scroll-container focus fallback. There is no explicit test that the focus-restore opener is unchanged. Detail-section tests and the e2e cover the other paths.

## Checks

- Requirements: templates only fill name, schedule and tracking, and nothing is saved until create. The edit mode (`habit` set) hides the templates. Weekly never combines with a quantity (templates.test.ts asserts it, and the weekly templates have no `tracking`). Units are checked against `habitUnits`. Each template is validated through createHabitSchema in en and nl number formats.
- i18n: en.json and nl.json diffs are pure additions (22 lines each, 0 deletions). No existing key changed, including Chores. Keys are symmetric between en and nl, and the ICU placeholder `{name}` matches in both.
- habit-detail.tsx: structure intact against origin/main. Insights, schedule, linked goals, my-reminders and history are all present and unchanged apart from the move. Manage now sits above insights. The `habit-schedule-heading` id and the `habit-schedules` and `habit-periods` test ids are preserved.
- Accessibility: template buttons use aria-pressed, groups have role=group with a label (the visible duplicate label is aria-hidden), and role=status announces the apply message. DetailSection uses native details/summary with a 44px minimum summary height, a visible focus outline, a reduced-motion-safe chevron and an aria-hidden decoration.
- Dialog (ui/dialog.tsx): the focus fix runs only inside `if (!dialog.open)`, so StrictMode's second effect run is a no-op. It only acts when the scroll div itself holds focus, so dialogs with an autofocus element or a native first focusable are unaffected. The opener is captured before showModal, so focus restore is unchanged. Safe for all Dialog users.
- Cross-Home isolation, permissions, secrets: no data access, API, RLS or env changes. Client-only UI with static data. Nothing to flag.
- Input validation: template values pass through the same form, `trackingFromDraft` and the schema as typed input, and the server validates again as before.
- Performance: negligible. The matchMedia subscription is per section (three on the detail page) and is cleaned up. The closed details on phones still mount their children, so the insights query still fetches; acceptable.
- E2E: the added `toBeFocused` wait on Close removes a Tab race. habits-mobile asserts closed-by-default on phone, open on tap, axe on the form and no horizontal overflow. Renaming `sideways` to `sidewaysOverflow` is harmless.
- Specification files untouched (no docs/product changes in the diff).

## Remaining risks / gaps

- Manual screen-reader check of the h2-in-summary pattern.
- CI result (lint, typecheck, vitest, Playwright) was not observed by this reviewer.
