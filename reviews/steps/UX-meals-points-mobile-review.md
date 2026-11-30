# Independent review: meals, recipes and points on a phone (demo data + phone UI fixes)

- Branch: `feat/demo-data-meals-points` (one commit, `2ce680d`)
- Diff reviewed: `git diff origin/main...HEAD` (9 files: meal planner, recipe cover, recipe filters,
  `meals/format.ts`, en/nl messages, `docs/development.md`, `tests/e2e/support/demo-data.ts`,
  `tests/e2e/specs/meals-points-mobile.spec.ts`)
- Reviewer: independent agent with fresh context; it did not write the change. The product
  specification (`docs/product/`) was not opened or changed.
- Date: 2026-11-30

## Verdict

**CHANGES_REQUIRED**

One HIGH finding: the new e2e spec depends on the weekday it runs on and fails on some days of
every week. The UI changes are sound; the other findings are MEDIUM or LOW.

## Findings

### HIGH

**H1. The new e2e spec fails on some weekdays (seeded meals land in next week)**

- Files: `tests/e2e/support/demo-data.ts:757` and `:759` (meals at `demoDay(1)` and `demoDay(3)`),
  `tests/e2e/support/demo-data.ts:723` (doc comment "Plans this week's meals"),
  `tests/e2e/specs/meals-points-mobile.spec.ts:88` and `:94`.
- Impact: `seedDemoMeals` plans meals at today + 0..5 days, but the planner shows the calendar
  week that holds today (`weekOf(date, weekStart)` in `meal-planner.tsx`, week start from the
  regional settings, Monday or Sunday depending on locale detection). With a Monday week start,
  "Pizza night" (today + 3) is in next week whenever the spec runs on a Friday, Saturday or Sunday,
  and "Leftovers" (today + 1) whenever it runs on a Sunday. Then
  `visit("/homes/<id>/meals", "Pizza night")` / `visit("/meals", "Leftovers")` time out, and CI is
  red on those days. With a Sunday start the failing days shift but still exist. The existing
  `meal-planner.spec.ts:162-174` already works around this for its own series. The spec passes
  today (a Monday), so a green run now does not prove it is stable.
- Remediation: seed relative to the start of the displayed week. Read `plan.from` (or compute the
  week start the planner uses) and offset from it, or clamp offsets so each meal stays within
  `[weekStart, weekStart + 6]`. Another option is to have the spec open `?date=<the seeded day>`
  for each assertion. Fix the doc comment to match. If possible, add one run with a fixed clock
  (Playwright `page.clock`, or a server-side date) on a Sunday to prove it.

### MEDIUM

**M1. No unit test for the year-dropping heading or the new `heading` style**

- Files: `apps/web/src/meals/format.ts:57-66`, `apps/web/src/components/meals/meal-planner.tsx:210-215`.
- Impact: the logic is correct by inspection (see "Year logic" below), but nothing pins it down. A
  later refactor could drop the year for a different year, or keep it for the current one, and no
  test would fail. `meals.test.tsx` renders `MealPlanner` but does not assert headings.
- Remediation: add a `formatMealDate` test for `heading` vs `long` in `en` and `nl`. Add a
  `MealPlanner` render test where `plan.today` is `2026-12-30` and the week runs to `2027-01-03`,
  and assert that the December headings have no year and the January headings show 2027.

### LOW

**L1. `<summary>` may show two markers in Safari/iOS**

- File: `apps/web/src/components/recipes/recipe-filters.tsx:63`.
- Impact: `inline-flex` removes the list-item marker in Chromium and Firefox. WebKit still draws
  `::-webkit-details-marker`, so iOS Safari (the main phone browser) can show a native triangle
  next to the custom "›". The project's own pattern in `components/habits/detail-section.tsx:51`
  hides it with `list-none [&::-webkit-details-marker]:hidden`.
