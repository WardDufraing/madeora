-- U19: data for the cards the UI review asked for (reviews/ui-ux-review.md, target design E).
--
-- 1. Pets: per pet the next open care occurrence (concealed like the Pet care widget) and, for people
--    with medical view only, the date of the last vet visit.
-- 2. Storage: bytes and files per feature for one pool (personal, or a Home's for its storage managers).
--    Pet photos and pet medical attachments are one feature ("pets"), so the figures never tell a
--    storage manager without medical view whether medical files exist.
-- 3. Members "last active" (privacy choice in plans/steps/U19-brief.md): a per-Home day, recorded when an
--    adult member opens a page of that Home, never their sign-in time and never account-wide. Only the
--    Home's member managers (the Owner, and Administrators granted removeMembers) see it, and only as a
--    coarse bucket (today, this week, this month, earlier). Children and deactivated accounts are never
--    recorded or shown. Household Displays are not members, so they never record anything.

-- 1. Pets ---------------------------------------------------------------------------------------------------

-- The pets page's card facts, for any current member (42501 for anyone else). Brings care schedules up to
-- date first, like the widget. `next` is the first open occurrence, overdue first, then by date and time,
-- in the same shape as a Pet care widget row; `lastVetVisit` is null without medical view.
create function public.list_pet_card_facts(p_home_id uuid) returns jsonb
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_today date;
    v_now time;
    v_medical boolean;
  begin
    perform private.require_pet_home(p_home_id, v_user_id);
    perform private.advance_pet_care_home(p_home_id, null);
    v_today := private.pet_today(p_home_id);
    v_now := private.pet_care_now(p_home_id);
    v_medical := private.pet_medical_can_view(p_home_id, v_user_id);
    return pg_catalog.jsonb_build_object(
      'today', v_today,
      'pets', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'petId', p.id,
            'next', (
              select private.pet_care_occurrence_json(o, a, v_user_id, v_today, v_now)
                || pg_catalog.jsonb_build_object(
                  'petId', p.id, 'petName', p.name,
                  'activity', pg_catalog.jsonb_build_object(
                    'title', case when private.pet_care_concealed(a, v_user_id) then null else a.title end,
                    'category', a.category, 'medical', a.medical,
                    'concealed', private.pet_care_concealed(a, v_user_id)))
              from private.pet_care_occurrences o
              join private.pet_care_activities a on a.id = o.activity_id
              where a.pet_id = p.id and o.status = 'open'
                and a.deleted_at is null and a.state = 'active'
                and o.due_on >= v_today - private.pet_care_limit('window')
              order by case when o.due_on < v_today or (o.due_on = v_today and o.at_time <= v_now)
                         then 0 else 1 end,
                o.due_on, o.at_time nulls first, o.id
              limit 1),
            'lastVetVisit', case when v_medical then (
              select pg_catalog.max(e.event_date) from private.pet_medical_entries e
              where e.pet_id = p.id and e.deleted_at is null and e.event_type = 'vet_visit'
                and e.event_date <= v_today) end
          ) order by pg_catalog.lower(p.name), p.id)
        from private.pets p where p.home_id = p_home_id and p.deleted_at is null), '[]'::jsonb)
    );
  end
  $$;

comment on function public.list_pet_card_facts(uuid) is
  'U19: per pet of a Home the next open care occurrence (concealed without medical view) and the last vet visit (medical view only).';

revoke all on function public.list_pet_card_facts(uuid) from public, anon;
grant execute on function public.list_pet_card_facts(uuid) to authenticated;

-- 2. Storage per feature ------------------------------------------------------------------------------------

-- The feature a stored file belongs to, as the storage pages name it. Pet medical attachments count as
-- "pets" (see the header).
create function private.storage_feature(p_purpose text) returns text
  language sql immutable set search_path = '' as $$
  select case p_purpose
    when 'avatar' then 'avatars'
    when 'task_attachment' then 'tasks'
    when 'recipe_cover' then 'recipes'
    when 'pet_photo' then 'pets'
    when 'pet_medical_attachment' then 'pets'
    when 'photo' then 'photos'
    else 'other'
  end;
  $$;

-- Bytes per feature in one pool: files in use, recoverable deleted files (they count until purged, as in
-- private.storage_usage) and how many files are in use. Pending uploads are left out.
create function private.storage_usage_by_feature(p_pool_id uuid)
returns table (feature text, used_bytes bigint, deleted_bytes bigint, file_count integer)
  language sql stable security definer set search_path = '' as $$
  select private.storage_feature(f.purpose),
    coalesce(pg_catalog.sum(f.size_bytes) filter (where f.status = 'ready'), 0)::bigint,
    coalesce(pg_catalog.sum(f.size_bytes) filter (where f.status = 'deleted'), 0)::bigint,
    (pg_catalog.count(*) filter (where f.status = 'ready'))::integer
  from private.stored_files f
  where f.pool_id = p_pool_id and f.status in ('ready', 'deleted')
  group by 1;
  $$;

-- The caller's personal storage per feature (empty without a pool).
create function public.my_storage_by_feature()
returns table (feature text, used_bytes bigint, deleted_bytes bigint, file_count integer)
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
  begin
    return query select u.* from private.storage_pools p
      cross join lateral private.storage_usage_by_feature(p.id) u
      where p.owner_user_id = v_user_id;
  end
  $$;

