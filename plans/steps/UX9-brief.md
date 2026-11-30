# UX9 · Dashboard metrics visuals and basic layouts

Branch `feat/dashboard-metrics-visuals`. Requested by Ward (2026-11-30): "basic layouts for the dashboard" and
"more with metrics like completed tasks and goals etc in nice visuals".

## Scope (decided, no open questions)

1. **New "Progress" widget** (`progress-overview`, personal / Home / source-Home), in the "Personal" gallery
   category. Three switchable parts, each read with the viewer's own session and each failing on its own:
   - **Tasks**: ring of done / (done + open), plus overdue count. Uses the existing `list_tasks` RPC with page size 1,
     only `total_count` is used, so no task content is read.
   - **Goals**: one ring per measurable goal (3 or 5), achieved and active counts. Uses `get_goals`.
   - **Habits**: running streaks (top 3 or 5) as a bar against the habit's best streak. Uses `get_habits`.
     Settings: three checkboxes and "goals and streaks shown" (3 / 5). Config is additive with defaults.
2. **Basic layouts**: three built-in templates next to the starters, applied through the existing template flow
   (preview, confirm, undo): **Progress focus** (personal), **Daily focus** (personal), **Home progress** (Home).
   Code only, no stored data; the apply-template API accepts the new ids.
3. `ProgressRing`: pure SVG, `aria-hidden`, value always printed as text, design tokens only, RTL mirrored.
   Layout wraps with `auto-fit` columns, so it works on a phone (one column) and wide cards.

## Not in scope (deliberately)

- **Tasks completed per day/week chart**: needs a new aggregate RPC (the list RPC cannot order by completion date).
  That is a migration and RLS tests; proposed as a follow-up if Ward wants it.
- No change to the layout engine, placements, or the other thread's redesign work.

## Files

`dashboard/widgets.ts`, `dashboard/starter.ts`, `dashboard/schema.ts`, `components/dashboard/{progress-overview,progress-ring}.tsx`,
`widget-content.tsx`, `widget-settings.tsx`, `widget-preview.tsx`, `use-widget-labels.ts`, `dashboard-editor.tsx`,
`i18n/messages/{en,nl}.json`, tests (`starter.test.ts`, `progress-ring.test.tsx`, `layout.test.ts`, `dashboard-board.test.tsx`).

## Testing (local, relevant only)

Prettier, ESLint on changed files, `tsc --noEmit`, vitest for `src/dashboard`, `src/components/dashboard`, `src/i18n`, token and RTL guards.
Full suite runs on CI.

## Review result (reviews/steps/UX9-review.md): PASS, no BLOCKER/HIGH

Fixed after review: RTL ring mirroring, recurring tasks advanced before counting, honest wording ("N done · M still open", no ratio claim in text).
Left as follow-ups: one aggregate RPC for task counts (also gives a time window and per-day chart), per-request caching of goals/habits reads, locale number formatting, minor test gaps.
