# Independent review: `feat/goal-ring-check-server-guard`

Reviewer: an independent review agent with fresh context. It did not write this change.
Scope: `/tmp/diff2.txt` (`feat/goal-ring-check-server-guard` vs `feat/goal-check-once-per-day`). The diff covers the migration `supabase/migrations/20261226090000_goal_ring_check.sql`, the DB test `tests/db/rls/goal-ring-check.test.sql`, the goals API (`schema.ts`, `shapes.ts`, `api.ts`, `route-helpers.ts`, `goals.test.ts`), the ring components (`mini-ring.tsx`, `ring-action.tsx`, `goal-progress.tsx`, `use-goal-texts.ts`), `mini-ring.test.tsx`, the en/nl messages and the step brief.
Context read: `20261113090000_goals.sql` (`goal_lock`, `goal_zone`, `goal_today`, `goal_may`, the `goal_entries` table), `20261114090000_recurring_goals.sql` (the current inner `add_goal_entry`, `goal_lock` with `goal_hidden`, `goal_entry_json`), `20261115090000_habit_goal_links.sql` (the earlier rename/wrap of `add_goal_entry` and its grant loop), `tests/db/sql/helpers.sql`, `tests/db/rls/goals-concurrency.test.ts`, `use-goal-mutation.ts`, `ring-action.test.tsx` and `CLAUDE.md`.

Done-condition: the ring widgets' goal check (exactly +1 on a measurable goal) is enforced in the database once per person, per goal, per day. The day is the goal's own day. Ring checks use a new entry source `ring`. A wrapper around `public.add_goal_entry` answers `already_checked`. Reversing the check frees the day. RLS and permissions are not weakened. The migration is safe, the API and UI mapping is consistent, and the tests are adequate.

## Verdict: **PASS**

| Rank    | Count |
| ------- | ----- |
| BLOCKER | 0     |
| HIGH    | 0     |
| MEDIUM  | 2     |
| LOW     | 6     |

What I checked: I read the code and reasoned about it. I did not run any tests, type checks, lint or the build. Nobody has run the new SQL test file: there is no Postgres in this environment, so it only runs on CI.

---

## Correctness analysis (no defect found)

- **Locking and races.** `private.goal_lock` (`SELECT … FOR UPDATE` on the goal row) runs before the `exists` check (`20261226090000_goal_ring_check.sql:44-53`). The function is volatile plpgsql running at READ COMMITTED, so every statement takes a fresh snapshot. A second concurrent ring check therefore waits on the row lock, and afterwards it sees the first transaction's committed entry. The inner function takes the same lock again inside the same transaction, which is harmless. Reversals (`update_goal_entry`) take the goal lock too, so "reverse, then check again" is serialized. The entry is inserted as `widget` and then updated to `ring` in the same transaction, so no other session can ever see the intermediate `widget` row.
- **Retry and exists path.** The guard is skipped when `p_id` already exists (`:47`). A retry with the same id therefore reaches the inner function and gets `exists`, not `already_checked`. An id that belongs to another user or goal gets `id_taken` from the inner function. Both paths are correct.
- **Permission order.** For an unknown, hidden, trashed or not-visible goal, `goal_lock` returns null and the guard is skipped. The inner function then answers `not_found`, so nothing leaks. The guard only answers `already_checked` (together with the goal summary) after `goal_may(…, 'contribute')`. View-only members, archived goals, achieved goals and non-measurable goals also skip the guard, so they get the inner function's existing outcomes. Input validation (22023) comes before any goal lookup, so an invalid ring call on an invisible goal answers 400 rather than 404. That leaks nothing.
- **Timezone.** The entry day and "today" both come from `private.goal_zone(v_goal)` and `private.goal_today(v_goal)`. That is the goal's own day (the Home's zone for a Home goal, the stored zone for a personal goal), and it matches what the client compares against (`value.timeZone` / `value.today`).
- **Grants and search_path.** The new `public.add_goal_entry` is `security definer` with `search_path = ''`, and every reference is schema-qualified (`pg_catalog.jsonb_build_object`, `private.*`). Execute is revoked from `public` and `anon` and granted to `authenticated` (`:66-67`), matching the earlier wrapper. The renamed function keeps its ACL when it moves to `private`, and execute is revoked from `public`, `anon` and `authenticated` (`:20-22`, again at `:68-69`). The signature is unchanged, so the generated Supabase types and `supabase.rpc()` callers are not affected. No RLS policy or table grant changes.
- **Constraint change.** The drop and add of `goal_entries_source_check` only widens the allowed set, so existing rows stay valid. On a large table the `ADD CONSTRAINT … CHECK` does a full validation scan under an ACCESS EXCLUSIVE lock. This is acceptable at current scale and is the same pattern the links migration used.
- **API/UI mapping.** The mapping is consistent end to end: `already_checked` → 409 `already-checked` → `alreadyChecked` → `failureAlreadyChecked` (en/nl). `useGoalMutation` refreshes on this failure, so the ring redraws in its checked state. The ring sends `note: null`, so the route omits `p_note`, and the payload `"1"` parses to 1, which passes the wrapper's strict check. The goal widget form still sends `widget` and is not affected.

