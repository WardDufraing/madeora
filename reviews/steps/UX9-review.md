# UX9 independent review: Progress widget and basic layouts

- Branch: `feat/dashboard-metrics-visuals` (commit 2282644), diff `main...HEAD`, 18 files, +912/-9
- Reviewer: independent review agent with fresh context (not the implementer)
- Scope reference: `plans/steps/UX9-brief.md`, `CLAUDE.md`

## Verdict: PASS

There are no BLOCKER or HIGH findings. Four MEDIUM findings should be fixed before merge or explicitly accepted by
the owner. M1 matters most, because the brief says the ring is mirrored for RTL and it is not mirrored correctly.

## Verification performed

- `tsc --noEmit` (apps/web): clean.
- ESLint on the changed source and test files: clean.
- `prettier --check` on every changed file: clean.
- `vitest run src/dashboard src/components/dashboard src/i18n`: 21 files, 250 tests, all passed.
- `src/rtl-safe.test.ts` and `src/design-tokens-only.test.ts`: passed.
- I read the surrounding code to check these claims:
  - **Apply-template flow.** `applyTemplateSchema` uses `z.enum(builtInTemplateIds)` and now accepts the three new
    ids. `app/api/v1/dashboard/apply-template/route.ts` resolves them from `builtInTemplates`. It rejects a template
    whose kind does not match the target, checks `canEdit`, copies the layout with fresh widget ids (`templateCopy` and
    `newWidgetId`), and runs `checkLayout` on the server against the target's context.
  - **Template list.** `use-template-options.ts` lists only the built-in templates of the target's kind.
  - **Widget types in the database.** No SQL allowlist of widget types exists in `supabase/`, so no migration is
    needed.
  - **Registry exhaustiveness.** `widgetRegistry`, `WidgetConfigs`, `widgetCategory`, `widgetPreviewShape` and both
    label maps in `use-widget-labels.ts` all have the new type. The `titles` map in `widget-content.tsx` and the
    `switch` both handle it, and tsc enforces the mapped types.
  - **Editor template names.** The `names` map in `dashboard-editor.tsx` is indexed by `BuiltInTemplateId`, so a
    future id with no name fails to compile.
  - **Task query arguments.** `status` `completed`/`open`, `when` `overdue`, `p_limit = 1` and `offset 0` are all
    accepted by `public.list_tasks` (latest definition in
    `20261029090000_task_attachments_calendar_widgets.sql`). `total_count` is `count(*) over ()` computed before
    `limit`, so a page size of 1 still returns the true total. The wrapper's mapper does read the title and other
    fields of that one row, but the widget throws them away and never renders them.
  - **Session and isolation.**
    - Every read goes through `createSupabaseServerClient()`, which uses the viewer's session.
    - The `security definer` RPCs gate on `require_confirmed_caller` and `require_task_context`.
    - A source-Home widget renders only when `scope.homes` (the viewer's current Homes) contains its source Home.
      Otherwise it renders `unavailable`, the same as the existing Tasks and Goals widgets.
    - No privileged client and no caching across requests.
  - **Template validity.** All three templates pass the real `checkLayout` for their kind (test), and their placements
    do not overlap.

## Checklist

| Check                  | Result                                                                                                                                                                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements and scope | Meets the brief. The widget appears on personal, Home and source-Home dashboards. The three templates go through the existing preview, confirm and undo flow. Owner-requested; it fits the spec's "Users build a dashboard from widgets" and the dashboard template rules. No spec files touched. |
| Cross-Home isolation   | OK. The Home id comes from the server-side scope, never from the client. Source-Home widgets are checked against current memberships. RLS and RPC context checks enforce the rest.                                                                                                                |
| Permissions            | OK. The widget is read-only. Applying a template still requires `canEdit` and a matching kind.                                                                                                                                                                                                    |
| Secrets                | None.                                                                                                                                                                                                                                                                                             |
| Input validation       | The config is a Zod `strictObject` with defaults (it adds fields, so stored layouts keep working). `safeParse` falls back to the defaults. The `count` literal union matches the select options.                                                                                                  |
| Migration safety       | No migration. Stored layouts are unaffected.                                                                                                                                                                                                                                                      |
| Test coverage          | Good for the ring, the widget body (each part fails on its own, empty states, parts switched off, count cap, axe), templates and the registry. Gaps are listed in L5.                                                                                                                             |
| Accessibility          | Mostly good: the SVG is `aria-hidden`, every value is also printed as text, the streak bar is `role="img"` with a label, and axe passes. Minor issues in L2 and L3.                                                                                                                               |
| i18n                   | nl and en complete, ICU plurals and select, `bdi` and `isolate` on user names. Minor plural and number-format gaps in L1 and L4. RTL ring bug in M1.                                                                                                                                              |
| Performance            | Six RPCs per Progress widget render, and the new templates cause duplicate reads (M3).                                                                                                                                                                                                            |
| Maintainability        | Clear and small. Follows the existing goals and habits widget patterns.                                                                                                                                                                                                                           |

## Findings

### BLOCKER

None.

### HIGH

None.

### MEDIUM

**M1. In RTL the ring starts at the bottom and fills anticlockwise from there, so it is not mirrored**

- **Where:** `apps/web/src/components/dashboard/progress-ring.tsx:39`, `className="-rotate-90 rtl:scale-x-[-1]"`
- **Impact:**
  - In Tailwind 4.3, `-rotate-90` sets the CSS `rotate` property and `scale-x-[-1]` sets the `scale` property.
  - The browser applies these individual transform properties in the order translate, rotate, scale. So the effective
    matrix is rotate·scale: the mirror is applied to the points first, then the rotation.
  - The arc normally starts at 3 o'clock. Mirroring moves the start to 9 o'clock and reverses the direction.
    Rotating −90° then moves it to 6 o'clock.
  - In RTL the arc therefore starts at the bottom and runs anticlockwise, instead of starting at the top and running
    anticlockwise.
  - The brief and the component's doc comment both say "RTL mirrored", and the RTL guard test does not catch this.
- **Remediation:** apply the mirror outside the rotation. One option is `rtl:-scale-x-100` on the wrapping `<span>`;
  the centred label is symmetrical, so mirroring it is harmless. Another is to rotate a `<g>` with `transform="rotate(-90 50 50)"`
  inside the SVG and keep only the mirror on the `<svg>`. Add a test that asserts the class or structure.

**M2. The task counts skip the recurring-series advance that every other task view runs first**

- **Where:** `apps/web/src/components/dashboard/progress-overview.tsx:31-46`
- **Impact:** `loadTaskWidget`, the tasks overview, the calendar and the task detail all call `advanceSeries(homeId)`
  before reading, because occurrences of a recurring series are only created when something reads them (S19). The
  Progress widget skips this step. On a board without a Tasks widget, or simply because the widgets render in
  parallel, the open and overdue counts can leave out due occurrences. The Progress widget can then disagree with the
  Tasks widget next to it in the "Progress focus" and "Home progress" templates.
- **Remediation:** `await advanceSeries(homeId)` before the three `listTasks` calls. It is idempotent and safe to
  run concurrently. Add an assertion in `progress-overview.test.tsx`.

**M3. Six RPCs per Progress render, and the new templates read the same goal and habit lists twice**

- **Where:**
  - `progress-overview.tsx:33-37`: three `list_tasks` calls.
  - `progress-overview.tsx:119`: `readGoals` runs `sync_goal_periods` (a write) and then `get_goals`.
  - `progress-overview.tsx:195`: `get_habits`.
  - Templates `personalProgressLayout` and `homeProgressLayout` in `apps/web/src/dashboard/starter.ts`.
- **Impact:**
  - A single Progress widget costs six database round trips, seven with M2. Each `list_tasks` call also counts the
    whole filtered set with a window function.
  - "Progress focus" puts Progress next to Goals and Habits widgets, which call the uncached `readGoals(homeId, "active")`
    and `readHabits(homeId, "active")` with the same arguments. The board therefore runs `sync_goal_periods` and
    `get_goals` twice, and `get_habits` twice.
  - Two Progress widgets (one personal, one from a Home) double the cost again. This is acceptable at MVP scale, but
    the brief asks for this to be checked, and it is avoidable.
- **Remediation:**
  - Wrap the active-view list reads in React `cache()` for the request. The arguments are primitives, and `readGoal`
    and `readHabit` already use this pattern.
  - Alternatively, add a request-cached `readActiveGoals(homeId)` and `readActiveHabits(homeId)` used by both
    widgets.
  - The three task counts are a good candidate for the follow-up aggregate RPC already proposed in the brief; one
    `count(*) filter (...)` query would replace all three.

**M4. "Tasks done" compares every task ever completed with the tasks open now**

- **Where:** `progress-overview.tsx:88-104` and the message `progressTasksDone`
- **Impact:**
  - `done` counts every completed task in the context, with no time window. `open` counts the tasks open now,
    excluding those that start later (`hideFuture` is on by default).
  - Each recurring occurrence is its own task, so `done` keeps growing. The ring drifts towards 100% and the text
    reads, for example, "412 of 415 tasks done" even when this week's work is not done. That is technically true but
    a weak visual signal.
  - Users can also misread it as "today" or "this week". The brief describes the formula but not this behaviour.
- **Remediation:** either word the label honestly ("all time": "412 of 415 tasks done so far"), or limit `done` to a
  window, which needs the follow-up RPC because the list RPC cannot filter by completion date. Flag this to the owner
  as a product choice.

### LOW

**L1. The task total has no plural**

- **Where:** `en.json:397`, `"{done} of {total} tasks done"` (the same in nl)
- **Impact:** a total of 1 renders "1 of 1 tasks done".
- **Remediation:** `{total, plural, one {{done} of # task done} other {{done} of # tasks done}}`, and the same for nl.

**L2. Three links share the accessible name "Open", and their `aria-label` repeats the visible text**

- **Where:** `progress-overview.tsx:68`
- **Impact:** in a screen reader's links list the three links are indistinguishable (WCAG 2.4.4 / 2.4.9, best
  practice). The `aria-label` adds nothing.
