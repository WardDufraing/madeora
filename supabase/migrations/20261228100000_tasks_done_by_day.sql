-- The tasks widget's small "last 7 days" chart: how many tasks of the context were completed on each
-- of the last p_days days (1..14), oldest first, today last. Same visibility, day and time-zone
-- rules as count_tasks_done_today (a Home's own zone; the Personal space the caller's p_timezone;
-- a missing, overlong or unknown zone counts UTC days). Only numbers leave, never a task. Tasks in
-- archived lists are left out, as in list_tasks. 22023 for p_days outside 1..14; 42501 for a Home
-- the caller is not in.
create function public.count_tasks_done_by_day(
  p_home_id uuid default null, p_timezone text default null, p_days integer default 7)
returns integer[]
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_zone text;
    v_today date;
    v_result integer[];
  begin
    if p_days is null or p_days < 1 or p_days > 14 then
      raise exception 'p_days must be between 1 and 14' using errcode = '22023';
    end if;
    perform private.require_task_context(p_home_id, v_user_id);
    select h.timezone into v_zone from public.homes h where h.id = p_home_id;
    if v_zone is null and p_timezone is not null and pg_catalog.char_length(p_timezone) <= 64 then
      begin
        perform pg_catalog.now() at time zone p_timezone;
        v_zone := p_timezone;
      exception when invalid_parameter_value then
        v_zone := null;
      end;
    end if;
    v_zone := coalesce(v_zone, 'UTC');
    v_today := (pg_catalog.now() at time zone v_zone)::date;
    select pg_catalog.array_agg(coalesce(c.n, 0) order by d.day) into v_result
    from pg_catalog.generate_series(0, p_days - 1) as g(i)
    cross join lateral (select v_today - (p_days - 1) + g.i as day) d
    left join lateral (
      select count(*)::integer as n
      from private.tasks t
      join private.task_lists l on l.id = t.list_id
      where ((p_home_id is null and t.owner_user_id = v_user_id) or t.owner_home_id = p_home_id)
        and t.deleted_at is null and l.deleted_at is null and l.archived_at is null
        and t.completed_at >= (d.day::timestamp at time zone v_zone)
        and t.completed_at < ((d.day + 1)::timestamp at time zone v_zone)
    ) c on true;
    return v_result;
  end
  $$;

revoke all on function public.count_tasks_done_by_day(uuid, text, integer) from public, anon;
grant execute on function public.count_tasks_done_by_day(uuid, text, integer) to authenticated;
