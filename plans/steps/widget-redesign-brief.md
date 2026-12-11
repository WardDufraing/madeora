# Widget redesign: a calmer, more advanced dashboard

Requested by Ward (11 Dec 2026): "review all widgets for changes like the buttons and what we did with the weather and
the spotify. I'm not a big fan of a dashboard filled with titles and buttons. Think about what can make it look more
advanced. You are allowed to change the design files and decisions."

Related, still open at the time of writing: PR 212 (weather drawn from raw data, size-responsive), PR 211 (Spotify
centered empty state), PR 213 (`link-action` is `w-fit` inside widgets). This work does not edit their files except one
line in `dashboard-grid.tsx` (the body class); expect a trivial rebase after 213 merges.

## Problems seen

1. Every card has a bold title row with a divider line under it. On a dashboard of 8-12 cards that is 8-12 headings and
   8-12 rules competing with the data.
2. Every widget ends with a pill button (`Open habits`, `Open list`, `Open the meal planner`, `All goals`, `Open
points`...). The cards look like forms, not like a glanceable overview.
3. The three-dot menu is always visible on every card.

## Design direction (decision D1, new)

Data first, chrome second. A widget is a card that shows the thing; navigation is quiet.

| Part                 | Before                               | After                                                                                        |
| -------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------- |
| Title                | bold section title + divider line    | small muted **eyebrow**: module icon + title, no divider                                     |
| Menu                 | always visible                       | appears on hover / keyboard focus on pointer devices; always visible on touch                |
| "Open X" pill        | accent pill button under the content | quiet **text link with a chevron** (`widget-link`), no pill background; same accessible name |
| Add / primary action | pill                                 | unchanged (still a real call to action)                                                      |
| Whole card           | not clickable                        | not changed in this step (risk with nested controls)                                         |

Rules for later widget work: lead with the number or visual (ring, count, chart), keep text secondary, no widget
repeats its own title in its body, empty states are centred with an icon and one sentence (as Spotify, PR 211).

## Plan: PRs

1. **This PR, "calm frame"**: eyebrow title with module icon, no divider, hover-revealed menu, `widget-link`
   replacing the "open" pills in widget footers, (CSS-drawn chevron, no new icon). Frame-level, so every widget benefits.
2. **Next PRs (separate threads/briefs)**, per widget, data-first: Tasks and chores (progress ring + next item),
   Shopping (count + item preview), Habits (week dots), Meals (today as large card), Points (big number + sparkline),
   Goals, Events (day strip), Members (avatar stack). Each size-responsive like the weather widget.

## Scope of this PR

- `globals.css`: `@utility widget-link`; `widget-title` eyebrow styles.
- `WidgetFrame` (`dashboard-grid.tsx`): new header, drops divider; `WidgetShell` passes the module icon; menu reveal.
- Footer links in: habits, goals, meals, shopping (open links), recipes, points (3), vacations, personal points,
  upcoming events ("more"), pet care. Add-style actions keep `link-action`.
- Design decision recorded in `design/design-decisions.md` (D1 above).

## Out of scope

Per-widget data visuals (next PRs), whole-card click targets, widget content logic, any data/permission change.

## Done when

Lint, typecheck and the relevant vitest files pass; one independent review (`reviews/steps/widget-redesign-review.md`);
PR open, CI green.

## Progress notes

(filled in as the work proceeds)

- Review (`reviews/steps/widget-redesign-review.md`): CHANGES_REQUIRED, 2 HIGH fixed and verified: menu reveal is opt-in
  (`revealActions`, only normal-use `WidgetShell`; edit-mode controls stay visible) and the RTL chevron uses
  `[dir=rtl]`. MEDIUM fixes: fine-pointer-only reveal, reduced motion, focus-visible outline, no gap animation.
  Test added in `widget-frame.test.tsx`. Visual baselines need regenerating on CI (label `update-visual-baselines`).