- **Remediation:** give each link its own name, for example "Open tasks", "Open goals" and "Open habits" (with ICU or
  separate keys), or add `aria-describedby` pointing at the section heading. Drop the redundant `aria-label`.

**L3. The section has both an `aria-label` and a visible heading**

- **Where:** `progress-overview.tsx:63`
- **Impact:** the region name and the `h3` duplicate each other, so a screen reader announces it twice.
- **Remediation:** use `aria-labelledby` pointing at the `h3`'s id (for example from `useId`, or an id derived from
  the widget id).

**L4. Percent is formatted by hand**

- **Where:** `progressPercent` `"{percent}%"` in both locales, and `progress-overview.tsx:98,160`
- **Impact:** some locales, including RTL and Arabic ones, place or space the percent sign differently. The
  hand-built pattern will need changing when more locales arrive. `goalProgress` can also return values above 100
  (for example "1250%"), which can overflow a 64px ring.
- **Remediation:** pass a fraction and use `{value, number, percent}`, or `Intl.NumberFormat` with
  `style: "percent"`. Consider capping the text inside the ring (for example "100%+") while keeping the exact value in
  the goal's own view.

**L5. Test gaps**

- `progress-overview.test.tsx` says it reads "one task per read", but the mock ignores the `pageSize` argument and
  never asserts that it is 1.
