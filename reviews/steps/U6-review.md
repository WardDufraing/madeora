# U6 review: navigation redesign

Verdict: PASS (no BLOCKER, no HIGH; 2 MEDIUM and 5 LOW to address or accept)

Scope reviewed: /tmp/U6.diff against plans/steps/U6-brief.md and docs/ui-ux-review.md section D. UI only; no auth, RLS, migration or data change. The diff matches the brief's done-condition. Items 1-6 of "Not done" are correctly left to the owner.

## Checks

- Requirements: met (themed sidebar with Overview group, tighter mobile bar, Create sheet + recipe + everything, Home menu, new Dashboard icon, pb-40 on mobile).
- Cross-Home isolation / permissions: unchanged. The Home menu only moves links; `canInvite` still filters the invitations link on the server, and destinations were not touched (they keep their own checks). `/homes/[homeId]/recipes/new` and `/recipes/new` exist and load the Home via `loadHomeForPage` (membership via RLS). No new client-side authority.
- Secrets, input validation, migrations: n/a.
- i18n: en and nl keys added for all 5 new strings (Shell.overview, createRecipe, createEverything, homeMenu, homeMenuTitle).
- RTL: `start-0` used for the panel; no physical left/right added.

## Findings

### MEDIUM-1: waiting-request badge hidden from assistive tech

apps/web/src/components/homes/home-menu.tsx:208-214. The badge span is `aria-hidden`, and the button's accessible name is only "Home menu". The stated purpose (Owner notices waiting join requests while the menu is closed) is therefore sighted-only; screen reader users learn about requests only after opening the menu. Fix: drop `aria-hidden` and add visually hidden text (for example `t("homeMenuWaiting", { count })` "{count} requests waiting"), or put the count in the button's aria-label via ICU plural; add en and nl keys and assert the accessible name in the test.

### MEDIUM-2: mobile bar class edit is sloppy and the 360px claim is untested

apps/web/src/components/shell/mobile-nav.tsx:186 now reads `... pt-1 px-1` after `px-1` (duplicate utility), and the `min-[360px]:gap-1 min-[360px]:px-2` spacing was removed together with tab `px-0.5` -> `px-0` (line 29). Net effect: tabs touch with no gap on all widths, and "Dashboard" fitting at 360px (finding #9) is asserted in the brief but not by any test. Fix: remove the duplicate `px-1`, decide on an intended gap, and add a Playwright check at 360px that no tab label has `scrollWidth > clientWidth`.

### LOW-1: Create sheet entries are not capability-gated

mobile-nav.tsx:136 and the new "Everything else" row (:244). "New recipe" is shown to every member, including roles that cannot create recipes. Not a security issue provided the recipe create action and route enforce the capability (not part of this diff and not verified here), but a restricted user may land on a form they cannot submit. Fix: confirm the create route/action rejects server-side; consider hiding by projected capability later (U5+ create dialogs).

### LOW-2: disclosure logic duplicated a fourth time

home-menu.tsx:168-192 repeats the outside-press / Escape / focus-out pattern found in account-menu.tsx, context-switcher.tsx and ui/popover.tsx. Maintainability only; consider reusing `ui/popover` or extracting a hook. Also, a focusout with `relatedTarget === null` keeps the panel open (consistent with the switcher, acceptable).

### LOW-3: nl wording inconsistent

nl.json `createEverything: "Alles…"` vs en "Everything else…". The review target design uses "Alles", so acceptable, but the keys differ in meaning; align or note.

### LOW-4: light sidebar contrast not verified by a test

sidebar.tsx:155-158. Removing `data-theme="dark"` makes the rail follow the theme. The existing token guards pass per the brief, but there is no axe or contrast check of the sidebar in light mode (text-fg-muted items, heading `text-helper` uppercase on `bg-sidebar`, active `text-accent-fg` on `bg-accent-subtle`). Fix: add an axe run (or a visual check) for the Sidebar in both themes.

### LOW-5: Dashboard icon redraw has no visual or test guard

packages/icons/svg/dashboard.svg and generated/icons.ts are consistent with each other (same four rects, 3-unit gaps, inside the 24 grid). Distinctness from All modules is by construction only. Acceptable.

## Remaining risks

- Light sidebar is a design change versus the earlier dark rail (flagged in the brief for Ward).
- Home links are now one extra click away on the dashboard; e2e members spec was updated, other specs use goto/test ids on hidden-but-present links (invitations.spec uses toHaveText on a link inside the closed panel; passes because the element is in the DOM, but a user cannot see it).

## Test gaps

- HomeMenu: no test for outside click, focus leaving, links inside (tests use buttons), nl rendering, or badge 0 (no badge); the waiting-count accessible name (MEDIUM-1).
- No test for `pb-40` / Ora clearance (finding #10) and no 360px label-fit test (MEDIUM-2).
- No dashboard page test that the invitations link is absent without `canInvite` at unit level (covered only by the e2e count 0 check).
- Sidebar test asserts "region" Overview with 3 links and no `data-theme`; no collapsed-state heading test for the new Overview group.
