# S50 review: GET /api/health

**Verdict: PASS** (no BLOCKER or HIGH findings; two MEDIUM and two LOW items worth fixing or recording).

Checked: done condition, CLAUDE.md rules, proxy.ts interaction, env schema (packages/config/src/env/public.ts), tests. I did not run the tests.

## Checks

- Requirements: 200 {"status":"ok"} / 503 {"status":"unavailable"}; body is a fixed literal, no upstream text, host or timing. Met.
- SSRF: the URL is built only from `NEXT_PUBLIC_SUPABASE_URL`, validated at startup as an http(s) bare origin. No request input reaches fetch. No SSRF.
- Info leak: catch swallows the error; nothing is logged or returned. Test covers upstream 500 and a rejected fetch.
- Auth/privacy: only the publishable key is sent (schema rejects service-role keys). No household data, no RLS surface.
- Caching: `dynamic = "force-dynamic"`, `fetch cache: "no-store"`, route `Cache-Control: no-store`. The proxy later overwrites it with `private, no-store`, so the route header is effectively redundant but harmless. Both stop CDN caching.
- Proxy: matcher covers /api/health. With no cookies `getSession()` makes no network call; the route stays anonymous. A request carrying an expired session cookie makes the proxy call Supabase refresh before the route runs (see LOW-2).
- Isolation, permissions, migrations, accessibility: not applicable (no tenant data, no migration, no UI).

## Findings

### MEDIUM-1 `route.ts:19-20` getPublicEnv() outside try

If env validation throws (misconfigured deployment), the route returns a framework 500 instead of 503 `{"status":"unavailable"}`. A monitor probably still alerts, but the contract ("503 otherwise") is broken and the 500 may carry a dev error page outside production. Remediation: move `getPublicEnv()` into the try block (and add a test where it throws). Note that the proxy calls getPublicEnv first, so the proxy would 500 anyway; at minimum document this, or accept it explicitly.

### MEDIUM-2 `route.ts:21` health only proves Supabase Auth (GoTrue), not Postgres/PostgREST

The brief states this honestly. But the docs/release-readiness.md text still says the check "should call a health endpoint that touches the database", and the row now implies database health. Does `/auth/v1/health` count as activity for the free-plan idle pause? Unverified assumption; the route comment ("also counts as activity ... keeps a free-plan project from pausing") asserts it as fact. Remediation: soften the comment/docs to "believed, verify", or use a tiny `GET /rest/v1/` request with the publishable key, which does exercise PostgREST (no migration). Edit the release-readiness paragraph below the table to match what is built.

### LOW-1 `route.ts:33` `export const HEAD = GET` and test coverage

HEAD is exported but untested; the body is dropped by the runtime, fine. Add a one-line test (status 200, same Cache-Control). Also no test that a hung upstream is aborted (timeout path: assert `signal` passed, or fake timers). Existing 503 tests do not prove the 4 s bound.

### LOW-2 Abuse / DoS (`route.ts`, brief "No rate limit")

Each hit costs one outbound call to Supabase from a Vercel function (Hobby invocation and Supabase request quotas, EUR 0 budget). An anonymous flood could burn quota or let Supabase rate-limit the project's egress IP, which would then flip the monitor to 503 (false alarm). The decision is defensible for MVP, but a cheap mitigation exists: cache the upstream result for ~10-30 s in module memory (per instance) or use `Cache-Control: public, s-maxage=15` (this conflicts with the proxy's `private, no-store`, so memory cache is simpler). Record the accepted risk in the brief if left as is. Also: the proxy attaches session refresh for requests with a stale cookie, a small extra amplification.

### LOW-3 Test mock path and style

Mocking `@madeora/config/env/public` matches how the route imports it; fine. `vi`, `afterEach` rely on `globals: true` (confirmed in vitest config). Test asserts the apikey header via `objectContaining` but not the `signal`/`cache` options; acceptable.

## Remaining risks

- Docs edit only re-flows the table (whole table re-padded by Prettier); acceptable but noisy diff.
- Upstream URL `/auth/v1/health` is an undocumented-contract endpoint of Supabase; if changed, monitor would report down. Low probability; verify against the current Supabase docs/local stack in CI smoke if convenient.
