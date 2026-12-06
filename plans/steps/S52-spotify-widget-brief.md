# S52 · Spotify widget — brief

Branch `feat/spotify-widget`. Owner request 2026-12-05 ("add spotify and weather etc to make it more a usable daily dashboard"); owner chose "Yes, build it" on the 5-user, Premium-only limit. Model: Opus (OAuth tokens, RLS). Decisions: `docs/adr/0060-spotify-widget.md`. Owner guide: `docs/spotify-setup.md`.

**Done when:** an adult connects Spotify from Settings, adds the Spotify widget to their personal dashboard, sees what plays and can play/pause/skip; children and displays are refused by the database; tokens are only stored sealed; with no variables set everything says "not available"; tests cover the flow and RLS.

## Scope

- DB `supabase/migrations/20261225090000_spotify.sql`: `private.spotify_connections` (no direct access), `private.require_spotify_caller`, public RPCs `get_spotify_connection`, `get_spotify_token`, `save_spotify_connection`, `update_spotify_token` (compare-and-set), `disconnect_spotify`. RLS test `tests/db/rls/spotify.test.sql`. Types in `packages/database/src/database.types.ts` (hand-edited; CI `db:types --check` verifies).
- Server `apps/web/src/spotify/`: `config.ts` (Zod env, all three or none), `client.ts` (Web API, fixed hosts, 5 s timeout), `server.ts` (state cookie, sealing), `data.ts` (token cache, refresh/rotate/expire, player read and control), `notices.ts`.
- Routes `apps/web/src/app/api/v1/integrations/spotify/`: `connect` (POST form, same-origin), `callback` (GET), `route.ts` (DELETE disconnect), `player` (GET state, POST control).
- UI: `settings/spotify` page, Settings › Connections card, `components/spotify/*` (player, widget, disconnect), widget registry entry `spotify` (personal only, Lifestyle), four new icons (play, pause, skip-next, skip-previous), en/nl texts.
- Docs: setup guide, ADR 0060, provider-cost register row, `.env.example`.

## Decisions (defaults picked)

- Personal dashboard only, adults only; never shared with a Home or a display.
- Only the refresh token is stored (sealed, bound to the person); access tokens live in server memory; nothing token-like reaches the browser or logs.
- Refresh every 15 s plus right after a control; no Realtime or jobs.
- No PKCE: confidential server client with secret plus sealed one-use state.
- No activity-history entry for Spotify failures (keeps `record_integration_failure` Google-only).
- Not in the privacy export (same as the Google Calendar connection); deleted with the account.
- Previews get no Spotify variables (redirect URIs must match exactly).

## Not in scope

Playlists, library, search, volume, seek, device switching, Home or display widgets, more than 5 users (Spotify extended quota), `architecture.md` §42 update (separate PR).

## Tests (local, relevant only)

- `src/spotify/spotify.test.ts` 12 pass (config, client, sealing, attempts).
- `src/app/api/v1/integrations/spotify/spotify.test.ts` 20 pass (connect, callback, player, token refresh/rotation/expiry, disconnect).
- `src/components/spotify/spotify.test.tsx` (player states, controls, axe, disconnect).
- Dashboard registry/layout/board and i18n message tests pass. DB RLS test runs on CI.

## Review (reviews/steps/S52-review.md): PASS, 0 BLOCKER/HIGH

Fixed after review (verified by targeted tests, 83 pass):

- M1 access-token cache is now tied to the stored sealed token, read on every use, so a disconnect, account change or expiry on another server instance takes effect at once (new route test).
- M2 the widget streams behind Suspense with a loading text, so a slow Spotify never holds up the dashboard.
- M3 RLS test now refuses a Household Display account too.
  LOW items left as noted in the review (children see a "not allowed" widget, 403 shown as Premium, no 429 backoff beyond the 15 s cadence).
