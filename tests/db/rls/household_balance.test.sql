-- Household balance widget (supabase/migrations/*_household_balance.sql). Alice owns Home A
-- (Europe/Brussels), where Bob is an Administrator, Carol a Member who is also a child, and Gus a
-- Member. Bob owns Home B; Dave belongs to no Home.
-- Covers: adults see the completed chores of each adult member of the current week; a child's
-- completions and a child as viewer are never shown; every adult appears, even with zero; nothing
-- but numbers leaves; a bad period, a non-member, another Home and a signed-out caller are refused.

create temporary table ids (name text primary key, id uuid not null) on commit drop;
grant all on ids to authenticated, service_role;

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '35000000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'gus@madeora.test', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '35000000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'dave@madeora.test', now(), now(), now());

select tests.act_as('alice');
insert into ids select 'home-a', public.create_home('Thuis', 'Europe/Brussels', gen_random_uuid());
select tests.act_as('bob');
insert into ids select 'home-b', public.create_home('Kot', 'Europe/Brussels', gen_random_uuid());
select tests.act_as_owner();
insert into public.home_memberships (home_id, user_id, role) values
  ((select id from ids where name = 'home-a'), tests.user_id('bob'), 'administrator'),
  ((select id from ids where name = 'home-a'), tests.user_id('carol'), 'member'),
  ((select id from ids where name = 'home-a'), '35000000-0000-4000-8000-000000000001', 'member');
insert into public.child_profiles (user_id, creation_request_id) values (tests.user_id('carol'), gen_random_uuid());
insert into ids select 'm-' || u || '-a', m.id from public.home_memberships m
  join auth.users x on x.id = m.user_id, unnest(array['alice', 'bob', 'carol', 'gus']) u
  where m.home_id = (select id from ids where name = 'home-a') and x.email = u || '@madeora.test';
insert into ids select n, gen_random_uuid() from unnest(array['c1', 'c2', 'c3', 'c4']) as n;

create function tests.i(p_name text) returns uuid
  language sql stable security definer as $$ select id from ids where name = p_name; $$;
create function tests.today_a() returns date
  language sql stable as $$ select (now() at time zone 'Europe/Brussels')::date; $$;
create function tests.occ(p_chore text) returns uuid
  language sql stable security definer as $$
  select id from private.chore_occurrences where chore_id = tests.i(p_chore) order by scheduled_date limit 1; $$;
-- A member's completed count in the response, -1 when the member is not listed.
create function tests.count_of(p_balance jsonb, p_member text) returns integer
  language sql stable security definer as $$
  select coalesce((select (m ->> 'completed')::integer from jsonb_array_elements(p_balance -> 'members') m
    where m ->> 'member' = tests.i(p_member)::text), -1); $$;

grant execute on function tests.i(text), tests.today_a(), tests.occ(text),
  tests.count_of(jsonb, text) to authenticated, anon, service_role;

select tests.act_as('alice');
select tests.assert_true(
  (select outcome = 'created' from public.create_chore(tests.i('c1'), tests.i('home-a'), 'Dishes',
    '{"mode": "none", "members": []}', p_due_date => tests.today_a())), 'Dishes');
select tests.assert_true(
  (select outcome = 'created' from public.create_chore(tests.i('c2'), tests.i('home-a'), 'Laundry',
    '{"mode": "none", "members": []}', p_due_date => tests.today_a())), 'Laundry');
select tests.assert_true(
  (select outcome = 'created' from public.create_chore(tests.i('c3'), tests.i('home-a'), 'Vacuum',
    '{"mode": "none", "members": []}', p_due_date => tests.today_a())), 'Vacuum');
select tests.assert_true(
  (select outcome = 'completed' from public.complete_chore_occurrence(tests.occ('c1'), tests.i('m-alice-a'))),
  'Alice does the dishes');
select tests.assert_true(
  (select outcome = 'completed' from public.complete_chore_occurrence(tests.occ('c2'), tests.i('m-alice-a'))),
  'and the laundry');
select tests.assert_true(
  (select outcome = 'completed' from public.complete_chore_occurrence(tests.occ('c3'), tests.i('m-carol-a'))),
  'Carol (a child) does the vacuuming');

-- Adults -----------------------------------------------------------------------------------------------

select tests.assert_true(
  (public.get_household_balance(tests.i('home-a')) ->> 'visible')::boolean
  and tests.count_of(public.get_household_balance(tests.i('home-a')), 'm-alice-a') = 2
  and tests.count_of(public.get_household_balance(tests.i('home-a')), 'm-bob-a') = 0
  and tests.count_of(public.get_household_balance(tests.i('home-a')), 'm-gus-a') = 0,
  'An adult sees the week: Alice 2, Bob and Gus 0 (every adult is listed)');
select tests.assert_true(
  tests.count_of(public.get_household_balance(tests.i('home-a')), 'm-carol-a') = -1,
  'A child is not listed, and their completion is not counted');
select tests.assert_true(
  (select (m ->> 'me')::boolean from jsonb_array_elements(public.get_household_balance(tests.i('home-a'), 'month') -> 'members') m
    where m ->> 'member' = tests.i('m-alice-a')::text),
  'The caller is marked, for the month too');
select tests.assert_denied($$select public.get_household_balance(tests.i('home-a'), 'all')$$,
  'Only the week and the month exist', '22023');
select tests.assert_denied($$select public.get_household_balance(tests.i('home-a'), null)$$,
  'A missing period is refused', '22023');

-- Not for children ------------------------------------------------------------------------------------

select tests.act_as('carol');
select tests.assert_denied($$select public.get_household_balance(tests.i('home-a'))$$,
  'A child (no confirmed email) gets no chart and no numbers', '42501');

-- Cross-Home ----------------------------------------------------------------------------------------------

select tests.act_as('dave');
select tests.assert_denied($$select public.get_household_balance(tests.i('home-a'))$$, 'A non-member is refused');
select tests.act_as('bob');
select tests.assert_true(
  jsonb_array_length(public.get_household_balance(tests.i('home-b')) -> 'members') = 1
  and tests.count_of(public.get_household_balance(tests.i('home-b')), 'm-alice-a') = -1,
  'Another Home lists only its own adults');

-- Opting out -----------------------------------------------------------------------------------------------

select tests.act_as_owner();
insert into private.point_preferences (home_id, user_id, participates)
  values (tests.i('home-a'), tests.user_id('gus'), false);
select tests.act_as('alice');
select tests.assert_true(
  tests.count_of(public.get_household_balance(tests.i('home-a')), 'm-gus-a') = -1,
  'An adult who opted out of comparisons is not listed');

-- Signed out ----------------------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.assert_denied($$select public.get_household_balance(tests.i('home-a'))$$, 'Nobody signed out sees it');
