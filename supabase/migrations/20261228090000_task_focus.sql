-- Personal "Top 3" for today: a person pins up to three of the open tasks they can see as their focus
-- for the context's current day. A private, per-person flag on an existing task, not a module: only
-- its owner ever reads it, nobody else can see what someone pinned. The day is the Home's own time
-- zone, or the caller's for the Personal space (p_timezone, an IANA name; a missing, overlong or
-- unknown zone counts UTC days, as count_tasks_done_today does). A pin belongs to one day, so the
-- list is empty again tomorrow without any job; set_task_focus drops a person's old rows as it goes.
-- The limit of three is per person and context (the Personal space, or one Home), counting finished
-- pins too, so completing a focus task does not free its slot on the same day.
create table private.task_focus (
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null references private.tasks (id) on delete cascade,
  focus_date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, task_id, focus_date)
);

create index task_focus_user_day_idx on private.task_focus (user_id, focus_date);

comment on table private.task_focus is 'Top 3: a person''s pinned tasks for one day. Not exposed through the API.';

alter table private.task_focus enable row level security;
revoke all on private.task_focus from public, anon, authenticated;

-- The context's current calendar day.
create function private.focus_today(p_home_id uuid, p_timezone text) returns date
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_zone text;
  begin
    select h.timezone into v_zone from public.homes h where h.id = p_home_id;
    if v_zone is null and p_timezone is not null and pg_catalog.char_length(p_timezone) <= 64 then
      begin
        return (pg_catalog.now() at time zone p_timezone)::date;
      exception when invalid_parameter_value then
        null;
      end;
    end if;
    return (pg_catalog.now() at time zone coalesce(v_zone, 'UTC'))::date;
  end
  $$;

-- The caller's pinned tasks of the context for today, oldest pin first. Tasks that were deleted, sit
-- in an archived list or left the caller's view are left out. 42501 for a Home the caller is not in.
create function public.list_task_focus(p_home_id uuid default null, p_timezone text default null)
returns table (
  task_id uuid, title text, completed boolean, can_complete boolean, due_date date, priority text
)
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_today date;
  begin
    perform private.require_task_context(p_home_id, v_user_id);
    v_today := private.focus_today(p_home_id, p_timezone);
    return query
      select t.id, t.title, t.completed_at is not null, private.can_edit_task(t, v_user_id),
        t.due_date, t.priority
      from private.task_focus f
      join private.tasks t on t.id = f.task_id
      join private.task_lists l on l.id = t.list_id
      where f.user_id = v_user_id and f.focus_date = v_today
        and ((p_home_id is null and t.owner_user_id = v_user_id) or t.owner_home_id = p_home_id)
        and t.deleted_at is null and l.deleted_at is null and l.archived_at is null
        and private.in_task_context(t.owner_user_id, t.owner_home_id, v_user_id)
      order by f.created_at, t.id;
  end
  $$;

-- Pins or unpins one task for today. The limit counts exactly the pins list_task_focus shows.
-- The day follows the viewer's effective time zone for the Personal space, so changing it can move
-- today's pins.
-- Outcomes: 'saved' (pinned, or no longer pinned; unpinning what
-- is not pinned is fine), 'exists' (already pinned), 'not_found' (no such task, or not in the
-- caller's view), 'task_completed' (only open tasks can be pinned), 'list_unavailable' (archived
-- list), 'limit_reached' (three already today in this context).
create function public.set_task_focus(p_task_id uuid, p_pinned boolean, p_timezone text default null)
returns table (outcome text)
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_task private.tasks;
    v_today date;
  begin
    if p_task_id is null or p_pinned is null then
      raise exception 'invalid request' using errcode = '22023';
    end if;
    if not p_pinned then
      -- Always possible, even for a task that was deleted or left the caller's view since: it only
      -- removes the caller's own row, so a stale pin can never hold a place.
      delete from private.task_focus f where f.user_id = v_user_id and f.task_id = p_task_id;
      return query select 'saved';
      return;
    end if;
    -- Shared lock: pinning does not block others editing or completing the task.
    select * into v_task from private.tasks t where t.id = p_task_id for share;
    if not found or v_task.deleted_at is not null
       or not private.in_task_context(v_task.owner_user_id, v_task.owner_home_id, v_user_id) then
      return query select 'not_found';
      return;
    end if;
    -- Two pins of different tasks by one person must not both pass the limit.
    perform private.lock_task_context('focus:' || v_user_id::text, v_task.owner_home_id, v_user_id);
    v_today := private.focus_today(v_task.owner_home_id, p_timezone);
    if v_task.completed_at is not null then
      return query select 'task_completed';
      return;
    end if;
    if not private.usable_task_list(v_task.list_id, v_task.owner_user_id, v_task.owner_home_id) then
      return query select 'list_unavailable';
      return;
    end if;
    if exists (
      select 1 from private.task_focus f
      where f.user_id = v_user_id and f.task_id = p_task_id and f.focus_date = v_today
    ) then
      return query select 'exists';
      return;
    end if;
    if (
      select pg_catalog.count(*)
      from private.task_focus f
      join private.tasks t on t.id = f.task_id
      join private.task_lists l on l.id = t.list_id
      where f.user_id = v_user_id and f.focus_date = v_today
        and t.owner_user_id is not distinct from v_task.owner_user_id
        and t.owner_home_id is not distinct from v_task.owner_home_id
        and t.deleted_at is null and l.deleted_at is null and l.archived_at is null
    ) >= 3 then
      return query select 'limit_reached';
      return;
    end if;
    -- Pins of earlier days are of no use any more (two days back covers every time zone).
    delete from private.task_focus f where f.user_id = v_user_id and f.focus_date < v_today - 2;
    insert into private.task_focus (user_id, task_id, focus_date) values (v_user_id, p_task_id, v_today);
    return query select 'saved';
  end
  $$;

revoke all on function public.list_task_focus(uuid, text) from public, anon;
grant execute on function public.list_task_focus(uuid, text) to authenticated;
revoke all on function public.set_task_focus(uuid, boolean, text) from public, anon;
grant execute on function public.set_task_focus(uuid, boolean, text) to authenticated;
revoke all on function private.focus_today(uuid, text) from public, anon, authenticated;
