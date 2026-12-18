-- Goal ring check once per day (supabase/migrations/*_goal_ring_check.sql). The check on the ring
-- widgets adds exactly 1 with source 'ring'; a second active ring check by the same person on the
-- goal's current day is refused ('already_checked'); reversing it frees the day; another person, the
-- app and widget sources, and a check of yesterday are not affected; the answer never leaks a goal the
-- caller cannot see.

create temporary table ids (name text primary key, id uuid not null) on commit drop;
grant all on ids to authenticated, service_role;

select tests.act_as('alice');
insert into ids select 'home-a', public.create_home('Thuis', 'Europe/Brussels', gen_random_uuid());
select tests.act_as('bob');
insert into ids select 'home-b', public.create_home('Kot', 'Europe/Brussels', gen_random_uuid());
select tests.act_as_owner();
insert into public.home_memberships (home_id, user_id, role) values
  ((select id from ids where name = 'home-a'), tests.user_id('carol'), 'member');
insert into ids select n, gen_random_uuid() from unnest(array['g-ring', 'g-b', 'g-kiri']) as n;
insert into ids select 'e' || g, gen_random_uuid() from generate_series(1, 20) g;

create function tests.i(p_name text) returns uuid
  language sql stable security definer as $$ select id from ids where name = p_name; $$;
create function tests.ring(p_id text, p_goal text, p_qty numeric default 1) returns jsonb
  language sql as $$ select public.add_goal_entry(tests.i(p_id), tests.i(p_goal), 'add', p_qty, null, 'ring', null); $$;
create function tests.source_of(p_id text) returns text
  language sql security definer as $$ select source from private.goal_entries where id = tests.i(p_id); $$;
create function tests.total(p_name text) returns numeric
  language plpgsql as $$ begin return (public.get_goal(tests.i(p_name)) ->> 'total')::numeric; end $$;
grant execute on function tests.i(text), tests.ring(text, text, numeric), tests.source_of(text), tests.total(text)
  to authenticated, service_role;

select tests.act_as('alice');
select tests.assert_true(
  (select outcome from public.create_goal(tests.i('g-ring'), tests.i('home-a'), 'measurable', 'Run', null, 100, 'days', 'custom',
    null, null, null, null)) = 'created', 'Alice creates a measurable goal');
select tests.act_as('bob');
select tests.assert_true(
  (select outcome from public.create_goal(tests.i('g-b'), tests.i('home-b'), 'measurable', 'Other', null, 10, 'days', 'custom',
    null, null, null, null)) = 'created', 'Bob creates a goal in his own Home');

-- The first ring check of the day adds 1 and is stored as a ring check.
select tests.act_as('alice');
select tests.assert_true((tests.ring('e1', 'g-ring') ->> 'outcome') = 'added', 'The first ring check adds');
select tests.assert_true(tests.source_of('e1') = 'ring', 'It is stored with the ring source');
select tests.assert_true(tests.total('g-ring') = 1, 'The total is 1');

-- A retry of the same id is the same entry; a second check with a new id the same day is refused.
select tests.assert_true((tests.ring('e1', 'g-ring') ->> 'outcome') = 'exists', 'A retry answers exists');
select tests.assert_true((tests.ring('e2', 'g-ring') ->> 'outcome') = 'already_checked',
  'A second ring check the same day is refused');
select tests.assert_true(tests.total('g-ring') = 1, 'The refused check added nothing');
select tests.assert_true(tests.source_of('e2') is null, 'No entry was recorded for it');

-- App and widget entries of 1 are not ring checks and still add.
select tests.assert_true(
  (public.add_goal_entry(tests.i('e3'), tests.i('g-ring'), 'add', 1, null, 'widget', null) ->> 'outcome') = 'added',
  'A widget entry of 1 is not a ring check');
select tests.assert_true(
  (public.add_goal_entry(tests.i('e4'), tests.i('g-ring'), 'add', 1, null, 'app', null) ->> 'outcome') = 'added',
  'An app entry of 1 is not a ring check');
select tests.assert_true(tests.source_of('e3') = 'widget' and tests.source_of('e4') = 'app',
  'Their sources are kept');

-- Another person has a check of their own.
select tests.act_as('carol');
select tests.assert_true((tests.ring('e5', 'g-ring') ->> 'outcome') = 'added', 'Another member checks the same day');

-- Taking the check back frees the day.
select tests.act_as('alice');
select tests.assert_true((public.update_goal_entry(tests.i('e1'), 'reverse') ->> 'outcome') = 'reversed',
  'Alice takes her check back');
select tests.assert_true((tests.ring('e6', 'g-ring') ->> 'outcome') = 'added', 'She can check again');
select tests.assert_true((tests.ring('e7', 'g-ring') ->> 'outcome') = 'already_checked', 'But only once');

-- A check of an earlier day does not block today.
select tests.act_as_owner();
update private.goal_entries set recorded_at = recorded_at - interval '2 days' where id = tests.i('e6');
select tests.act_as('alice');
select tests.assert_true((tests.ring('e8', 'g-ring') ->> 'outcome') = 'added', 'Yesterday''s check does not block today');

-- The day is the goal's own day, not the UTC date: a personal goal in a zone 14 hours ahead of UTC.
select tests.assert_true(
  (select outcome from public.create_goal(tests.i('g-kiri'), null, 'measurable', 'Kiri', null, 10, 'days', 'custom',
    null, null, 'Pacific/Kiritimati', null)) = 'created', 'Alice creates a goal in a far zone');
select tests.assert_true((tests.ring('e12', 'g-kiri') ->> 'outcome') = 'added', 'A check in the far zone adds');
select tests.act_as_owner();
-- Recorded at the very start of the goal's local day: still today.
update private.goal_entries set recorded_at = (private.goal_today(g)::timestamp at time zone private.goal_zone(g))
  from private.goals g where g.id = tests.i('g-kiri') and goal_entries.id = tests.i('e12');
select tests.act_as('alice');
select tests.assert_true((tests.ring('e13', 'g-kiri') ->> 'outcome') = 'already_checked',
  'A check at the start of the local day still counts for today');
select tests.act_as_owner();
-- One second before the local day began: yesterday, so today is free again.
update private.goal_entries set recorded_at = (private.goal_today(g)::timestamp at time zone private.goal_zone(g))
  - interval '1 second'
  from private.goals g where g.id = tests.i('g-kiri') and goal_entries.id = tests.i('e12');
select tests.act_as('alice');
select tests.assert_true((tests.ring('e14', 'g-kiri') ->> 'outcome') = 'added',
  'A check one second before the local day began does not block today');

-- A ring check is exactly 1 and nothing else.
do $$
begin
  perform tests.ring('e9', 'g-ring', 2);
  raise exception 'a ring check of 2 was accepted';
exception when sqlstate '22023' then null;
end $$;
do $$
begin
  perform public.add_goal_entry(tests.i('e9'), tests.i('g-ring'), 'add', 1, 'note', 'ring', null);
  raise exception 'a ring check with a note was accepted';
exception when sqlstate '22023' then null;
end $$;
do $$
begin
  perform public.add_goal_entry(tests.i('e9'), tests.i('g-ring'), 'total', 1, null, 'ring', 5);
  raise exception 'a ring set-total was accepted';
exception when sqlstate '22023' then null;
end $$;

-- Nobody checks a goal they cannot see, and the answer says nothing about it.
select tests.act_as('carol');
select tests.assert_true((tests.ring('e10', 'g-b') ->> 'outcome') = 'not_found', 'Carol cannot check Bob''s goal');
select tests.assert_true(tests.ring('e10', 'g-b') -> 'goal' is null, 'Nothing about the goal is returned');
select tests.act_as_anon();
select tests.assert_denied($$select tests.ring('e11', 'g-ring')$$, 'Signed out, nobody checks');
