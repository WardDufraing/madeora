-- S52: Spotify for the personal dashboard's Spotify widget (now playing and playback controls).
--
-- One Spotify connection per adult account, made through the app's OAuth callback. The refresh token is
-- stored encrypted by the app (AES-256-GCM, bound to the person's id, the same sealed format as Google
-- Calendar's); the database never sees it in the clear and nobody reads the table directly. Each function
-- works on the caller's own row only. Children and Household Displays cannot connect: the widget is
-- personal, and a child's or a wall display's session must never hold someone's music account.
-- The access token is never stored: the app asks Spotify for one when needed and keeps it in memory.

create table private.spotify_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Spotify's display name (or user id when it has none), shown to the person only.
  account text not null constraint spotify_connections_account_check
    check (private.calendar_single_line(account, 200)),
  -- 'v1.<iv>.<ciphertext>.<tag>' (base64url): AES-256-GCM, associated data bound to user_id.
  refresh_token text not null constraint spotify_connections_token_check
    check (char_length(refresh_token) <= 4096
      and refresh_token ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$'),
  scopes text[] not null,
  status text not null default 'connected'
    constraint spotify_connections_status_check check (status in ('connected', 'authorization_expired')),
  connected_at timestamptz not null default now(),
  status_changed_at timestamptz not null default now(),
  constraint spotify_connections_user_key unique (user_id)
);

alter table private.spotify_connections enable row level security;
revoke all on table private.spotify_connections from public, anon, authenticated, service_role;

-- The caller, when they may hold a Spotify connection: a confirmed adult account (not a child, not a
-- Household Display, not a shared-device actor). 42501 otherwise.
create function private.require_spotify_caller() returns uuid
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := auth.uid();
  begin
    if v_user_id is null or private.confirmed_email(v_user_id) is null
      or private.is_child(v_user_id) or private.is_display(v_user_id) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    return v_user_id;
  end
  $$;

-- The caller's connection without its token, or null.
create function public.get_spotify_connection() returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_spotify_caller();
    v_connection private.spotify_connections;
  begin
    select * into v_connection from private.spotify_connections k where k.user_id = v_user_id;
    if v_connection.id is null then
      return null;
    end if;
    return pg_catalog.jsonb_build_object(
      'account', v_connection.account,
      'status', v_connection.status,
      'connectedAt', v_connection.connected_at
    );
  end
  $$;

-- The caller's own sealed refresh token, for the app's server to ask Spotify for an access token; null
-- without a usable connection. The value only opens with the app's key and for this person.
create function public.get_spotify_token() returns text
  language plpgsql stable security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_spotify_caller();
  begin
    return (select k.refresh_token from private.spotify_connections k
      where k.user_id = v_user_id and k.status = 'connected');
  end
  $$;

-- Stores the caller's connection after the app's OAuth callback checked Spotify's answer (p_token sealed by
-- the app). Outcomes: 'connected', 'reconnected' (same account again), 'replaced' (another account);
-- 22023 for a malformed value.
create function public.save_spotify_connection(p_account text, p_token text, p_scopes text[]) returns text
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_spotify_caller();
    v_existing private.spotify_connections;
  begin
    if p_account is null or not private.calendar_single_line(p_account, 200)
      or p_token is null or pg_catalog.char_length(p_token) > 4096
      or p_token !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$'
      or p_scopes is null or pg_catalog.cardinality(p_scopes) not between 1 and 10
      or exists (select 1 from pg_catalog.unnest(p_scopes) s where s is null or s !~ '^[a-z0-9:._-]{1,100}$') then
      raise exception 'invalid connection' using errcode = '22023';
    end if;
    select * into v_existing from private.spotify_connections k where k.user_id = v_user_id for update;
    if v_existing.id is null then
      insert into private.spotify_connections (user_id, account, refresh_token, scopes)
        values (v_user_id, p_account, p_token, p_scopes);
      return 'connected';
    end if;
    update private.spotify_connections k set account = p_account, refresh_token = p_token, scopes = p_scopes,
        status = 'connected', status_changed_at = pg_catalog.now(), connected_at = pg_catalog.now()
      where k.id = v_existing.id;
    return case when v_existing.account = p_account then 'reconnected' else 'replaced' end;
  end
  $$;

-- After a token refresh: Spotify may hand out a new refresh token (p_token, sealed by the app), and a
-- refused refresh marks the connection 'authorization_expired' (p_token null, p_expired true) so the
-- person is asked to reconnect. Only while p_previous is still the stored token, so two refreshes at
-- once cannot overwrite a newer token with an older one. Returns whether the row changed.
create function public.update_spotify_token(p_previous text, p_token text, p_expired boolean) returns boolean
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_spotify_caller();
    v_count integer;
  begin
    if p_previous is null or p_expired is null
      or (p_token is not null and (pg_catalog.char_length(p_token) > 4096
        or p_token !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$'))
      or (p_token is null and not p_expired) then
      raise exception 'invalid token' using errcode = '22023';
    end if;
    if p_expired then
      update private.spotify_connections k set status = 'authorization_expired', status_changed_at = pg_catalog.now()
        where k.user_id = v_user_id and k.refresh_token = p_previous and k.status = 'connected';
    else
      update private.spotify_connections k set refresh_token = p_token
        where k.user_id = v_user_id and k.refresh_token = p_previous;
    end if;
    get diagnostics v_count = row_count;
    return v_count > 0;
  end
  $$;

-- Disconnect: removes the caller's connection. Returns whether there was one.
create function public.disconnect_spotify() returns boolean
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    v_user_id uuid := private.require_spotify_caller();
    v_count integer;
  begin
    delete from private.spotify_connections k where k.user_id = v_user_id;
    get diagnostics v_count = row_count;
    return v_count > 0;
  end
  $$;

do $$
declare
  v_function regprocedure;
begin
  -- The person's own functions: signed-in people only (each rechecks the caller).
  for v_function in
    select p.oid::regprocedure from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'get_spotify_connection', 'get_spotify_token', 'save_spotify_connection', 'update_spotify_token',
      'disconnect_spotify'
    )
  loop
    execute format('revoke all on function %s from public, anon', v_function);
    execute format('grant execute on function %s to authenticated', v_function);
  end loop;
end
$$;

-- The private helper stays closed to the API roles (tests/db/rls/baseline.test.sql).
revoke all on function private.require_spotify_caller() from public, anon, authenticated;
