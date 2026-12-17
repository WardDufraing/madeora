# Widget redesign round 2, part A: the title is the way in

Ward (17 Dec 2026): a tappable thing on the card that is not a button, like the title; "go ahead with all proposed".
Round-2 plan: A title link + tappable number, B shared parts (Ring, Sparkline, AvatarStack, DayStrip), C+ per-widget
redesigns and size tiers, polish. Ideas list: thread message of 17 Dec.

## This PR (A)

- `WidgetFrame` `titleHref`: the muted title (inside the h2) becomes a quiet link; chevron appears on hover/focus.
  `WidgetShell` passes `entry.href` (not when unavailable; edit mode passes nothing).
- `moduleHref` extended (goals, meals, recipes, pets, points, leaderboard, personal points, vacation) so those widgets
  have a title link and a menu "Open" too.
- `WidgetStat` `href`: the headline number+label is one link (tasks, shopping, points).
- Removed the bottom "open" links they replace (goals, meals, recipes, points, leaderboard, vacation, personal points,
  habits when nothing more to show) and their now-unused strings. Kept: tasks "open all" (carries filters), shopping
  list links, "+N more" links, rewards, add-actions.
- Tests: WidgetFrame title link, WidgetStat link.

## Out of scope

Whole-card click, widgets without a module page, per-widget data visuals (later parts).

## Done when

Lint, types, relevant vitest pass; one independent review `reviews/steps/widget-title-link-review.md`; PR, CI green.

- Review: PASS (`reviews/steps/widget-title-link-review.md`). Fixed: title hit area (min-h-6), faint chevron on touch, no personal fallback for weekly points. Left: no unit test for moduleHref.