---

## MEDIUM

### M1: No test shows that the day is the goal's own day rather than the UTC date

- **Where:** `tests/db/rls/goal-ring-check.test.sql:74-78`. The only day test moves `e6` back by `interval '2 days'`. Both goals use `Europe/Brussels` (`:11-13`).
- **Impact:** The done-condition explicitly requires "the day being the goal's own day". As written, the test would still pass if the guard used `current_date`, `recorded_at::date` (UTC) or the session zone. A two-day shift is "another day" in every zone, and Brussels is only UTC+1, so the CI clock almost never falls in a window where the two dates differ. The previous review already had one HIGH finding about using the wrong zone (H1), so this is the property most likely to regress.
- **Remediation:** Add a deterministic boundary case on a goal whose zone is far from UTC, for example a personal goal in `Pacific/Kiritimati` (+14) or `Pacific/Pago_Pago` (−11), or a Home with such a zone. Set the existing ring entry's `recorded_at` to the start of the goal's local today: `(private.goal_today(g)::timestamp at time zone private.goal_zone(g))`. A new check must answer `already_checked`, even though the UTC date of that instant is a different day. Then set it to one second before that instant: the check must answer `added`, even though the UTC date may still equal today.

### M2: The race-safety claim has no concurrency test

- **Where:** `supabase/migrations/20261226090000_goal_ring_check.sql:43-44` ("The goal's lock serializes two ring checks …"). There is no test for this.
- **Impact:** The reason for this change is that a stale tab, a second device or a direct call could add a second check. The most important case is therefore two ring checks with **different** ids arriving at the same moment. My reading is that the lock is correct (see above). Still, the repo already has a harness for exactly this (`tests/db/rls/goals-concurrency.test.ts`, for example "counts a contribution id that arrives twice at once only once"), and the property is not proven in CI. A later refactor that moves the `exists` check before `goal_lock`, or drops the lock, would go unnoticed.
- **Remediation:** Add a case to `goals-concurrency.test.ts`, or a new `goal-ring-check-concurrency.test.ts`. It should fire two parallel `add_goal_entry(<id A>, goal, 'add', 1, null, 'ring')` and `(<id B>, …)` calls as the same user, then assert that the outcomes are exactly one `added` and one `already_checked`, and that the total grew by 1.

---

## LOW

### L1: The signed-out assertion passes for the wrong reason

- **Where:** `tests/db/rls/goal-ring-check.test.sql:28` (execute on `tests.ring` is granted to `authenticated` and `service_role` only) and `:104-105`.
- **Impact:** As `anon`, `tests.ring(...)` fails with 42501 because `anon` cannot execute `tests.ring`. That happens before `public.add_goal_entry` is reached, so the assertion would also pass if the wrapper were granted to `anon`.
- **Remediation:** Assert directly on the RPC: `tests.assert_denied($$select public.add_goal_entry('<uuid>', '<uuid>', 'add', 1, null, 'ring', null)$$, …)` with literal UUIDs. `anon` cannot call `tests.i` either, so it cannot be used to fill them in.

### L2: The refusal order on non-happy paths has no tests

- **Where:** guard at `20261226090000_goal_ring_check.sql:45-46`.
- **Impact:** A view-only member, an archived goal and an achieved goal, each with an existing ring check today, should get `not_permitted`, `archived` and `achieved`, not `already_checked`. The code does this, but no test pins it. The guard also does not check `goal_period_ended`, so on a recurring goal `already_checked` could come before `period_ended`. In practice this is unreachable, because a ring entry made today implies the period has not ended.
- **Remediation:** Add a check for the achieved or archived case, and one for a view-only member if the fixtures make that role easy to set up.