- Remediation: add `list-none [&::-webkit-details-marker]:hidden` to the summary. Optionally use
  `min-h-11` like the other touch summaries (`shopping-list-view.tsx:506`, `detail-section.tsx`).
  40 px still clears WCAG 2.5.8 (24 px), so this is about consistency.

**L2. Summary label names "tags" when there are none**

- File: `recipe-filters.tsx:70`, keys `recipes.moreFilters` (en/nl).
- Impact: in a library with no tags, the disclosure is labelled "Sort, tags and favorites" but
  holds only sort and favorites. The label is slightly misleading. It is not an accessibility
  failure.
- Remediation (optional): use a second key without "tags" when `tags.length === 0`.

**L3. Hard-coded default sort in the `open` condition**

- File: `recipe-filters.tsx:59` (`query.sort !== "name_asc"`).
- Impact: if the default sort in `parseRecipeQuery` (`recipes/schema.ts:276`, `:290`) changes, the
  disclosure would open on every visit, or hide a chosen sort. The literal is used in two other
  places too, so this is a maintainability point only.
- Remediation: export a `DEFAULT_RECIPE_SORT` constant and use it in all three places.

**L4. Desktop changes worth the owner noticing**

- Files: `recipe-filters.tsx` (sort, tags and favorites now collapsed by default on every width,
  where before they were visible on desktop), `meal-planner.tsx:156-170` (the action order is now
  "Add to shopping list" then "Copy week", on desktop too, which changes the DOM and Tab order).
- Impact: both follow the brief, and neither breaks a test. They are visible product and layout
  changes outside the phone breakpoint, so they belong in the PR summary for owner approval.
- Remediation: mention both in the PR description. No code change is needed unless the owner
  prefers the old desktop layout.

**L5. Mixed placeholder and photo heights in multi-column phone grids**

- File: `apps/web/src/components/recipes/recipe-cover.tsx:31`.
- Impact: on a phone, a recipe without a photo now gets a 4 rem band, while a recipe with a photo
  keeps 4:3. In the widget grid (`recipe-widget-cards.tsx:70`, `minmax(9rem,1fr)`), cards in the
  same row can have different heights. In `cover-field.tsx:82` the preview also jumps from the band
  to 4:3 once a photo is chosen. This is cosmetic only.
- Remediation (optional): limit the band to the library card and detail contexts (for example, a
  `compactPlaceholder` prop), or accept the result.

## Explicit checks

- **Requirements / scope:** the change matches the brief: demo seeds go through the public API,
  there is a 320 px light/dark overflow spec, and the phone layout fixes are in place. It adds no
  new product behaviour, data or permission.
