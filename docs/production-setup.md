# Production environment setup

This guide takes the Madeora repository from an unconfigured production project to a working production deployment. Follow it once for initial setup, then use the release and operations sections for ongoing work.

Production deploys from the `production` branch only. Pull requests and `main` deploy previews. Follow [GitHub setup](github-setup.md) and [Vercel setup](vercel-setup.md) before configuring production.

## Production scope and prerequisites

- Production address: **https://www.madeora.studio** (the apex `madeora.studio` redirects to `www`).
- Production web deploy: Vercel project `madeora`, Production branch `production`.
- Production database: a separate Supabase project named `madeora-production` in EU (Frankfurt).
- Production uses separate credentials from previews. Never copy production secrets into GitHub, the repository, local development, Preview, or chat.
- Use synthetic/demo accounts and data until every item in the [release-readiness real-data gate](release-readiness.md#real-data-gate) is complete and recorded. The current no-backup/free-plan decision does not permit real household or outside-tester data.
- Keep new user sign-up closed until production email delivery works and the product/privacy decision has been approved. The owner can then enable it using [email setup, step 8](email-setup.md#8-open-production-sign-up).
- The GitHub repository and Vercel Hobby plan have non-commercial limits; review [provider costs](provider-cost-register.md) before production is used commercially.
- Make sure the free Supabase project capacity is available. Supabase Free permits two active projects per organization; pause an unused project if needed. Do not upgrade or add billing without the owner's decision.
- There is no hosted staging environment under the current release-readiness decision. Rehearse locally and on the protected Vercel preview using `madeora-preview`; preview jobs run in their own free Trigger.dev project as described in [Trigger.dev setup](trigger-setup.md#preview-of-main).

Keep these values handy during setup: production URL, Supabase project URL and publishable key, Turnstile site key, R2 credentials, production Resend keys, Trigger.dev project ref, and—when Google Calendar is enabled—the separate Calendar OAuth client and token-encryption key. Store secrets directly in their provider's secret settings.

## 1. Repository and release branch

1. Complete [GitHub repository setup](github-setup.md), including the `production` branch, merge settings, required checks where available, and the `Release source` workflow.
2. Complete [Vercel preview setup](vercel-setup.md), especially setting `production` as Vercel's Production Branch and enabling Standard Protection for previews.
3. Confirm the latest `main` checks pass and that the release source check accepts only a pull request from `main` into `production`.

Check: Vercel treats `production` as its Production environment; preview deployments remain protected by Vercel Authentication.

## 2. Production domain on Vercel

1. In Vercel open project `madeora` → **Settings** → **Domains**.
2. Add `www.madeora.studio`, assign it to **Production**, and follow the DNS records Vercel displays at the registrar.
3. Add `madeora.studio` and configure it to redirect to `www.madeora.studio`.
4. Wait for Vercel to report valid DNS and TLS.

Check: `https://madeora.studio` redirects to `https://www.madeora.studio`, which opens over HTTPS. Use this canonical URL for all callbacks, email links and Turnstile.

## 3. Create and configure Supabase Production

Create a separate project; do not point production at `madeora-preview`.

1. In Supabase create project `madeora-production` in the **Madeora** organization, region **Central EU (Frankfurt)** (`eu-central-1`). Generate a strong database password and keep it in Supabase's password manager/settings; it is not needed in Vercel.
2. Keep the project on the Free plan unless the owner separately approves a paid plan. Supabase Free may pause an inactive project; see Operations below.
3. Under **Authentication → Sign In / Providers** configure Email with email confirmations enabled, minimum password length `12`, default password requirements, and phone sign-in disabled. Keep **Allow new users to sign up** off until the production smoke checks in step 13 are complete.
4. Under **Authentication → URL Configuration**, set Site URL to `https://www.madeora.studio` and add the exact redirect `https://www.madeora.studio/**`. Remove unrelated redirect entries from this production project.
5. Configure the production confirmation and recovery email templates using `supabase/templates/confirmation.html` and `supabase/templates/recovery.html` (see [email setup](email-setup.md)).
6. Copy the project's **Publishable key** (starts `sb_publishable_`) and project URL from **Project Settings → API Keys / Data API**. The URL must end at `.supabase.co`; do not include `/rest/v1`.
7. Do not put a Supabase secret key, legacy `service_role` key or database password in a `NEXT_PUBLIC_` variable.

Check: project name and region are correct; email confirmation is on; production redirects contain the canonical URL; the publishable key is the only Supabase key intended for browser use.

### Adult account security

Complete [adult security setup](adult-security-setup.md) in `madeora-production` before exposing Settings → Security:

1. Enable **TOTP (App Authenticator)** enrollment and verification under Supabase Authentication → Multi-Factor. Keep Phone/SMS MFA off.
2. Turn **Secure email change** off so only the new address receives and confirms the change.
3. Install the repository's Change Email Address template and the password-changed, email-changed, MFA-enrolled and MFA-unenrolled security-notification templates exactly as listed in the guide.
4. Apply both adult-security migrations with the chronological migration set in step 11. Then verify that the `authenticator` role contains `pgrst.db_pre_request=public.check_request`; stop the release if the hosted project rejects that setting.
5. Deploy the `security-email` and `account-recovery-ready` Trigger.dev tasks with the other jobs in step 9. They use the existing production email configuration; no additional environment variables or provider credentials are required.

Check: TOTP is enabled and Phone is off; single-confirmation email change and all five templates are configured; the PostgREST request check is active; and both security tasks appear in Trigger.dev Production.

## 4. Cloudflare Turnstile

1. Create a Cloudflare account if needed. No website transfer is required.
2. Create a Turnstile widget named `madeora-production`, hostname `www.madeora.studio`, mode **Managed**, pre-clearance **No**.
3. Save the **Site Key** for Vercel. Paste the **Secret Key** directly into Supabase **Authentication → Attack Protection → CAPTCHA**, select Cloudflare Turnstile and enable CAPTCHA protection.

Check: Supabase has CAPTCHA protection enabled and Turnstile selected. The secret key remains only in Supabase; the site key is public and goes to Vercel.

## 5. Email delivery

Follow [email setup](email-setup.md) for the full Resend domain-verification and SMTP instructions. Production requires all of the following:

1. Verify `mail.madeora.studio` in Resend and add its DNS records without replacing the website's root or `www` records.
2. Use a separate production Resend sending key for Supabase SMTP and another production app sending key for Trigger.dev.
3. Configure Supabase Production SMTP with `smtp.resend.com`, port `465`, username `resend`, sender `no-reply@mail.madeora.studio`, sender name `Madeora`, and the production Supabase SMTP key as password.
4. Set the app email variables in Trigger.dev (step 9). In Vercel set only `EMAIL_TRANSPORT=resend`; do not put `RESEND_API_KEY` or `EMAIL_FROM` in Vercel.
5. Keep sign-up closed until a confirmation email has been tested end to end.

## 6. Google sign-in (when enabled for the release)

Follow [Google sign-in setup](google-sign-in-setup.md). Create/configure the OAuth client and add the production callback URL in Google and Supabase. Use the production OAuth client credentials only in the Supabase Production Google provider settings. Do not add Google client secrets to Vercel. Apply the sign-in-method database migration before enabling Google.

Check: Google sign-in is enabled in Supabase Production and the production OAuth redirect is listed exactly. If the release does not enable Google sign-in yet, leave the provider disabled.

## 7. Google Calendar integration (when enabled for the release)

Follow [Google Calendar setup](google-calendar-setup.md). This is separate from Google sign-in and uses its own Google Cloud project and OAuth client.

1. Create the **Madeora Calendar** Google Cloud project without enabling billing, enable the Google Calendar API, and configure an External consent screen.
2. Add exactly the `calendar.calendarlist.readonly` and `calendar.events` scopes. During testing, add the permitted accounts as test users; do not publish the OAuth app until Google verification for the sensitive scopes is complete.
3. Create a Web application OAuth client with the production callback `https://www.madeora.studio/api/v1/integrations/google-calendar/callback`. Do not add a JavaScript origin.
4. Generate a production-only 32-byte base64 token-encryption key using `openssl rand -base64 32`. Changing this key later makes every stored connection unreadable and requires users to reconnect.
5. Put `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, and `GOOGLE_CALENDAR_TOKEN_KEY` in both Vercel Production and Trigger.dev Production. The web app and jobs must use the same three production values. The Vercel preview uses separate values in the preview Trigger.dev project's Prod environment (`docs/trigger-setup.md`, Preview of main).
6. Apply both Google Calendar migrations in chronological order with the other production migrations before enabling the integration.

Check: the Google project has no billing account, the callback exactly matches the canonical production URL, all three variables are present and secret in both runtimes, and Trigger.dev lists `google-calendar-sync`. If the integration is not enabled for the release, leave all three variables unset.

## 7A. Spotify widget (when enabled for the release)

Follow [Spotify setup](spotify-setup.md). The web app uses one owner-controlled Spotify developer app; Trigger.dev does not use these credentials.

1. Create the Spotify app without billing, enable the Web API and register exactly `https://www.madeora.studio/api/v1/integrations/spotify/callback`.
2. Add every permitted Spotify account in the app's User Management. Development mode is limited to five users, the app owner must have Premium, and playback controls require Premium for the connected user.
3. Generate a production-only 32-byte base64 encryption key with `openssl rand -base64 32`. Changing it makes stored refresh tokens unreadable and requires every person to reconnect.
4. Put `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` and `SPOTIFY_TOKEN_KEY` in Vercel Production only. Mark the secret and token key Sensitive, leave all three unset in previews, and redeploy after adding or rotating them.
5. Apply `20261225090000_spotify.sql` before enabling the integration.

Check: the callback matches exactly, all three production variables are present together, the intended accounts are admitted in Spotify, and no billing prompt or extended-quota assumption was accepted. If Spotify is not enabled for the release, leave all three variables unset.

## 7B. Weather widget

The Weather widget calls Open-Meteo's fixed forecast and geocoding hosts through the Madeora server. It needs no provider account, API key, environment variable or browser geolocation. Forecast requests use only the selected place's coordinates rounded to two decimals, forecasts are cached for 15 minutes, place searches for one day, and the widget displays the required attribution.

Before each release, confirm the [provider cost register](provider-cost-register.md) still permits the intended non-commercial traffic and that the free-plan limits remain suitable. Commercial use or higher volume requires a separate provider/budget decision; do not silently add billing.

Check: no weather credential is configured, a place search and forecast work from Production, the attribution link is visible, and provider failure produces the documented unavailable state without blocking the rest of the dashboard.

## 8. File storage (Cloudflare R2)

Follow [file storage setup](file-storage.md) to create the R2 bucket and a bucket-scoped access key. The production web app and background jobs must use the same production bucket configuration; use different credentials/buckets for other environments.

Configure these values directly in Vercel Production and Trigger.dev Production:

| Variable                       | Value                                                      |
| ------------------------------ | ---------------------------------------------------------- |
| `STORAGE_DRIVER`               | `s3`                                                       |
| `STORAGE_S3_ENDPOINT`          | `https://<Cloudflare-account-id>.r2.cloudflarestorage.com` |
| `STORAGE_S3_REGION`            | `auto`                                                     |
| `STORAGE_S3_BUCKET`            | production bucket name                                     |
| `STORAGE_S3_ACCESS_KEY_ID`     | production bucket-scoped access key ID                     |
| `STORAGE_S3_SECRET_ACCESS_KEY` | production bucket-scoped secret                            |

Never use a public bucket. The app authorizes upload/download through signed requests. Follow the repository storage guide for CORS, lifecycle, alerts, budget and smoke tests. R2 usage can be billed to the payment method attached to Cloudflare, so keep the configured usage alert and review the cost register.

Personal and Home privacy exports require storage to be enabled. The web app and `privacy-export-build` job must share the same production R2 settings so the job can write a private archive and the app can authorize its short-lived download. With `STORAGE_DRIVER=off`, export preparation is intentionally unavailable. Personal-to-Home recipe and photo-album copies that contain files also require the web app and `home-copy-files` job to share this bucket configuration; copied bytes stay inside the private bucket.

## 9. Trigger.dev background jobs

Follow [Trigger.dev setup](trigger-setup.md). Create/use the Madeora project and configure its **Production** environment with:

| Variable                         | Value                                                 |
| -------------------------------- | ----------------------------------------------------- |
| `APP_ENV`                        | `production`                                          |
| `SUPABASE_URL`                   | production Supabase project URL                       |
| `SUPABASE_SERVICE_ROLE_KEY`      | production Supabase secret key (`sb_secret_…`)        |
| `EMAIL_TRANSPORT`                | `resend`                                              |
| `EMAIL_FROM`                     | `Madeora <no-reply@mail.madeora.studio>`              |
| `RESEND_API_KEY`                 | production app sending key from Resend                |
| `APP_URL`                        | `https://www.madeora.studio`                          |
| `STORAGE_DRIVER`, `STORAGE_S3_*` | same production R2 values from step 8                 |
| `GOOGLE_CALENDAR_CLIENT_ID`      | production Calendar OAuth client ID, when enabled     |
| `GOOGLE_CALENDAR_CLIENT_SECRET`  | production Calendar OAuth client secret, when enabled |
| `GOOGLE_CALENDAR_TOKEN_KEY`      | production token key; identical to Vercel Production  |

Deploy the jobs from `packages/jobs` at the same commit as the production app with `TRIGGER_PROJECT_REF` unset. If `packages/jobs/.env` contains that variable, move the file aside first so the production project configured in `trigger.config.ts` cannot be overridden. Confirm the expected tasks and schedules appear in Trigger.dev, including `security-email`, `account-recovery-ready`, `privacy-export-build` and `home-copy-files` when their migrations are released. The hourly maintenance run must remain active so expired/stalled exports and Home-copy requests are swept and due account/Home closures are purged. If the email or storage provider is not enabled for the release, follow the feature guide and leave its transport/driver off; do not enter placeholder credentials.

## 10. Vercel Production environment variables

In Vercel project `madeora` → **Settings → Environment Variables**, ensure variables are scoped to **Production only** unless specified otherwise. Production must never inherit Preview credentials.

| Variable                               | Value / scope                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `ENABLE_EXPERIMENTAL_COREPACK`         | `1`; Production and Preview                                                                                            |
| `APP_ENV`                              | `production`                                                                                                           |
| `NEXT_PUBLIC_APP_URL`                  | `https://www.madeora.studio`                                                                                           |
| `NEXT_PUBLIC_SUPABASE_URL`             | production Supabase URL ending in `.supabase.co`                                                                       |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | production `sb_publishable_…` key                                                                                      |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`       | production Turnstile Site Key                                                                                          |
| `EMAIL_TRANSPORT`                      | `resend` after Trigger.dev email delivery is configured; otherwise `off`                                               |
| `STORAGE_DRIVER`, `STORAGE_S3_*`       | production R2 settings after R2 setup; otherwise `off`                                                                 |
| `SUPABASE_SERVICE_ROLE_KEY`            | production Supabase secret key; server-only, required for the storage upload finalization path when storage is enabled |
| `GOOGLE_CALENDAR_CLIENT_ID`            | production Calendar OAuth client ID when the integration is enabled                                                    |
| `GOOGLE_CALENDAR_CLIENT_SECRET`        | production Calendar OAuth client secret; Sensitive and server-only                                                     |
| `GOOGLE_CALENDAR_TOKEN_KEY`            | production 32-byte base64 token key; Sensitive, server-only, and identical to Trigger.dev Production                   |
| `SPOTIFY_CLIENT_ID`                    | production Spotify developer-app client ID when the widget is enabled                                                  |
| `SPOTIFY_CLIENT_SECRET`                | production Spotify client secret; Sensitive and server-only                                                            |
| `SPOTIFY_TOKEN_KEY`                    | production 32-byte base64 token key; Sensitive, server-only, and unique to Production                                  |

Do not set `EMAIL_FROM`, `RESEND_API_KEY`, Trigger.dev tokens, database passwords, Turnstile secret keys, or Google sign-in OAuth client secrets in Vercel. The separate Google Calendar and Spotify client secrets and token keys belong in Vercel only because server routes perform those integrations; keep them Sensitive and server-only. Do not expose the Supabase secret key or any provider secret using a `NEXT_PUBLIC_` name.

Leave `NODE_USE_ENV_PROXY` unset. Recipe URL import validates and pins a public destination address itself; enabling Node's environment-proxy support could bypass that SSRF control.

Check the environment scope for each Supabase variable: Preview values point to `madeora-preview`, while Production values point to `madeora-production`. Existing production variables take effect only in a new deployment. Household Displays and Ora use the existing application, Supabase and Realtime configuration; proactive controls, history, memories, chore-point celebrations and the display-only Ora widget add no provider credentials, scheduler or environment variables.

## 11. Apply the database migrations

A new, empty production database must receive every migration in chronological order before deploying code that uses them. Use [production migrations](production-migrations.md): either run the consolidated copyable SQL once on an empty database, or apply each individual migration once in order. Never run both paths. For later releases, apply only new migrations, oldest first, before merging the release PR into `production`.

Check the verification queries in [Supabase migrations](supabase-migrations.md) and the migration guide. Stop on any SQL error; do not continue to later files.

## 12. First release to Production

1. Complete the applicable [release-readiness checklist](release-readiness.md), including the demo-only/real-data gate, provider limits and migration/back-up decision.
2. Confirm the required Supabase migrations have been applied and the database verification checks pass.
3. Confirm Turnstile, domain, environment variables, the weather-provider check and any enabled Google sign-in, Google Calendar, Spotify, email, storage and job integrations are configured.
4. Open the release PR from `main` into `production` using [the release procedure](github-setup.md#d-how-a-release-works-production-deploys-since-s06b-adr-0008).
5. Review the exact diff and commits, wait for every check including **Release source**, then merge the PR.
6. In Vercel → **Deployments**, confirm the `production` deployment is **Ready** and **Current**.
7. Deploy Trigger.dev jobs from the same commit (if not already deployed).

## 13. Production smoke checks

Use a private browser window and the canonical production URL.

- The sign-in page loads without a Vercel login and displays the Turnstile check.
- Request `https://www.madeora.studio/api/health` with `GET` or `HEAD`; it must return HTTP `200`, `Cache-Control: no-store` and, for `GET`, `{"status":"ok"}`. A `503` means the app cannot reach Supabase Auth and must block the release until investigated. This endpoint intentionally does not prove that PostgreSQL or the Supabase data API is healthy.
- Sign in with the owner account; verify the dashboard loads, then sign out.
- Try sign-up only if it is intentionally enabled. If disabled, it should report that new accounts cannot be created.
- Verify password recovery and confirmation emails arrive from `no-reply@mail.madeora.studio` before enabling public sign-up.
- Verify Settings → Security end to end with a production test account: enroll TOTP and save recovery codes; sign in with the second factor; trust and then revoke the browser; revoke another session; change the password after reauthentication; confirm a backup email; and confirm a revoked session is refused on its next protected request.
- If Google sign-in is enabled, complete one Google sign-in and verify the linked method in Settings.
- If Google Calendar is enabled, connect a production test user, verify an inbound event appears, create or edit one event from Madeora, run Sync now, and confirm it reaches Google. Verify an unshared calendar and a Google-private event reveal nothing in a Home.
- Add Weather to a disposable personal dashboard and a test Home dashboard, select a city, switch units and verify the current/three-day forecast and Open-Meteo attribution. Confirm it cannot be configured as a source-Home widget.
- If Spotify is enabled, connect an admitted adult test account, add the widget to its personal dashboard, verify now-playing and previous/play-pause/next, then disconnect it. Confirm the widget is rejected from a Home dashboard and unavailable to a child or Household Display.
- If storage is enabled, upload and read a profile picture and a photo-library image; check quota accounting, album sharing/access, derivatives, trash recovery, and that files remain private.
- If privacy exports are enabled, request and download a personal export after reauthentication; verify the private ZIP contains its manifest and expected selected categories. Grant `exportHomeData` to a production test member, verify only permitted Home data can be exported, then revoke it and confirm further build/download access ends.
- With synthetic production test data, copy a personal recipe or album into a Home through both a direct and approval-required path; confirm the destination is independent, file copies remain private, and revoking access ends a pending request.
- Exercise account/Home lifecycle safeguards with disposable test records: verify sole-Owner and open-copy blockers, close and restore a test Home within its recovery period, and confirm normal access ends while closure is pending. Do not wait for or force the destructive 30-day purge during a smoke test.
- Create a test child profile and accepted guardian relationship, verify cross-Home isolation, approve a household device, and test restricted child password/PIN sign-in plus an attributed chore completion. Revoke the device/session afterwards; never reuse a real child's data for this check.
- Pair a disposable tablet/browser as a Household Display in a test Home. Verify its independent layout, privacy/party lock, member chore action and PIN handling, offline read-only fallback, and revocation/reset. Confirm the display cannot open member pages or reveal another Home, and unlock it only from a manager's separate session.
- Open Ora in Personal space and a test Home. Verify its enabled, frequency, category and quiet-hour controls; daily/weekly overview; permission-filtered destinations; suggestion explanation/dismissal; and teaser behavior. Explicitly remember then forget a test destination, confirm a test task and shopping item creation, complete a task and change a non-repeating task's due date. Exercise each five-minute Undo, then change the record concurrently and confirm the locking Undo refuses to overwrite it. Inspect and clear the seven-day history, and confirm disallowed or cross-Home actions reveal nothing.
- Award chore points to the production test account and verify one personal celebration appears at most once across refreshes/tabs, respects Quiet/category/quiet-hour controls and does not alter the ledger. Add the display-only Ora widget to a test Household Display and confirm it shows only display-safe chore/shopping counts with no personal history, controls, celebrations or actions.
- If background jobs are enabled, run the `sample-ping` smoke test and check the outbox status.
- Preview deployments must still require Vercel Authentication and must point only at `madeora-preview`.

## Ongoing operation

- **Releases:** release only through a reviewed `main` → `production` PR. Apply new SQL files before merge. Do not change the Vercel Production Branch.
- **Uptime:** point the external monitor at `https://www.madeora.studio/api/health` and alert on any non-`200` response. The endpoint is public, returns no hostnames, timings or provider error details, and checks only the deployed app's ability to reach Supabase Auth; retain separate Supabase dashboard/log checks for database and data-API health.
- **Supabase inactivity:** Free projects may pause after a week without use. Restore `madeora-production` in Supabase if paused; investigate errors after restoration.
- **Rollbacks:** use Vercel Instant Rollback for an urgent rollback, then fix source and release through Git. A rollback does not reverse a database migration; migrations are forward-only. Never run the destructive reset section in [production migrations](production-migrations.md) as a rollback.
- **Secrets:** rotate credentials in their provider, update only the intended environment, then redeploy the app/jobs. Keep preview and production credentials separate.
- **Privacy exports:** monitor `privacy-export-build` failures and the hourly sweep. Ready archives expire after seven days; the sweep expires or times out stale work and queues private R2 objects for removal. Investigate repeated partial exports, storage failures or stalled preparations using the [background-jobs runbook](background-jobs.md).
- **Batch failures:** monitor hourly `jobs.batch.row_failures` errors and `batchRowsFailing` for sign-in classification and recurring-goal rollover. Use the private-row queries in [background jobs](background-jobs.md) to investigate repeated failures; keep the built-in retry/back-off rather than manually marking rows complete.
- **Deletion and Home copies:** monitor `home-copy-files` plus the hourly `purge_due_deletions` and `sweep_home_copies` work. Review recorded purge/copy errors and retry through the documented job recovery flow; never manually delete source objects or bypass the 30-day account/Home recovery period.
- **Household Displays:** review last-seen status for shared devices, revoke lost or replaced displays promptly, and confirm privacy lock and action settings after layout changes. A display is a restricted device identity, not a Home member.
- **Ora:** recheck permission-filtered overviews, guided-action confirmation/undo, remembered destinations and celebration claims after module or permission changes. The seven-day interaction history is hidden by age and purged on later writes; celebration claims are ledger-based and membership-scoped. Ora has no separate external AI provider, scheduler or secret in the current implementation.
- **Costs and limits:** review [provider cost register](provider-cost-register.md), including Vercel commercial-use limits, Supabase quotas, Resend email quotas, Trigger.dev usage, Cloudflare R2 billing, Open-Meteo non-commercial request limits and Spotify's five-user Development-mode cap.
- **Release and service runbooks:** [release readiness](release-readiness.md), [email](email-setup.md), [file storage](file-storage.md), [background jobs](background-jobs.md), [staff operations](staff-operations.md), [Google sign-in](google-sign-in-setup.md), [Google Calendar](google-calendar-setup.md), and [adult account security](adult-security-setup.md).

## Never put these in Git, chat or browser-visible variables

Supabase database password or secret/service-role key, Turnstile secret, Resend API key, R2 secret access key, Trigger.dev access token, Google sign-in OAuth client secret, Google Calendar OAuth client secret or token-encryption key, Spotify client secret, or Spotify token-encryption key. Store each secret only in the provider/environment named by its guide.
