# U6: navigation redesign (branch `feat/navigation-redesign`)

Source: `docs/ui-ux-review.md` target design D and findings #9, #10, #42, #43, #44. Model: Sonnet (UI only; no auth, RLS, migration or data change).

## Done-condition

Sidebar follows the theme with labelled groups; mobile bar labels fit; Create sheet offers more actions plus "everything"; Home links leave the dashboard header for a Home menu; the duplicated Dashboard/All modules icon is fixed; Ora's button no longer covers the last rows. No product behaviour change.

## Spec check (line ranges)

- Spec 3230 (Sidebar token: white light, dark in dark) and 3252-3258 (expanded ~240px, collapsed ~72px, remembered): a theme-following light sidebar matches the spec. The earlier "dark rail in both themes" came from the UI makeover (decisions 10/41), so it is a design change by Ward's earlier choice. Done because the spec backs it; flagged for Ward.
- Spec 2282-2283: Trash stays in settings, not the sidebar. Unchanged.
- Handoff lines 84-124: desktop Ora = bubble above the button, phone = bottom sheet.

## Built

- Sidebar: removed forced `data-theme="dark"`, raised shadow, new "Overview" group heading (shared heading helper, kept collapsed behaviour).
- Mobile bar: tighter padding so "Dashboard" fits at 360px (#9); `main` gets `pb-40` below `md` so the Ora button never sits over the last rows (#10).
- Create sheet: added "New recipe" (`/recipes/new`) and an "Everything else…" link to All modules.
- Icon: Dashboard redrawn as an asymmetric layout so it differs from All modules (#43).
- Home dashboard: role stays; the five links move into a new `HomeMenu` disclosure (button "Home menu", badge with waiting join requests) so widgets come first (#42).

## Not done, needs Ward's decision (beyond spec/handoff)

1. Ora docked as a side panel that pushes content on wide screens (#44): contradicts the handoff's desktop bubble.
2. Shorter Ora onboarding, one sentence and one button (#44): the intro content comes from the handoff.
3. Global search Ctrl/Cmd+K: new product feature; spec 1215 says Ora lookup is "not a separate global search product".
4. Sidebar listing every module in groups (Overzicht / Huishouden) instead of pinned shortcuts: the pin feature is an agreed redesign decision; kept.
5. Home switcher moved into the sidebar, and sidebar collapsed by default on tablets: larger layout change; kept the top-bar switcher.
6. Create sheet with six entries: only task, event, shopping and recipe have creation routes today; the rest wait for per-module create dialogs (U5+).

## Tests

Updated/added: sidebar, mobile-nav, nav-items, new home-menu tests; e2e members spec opens the Home menu. Local: vitest on shell + homes + token/RTL guards, icons tests, lint, typecheck all pass. Full suite on CI.
