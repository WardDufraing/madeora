# Independent review: household balance widget

Verdict: PASS (0 BLOCKER, 0 HIGH, 2 MEDIUM, 3 LOW)

Scope: migration 20261228090000_household_balance.sql, tests/db/rls/household_balance.test.sql, apps/web/src/points/{balance,data}.ts, components/points/points-widgets.tsx, dashboard registry/settings/content wiring, en/nl messages. Reviewed from the diff and source only; tests were not run.

## Checks

- Child viewer gets no numbers: `is_child(caller)` returns `visible:false` with an empty member list before any count runs. The widget shows a notice. PASS.
- Adults only: both the listing and the counting filter on `not is_child(m.user_id)`. PASS.
- No ranking, scoring or points: output is counts only, ordered by membership id in SQL and by name in the UI. The leaderboard's `rank` and `earned` are not reused. PASS.
- Cross-Home: `require_chore_home` (member check, 42501) runs first, and every count is scoped to `p_home_id`. `search_path=''` and fully qualified names are used. Execute is revoked from public and anon. The `stable security definer` pattern matches the sibling RPCs. PASS.
- Period bounds: reuses `private.point_period` with the Home-timezone `task_today`. `[starts_at, ends_at)` is half-open and `endsOn = ends_on - 1`. The counting predicate is identical to the leaderboard's `completed`. PASS.
- Not on Household Displays: surfaces are `["home","home-source"]`. PASS.
- Inputs: period is checked in SQL (22023), by the strict Zod config enum, and by the response schema. PASS.
- i18n: en and nl keys added, and the messages test is updated.
- Accessibility: list with a label, `progressbar` with aria value attributes and a name, `<bdi>` around names, and text percentages, so colour is not the only signal.

## Findings

### MEDIUM

1. **household_balance.sql:23-31 (opt-out ignored).** The leaderboard honours `private.point_preferences.participates`, so a member can opt out of comparisons. The balance lists every adult and exposes their counts to all adults regardless. Not an RLS flaw, because the chore history is already visible to adults. But it is a new per-person workload comparison, and the spec says "Not included: workload comparisons" (the brief records the owner's override). Fix: record the owner approval in an ADR or the change log. Consider honouring `participates`, or at least stating that decision in the brief.
2. **tests/db/rls/household_balance.test.sql (coverage gaps).** The test never covers the following:
   - a month window or a week boundary (a completion just outside the period is not counted);
   - deleted chores or occurrences, and non-completed statuses;
   - a deleted or deactivated adult;
   - a completion by a user who has since left the Home;
   - the `startsOn` and `endsOn` values;
   - the `me` flag for a second caller.

   Add one occurrence in the previous week and one soft-deleted chore, and assert that neither is counted.

### LOW

3. **points-widgets.tsx:~265 (`localeCompare`).** `a.name.localeCompare(b.name)` has no locale argument, so the order depends on the server default and can differ between en and nl. Pass the request locale, or use `Intl.Collator`. Ties between equal names are not stabilised.
4. **points-widgets.tsx (month label).** In month mode the range line reuses the `widgetWeekRange` key. The wording is probably fine, but check that the nl and en text does not say "week" for a month.
5. **household_balance.sql:5-7 (comment).** The comment calls the viewer check "or anyone using a child profile", but only `auth.uid()` is tested, so it holds only if child profiles are always their own auth users (the CLAUDE.md model). The behaviour is correct as written. Make the comment precise.

## Remaining risks and test gaps

- The DB test only runs on CI. The component and unit tests for the shares function (largest remainder) look sufficient.
- No Household Display negative test was found beyond the registry surfaces. `layout.test.ts` was updated, so confirm it asserts display exclusion.
