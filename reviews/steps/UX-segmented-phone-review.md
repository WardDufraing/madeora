# Independent review: UX segmented view switch on phones (feat/ui-segmented-phone)

Verdict: PASS

Scope reviewed: `git diff origin/main` (globals.css `segmented`/`segment`, tests/e2e/support/demo-data.ts `seedDemoGoals`, tests/e2e/specs/goals-mobile.spec.ts). Product specification untouched.

## Findings

- LOW - apps/web/src/components/points/leaderboard-page.tsx:132. The leaderboard uses `<nav class="segmented">` with `a.segment` as direct children, so the `& > li` rule does not apply. The segments get `flex:1 1 auto` on phones (width follows label length) instead of equal shares. It does not break (no overflow, wrapping works). Remediation: optional, make it `ul > li > a` like the other five, or accept the difference.
- LOW - apps/web/src/app/globals.css (`.segment`). Declarations (`border-radius`, `color`, ...) follow the nested `@media` block. This is valid nesting, and `@tailwindcss/node` 4.3.3 compiled it (output checked); Next/lightningcss flattens it in the real build. The repo already uses the same nested pattern. Remediation: none, or move the `@media` to the end for readability.
- LOW - test gap. The new E2E covers Goals only, in en-GB at 320 px. The shared utility also drives Tasks (6 items), Calendar, task calendar and chore calendar, and Dutch labels ("Alle taken", "Binnenkort", "Lijsten", "Doellijsten") are not exercised. No mid-word break is expected, because `min-width:min-content` keeps the longest word whole and `overflow-wrap:break-word` does not shrink min-content. A Dutch/Tasks 320 px check would be a good follow-up. Remediation: optional, parametrize locale or add a Tasks assertion.
- LOW - tests/e2e/specs/goals-mobile.spec.ts:~76. The "one row" assertion is correct for the three Goals labels at 320 px in English. It would fail in other locales if labels grew. Note this if the spec is localized later.
- INFO. `GOALS_SHOTS` is an opt-in screenshot dir and is inert in CI.

## Checks

- Usages: goals-view, task-view-switch, calendar-view, task-calendar and chore-calendar-page use `ul.segmented > li > a.segment`. The `li` rule matches all five. The leaderboard is the direct-child exception (LOW above). The habits `segments` hit is unrelated.
- CSS compile: confirmed via @tailwindcss/node. The nested `& > li` and `@media (min-width:40rem)` work inside `@utility`. `.next` holds only stale server chunks, so there was no built CSS to grep.
- Desktop (>=40rem): `inline-flex`, `li` `flex:0 1 auto`, `.segment` `flex:0 1 auto`, `nowrap` and `padding-inline:1rem` all restored, so it matches the old behavior. `padding-block:0` is restored with `min-height:2.5rem`.
- aria-current and hover styles, and the forced-colors Highlight/HighlightText block, are unchanged. Current state is not color-only (weight change kept).
- Focus rings: the track has no `overflow:hidden`, so rings are not clipped. `li` is `display:flex` and the link fills it. The touch target stays at least 2.5rem.
- Long labels: phone wrapping is allowed (`white-space` normal, centered, `line-height:1.25`, `min-height:2.5rem`). Items wrap to the next row and keep sharing the width, with no horizontal overflow. In a `flex-wrap` parent (chore calendar nav) the `ul` hugs its content, which is fine.
- Requirements, isolation and permissions: UI-only CSS, no authz change. No secrets. The seed data is synthetic and goes through the app API with the signed-in session, so RLS still applies. It uses fresh `randomUUID`s, and both the personal and Home scopes are seeded (Home isolation is implicitly exercised).
- Performance: negligible.
- Accessibility: structure and semantics are unchanged. The touch target and reflow at 320 px are improved. The E2E checks sideways overflow in light and dark.
- Not run: the E2E suite and a full web build (no Supabase environment here).

Remaining risks: visual regression is not covered for the other five switches. Dutch at 320 px was reasoned about from the CSS, not measured.
