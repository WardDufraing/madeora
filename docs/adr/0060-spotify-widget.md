# ADR 0060: Spotify widget on the personal dashboard

- **Status:** Accepted. Step S52 (`plans/steps/S52-spotify-widget-brief.md`).
- **Date:** 2026-12-06
- **Decided by:** Ward asked for Spotify on the dashboard (2026-12-05) and chose "Yes, build it" on the question "Build the Spotify widget despite Spotify's 5-user, Premium-only limit?" (2026-12-05). The product specification lists Spotify as discussed but not committed (`Project-entry.md`, `Modules.md`); this owner approval is the explicit approval it asks for. `architecture.md` §42 still lists "Spotify" as open; updating that line needs its own PR.

## Decisions

1. **Scope: one personal widget.** What plays now (title, artists or show, cover art, device), with previous, play/pause and next. No playlists, library, search or history. Scopes: `user-read-playback-state`, `user-read-currently-playing`, `user-modify-playback-state`.
2. **Personal only, adults only.** The widget's only surface is the personal dashboard. It is never on a Home's shared dashboard, bound to a Home, or on a Household Display. The database refuses child and display accounts (`private.require_spotify_caller`), so a child cannot connect even by calling the API directly.
3. **OAuth authorization code flow from the server**, with the client secret. A random state is sealed (AES-256-GCM, purpose-bound) in an httpOnly, path-scoped, 10-minute cookie tied to the person who started it, and used once. The connect start is a same-origin form POST (CSRF).
4. **Tokens.** Only the refresh token is stored, sealed with `SPOTIFY_TOKEN_KEY` and bound to the person (purpose includes the user id), in `private.spotify_connections`, reachable only through `SECURITY DEFINER` functions that act on the caller's own row. Access tokens (about an hour) are kept in server memory only, per person, and never sent to the browser. A rotated refresh token is stored by compare-and-set on the previous value. When Spotify refuses the grant, the connection is marked `authorization_expired` and the person reconnects.
5. **Reuse of the sealing helper** from `@madeora/google-calendar` (`seal`/`open`) with Spotify's own key and purposes, instead of a copy.
6. **Freshness:** the widget's first state is read on the server; the client refreshes every 15 seconds and right after a control (TanStack Query, key includes the user id). No Realtime, no background job.
7. **No revoke call.** Spotify has no token revocation endpoint. Disconnect deletes the stored token and the page links to Spotify's apps page.
8. **Cover art only from `i.scdn.co`**, rendered as a plain `<img>` with `referrerPolicy="no-referrer"`; any other host is dropped.

## Consequences

- Development mode allows 5 users, and the app owner needs Premium. A public launch needs Spotify's extended quota (granted to organisations only) or the widget stays limited. Recorded in `docs/provider-cost-register.md`.
- The connection (account name and sealed token) is deleted with the account (foreign key cascade). It is not in the personal data export, like the Google Calendar connection.
- Rollback: remove the widget from the registry (saved layouts holding it then fail validation for that widget only; remove the entries first), drop the five `public.*spotify*` functions, `private.require_spotify_caller` and `private.spotify_connections`.
