-- The tasks widget's "done today" count: how many tasks of the context were completed on the
-- context's current day. Same visibility as list_tasks (the caller's Personal space or a Home they
-- belong to); only a number leaves, never a task. A Home's day is its own time zone; the Personal
-- space uses the caller's own time zone (p_timezone, an IANA name; ignored for a Home); a missing,
-- overlong or unknown zone counts UTC days, as private.shopping_today does. Tasks in archived lists
-- are left out, as in list_tasks. 42501 for a Home the caller is not in.
create function public.count_tasks_done_today(p_home_id uuid default null, p_timezone text default null)
returns integer
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_zone text;
    v_from timestamptz;
  begin
    perform private.require_task_context(p_home_id, v_user_id);
    select h.timezone into v_zone from public.homes h where h.id = p_home_id;
    if v_zone is null and p_timezone is not null and pg_catalog.char_length(p_timezone) <= 64 then
      begin
        v_from := (((pg_catalog.now() at time zone p_timezone)::date)::timestamp at time zone p_timezone);
        v_zone := p_timezone;
      exception when invalid_parameter_value then
        v_zone := null;
      end;
    end if;
    v_zone := coalesce(v_zone, 'UTC');
    -- Midnight of the context's current day, and of the next one, as instants.
    v_from := (((pg_catalog.now() at time zone v_zone)::date)::timestamp at time zone v_zone);
    return (
      select count(*)::integer
      from private.tasks t
      join private.task_lists l on l.id = t.list_id
      where ((p_home_id is null and t.owner_user_id = v_user_id) or t.owner_home_id = p_home_id)
        and t.deleted_at is null and l.deleted_at is null and l.archived_at is null
        and t.completed_at >= v_from
        and t.completed_at < ((v_from at time zone v_zone)::date + 1)::timestamp at time zone v_zone
    );
  end
  $$;

revoke all on function public.count_tasks_done_today(uuid, text) from public, anon;
grant execute on function public.count_tasks_done_today(uuid, text) to authenticated;
