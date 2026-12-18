-- Goal ring check once per day (server side). The check on the ring widgets (the mini ring and the
-- multi ring) adds exactly 1 to a measurable goal. Until now "once per day" was only a decision of
-- the page that drew the ring, so a stale tab, a second device or a direct call could still add a
-- second check on the same day. Ring checks now have their own entry source, 'ring', and
-- add_goal_entry refuses a second active ring check by the same person on the goal's current day with
-- the outcome 'already_checked'. The goal's own day is the one every other goal rule uses
-- (private.goal_today, in the Home's timezone for a Home goal). Taking the check back (reversing the
-- entry) frees the day again. Entries recorded before this migration keep source 'widget' and are not
-- counted: the first ring check after the release adds normally.
--
-- Rollback: forward-only. Restore the previous add_goal_entry wrapper and the previous source check
-- (without 'ring') after changing any 'ring' entries back to 'widget':
--   update private.goal_entries set source = 'widget' where source = 'ring';

alter table private.goal_entries drop constraint goal_entries_source_check;
alter table private.goal_entries add constraint goal_entries_source_check
  check (source in ('app', 'widget', 'link', 'ring'));

alter function public.add_goal_entry(uuid, uuid, text, numeric, text, text, numeric) rename to add_goal_entry_before_ring;
revoke all on function public.add_goal_entry_before_ring(uuid, uuid, text, numeric, text, text, numeric)
  from public, anon, authenticated;
alter function public.add_goal_entry_before_ring(uuid, uuid, text, numeric, text, text, numeric) set schema private;

-- A ring check is an 'add' of exactly 1 (22023 otherwise). Everything else is the earlier function,
-- which answers every other outcome (not found, not permitted, archived, achieved, retries, ...).
create function public.add_goal_entry(
  p_id uuid, p_goal_id uuid, p_mode text, p_quantity numeric, p_note text default null,
  p_source text default 'app', p_expected_total numeric default null
) returns jsonb
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_goal private.goals;
    v_result jsonb;
  begin
    if p_source is distinct from 'ring' then
      return private.add_goal_entry_before_ring(p_id, p_goal_id, p_mode, p_quantity, p_note, p_source, p_expected_total);
    end if;
    if p_id is null or p_goal_id is null or p_mode is distinct from 'add' or p_quantity is distinct from 1
       or p_note is not null or p_expected_total is not null then
      raise exception 'invalid entry' using errcode = '22023';
    end if;
    -- The goal's lock serializes two ring checks on one goal, so both cannot pass the check below.
    v_goal := private.goal_lock(p_goal_id, v_user_id);
    if v_goal.id is not null and v_goal.kind = 'measurable' and v_goal.archived_at is null
       and v_goal.achieved_at is null and private.goal_may(v_goal, v_user_id, 'contribute')
       and not exists (select 1 from private.goal_entries e where e.id = p_id)
       and exists (
         select 1 from private.goal_entries e
         where e.goal_id = v_goal.id and e.contributed_by = v_user_id and e.source = 'ring'
           and e.status = 'active'
           and (e.recorded_at at time zone private.goal_zone(v_goal))::date = private.goal_today(v_goal)
       ) then
      return pg_catalog.jsonb_build_object('outcome', 'already_checked',
        'goal', private.goal_summary_json(v_goal, v_user_id));
    end if;
    -- The earlier function stores the entry as a widget entry; it is a ring check from here on.
    v_result := private.add_goal_entry_before_ring(p_id, p_goal_id, 'add', 1, null, 'widget', null);
    if v_result ->> 'outcome' = 'added' then
      update private.goal_entries set source = 'ring' where id = p_id and contributed_by = v_user_id;
    end if;
    return v_result;
  end
  $$;

revoke all on function public.add_goal_entry(uuid, uuid, text, numeric, text, text, numeric) from public, anon;
grant execute on function public.add_goal_entry(uuid, uuid, text, numeric, text, text, numeric) to authenticated;
revoke all on function private.add_goal_entry_before_ring(uuid, uuid, text, numeric, text, text, numeric)
  from public, anon, authenticated;
