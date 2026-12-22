-- The Home dashboard's small "last 7 days" charts for the caller's own chores: chores they
-- completed and chore points they earned on each of the last p_days days (1..14), oldest first,
-- today last, in the Home's own time zone. Only the caller's own numbers leave, never another
-- member's and never a chore. Points are the net of chore awards and reversals by the time the
-- points count for periods (attributed_at), as get_weekly_points counts them. 22023 for p_days
-- outside 1..14; 42501 for a Home the caller is not in.
create function public.get_my_chore_activity_by_day(p_home_id uuid, p_days integer default 7)
returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_zone text;
    v_today date;
    v_completed integer[];
    v_points integer[];
  begin
    if p_days is null or p_days < 1 or p_days > 14 then
      raise exception 'p_days must be between 1 and 14' using errcode = '22023';
    end if;
    perform private.require_chore_home(p_home_id, v_user_id);
    v_zone := coalesce(private.home_zone(p_home_id), 'UTC');
    v_today := (pg_catalog.now() at time zone v_zone)::date;
    select pg_catalog.array_agg(coalesce((
        select count(*)::integer from private.chore_occurrences o
        join private.chores c on c.id = o.chore_id
        where o.home_id = p_home_id and o.status = 'completed' and o.completed_by = v_user_id
          and o.deleted_at is null and c.deleted_at is null
          and o.completed_at >= (d.day::timestamp at time zone v_zone)
          and o.completed_at < ((d.day + 1)::timestamp at time zone v_zone)), 0) order by d.day),
      pg_catalog.array_agg(coalesce((
        select greatest(sum(e.amount), 0)::integer from private.point_entries e
        join private.point_accounts a on a.id = e.account_id
        where a.home_id = p_home_id and a.user_id = v_user_id
          and e.kind in ('chore_award', 'chore_reversal')
          and e.attributed_at >= (d.day::timestamp at time zone v_zone)
          and e.attributed_at < ((d.day + 1)::timestamp at time zone v_zone)), 0) order by d.day)
    into v_completed, v_points
    from pg_catalog.generate_series(0, p_days - 1) as g(i)
    cross join lateral (select v_today - (p_days - 1) + g.i as day) d;
    return pg_catalog.jsonb_build_object('completed', v_completed, 'points', v_points);
  end
  $$;

revoke all on function public.get_my_chore_activity_by_day(uuid, integer) from public, anon;
grant execute on function public.get_my_chore_activity_by_day(uuid, integer) to authenticated;
