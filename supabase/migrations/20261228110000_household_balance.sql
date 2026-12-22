-- The household balance widget: how many chores each adult member completed in the Home's current
-- week or month, so adults can see whether the work is shared. Adults only (a child, or anyone
-- using a child profile, gets visible = false and no counts), and only adult members are counted
-- and listed. Counts are completed chore occurrences credited to the contributor (the same source
-- as the leaderboard's "completed"), never points, ranks or trends, and every current adult member
-- appears even with zero, except a member who opted out of points comparisons (the leaderboard's
-- participation choice). 42501 for a Home the caller is not in; 22023 for any period other than
-- week or month.
create function public.get_household_balance(p_home_id uuid, p_period text default 'week')
returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_bounds record;
  begin
    perform private.require_chore_home(p_home_id, v_user_id);
    if p_period is null or p_period not in ('week', 'month') then
      raise exception 'invalid request' using errcode = '22023';
    end if;
    if private.is_child(v_user_id) then
      return pg_catalog.jsonb_build_object('visible', false, 'period', p_period, 'members', '[]'::jsonb);
    end if;
    select * into v_bounds from private.point_period(p_home_id, p_period, private.task_today(p_home_id, null));
    return pg_catalog.jsonb_build_object(
      'visible', true, 'period', p_period,
      'startsOn', v_bounds.starts_on, 'endsOn', v_bounds.ends_on - 1,
      'members', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'member', m.id, 'me', m.user_id = v_user_id,
          'completed', (select count(*) from private.chore_occurrences o
            join private.chores c on c.id = o.chore_id
            where o.home_id = p_home_id and o.status = 'completed' and o.deleted_at is null
              and c.deleted_at is null and o.contributor_id = m.user_id
              and o.completed_at >= v_bounds.starts_at and o.completed_at < v_bounds.ends_at)::integer)
          order by m.id)
        from public.home_memberships m
        where m.home_id = p_home_id and not private.is_child(m.user_id)
          and coalesce((select pp.participates from private.point_preferences pp
            where pp.home_id = m.home_id and pp.user_id = m.user_id), true)), '[]'::jsonb));
  end
  $$;

revoke all on function public.get_household_balance(uuid, text) from public, anon;
grant execute on function public.get_household_balance(uuid, text) to authenticated;
