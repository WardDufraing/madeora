# Widget redesign round 2, part B1: members as an avatar row

Based on `feat/widget-title-link` (PR 226): `moduleHref` gains `home-members`, so the title links to the members page and
the bottom "All members" link goes (string removed).

- Home members widget: small cards show an overlapping avatar row (names in sr-only text and a tooltip); from about 19rem
  wide the list with names and roles appears (container query, the hidden variant is `display:none`).
- Test adjusted: the viewer's "You" now appears in the row and in the list in jsdom.

Next parts: Ring/Sparkline/DayStrip parts and the per-widget redesigns (tasks, habits, goals, meals, events).
Review: part of one combined review of B1 + following small parts (`reviews/steps/widget-members-avatars-review.md`).

## Also in this PR: notifications headline

Notifications widget shows "N unread notifications" as a `WidgetStat` link (only when something is unread) and loses its
bottom "All notifications" link (the title links to /notifications). The count is over the fetched list.

- Review: CHANGES_REQUIRED (no BLOCKER/HIGH, `reviews/steps/widget-members-avatars-review.md`). Fixed: unread count shows "50+" at the 50-item read limit; test for the unread headline link added. Accepted/left: tooltip is mouse-only (names are in sr-only text), no "+N" cap on the avatar row, no dedicated moduleHref/e2e test.
- PR retargeted to main so CI runs (17 Dec).