### L3: The `ring-action` unit test does not assert the new source

- **Where:** `apps/web/src/components/dashboard/ring-action.test.tsx:64-69` (unchanged; `useAddProgress` is mocked). The change itself is at `ring-action.tsx:118`.
- **Impact:** If the ring reverted to sending `"widget"`, the server guard would silently be bypassed. The ring reads its checked state from `source === "ring"`, so it would offer `goal-add` again every time and the user could add +1 repeatedly. No unit test would fail. The brief lists "ring action" under unit tests, but that file is not in the diff.
- **Remediation:** In the mocked `useAddProgress`, assert that it is called with `"ring"` as the source argument, or assert on the request body.

### L4: Insert as `widget`, then re-tag as `ring`

- **Where:** `20261226090000_goal_ring_check.sql:57-61`.
- **Impact:** This works and stays inside one transaction. It does depend on two things about the inner function: that it does nothing based on `source` after the insert (it currently does nothing), and that there are no update triggers on `goal_entries` (there are none). Any future logic in the inner function that depends on `source` would see `widget`. The `contributed_by = v_user_id` filter on the update is redundant: `added` means this call inserted the row.
- **Remediation:** Make no change now. Add a short comment noting that the inner function must stay source-agnostic after the insert. A future consolidation of the `add_goal_entry` wrapper chain (`before_links` → `before_ring`) could accept `ring` natively.

### L5: The guard's `exists` query cannot use an index range on `recorded_at`

- **Where:** `20261226090000_goal_ring_check.sql:48-52`.
- **Impact:** The day predicate wraps `recorded_at` in an expression, so the query uses `goal_entries_goal_idx` only for `goal_id` and then filters every entry of the goal. Today this is small, but it grows linearly for long-lived goals.
- **Remediation (optional):** Compute the local day bounds once, `v_start := private.goal_today(v_goal)::timestamp at time zone private.goal_zone(v_goal)` and `v_end := (private.goal_today(v_goal) + 1)::timestamp at time zone …`, then filter on `e.recorded_at >= v_start and e.recorded_at < v_end`.

### L6: The ring reads only the first page of entries

- **Where:** `apps/web/src/components/dashboard/mini-ring.tsx:50` (`readGoalEntries(value.id, null)`). The behavior predates this change; the new outcome makes it visible.
- **Impact:** If the viewer's ring check today is not on page one (a Home goal with many entries today), the ring offers `goal-add`. The server now correctly refuses with "Already checked today", and the refresh draws the same state again. The user cannot undo from the ring in that case. This is not a data-integrity problem, because the server guard holds.
- **Remediation (later):** Let the server tell the ring the viewer's active ring check for today, for example a `ringCheckToday` entry id in the goal detail JSON, instead of searching a page of entries on the client.

---

## Explicit checks

- **Requirements:** met. Source `ring`, exactly 1 with no note (22023 otherwise), `already_checked`, the goal's own day, per person, and reversal frees the day. Entries from before the release that still say `widget` are not counted. That is a documented decision in the migration header and the brief.
- **Cross-Home isolation:** preserved. `goal_lock` + `goal_may` run before any answer that carries goal data, and the test covers another Home's goal (`not_found`, no `goal`).
- **Permissions:** no RLS or table grant changes. The wrapper is executable by `authenticated` only, and the private function is closed to the API roles.
- **Secrets:** none.
- **Input validation:** Zod `entrySources` is widened, and the database enforces the ring's exact-1 shape. Failures map to 400 through `databaseFailure` (22023).
- **Migration safety:** forward-only, with the rollback recipe in the header. The rename, move to `private` and wrap follow the earlier pattern. The constraint is only widened.
- **Test coverage:** good functional SQL coverage (first check, retry `exists`, second check refused with nothing recorded, other sources unaffected, another member, reversal, an earlier day, invalid ring shapes, invisible goal). The gaps are M1, M2, L1, L2 and L3.
- **Accessibility:** the failure is announced through the existing toast path, and the new strings are short and translated in en and nl.
- **Performance:** fine (L5).
- **Maintainability:** clear comments. The wrapper chain is growing (L4).

## Remaining risks

- Nobody has run the SQL test file yet. CI is the first execution.
- Version skew while the release rolls out: a stale client whose `goalEntrySchema` lacks `ring` will fail to parse entry lists that contain ring entries. The ring then offers no action, which fails safe, but goal history in that stale tab shows an error until the page is reloaded.
