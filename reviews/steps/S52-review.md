# S52 review

Branch `feat/spotify-widget` (diff `/tmp/s52/diff.patch`). Reviewer: independent agent, fresh context.
Targeted run: `vitest run src/spotify src/app/api/v1/integrations/spotify src/components/spotify` passed 3 files and 40 tests. Full suites, e2e, build and the DB suite were not run.

## Verdict

**PASS.** There are no BLOCKER or HIGH findings. Fix the three MEDIUM items before merge or record them as follow-ups. M3 is a test gap in the done condition itself.

## Findings

### BLOCKER

None.

### HIGH

None.

### MEDIUM

**M1. The access-token cache skips the database, so a disconnect or account change is ignored on other instances.**

- Where: `apps/web/src/spotify/data.ts:53,74`. Also `route.ts:34` and `callback/route.ts:92`, which forget only on the current instance.
- Impact: `spotifyAccess` returns a cached access token before it calls `get_spotify_token`. On Vercel (several warm instances), after the person disconnects or replaces account A with B, other instances keep reading and controlling the old account for up to about 59 minutes. The same holds for a connection marked `authorization_expired`. ADR 0060 says that after a disconnect the app holds no grant, and that does not hold here. This affects only the person's own data (no cross-user leak), but it breaks their revocation.
- Fix: call `get_spotify_token` on every request (one cheap RPC). Key the cache by `userId` plus a hash of the sealed refresh token, and drop the entry when the stored token is null or different. Add a test: a cached token followed by a database answer of null gives `not_connected`.

**M2. The Spotify call blocks the whole personal dashboard's server render.**

- Where: `apps/web/src/components/spotify/spotify-widget.tsx:12` and `widget-content.tsx:1344`. There is no `Suspense` boundary in `components/dashboard`.
- Impact: when the access token is cold, `readPlayerState` makes a token refresh and then a playback read during server rendering. Each has a 5 s timeout (`client.ts:11`), so the first byte of the page can wait up to about 10 s plus the RPCs when Spotify is slow or down. This is the first widget that calls a third party live in the dashboard render path; Google Calendar reads synced rows.
- Fix: wrap the widget body in `<Suspense>` with a skeleton, or render the client player with no `initialData` and let it fetch. Alternatively, use a shorter timeout for the server render only.

**M3. The database test does not cover refusal of Household Display accounts.**

- Where: `tests/db/rls/spotify.test.sql:77-85`
- Impact: the done condition says children _and displays_ are refused by the database. The SQL test covers only a child and a signed-out caller. The display refusal is shown only by a mocked route test (`spotify.test.ts`, "not allowed ... child or a display"), and CLAUDE.md says mocks cannot prove isolation. An unconfirmed adult (`confirmed_email` null) is not tested either.
- Fix: in the test, set `raw_app_meta_data.madeora_kind = 'display'` on a test user, following existing display tests. Assert 42501 for `save_spotify_connection`, `get_spotify_token`, `update_spotify_token` and `disconnect_spotify`. Then clear the flag.

### LOW

