-- S52: Spotify connections (supabase/migrations/*_spotify.sql).
-- Covers: nothing reachable as a table; each person reads, changes and disconnects only their own
-- connection; the sealed token is returned only to its owner and only while connected; reconnect and
-- replace; the token refresh guard (an older token never overwrites a newer one) and authorization
-- expiry; children and signed-out callers refused; malformed input refused.

create function tests.sp_token(p_seed text) returns text
  language sql immutable as $$
  select 'v1.' || rpad(p_seed, 16, 'x') || '.' || rpad(p_seed, 40, 'c') || '.' || rpad(p_seed, 22, 't'); $$;
create function tests.sp_count() returns bigint
  language sql stable security definer as $$ select count(*) from private.spotify_connections; $$;
grant execute on function tests.sp_token(text) to anon, authenticated;

-- No table access for API roles.
select tests.act_as('alice');
select tests.assert_denied($$select count(*) from private.spotify_connections$$,
  'People cannot read the connections table');
select tests.act_as_anon();
select tests.assert_denied($$select public.get_spotify_connection()$$, 'Signed-out callers are refused');
select tests.assert_denied($$select public.get_spotify_token()$$, 'Signed-out callers get no token');

-- Connect.
select tests.act_as('alice');
select tests.assert_true(public.get_spotify_connection() is null, 'Alice has no connection yet');
select tests.assert_true(public.get_spotify_token() is null, 'and no token');
select tests.assert_denied($$select public.save_spotify_connection('Alice', 'plain-token', array['user-read-playback-state'])$$,
  'A token that is not sealed is refused', '22023');
select tests.assert_denied($$select public.save_spotify_connection(E'Al\nice', tests.sp_token('a'), array['user-read-playback-state'])$$,
  'A multi-line account name is refused', '22023');
select tests.assert_denied($$select public.save_spotify_connection('Alice', tests.sp_token('a'), array['BAD SCOPE'])$$,
  'A malformed scope is refused', '22023');
select tests.assert_true(
  public.save_spotify_connection('Alice', tests.sp_token('a'), array['user-read-playback-state']) = 'connected',
  'Alice connects');
select tests.assert_true((public.get_spotify_connection() ->> 'status') = 'connected'
  and (public.get_spotify_connection() ->> 'account') = 'Alice'
  and not (public.get_spotify_connection() ? 'token'), 'She sees her connection, without the token');
select tests.assert_true(public.get_spotify_token() = tests.sp_token('a'), 'and her server gets her sealed token');

-- Someone else.
select tests.act_as('bob');
select tests.assert_true(public.get_spotify_connection() is null, 'Bob does not see Alice''s connection');
select tests.assert_true(public.get_spotify_token() is null, 'nor get her token');
select tests.assert_true(not public.update_spotify_token(tests.sp_token('a'), tests.sp_token('z'), false),
  'nor change her token, even knowing it');
select tests.assert_true(not public.disconnect_spotify(), 'nor disconnect her');
select tests.act_as('alice');
select tests.assert_true(public.get_spotify_token() = tests.sp_token('a'), 'Alice''s token is unchanged');

-- Refresh guard.
select tests.assert_true(public.update_spotify_token(tests.sp_token('a'), tests.sp_token('b'), false),
  'A rotated refresh token replaces the one it came from');
select tests.assert_true(not public.update_spotify_token(tests.sp_token('a'), tests.sp_token('c'), false),
  'A refresh that started from the older token cannot overwrite the newer one');
select tests.assert_true(public.get_spotify_token() = tests.sp_token('b'), 'The newer token stays');
select tests.assert_denied($$select public.update_spotify_token(tests.sp_token('b'), null, false)$$,
  'No token without expiry is refused', '22023');
select tests.assert_denied($$select public.update_spotify_token(tests.sp_token('b'), 'plain', false)$$,
  'An unsealed new token is refused', '22023');

-- Expiry and reconnect.
select tests.assert_true(not public.update_spotify_token(tests.sp_token('a'), null, true),
  'An old token cannot mark the connection expired');
select tests.assert_true(public.update_spotify_token(tests.sp_token('b'), null, true),
  'A refused refresh marks the connection expired');
select tests.assert_true((public.get_spotify_connection() ->> 'status') = 'authorization_expired'
  and public.get_spotify_token() is null, 'An expired connection gives no token');
select tests.assert_true(
  public.save_spotify_connection('Alice', tests.sp_token('d'), array['user-read-playback-state']) = 'reconnected',
  'Connecting the same account again is a reconnect');
select tests.assert_true((public.get_spotify_connection() ->> 'status') = 'connected', 'and it is connected again');
select tests.assert_true(
  public.save_spotify_connection('Alice 2', tests.sp_token('e'), array['user-read-playback-state']) = 'replaced',
  'Another account replaces the connection');
select tests.act_as_owner();
select tests.assert_true(tests.sp_count() = 1, 'One connection per person');

-- Children cannot connect.
insert into public.child_profiles (user_id, created_by, creation_request_id)
  values (tests.user_id('carol'), tests.user_id('alice'), gen_random_uuid());
select tests.act_as('carol');
select tests.assert_denied($$select public.save_spotify_connection('Carol', tests.sp_token('f'), array['user-read-playback-state'])$$,
  'A child account cannot connect Spotify');
select tests.assert_denied($$select public.get_spotify_connection()$$, 'nor read a connection');
select tests.act_as_owner();
delete from public.child_profiles where user_id = tests.user_id('carol');

-- Household Displays cannot connect (a display account as pairing leaves it: app metadata kind 'display').
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', '5b0c0000-0000-4000-8000-0000000000d1',
          'authenticated', 'authenticated',
          private.display_alias_email('5b0c0000-0000-4000-8000-0000000000d1'), '', now(),
          '{"provider": "madeora_display", "providers": [], "madeora_kind": "display"}', '{}', now(), now());
select tests.act_as_user('5b0c0000-0000-4000-8000-0000000000d1');
select tests.assert_denied($$select public.save_spotify_connection('Wall', tests.sp_token('g'), array['user-read-playback-state'])$$,
  'A Household Display cannot connect Spotify');
select tests.assert_denied($$select public.get_spotify_token()$$, 'nor read a token');
select tests.act_as_owner();

-- Disconnect.
select tests.act_as('alice');
select tests.assert_true(public.disconnect_spotify(), 'Alice disconnects');
select tests.assert_true(public.get_spotify_connection() is null and public.get_spotify_token() is null,
  'and nothing is left');
select tests.assert_true(not public.disconnect_spotify(), 'Disconnecting again changes nothing');
select tests.act_as_owner();
select tests.assert_true(tests.sp_count() = 0, 'The row is gone');
