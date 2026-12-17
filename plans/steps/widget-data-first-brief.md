# Widget redesign, part 2: data first (headline numbers)

Ward (17 Dec 2026): "go for the redesign". Follows `widget-redesign-brief.md` (D1, PR 214, merged). Goal checkmark
(one tap per day) is a separate thread.

## Direction

Each widget leads with the answer to "how much?": one big number plus a quiet label (`WidgetStat`), then the list.
Rolled out in small PRs so each can be reviewed and reverted alone.

## This PR (part 2a)

- New `WidgetStat` (big tabular number + label), no new dependency, tokens only.
- Tasks widget: "N tasks to do" headline when the filter is open tasks and there are some.
- Shopping widget: "N items to buy" headline when there are items.
- en + nl strings (ICU plurals). Test for `WidgetStat`.

## Next parts (each its own PR, after Ward has seen 2a)

2b habits (week dots + today count), 2c points (big number), 2d goals/progress (ring), 2e meals (today card), 2f events (day strip).

## Out of scope

Data/permission changes, the goal checkmark, whole-card tap targets.

## Done when

Lint, typecheck, relevant vitest pass; one independent review in `reviews/steps/widget-data-first-review.md`; PR open, CI green.

- Review: PASS (`reviews/steps/widget-data-first-review.md`). MEDIUM-1 fixed (tasks stat only when no filters narrow the count), LOW-1/2 fixed (space between spans, wraps). Test gaps accepted.
