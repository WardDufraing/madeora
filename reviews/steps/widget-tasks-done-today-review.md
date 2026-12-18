# Review: widget-tasks-done-today (count_tasks_done_today RPC + tasks widget line)

Verdict: CHANGES_REQUIRED

Counts: BLOCKER 1, HIGH 0, MEDIUM 2, LOW 3

## Findings

### BLOCKER-1: SQL test will fail: wrong expected SQLSTATE for the invalid time zone

- File: tests/db/rls/tasks.test.sql, new line ~734: `tests.assert_denied($$select public.count_tasks_done_today(null, 'Not/AZone')$$, 'An unknown time zone is refused')`.
- `tests.assert_denied` (tests/db/sql/helpers.sql:161) defaults `expected_sqlstate` to `42501`. The function raises `22023` (migration line 18), so the helper raises "expected error 42501, got 22023" and the whole file fails (CI red).
- Fix: pass the third argument: `..., 'An unknown time zone is refused', '22023')`.
- Everything else in the new test block checks out. Helper names exist (`act_as`, `act_as_anon`, `assert_denied`, `assert_true`, `i`). The act_as state is right: carol, then alice, then anon. Carol is outside home-a (42501). Alice is outside home-b (42501, as in the existing line 285 test). Anon has no EXECUTE, so it gets 42501. Alice has no completed personal tasks, so her count is 0. Carol's omitted zone gives UTC, and `now()` is the same instant in the test and the function, so there is no midnight flake.

### MEDIUM-1: Positive Home path and isolation are untested

- File: tests/db/rls/tasks.test.sql (new block).
- Only Personal counts and denials are covered. Nothing proves that:
  - a Home count returns its own completions (t-soon/t-arch/t2 are completed or reopened earlier in the file);
  - Home counts ignore other Homes' tasks and the caller's personal tasks;
  - the Home's own time zone is used (home-b is Pacific/Auckland, so a task completed at a crafted `completed_at` just before or after local midnight distinguishes the zones);
  - a reopened task (completed_at null) and a soft-deleted task are excluded;
  - a caller-passed `p_timezone` is ignored for a Home.
- Fix: add a test for each of these, using home-a and home-b members before Carol leaves, or reusing alice and bob. Use `update private.tasks set completed_at = ...` as the owner role to put completions on either side of the zone's midnight.

### MEDIUM-2: Time-zone validation costs a full pg_timezone_names scan on every dashboard render, and the count is not index-friendly

- File: supabase/migrations/20261227090000_tasks_done_today.sql lines 17 and 22-30.
- The repo already learned this lesson: 20261216090000_review_low_db_followup.sql:704 drops the `pg_timezone_names` lookup because it reads the whole timezone database per call. This RPC runs on each render of an unfiltered tasks widget.
- Fix: follow `private.shopping_today`. Check `char_length(p_timezone) <= 64`, then evaluate `now() at time zone p_timezone` in a `begin ... exception when invalid_parameter_value then raise exception 'invalid request' using errcode='22023'` block. Alternatively use the existing `private.valid_time_zone` helper (20261028090000...:270), which is the same cost but keeps the 64-char cap. Either way, add the length cap: it is currently absent, so an arbitrary-length string goes to the lookup.
- The predicate `(t.completed_at at time zone v_zone)::date = v_today` is non-sargable. The only indexes are `tasks_home_idx (owner_home_id, due_date)` and `tasks_user_idx (owner_user_id, due_date)`. They are partial on `deleted_at is null`, so the query scans every live task of the context and joins its list, evaluating the zone conversion per row. Task counts are bounded per context, so this is acceptable for the MVP.
- Cheaper form: compute `v_from := v_today::timestamp at time zone v_zone` and `v_to := (v_today + 1)::timestamp at time zone v_zone`, then use `t.completed_at >= v_from and t.completed_at < v_to`. This is DST-safe and avoids the per-row conversion. A partial index on completed_at is optional and not needed now.

### LOW-1: Counts tasks in archived lists, whereas list_tasks hides them by default

- File: migration line 28 (`l.deleted_at is null` only).
- `list_tasks` (20261029090000...:~120) without `p_list_id` also requires `l.archived_at is null`. A task completed today in a list archived later is counted but not reachable from the widget's list.
- This is arguably right ("completed today" is a fact). Either add `l.archived_at is null` for strict parity with the stated "same visibility as list_tasks", or document the choice in the migration comment.

### LOW-2: `p_timezone` is silently ignored for a Home, and an out-of-range or garbage value is never validated there

- File: migration lines 15-17.
- This is safe, since the Home's own zone is used, and it matches the spec. The comment says so only implicitly. Add a one-line note that `p_timezone` is ignored for a Home.

### LOW-3: Brief admits `pnpm db:types --check` and the SQL tests were not run locally

- File: plans/steps/widget-tasks-done-today-brief.md.
- I verified database.types.ts by hand and it is faithful. The entry is in alphabetical position, between `count_pending_join_requests` and `create_account_recovery_codes`. Args are optional, correct for defaulted params. `integer` becomes `number`. The one-line form would be 101 chars with 6 spaces of indent, which is over printWidth 100, so Prettier would expand the object as written. CI is the real check; BLOCKER-1 shows the local SQL run was skipped.

## Explicit checks

- Security (definer): `security definer set search_path = ''`. Every object is schema-qualified (`private.*`, `public.homes`, `pg_catalog.*`; `count`, the casts and `at time zone` resolve via pg_catalog). Identity comes from `private.require_confirmed_caller()`, then `private.require_task_context`. Non-members get 42501, and a non-existent Home also gets 42501 since `is_home_member` is false. PASS.
- Grants: `revoke all ... from public, anon; grant execute ... to authenticated;`. This passes the baseline test (no SECURITY DEFINER public function executable by anon or PUBLIC). service_role is not in the service-role-only list, but it is also not a role that signed-in clients use. Check that the baseline test at tests/db/rls/baseline.test.sql ~241-252 (service_role may execute only the listed functions) does not flag this function. Other user-facing RPCs such as list_tasks go through the same pattern, so I expect it to pass, but this is unverified.
- Cross-Home and cross-user: the filter is `(p_home_id is null and owner_user_id = caller) or owner_home_id = p_home_id`, the same as list_tasks. Only an integer leaves. PASS.
- Soft-deleted: tasks and lists with `deleted_at` are excluded. Trash-restore re-includes them, which is correct.
- completed_at semantics: set by `set_task_completion` and bulk completion to `now()`, and cleared to null on reopen, so reopened tasks drop out. Recurring occurrences are separate rows, so each completed occurrence counts once. A task that is completed, reopened and completed again counts once, at the latest completion.
- Time zone input: Home uses `homes.timezone` (not null, checked). Personal validates against `pg_timezone_names`, and an invalid name is rejected with 22023. Server code passes `getEffectiveTimeZone()`, and on an RPC error the widget silently hides the line (`failed` logs it). There is no length cap (see MEDIUM-2).
- App code: `countTasksDoneToday`, `readDoneToday` and the widget line are correct. Zero, unread and filtered or list-chosen widgets give `null`, so nothing is shown. The i18n plural uses `#`, correct for ICU in en and nl. Unit tests cover show, zero, unavailable and filtered. One extra RPC runs in parallel per unfiltered widget render.
- Types file fidelity: matches (see LOW-3).
- Maintainability: fine. The migration is additive, with a rollback note (drop the function).