- **WCAG 2.5.3 label in name:** passes. On a phone the visible text is "Previous"/"Next" (nl
  "Vorige"/"Volgende"), and the accessible names "Previous week/day" and "Next week/day" (nl "Vorige
  week/dag" and "Volgende week/dag") start with that text. On desktop the visible text equals the
  `aria-label`. The arrow glyphs are `aria-hidden`. The "Today/This week" link keeps its text name.
  Speech-input users can say the visible word.
- **details/summary accessibility:** native disclosure (keyboard Enter/Space, expanded state
  exposed). The summary gets a focus ring from the global `:focus-visible` rule in `globals.css`.
  The chevron is `aria-hidden` and its rotation honours `motion-reduce`. The panel is open whenever
  a non-default sort, a tag or favorites is in use, so no active filter is ever hidden. Controls in
  a closed `<details>` still submit with the GET form, which is correct here. See L1 for the WebKit
  marker.
- **Year logic:** the year is dropped only when the day's year equals the year of `plan.today`
  (the Home/Personal "today" from the server, not the browser clock). In a late-December week
  (for example, 28 Dec 2026 to 3 Jan 2027, viewed in 2026), the December headings have no year and
  the January headings show 2027. The same week viewed on 2 Jan 2027 shows the year on the December
  days and drops it on the January days. Any past or future year always shows the year. Nothing is
  ambiguous. The `long` style is unchanged for the print view, dialogs, copy week and shopping
  transfer.
- **Existing tests:** grepped for "Previous week", "Next week", `meal-previous`/`meal-next`,
  `meal-copy-link`, `meal-transfer-link`, `recipe-filters`, sort/favorites selectors and
  `formatMealDate`. `meal-planner.spec.ts` uses only the test ids, which are unchanged. The
  "Previous week"/"Next week" role queries belong to the task calendar, which this change does not
  touch. No unit or e2e test drives the recipe sort, tag or favorites controls (which are now
  collapsed). No test asserted day headings with a year. Vitest
  `src/components/recipes src/components/meals src/meals src/i18n`: 6 files, 93 tests passed.
- **Seed correctness against the zod schemas:** every body was checked against
  `createRecipeSchema` (strict, units `g/tbsp/clove/ml/cup/tsp/piece/slice` are valid, quantities
  reduced with den 1 or 1/2 fraction, name 77 of 200), `createEntrySchema` (recipe XOR title, and
  servings only with a recipe), `personalAdjustmentSchema` (credit > 0, negative correction, reasons
  of 3 to 300 characters), `personalRewardCreateSchema` (names up to 78 of 80, period fields both
  null), `personalRedeemSchema` (expected cost 25 equals the cost, and a balance of 75 covers it)
  and `rewardCreateSchema` (names up to 73 of 80, member fields both null). All of them match. The
  seeds go through the session's API with an `origin` header, so RLS and CSRF checks apply.
- **i18n parity:** en/nl have identical key sets (checked by script). `messages.test.ts` passes.
  The Dutch strings read naturally.
- **Cross-Home isolation / permissions / secrets / input validation / migration safety:** not
  affected. There are no server, RLS, migration or secret changes. The seeds use the signed-in
  user's own session only.
- **Test coverage:** a new 320 px light/dark e2e covers the overflow and the seeded content (but
  see H1). The year logic has no unit test (M1).
- **Accessibility:** see the label-in-name and details checks above. The grid keeps a logical
  reading order, the `aria-current` week/day switch is unchanged, and the decorative separator is
  hidden on phones only.
- **Performance:** no new client JavaScript. `RecipeFilters` stays a server component, and the
  changes are CSS and markup only.
- **Maintainability:** small and readable, with comments that explain the intent. See L3.
- **Product specification unchanged:** yes, there are no paths under `docs/product/` in the diff.

## Remaining risks and test gaps

- The e2e spec was not run by this reviewer (no browser/Supabase stack in the review context). Its
  overflow result is taken from the implementer's run, and H1 means that result depends on the day
  it ran.
- WebKit rendering (L1) is not covered by the Playwright projects if they run only Chromium.
- The demo seeds use `demoDay()` in Europe/Brussels, while the Personal planner's "today" follows
  the profile timezone. Near midnight these could differ by a day. This is an existing pattern
  shared with the other seeds, and the risk is low.

## Implementer follow-up

- **H1 fixed.** `seedDemoMeals` now plans from `plan.from` (the first day of the week the planner shows), so days 0 to 5 are always on screen whatever the weekday or week start. The doc comment says so.
- **M1 fixed.** The year rule moved into `mealDayHeading` in `apps/web/src/meals/format.ts`, with `format.test.ts` covering a day this year (en-GB and nl) and both sides of a week that runs into the next year.
- **L1 fixed.** The summary uses `list-none [&::-webkit-details-marker]:hidden` and `min-h-11`, like `habits/detail-section.tsx`.
- **L2, L3, L5 left as they are** (wording, a constant, a phone-only height difference); noted for later.
- **L4** is called out in the PR summary.
- Re-run after the fixes: vitest meals, meals components and recipes (55 passed); tsc, eslint, prettier clean; e2e `meals-points-mobile`, `meal-planner`, `recipes` (8 passed).
