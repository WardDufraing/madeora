# U19: data-backed cards (pets, points ring, last active, storage per feature)

Branch `feat/data-backed-cards`. Source: `reviews/ui-ux-review.md` (target design E: pets, points and rewards, storage, members) and finding #36; items U12 deferred because they need new data (`plans/steps/U12-brief.md`). Ward chose option 4A on 2026-12-02: build all four in one step. Accent colour stays user-adjustable (tokens only, no hardcoded colours). Model: Opus (new SECURITY DEFINER aggregates and a privacy rule).

## Done condition

1. Pets page: each pet card shows its next care and, for people with medical view only, the last vet visit.
2. Points page: a balance ring towards the next reward.
3. Member directory: "last active" for the people allowed to see it, under a conservative privacy rule.
4. Storage pages (personal and Home): a usage list per feature.
5. New database reads enforce access themselves; DB tests cover access, concealment, isolation and forged ids.

## Privacy rule for "last active" (decision, conservative default)

Spec lines read: `Project-specification.md` 333-341 (inactivity reminders: "do not ... reveal their login recency", "Show only existing, authorized status indicators", "distinguish account inactivity from explicit deactivation", no inferences about health/whereabouts) and 453-458 (member directory: permission-filtered, no private account fields). No spec text defines "last active", so the most conservative form was chosen:

- **What is recorded:** only a day (no time, no device), per Home, when an adult member opens a page of that Home with their own session. Never the sign-in time, never account-wide, never another Home. Background jobs and Household Displays never record (displays are not members).
- **Who sees it:** only the Home's member managers: the Owner and Administrators granted `removeMembers` (an existing capability; no new role or capability). Everyone else, including the member themself, sees nothing; the database returns no rows.
- **How it is shown:** a coarse bucket only: "Here today", "Here this week" (last 7 days), "Here this month" (last 30 days), "Last here more than a month ago". Never a date, never "inactive for years".
- **Never for:** children, deactivated (or pending-deletion) accounts (their existing "inactive" status stands alone), or the viewer.
- **Lifecycle:** the row belongs to the membership (`on delete cascade`): leaving, removal, Home purge and account deletion remove it; a rejoining member starts blank.
- Ward may widen or narrow this later (for example a per-member opt-out, or showing it to all members).

## What was built

Database (`supabase/migrations/20261224090000_data_backed_cards.sql`):

- `public.list_pet_card_facts(home)`: per pet the next open care occurrence (overdue first, the same row shape and concealment as the Pet care widget) and the last vet visit (`vet_visit` entries, not deleted, not in the future) only with medical view. Members only (42501 otherwise). Brings schedules up to date like the widget.
- `public.my_storage_by_feature()` and `public.home_storage_by_feature(home)` (storage managers only, 42501 otherwise): bytes in use, recoverable deleted bytes and files in use, grouped by feature. `pet_photo` and `pet_medical_attachment` are both "pets", so a storage manager without medical view cannot tell whether medical files exist. Pending and purged files do not count; the features add up to the pool's counted bytes.
- `private.home_member_activity` (no API access), `public.record_home_visit(home)` (silent no-op for non-members, children, deactivated accounts; at most one write per member per day, never moves back), `public.home_member_last_active(home)` (buckets, managers only).

Web:

- Pets: `readPetCardFacts` (`pets/data.ts`, shape in `pets/care-shapes.ts`); `PetsView` shows "Next: {care} · {when}" with an Overdue badge, "No care planned", and "Last vet visit: {date}". If the facts cannot be read, the plain cards still show.
- Points: `nextRewardGoal` in `packages/domain/points` (cheapest redeemable reward not yet affordable; full ring when all are affordable; none when no reward is redeemable). `BalanceRing` (`components/points/balance-ring.tsx`) on the points page, using the shared `ProgressRing` (accent, success colour when full). Numbers are always printed; the ring is decorative.
- Members: `recordHomeVisit` runs in the Home layout (best effort, never blocks); `getMemberLastActive` is read on the members page only when the engine grants `home.members.remove`; `MemberDirectory` shows the bucket.
- Storage: `getMyStorageByFeature` / `getHomeStorageByFeature`, `toFeatureUsage` / `featureShare` (pure, tested), `StorageFeatureList` card "What takes space" on both storage pages, a bar per feature (share of what the pool holds) plus size and file count as text.
- i18n en/nl keys added (Storage, Pets, Points, Members).

Not built here: option 2B (multiple rings in one card) belongs to another thread.

## Tests

Local, relevant only (per the S34+ testing rule): prettier, eslint (changed web files, domain, db tests), `tsc` web and domain, vitest for storage, pets, points, members, i18n and the token/RTL guards (all pass), domain points tests (pass), and the DB file `tests/db/rls/data_backed_cards.test.sql` plus the storage, pets, pet-care, member-profile and baseline DB files on a local PostgreSQL 16 cluster (pass). Database types regenerated. Full suite runs on CI.

New tests: `data_backed_cards.test.sql` (access, concealment, medical view grant/revoke, vet visit rules, isolation, forged ids, storage grouping and totals, last-active recording, buckets and boundaries, managers only, capability grant/revoke, children, deactivated, membership end), `usage-view.test.ts`, `storage.test.tsx`, `pets.test.tsx`, `balance-ring.test.tsx`, `points.test.ts` (domain), `members.test.tsx`, `last-active-view.test.ts`.

## Review

Verdict CHANGES_REQUIRED (0 BLOCKER, 1 HIGH, 3 MEDIUM, 4 LOW), `reviews/steps/U19-review.md`. Fixed and re-verified locally (DB file, storage/points tests, lint, tsc, types check):

- HIGH-1: the Home "pets" file count could reveal how many medical files exist (pet photos are visible to all). Now `home_storage_by_feature` returns a null pets file count for a storage manager without pet medical view; the page then shows only the size. DB and UI tests added.
- MEDIUM-1: an Administrator with removeMembers saw the Owner's and other Administrators' last activity. Now only members the caller may remove (Owner: all adults; Administrator: Members only). DB test added.
- LOW-3: the ring no longer shows a negative number (owed points stay in the totals below).

Left open (noted for Ward):

- MEDIUM-2: the member's own last-active day is not in their privacy export and not shown to them. Follow-up if Ward keeps the feature.
- MEDIUM-3: the privacy rule above is a conservative default picked in this step; Ward can change it.
- LOW-1: visits are recorded when a Home page is rendered by the server (layout), so client-side navigation inside the same Home on the same day is not counted again (harmless: day granularity).
- LOW-2: the next-care lookup has no upper date bound; occurrences only exist up to the 7-day horizon, so it stays small.
- LOW-4: no test for a Home pending deletion (the membership view already hides those Homes, so every function answers as for a non-member).