- **L1. Children can add a widget that only says "not allowed".** `apps/web/src/dashboard/widgets.ts:616` makes the widget available on every personal dashboard, children's included. Hide it from the catalogue for children, or accept it and document it.
- **L2. Every HTTP 403 is shown as "Premium required".** `apps/web/src/spotify/client.ts:245` maps every 403 that way, but Spotify also sends 403 for restriction violations (for example, pausing when already paused) and for development-mode users not on the allowlist. Map only `reason: PREMIUM_REQUIRED` from the error body; treat other 403s as `failed`.
- **L3. HTTP 429 gets no backoff.** It becomes `failed` and the client polls again after 15 s per tab, ignoring `Retry-After`. Within the 5-user limit the risk is small. Honour `Retry-After`, or hold off in the access path for that person.
- **L4. A failed read keeps showing old playback.** `spotify-player.tsx:18,42`: when the poll fails (session expired, 5xx), `retry: false` keeps the last `data`, so an old "playing" state stays on screen with no sign that it is stale. Show a subtle stale note when `player.isError`.
- **L5. Some account names make the save fail.** `client.ts:196` collapses whitespace but leaves other C0 control characters, and `slice(0, 200)` can split a surrogate pair. Either can make `save_spotify_connection` raise 22023, which shows the generic "failed". Strip control characters and truncate by code point.
- **L6. The owner can read their own sealed token through the Supabase API.** `get_spotify_token` and `update_spotify_token` are granted to `authenticated` (migration lines 67-133), so the person can fetch their own sealed token from the browser with their session. It is useless without `SPOTIFY_TOKEN_KEY` and follows the Google Calendar pattern (`disconnect_google_calendar` returns the sealed token), so this is acceptable. The wording "never reaches the browser" in the ADR should say "never in the clear".
- **L7. A partial `SPOTIFY_*` set crashes pages instead of switching Spotify off.** `getSpotifyServer` throws `EnvValidationError` on every call that needs Spotify, including the dashboard render. This is intentional, but it should fail at startup or degrade to "unavailable" in the widget.
- **L8. Two simultaneous first connects show "failed".** Concurrent first `save_spotify_connection` calls by the same person raise 23505 on the second one. This is harmless; `insert ... on conflict` would make it tidy.

## Explicit checks

- **Requirements:** met. Connect from Settings, personal-only widget, now playing, play/pause/next/previous, "not available" with no variables, en/nl texts.
- **Cross-user isolation:** the table is closed to all API roles. Every RPC is keyed on `auth.uid()`. The sealed token is bound to the user id (AAD), so a copied row does not open. Bob's tests (cannot see, change or disconnect Alice's connection) are present.
- **Permissions:** `require_spotify_caller` refuses null, unconfirmed, child and display callers. The display path is not tested in SQL (M3).
- **Secrets and tokens:** only the refresh token is stored, sealed with AES-256-GCM, and the database checks its format. The access token stays in memory. Logs carry only an event and a code, and a test covers this. The client secret is server-only (`server-only` import).
- **OAuth state and CSRF:** 32-byte random state in a sealed, httpOnly, path-scoped, Lax cookie. The cookie is bound to the user, lasts 10 minutes, is used once, and is compared in constant time. The state is checked before `error` or `code`. Connect requires a same-origin POST. Control and disconnect use `checkJsonMutation`. Redirects are relative only. No PKCE, which is acceptable for a confidential client.
- **Input validation:** Zod checks every Spotify answer, the action enum, strict bodies and body size limits. Cover art is limited to `i.scdn.co`. The database re-checks the account name, token format and scopes.
- **Migration safety:** every function is `SECURITY DEFINER` with `search_path = ''` and fully qualified `pg_catalog` calls. Grants are revoked from public and anon, then granted to authenticated. The private helper is closed. The table revokes include service_role. The delete cascade works with account deletion. Rollback is documented.
- **Test coverage:** good for the OAuth flow, refresh, rotation by compare-and-set, expiry, wrong-person seal, disconnect, UI states and axe. Gaps: M1, M3, and the network-timeout path.
- **Accessibility:** the icon buttons have names, the controls are a labelled group, there is a `role="status"` notice, the image is decorative with `alt=""`, the new-tab link has text for screen readers, and axe passes in the tests.
- **Performance:** 15 s polling only while visible, plus a re-read after each control. The memory cache is bounded at 2000 entries and cleared when full. The server render is a problem (M2).
- **Maintainability:** clear module split, mirrors the Google Calendar patterns, and reuses `seal` and `open` from the Google package. Moving the crypto helper to a neutral package later would be cleaner.

## Remaining risks and test gaps

- The production limits (5 users, Premium only, extended quota only for organisations) are recorded in ADR 0060 and the provider-cost register. `architecture.md` §42 still says "open" and needs a separate PR.
- No end-to-end or Playwright smoke test for the Settings page or the widget. No SQL test for display refusal or an unconfirmed caller (M3).
- The multi-instance cache behaviour (M1) is not tested, and the in-memory cache is not shared across serverless instances.
- The Spotify connection is not in the privacy export (an accepted decision, same as Google Calendar). Revisit this at the privacy review.