-- A Home's storage per feature, for its storage managers only (42501 for anyone else, whether or not the
-- Home exists), like public.home_storage_usage. For a manager without pet medical view the "pets" file
-- count is null: pet photos are visible to every member, so a count would reveal how many medical files
-- there are. Only the combined size is given.
create function public.home_storage_by_feature(p_home_id uuid)
returns table (feature text, used_bytes bigint, deleted_bytes bigint, file_count integer)
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
  begin
    if p_home_id is null or not private.can_view_home_storage(p_home_id, v_user_id) then
      raise exception 'not permitted' using errcode = '42501';
    end if;
    return query select u.feature, u.used_bytes, u.deleted_bytes,
        case when u.feature = 'pets' and not private.pet_medical_can_view(p_home_id, v_user_id)
          then null else u.file_count end
      from private.storage_pools p
      cross join lateral private.storage_usage_by_feature(p.id) u
      where p.owner_home_id = p_home_id;
  end
  $$;

revoke all on function private.storage_feature(text) from public, anon, authenticated;
revoke all on function private.storage_usage_by_feature(uuid) from public, anon, authenticated;
revoke all on function public.my_storage_by_feature() from public, anon;
revoke all on function public.home_storage_by_feature(uuid) from public, anon;
grant execute on function public.my_storage_by_feature() to authenticated;
grant execute on function public.home_storage_by_feature(uuid) to authenticated;

-- 3. Members "last active" ------------------------------------------------------------------------------------

-- One row per membership: the last day (in the Home's timezone) its adult member opened a page of the Home.
-- Tied to the membership, so leaving, removal and account deletion remove it, and a member who rejoins
-- starts without one.
create table private.home_member_activity (
  membership_id uuid primary key references private.home_memberships_all (id) on delete cascade,
  last_active_on date not null
);

alter table private.home_member_activity enable row level security;

comment on table private.home_member_activity is
  'U19: the last day an adult member opened a page of the Home. Read only as a coarse bucket by member managers. Not exposed through the API.';

-- Records that the caller opened a page of this Home today. Quietly does nothing for a non-member (also a
-- Household Display), a child or a deactivated account, so the answer says nothing about the Home. At most
-- one write per member per day.
create function public.record_home_visit(p_home_id uuid) returns void
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v_user_id uuid := auth.uid();
    v_membership_id uuid;
    v_today date;
  begin
    if v_user_id is null or p_home_id is null then
      return;
    end if;
    select m.id into v_membership_id from public.home_memberships m
      where m.home_id = p_home_id and m.user_id = v_user_id;
    if v_membership_id is null or private.is_child(v_user_id) or private.is_deactivated(v_user_id) then
      return;
    end if;
    v_today := (pg_catalog.now() at time zone coalesce(
      (select h.timezone from public.homes h where h.id = p_home_id), 'UTC'))::date;
    insert into private.home_member_activity as a (membership_id, last_active_on)
      values (v_membership_id, v_today)
      on conflict (membership_id) do update set last_active_on = excluded.last_active_on
        where a.last_active_on < excluded.last_active_on;
  end
  $$;

-- The other adult members' last activity in a Home as a bucket: 'today', 'week' (the last 7 days),
-- 'month' (the last 30 days) or 'earlier'. Only for the Home's member managers (the Owner, and
-- Administrators granted removeMembers), and only about members they may remove (an Administrator sees
-- Members, never the Owner or other Administrators); any other member gets no rows. 42501 for a non-member. Members
-- without a record (never seen since U19), children, deactivated accounts and the caller are left out.
create function public.home_member_last_active(p_home_id uuid)
returns table (membership_id uuid, last_active text)
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_confirmed_caller();
    v_today date;
    v_role text;
  begin
    if p_home_id is null or not exists (select 1 from public.home_memberships m
        where m.home_id = p_home_id and m.user_id = v_user_id) then
      raise exception 'not a member of this Home' using errcode = '42501';
    end if;
    if not private.has_home_capability(p_home_id, v_user_id, 'removeMembers') then
      return;
    end if;
    select m.role into v_role from public.home_memberships m
      where m.home_id = p_home_id and m.user_id = v_user_id;
    v_today := (pg_catalog.now() at time zone coalesce(
      (select h.timezone from public.homes h where h.id = p_home_id), 'UTC'))::date;
    return query
      select m.id,
        case when a.last_active_on >= v_today then 'today'
             when a.last_active_on > v_today - 7 then 'week'
             when a.last_active_on > v_today - 30 then 'month'
             else 'earlier' end
      from public.home_memberships m
      join private.home_member_activity a on a.membership_id = m.id
      where m.home_id = p_home_id and m.user_id <> v_user_id
        -- Only members the caller may remove: the Owner any, an Administrator only Members.
        and (v_role = 'owner' or m.role = 'member')
        and not private.is_child(m.user_id) and not private.is_deactivated(m.user_id);
  end
  $$;

comment on function public.home_member_last_active(uuid) is
  'U19: other adult members'' last activity in the Home as a coarse bucket, for the Owner and Administrators granted removeMembers only.';

revoke all on function public.record_home_visit(uuid) from public, anon;
revoke all on function public.home_member_last_active(uuid) from public, anon;
grant execute on function public.record_home_visit(uuid) to authenticated;
grant execute on function public.home_member_last_active(uuid) to authenticated;
