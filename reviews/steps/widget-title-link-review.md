# Review: widget title link (round 2, part A)

Verdict: **PASS** (no BLOCKER/HIGH). Two MEDIUM, three LOW to consider. `tsc --noEmit` on apps/web is clean.
Reviewer: independent agent, read-only; I did not run vitest/lint/e2e.

## Checks

- moduleHref targets: all exist (`/homes/:id/{goals,meals,recipes,pets,points,leaderboard,vacations}`,
  `/goals`, `/meals`, `/recipes`, `/points`). Home-only types (pet-care, leaderboard, vacation) return null
  with no homeId, so no link and no menu "Open". Registry confirms weekly-points, my-points, leaderboard and
  home-vacation are home/home-source surfaces only; personal-points is personal only.
- Removed i18n keys (widgetOpenPoints, widgetOpenLeaderboard, widgetAll, openPlanner, openLibrary,
  widgetOpenHabits, vacation widgetOpen): zero references left in apps/, packages/, tests/. Cannot confirm
  from the diff alone that en and nl JSON both lost them, but grep finds none in either.
- e2e: no spec used a removed link (grep for Open/All/View links inside widgets). `design-system.spec.ts`
  "View all" is a fixture, not a widget. No other test depends on a removed link.
- Edit mode: dashboard-editor's own WidgetFrame passes no titleHref, so no link there. Compact/bare
  frames ignore titleHref (sr-only h2), so Mini ring and weather keep the menu "Open" only. Matches brief.
- Nested interactive: link sits inside h2, not inside the OverflowMenu or another link. WidgetStat link
  is inside `<p>`, valid. No nested anchors.

## Findings

### MEDIUM-1 Link is indistinguishable at rest (WCAG 1.4.1 / discoverability)

`dashboard-grid.tsx` ~L200: the link has the same colour, weight and no underline as the muted title.
The chevron and underline appear only on hover or keyboard focus. Touch users and low-vision users get no
cue, and on touch there is no hover. Same for WidgetStat (`widget-stat.tsx`): the headline number looks
like plain text. Fix: show the chevron always at low opacity (e.g. opacity-60, full on hover/focus), or
add `@media (hover: none)` to keep it visible; keep the underline off if desired. Forced colors: the
border chevron uses `currentColor`, so it maps correctly; the opacity-0 state is fine.

### MEDIUM-2 Title link target size

The link is inline-flex at `text-helper` (about 12-13px line) with only `px-1`, so the hit area is roughly
16-20px tall, under the 24px minimum of WCAG 2.2 SC 2.5.8, and it is not exempt (not inside a sentence).
`widget-link` elsewhere uses min-h-8. Fix: add `py-1.5 -my-1.5` (or `min-h-6`) so the box reaches 24px
without moving the layout. The WidgetStat link is fine (3xl number).

### LOW-1 Dead / misleading fallback in moduleHref

`widget-content.tsx` ~L1599: `my-points`/`weekly-points` fall back to `PERSONAL_POINTS_PATH` when homeId
is null. These types only exist on home surfaces, so the branch is unreachable today. If a source Home is
ever missing (e.g. removed source), it would send the user to personal points, a different context from
the data shown. Prefer `homeId ? pointsPath(homeId) : null`, matching the other Home-only cases.

### LOW-2 Duplicate destinations per widget

Tasks, Shopping and Points now have title link, stat link and menu "Open" all to the same page; the
tasks body also keeps "open all" to the filtered URL. Screen-reader users hear two adjacent links with the
same target. Acceptable per brief (the stat is a bigger tap target); consider `aria-hidden`-free
dedupe later. Not blocking.

### LOW-3 Personal points widget

It still shows only the Rewards link at the bottom; the points page is now reached via the title. Fine,
but the `<p className="flex flex-wrap ...">` wrapper now holds one link, so it could be simplified.

## Test gaps

- No test for moduleHref (Personal vs Home, null homeId, Home-only types returning null). Add a unit test
  for the new cases, especially the personal-points and source-Home paths.
- WidgetShell not tested for `unavailable` => no title link (only WidgetFrame prop is tested).
- No axe/e2e check that the h2 keeps its name with a link inside, or keyboard focus order (title link
  before menu). Add one dashboard e2e: Tab reaches the title link, Enter navigates.
- RTL chevron (`rtl:rotate-[135deg]`) is untested visually; verify in the nl/RTL screenshot suite.