- The `progress-overview` case in `widget-content.tsx` has no test of its three branches: Home, personal, and source
  Home with the "unavailable" path when the viewer has left the Home.
- The new settings checkboxes and count select have no settings test.
- The personal template names ("Progress focus" and "Daily focus") are not checked in the editor or board test; only
  "Home progress" is.
- **Remediation:** add these focused tests. The isolation path matters most.

**L6. Habit names sort with the server's default locale**

- **Where:** `progress-overview.tsx:208`, `a.name.localeCompare(b.name)` with no locale argument
- **Impact:** tie-breaks depend on the server's locale rather than the viewer's.
- **Remediation:** pass the request locale (`getLocale()`), or use a stable id tie-break.

**L7. Completion goals are described as "without a target"**

- **Where:** the `completion` part of `progressGoalsSummary`
- **Impact:** `completion = goals.length - measurable.length` counts both completion goals and measurable goals with
  no target, and calls them all "without a target". That wording is slightly off for a do-once goal.
- **Remediation:** consider "· # without a ring" or "· # other goals". This is a copy decision.

## Remaining risks

- No end-to-end or real-database test of the widget. Isolation relies on existing RPC gates that are already tested,
  and that is reasonable because no new SQL was added.
- The widget has no `home-display` surface. When Household Display dashboards arrive, decide whether progress figures
  are shared-display-safe (spec §Household Displays) before adding that surface.
- Rendering at narrow minimum sizes was not checked visually: md `minW: 3` with three blocks, and the 64px goal ring
  with long percent text.
- UX steps are not tracked in `plans/roadmap.md`. This follows existing practice for UX briefs and is noted for
  completeness only.
- This AI review is not a GitHub human code-review approval. Owner approval is still required.
