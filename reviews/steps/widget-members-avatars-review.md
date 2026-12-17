# Review: members avatar row + notifications unread headline

Scope: /tmp/mem.diff (widget-content.tsx, widget-content.test.tsx). Read-only; nothing run (no test/e2e execution).
Note: the diff has no en.json/nl.json hunks. The working tree has the new `Dashboard.notificationsUnread` (ICU plural, en+nl) and no `notificationsAll`/`membersAll` left, so the key swap looks done, but it is not in the reviewed diff.

## Verdict: CHANGES_REQUIRED (no BLOCKER/HIGH; MEDIUM test gaps must be closed first)

## Findings

- MEDIUM — widget-content.tsx:220 (unread count). `listNotifications()` is capped at the 50 newest (notifications/server.ts:87-95). With more than 50 unread the headline says "50 unread notifications", and unread items older than the newest 50 are never counted. The number is wrong, not just truncated. Fix: use a real unread count (the one the notification bell uses, if it has a separate query) or show "50+" via a dedicated key. Also add a test for the cap.
- MEDIUM — widget-content.test.tsx:381 (changed test). `getAllByText("You")).toHaveLength(2)` only proves both variants are in the DOM. jsdom ignores container queries, so it cannot check that a screen reader hears each member once. The test no longer asserts the list shows "You" separately from the sr-only name. Fix: assert that the stack `ul` (`members-widget-stack`) and the list each have exactly one entry per member, and add a Playwright check at 320px and at 19rem or wider using `toBeVisible`/accessibility-tree counts.
- MEDIUM — missing tests for the new behaviour: (a) unread headline: present with the correct plural (1 vs N, nl), links to /notifications, absent at 0 unread, and the "All notifications" link is gone; (b) `moduleHref("home-members")` in a home scope and in a personal scope (via `widget.source.homeId`; null without a source); (c) "All members" link removed. You said an e2e checks 320px overflow and tiny controls, but I found no such spec for this widget (tests/e2e/specs/dashboard-mobile.spec.ts is the likely home). Confirm it covers the avatar row.
- LOW — widget-content.tsx:~307 (`title` on `<li>`). Tooltips are mouse-only: not keyboard-focusable, not shown on touch. At narrow widths (the mobile case) sighted touch users cannot see who the avatars are, apart from initials. Screen-reader users are fine (sr-only name; `title` on a non-interactive li is not announced twice). Accept as design, or make the row a link to the members page.
- LOW — sr-only name in the stack omits the " (you)" suffix that the list adds (`memberYou`), so screen-reader output differs by width. Also `showRoles` has no effect in the compact row, and roles are never exposed there. Mention in the docs, or add the role to the sr-only text.
- LOW — avatar ring: `ring-2 ring-surface` matches the card background (`bg-surface`), so it separates the overlapped avatars in both themes. Avatar already has `border-line-control` (non-text 3:1 not verified for the ring itself, but the border carries the shape). Fine.
- LOW — layout: `flex-wrap` with `-ms-2` on every `li` plus `ps-2` on the `ul`: wrapped rows have no vertical gap, so avatars on adjacent rows touch. Use `gap-y-1`. Many members give an unbounded stack (no "+N" overflow). Logical `-ms-`/`ps-` is RTL-correct. 40px avatars at 32px stride at 320px viewport (~288px card): about 8 per row, no horizontal overflow, since the list wraps. Avatars are non-interactive, so no tiny-target problem.
- LOW — duplicated name expression (`name ?? self/noName`) in both lists; extract a small helper. Rendering every member twice doubles avatar `<img>` requests (lazy-loaded, but `display:none` images with `loading=lazy` do not load, so OK).

## Checked, no issue

- `hidden … @min-[19rem]/widget:flex` and `@min-[19rem]/widget:hidden` are mutually exclusive, so no screen-reader duplication. The `@container/widget` class is on the card (dashboard-grid.tsx:178).
- moduleHref `home-members`: the home id comes from the scope in a home dashboard and from `widget.source.homeId` in a personal one, consistent with `HomeMembersBody`'s home id. Returns null when missing; no cross-Home leak. Route `/homes/:id/members` is the same as the removed link.
- WidgetStat reuse for the headline is consistent with other widgets; the `{count, plural}` ICU key in en and nl is valid. Unread-only headline hides at 0, and the empty state is still shown.

## Test gaps

Unread headline and plural; the 50-cap case; moduleHref both scopes; the true one-per-member check at real widths (e2e); the 19rem boundary; a RTL screenshot or check of the overlap direction; a nameless member in the stack.
