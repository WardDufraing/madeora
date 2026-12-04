-- U19: data for the pets cards, storage per feature and members "last active"
-- (supabase/migrations/*_data_backed_cards.sql). Alice owns Home A, where Bob is an Administrator (no
-- capabilities) and Carol a Member; Bob owns Home B. Covers: pet card facts for members only, with
-- medical care concealed and the last vet visit for medical view only; storage per feature for the
-- pool's managers only, with pet medical files folded into "pets"; last-active recording only for adult
-- members of the Home, read only by member managers as a coarse bucket, never for children, deactivated
-- accounts or the caller; nothing reachable as a table; forged and foreign ids.

create temporary table ids (name text primary key, id uuid not null) on commit drop;
grant all on ids to authenticated, service_role;

select tests.act_as('alice');
insert into ids select 'home-a', public.create_home('Thuis', 'Europe/Brussels', gen_random_uuid());
select tests.act_as('bob');
insert into ids select 'home-b', public.create_home('Kot', 'Europe/Brussels', gen_random_uuid());
select tests.act_as_owner();
insert into public.home_memberships (home_id, user_id, role) values
  ((select id from ids where name = 'home-a'), tests.user_id('bob'), 'administrator'),
  ((select id from ids where name = 'home-a'), tests.user_id('carol'), 'member');
insert into ids select 'm-bob-a', id from public.home_memberships
  where home_id = (select id from ids where name = 'home-a') and user_id = tests.user_id('bob');
insert into ids select 'm-carol-a', id from public.home_memberships
  where home_id = (select id from ids where name = 'home-a') and user_id = tests.user_id('carol');
insert into ids select n, gen_random_uuid() from unnest(array[
  'p-rex', 'p-mia', 'p-b', 'c-feed', 'c-med', 'e-old', 'e-vet', 'e-vacc', 'e-future', 'e-gone'
]) as n;

create function tests.i(p_name text) returns uuid
  language sql stable security definer as $$ select id from ids where name = p_name; $$;
create function tests.d(p_days integer) returns date
  language sql stable as $$ select (now() at time zone 'Europe/Brussels')::date + p_days; $$;
create function tests.facts(p_home text) returns jsonb
  language plpgsql as $$ begin return public.list_pet_card_facts(tests.i(p_home)); end $$;
create function tests.pet_facts(p_pet text) returns jsonb
  language plpgsql as $$
  begin
    return (select x from jsonb_array_elements(public.list_pet_card_facts(tests.i('home-a')) -> 'pets') x
      where x ->> 'petId' = tests.i(p_pet)::text);
  end $$;
-- A stored file in a pool, as finalize would leave it.
create function tests.file(p_pool uuid, p_purpose text, p_size bigint, p_status text default 'ready')
returns void
  language plpgsql security definer as $$
  begin
    insert into private.stored_files (pool_id, purpose, request_id, upload_key, object_key, declared_type,
      declared_size, content_type, size_bytes, sha256, status, expires_at, finalized_at, deleted_at, purge_after)
    values (p_pool, p_purpose, gen_random_uuid(),
      'h/' || encode(extensions.digest(gen_random_uuid()::text, 'sha256'), 'hex'),
      'h/' || encode(extensions.digest(gen_random_uuid()::text, 'sha256'), 'hex'),
      'image/webp', p_size, 'image/webp', p_size, repeat('a', 64), p_status, now() + interval '1 hour', now(),
      case when p_status = 'deleted' then now() end,
      case when p_status = 'deleted' then now() + interval '30 days' end);
  end $$;
create function tests.features(p_home text) returns jsonb
  language plpgsql as $$
  begin
    return (select jsonb_object_agg(f.feature, jsonb_build_array(f.used_bytes, f.deleted_bytes, f.file_count))
      from public.home_storage_by_feature(tests.i(p_home)) f);
  end $$;
create function tests.set_last_active(p_member text, p_days integer) returns void
  language sql security definer as $$
  update private.home_member_activity set last_active_on = tests.d(p_days) where membership_id = tests.i(p_member); $$;
create function tests.last_active(p_member text) returns text
  language plpgsql as $$
  begin
    return (select l.last_active from public.home_member_last_active(tests.i('home-a')) l
      where l.membership_id = tests.i(p_member));
  end $$;
create function tests.activity_rows() returns bigint
  language sql stable security definer as $$ select count(*) from private.home_member_activity; $$;
grant execute on function tests.i(text), tests.d(integer), tests.facts(text), tests.pet_facts(text),
  tests.features(text), tests.last_active(text), tests.activity_rows(), tests.set_last_active(text, integer)
  to authenticated, service_role;

-- Nothing reachable as a table or helper -----------------------------------------------------------------

select tests.act_as('alice');
select tests.assert_denied('select * from private.home_member_activity', 'The API cannot read last activity');
select tests.assert_denied($$select private.storage_feature('avatar')$$, 'Nor the storage helpers');
select tests.assert_denied($$select * from private.storage_usage_by_feature(gen_random_uuid())$$,
  'Nor a pool''s figures by id');
select tests.act_as_anon();
select tests.assert_denied($$select public.list_pet_card_facts(gen_random_uuid())$$, 'Signed out: no pet facts');
select tests.assert_denied($$select * from public.my_storage_by_feature()$$, 'Nor storage');
select tests.assert_denied($$select public.record_home_visit(gen_random_uuid())$$, 'Nor recording a visit');
select tests.assert_denied($$select * from public.home_member_last_active(gen_random_uuid())$$,
  'Nor last activity');

-- 1. Pet card facts ------------------------------------------------------------------------------------------

select tests.act_as('alice');
select public.create_pet(tests.i('p-rex'), tests.i('home-a'), 'Rex');
select public.create_pet(tests.i('p-mia'), tests.i('home-a'), 'Mia');
select tests.assert_true(
  (select public.create_pet_care(tests.i('c-feed'), tests.i('p-rex'), '{"title": "Breakfast", "category": "feeding"}',
    jsonb_build_object('frequency', 'once', 'startsOn', tests.d(2))) ->> 'outcome') = 'created',
  'Setup: feeding in two days');
select tests.assert_true(
  (select public.create_pet_care(tests.i('c-med'), tests.i('p-rex'), '{"title": "Thyroxine 0.2 mg", "category": "medication"}',
    jsonb_build_object('frequency', 'once', 'startsOn', tests.d(1))) ->> 'outcome') = 'created',
  'Setup: medication tomorrow');
select public.create_pet_medical_entry(tests.i('e-old'), tests.i('p-rex'),
  jsonb_build_object('type', 'vet_visit', 'date', tests.d(-90)));
select public.create_pet_medical_entry(tests.i('e-vet'), tests.i('p-rex'),
  jsonb_build_object('type', 'vet_visit', 'date', tests.d(-10)));
select public.create_pet_medical_entry(tests.i('e-vacc'), tests.i('p-rex'),
  jsonb_build_object('type', 'vaccination', 'date', tests.d(-2)));
select public.create_pet_medical_entry(tests.i('e-future'), tests.i('p-rex'),
  jsonb_build_object('type', 'vet_visit', 'date', tests.d(5)));
select public.create_pet_medical_entry(tests.i('e-gone'), tests.i('p-rex'),
  jsonb_build_object('type', 'vet_visit', 'date', tests.d(-1)));
select public.delete_pet_medical_entry(tests.i('e-gone'),
  (select public.get_pet_medical_entry(tests.i('e-gone')) ->> 'revision')::integer);

select tests.assert_true(jsonb_array_length(tests.facts('home-a') -> 'pets') = 2
  and (tests.facts('home-a') -> 'pets' -> 0 ->> 'petId') = tests.i('p-mia')::text,
  'Every pet of the Home, by name');
select tests.assert_true(tests.pet_facts('p-mia') -> 'next' = 'null'::jsonb
  and tests.pet_facts('p-mia') -> 'lastVetVisit' = 'null'::jsonb, 'A pet without care or visits has neither');
select tests.assert_true(tests.pet_facts('p-rex') -> 'next' -> 'activity' ->> 'title' = 'Thyroxine 0.2 mg'
  and tests.pet_facts('p-rex') -> 'next' ->> 'activityId' = tests.i('c-med')::text,
  'The Owner (medical manage) sees the next care in full');
select tests.assert_true(tests.pet_facts('p-rex') ->> 'lastVetVisit' = tests.d(-10)::text,
  'And the last vet visit: not a vaccination, a deleted or a future visit');

select tests.act_as('carol');
select tests.assert_true((tests.pet_facts('p-rex') -> 'next' -> 'activity' ->> 'concealed')::boolean
  and tests.pet_facts('p-rex') -> 'next' -> 'activity' -> 'title' = 'null'::jsonb
  and tests.pet_facts('p-rex') -> 'next' -> 'activity' ->> 'category' = 'medication',
  'A member without medical view sees the next care as its category only');
select tests.assert_true(position('Thyroxine' in tests.facts('home-a')::text) = 0, 'Nowhere in the answer');
select tests.assert_true(tests.pet_facts('p-rex') -> 'lastVetVisit' = 'null'::jsonb
  and position(tests.d(-10)::text in tests.facts('home-a')::text) = 0,
  'Nor the last vet visit');
select tests.act_as('alice');
select public.set_pet_medical_access(tests.i('home-a'), tests.i('m-carol-a'), 'view');
select tests.act_as('carol');
select tests.assert_true(tests.pet_facts('p-rex') ->> 'lastVetVisit' = tests.d(-10)::text
  and tests.pet_facts('p-rex') -> 'next' -> 'activity' ->> 'title' = 'Thyroxine 0.2 mg',
  'Medical view shows both at once');
select tests.act_as('alice');
select public.set_pet_medical_access(tests.i('home-a'), tests.i('m-carol-a'), 'none');
select tests.act_as('carol');
select tests.assert_true(tests.pet_facts('p-rex') -> 'lastVetVisit' = 'null'::jsonb, 'And revoking hides it again');

-- Completing the medication makes the feeding next.
select tests.act_as('alice');
select public.complete_pet_care_occurrence(
  (select (x -> 'next' ->> 'id')::uuid from jsonb_array_elements(tests.facts('home-a') -> 'pets') x
    where x ->> 'petId' = tests.i('p-rex')::text),
  (select (x -> 'next' ->> 'revision')::integer from jsonb_array_elements(tests.facts('home-a') -> 'pets') x
    where x ->> 'petId' = tests.i('p-rex')::text));
select tests.assert_true(tests.pet_facts('p-rex') -> 'next' ->> 'activityId' = tests.i('c-feed')::text,
  'Done care is no longer next');

-- Isolation: another Home's member, a forged Home id.
select tests.act_as('bob');
select public.create_pet(tests.i('p-b'), tests.i('home-b'), 'Kat');
select tests.act_as('carol');
select tests.assert_denied($$select tests.facts('home-b')$$, 'Not for a Home the caller is not in', '42501');
select tests.assert_denied($$select public.list_pet_card_facts(gen_random_uuid())$$,
  'Nor for a Home that does not exist (the same answer)', '42501');
select tests.assert_true(position(tests.i('p-b')::text in tests.facts('home-a')::text) = 0,
  'Another Home''s pets never appear');

-- 2. Storage per feature -------------------------------------------------------------------------------------

select tests.act_as_owner();
insert into private.storage_pools (owner_home_id) values (tests.i('home-a'));
insert into ids select 'pool-a', id from private.storage_pools where owner_home_id = tests.i('home-a');
insert into private.storage_pools (owner_user_id) values (tests.user_id('carol'))
  on conflict (owner_user_id) do nothing;
insert into ids select 'pool-carol', id from private.storage_pools where owner_user_id = tests.user_id('carol');
select tests.file(tests.i('pool-a'), 'photo', 1000);
select tests.file(tests.i('pool-a'), 'photo', 500);
select tests.file(tests.i('pool-a'), 'photo', 300, 'deleted');
select tests.file(tests.i('pool-a'), 'pet_photo', 200);
select tests.file(tests.i('pool-a'), 'pet_medical_attachment', 70);
select tests.file(tests.i('pool-a'), 'recipe_cover', 40, 'pending');
select tests.file(tests.i('pool-a'), 'task_attachment', 9, 'purged');
select tests.file(tests.i('pool-carol'), 'avatar', 25);

select tests.act_as('alice');
select tests.assert_true(tests.features('home-a') -> 'photos' = '[1500, 300, 2]'::jsonb,
  'Photos: bytes in use, recoverable deleted bytes and files in use');
select tests.assert_true(tests.features('home-a') -> 'pets' = '[270, 0, 2]'::jsonb,
  'Pet photos and pet medical files are one feature');
select tests.assert_true(not (tests.features('home-a') ?| array['pet_medical_attachment', 'pet_photo', 'recipes', 'tasks']),
  'No medical feature name, and pending or purged files do not count');
select tests.assert_true(
  (select sum(f.used_bytes + f.deleted_bytes) from public.home_storage_by_feature(tests.i('home-a')) f)
    = (select used_bytes + deleted_bytes from public.home_storage_usage(tests.i('home-a'))),
  'The features add up to the pool''s counted bytes');
select tests.act_as('bob');
select tests.assert_row_count($$select * from public.home_storage_by_feature(tests.i('home-b'))$$, 0,
  'A Home without files: nothing');

select tests.act_as('carol');
select tests.assert_denied($$select * from public.home_storage_by_feature(tests.i('home-a'))$$,
  'A member does not see the Home''s figures', '42501');
select tests.assert_true((select jsonb_agg(jsonb_build_array(f.feature, f.used_bytes, f.file_count))
  from public.my_storage_by_feature() f) = '[["avatars", 25, 1]]'::jsonb, 'Her own pool only');
select tests.act_as('bob');
select tests.assert_denied($$select * from public.home_storage_by_feature(tests.i('home-a'))$$,
  'Nor an Administrator without manageHomeSettings', '42501');
select tests.assert_row_count('select * from public.my_storage_by_feature()', 0,
  'Nobody else''s personal pool');
select tests.act_as('alice');
select public.set_administrator_capabilities(tests.i('home-a'), tests.i('m-bob-a'), array['manageHomeSettings']);
select tests.act_as('bob');
select tests.assert_true(tests.features('home-a') -> 'photos' = '[1500, 300, 2]'::jsonb,
  'An Administrator granted manageHomeSettings sees them');
select tests.assert_true(tests.features('home-a') -> 'pets' = '[270, 0, null]'::jsonb,
  'Without medical view: the pets size but no file count, which would reveal medical files');
select tests.act_as('alice');
select public.set_pet_medical_access(tests.i('home-a'), tests.i('m-bob-a'), 'view');
select tests.act_as('bob');
select tests.assert_true(tests.features('home-a') -> 'pets' = '[270, 0, 2]'::jsonb,
  'With medical view the count is given');
select tests.act_as('alice');
select public.set_pet_medical_access(tests.i('home-a'), tests.i('m-bob-a'), 'none');
select tests.act_as('carol');
select tests.assert_denied($$select * from public.home_storage_by_feature(tests.i('home-b'))$$,
  'Not for another Home', '42501');
select tests.assert_denied($$select * from public.home_storage_by_feature(gen_random_uuid())$$,
  'Nor a forged one (the same answer)', '42501');

-- 3. Last active -------------------------------------------------------------------------------------------------

select tests.act_as('alice');
select public.set_administrator_capabilities(tests.i('home-a'), tests.i('m-bob-a'), array[]::text[]);
select tests.assert_row_count($$select * from public.home_member_last_active(tests.i('home-a'))$$, 0,
  'Nobody has been seen yet');

select tests.act_as('carol');
select public.record_home_visit(tests.i('home-a'));
select public.record_home_visit(tests.i('home-a'));
select tests.assert_true(tests.activity_rows() = 1, 'One row per member, recorded once a day');
select public.record_home_visit(tests.i('home-b'));
select public.record_home_visit(gen_random_uuid());
select public.record_home_visit(null);
select tests.assert_true(tests.activity_rows() = 1, 'Nothing for a Home she is not in, a forged id or none');

select tests.act_as('alice');
select tests.assert_true(tests.last_active('m-carol-a') = 'today', 'The Owner sees Carol was here today');
select tests.assert_true(
  (select count(*) from public.home_member_last_active(tests.i('home-a'))) = 1,
  'Only members with a record; never a date, only the bucket');
select tests.act_as_owner();
select tests.assert_true(
  (select array_agg(attname::text order by attnum) from pg_attribute
    where attrelid = 'private.home_member_activity'::regclass and attnum > 0 and not attisdropped)
    = array['membership_id', 'last_active_on'],
  'Only a day is kept, no time or device');
select tests.act_as('alice');
select public.record_home_visit(tests.i('home-a'));
select tests.assert_true(tests.activity_rows() = 2
  and (select count(*) from public.home_member_last_active(tests.i('home-a'))) = 1,
  'The caller is recorded but never listed to herself');

select tests.set_last_active('m-carol-a', -3);
select tests.assert_true(tests.last_active('m-carol-a') = 'week', 'Three days ago: this week');
select tests.set_last_active('m-carol-a', -6);
select tests.assert_true(tests.last_active('m-carol-a') = 'week', 'Six days ago: still this week');
select tests.set_last_active('m-carol-a', -7);
select tests.assert_true(tests.last_active('m-carol-a') = 'month', 'Seven days ago: this month');
select tests.set_last_active('m-carol-a', -29);
select tests.assert_true(tests.last_active('m-carol-a') = 'month', 'Twenty-nine days ago: this month');
select tests.set_last_active('m-carol-a', -400);
select tests.assert_true(tests.last_active('m-carol-a') = 'earlier', 'Long ago: only "earlier", never how long');
select tests.act_as('carol');
select public.record_home_visit(tests.i('home-a'));
select tests.act_as('alice');
select tests.assert_true(tests.last_active('m-carol-a') = 'today', 'A new visit moves it forward');
select tests.set_last_active('m-carol-a', 3);
select tests.act_as('carol');
select public.record_home_visit(tests.i('home-a'));
select tests.act_as_owner();
select tests.assert_true((select last_active_on from private.home_member_activity
  where membership_id = tests.i('m-carol-a')) = tests.d(3), 'A visit never moves it back');
select tests.set_last_active('m-carol-a', 0);

-- Who sees it: member managers only.
select tests.act_as('carol');
select tests.assert_row_count($$select * from public.home_member_last_active(tests.i('home-a'))$$, 0,
  'A Member sees nobody''s last activity');
select tests.act_as('bob');
select public.record_home_visit(tests.i('home-a'));
select tests.assert_row_count($$select * from public.home_member_last_active(tests.i('home-a'))$$, 0,
  'Nor an Administrator without removeMembers');
select tests.act_as('alice');
select public.set_administrator_capabilities(tests.i('home-a'), tests.i('m-bob-a'), array['removeMembers']);
select tests.act_as('bob');
select tests.assert_true(tests.last_active('m-carol-a') = 'today', 'An Administrator granted removeMembers does');
select tests.assert_true(
  (select array_agg(l.membership_id) from public.home_member_last_active(tests.i('home-a')) l)
    = array[tests.i('m-carol-a')],
  'Only Members he may remove: not the Owner (recorded too), never himself');
select tests.act_as('alice');
select tests.assert_true(tests.last_active('m-bob-a') = 'today', 'The Owner sees Administrators too');
select tests.act_as('alice');
select public.set_administrator_capabilities(tests.i('home-a'), tests.i('m-bob-a'), array[]::text[]);
select tests.act_as('bob');
select tests.assert_row_count($$select * from public.home_member_last_active(tests.i('home-a'))$$, 0,
  'Revoking the right hides it on the next read');
select tests.act_as('carol');
select tests.assert_denied($$select * from public.home_member_last_active(tests.i('home-b'))$$,
  'A Home she is not in', '42501');
select tests.assert_denied($$select * from public.home_member_last_active(gen_random_uuid())$$,
  'Or a forged one (the same answer)', '42501');

-- Children and deactivated accounts are never recorded nor shown.
select tests.act_as_owner();
insert into public.child_profiles (user_id, creation_request_id) values (tests.user_id('carol'), gen_random_uuid());
select tests.act_as('alice');
select tests.assert_true(tests.last_active('m-carol-a') is null, 'A child''s last activity is never shown');
select tests.act_as_owner();
delete from private.home_member_activity where membership_id = tests.i('m-carol-a');
select tests.act_as('carol');
select public.record_home_visit(tests.i('home-a'));
select tests.act_as_owner();
select tests.assert_true(not exists (select 1 from private.home_member_activity
  where membership_id = tests.i('m-carol-a')), 'Nor recorded');
delete from public.child_profiles where user_id = tests.user_id('carol');
select tests.act_as('carol');
select public.record_home_visit(tests.i('home-a'));
select tests.act_as_owner();
insert into private.account_deactivations (user_id) values (tests.user_id('carol'));
select tests.act_as('alice');
select tests.assert_true(tests.last_active('m-carol-a') is null,
  'A deactivated account shows its own status, not a last activity');
select tests.act_as_owner();
delete from private.account_deactivations where user_id = tests.user_id('carol');

-- Leaving removes the record; rejoining starts without one.
select tests.act_as_owner();
delete from public.home_memberships where id = tests.i('m-carol-a');
select tests.assert_true(not exists (select 1 from private.home_member_activity
  where membership_id = tests.i('m-carol-a')), 'A membership that ends takes its record with it');
