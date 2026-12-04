# U19 independent review: data-backed cards (branch `feat/data-backed-cards`)

Reviewer: independent agent with fresh context. Scope: the full diff against `origin/main` (31 files), the U19 brief, CLAUDE.md, spec lines 333-341 and 453-458, and the related migrations (pets, pet care, file storage, photos, account/Home deletion, child profiles, privacy exports, roles). No code changed. No full suites run. This is an AI review. It does not replace GitHub human approval.

## Verdict: CHANGES_REQUIRED

| Severity | Count |
| -------- | ----- |
| BLOCKER  | 0     |
| HIGH     | 1     |
| MEDIUM   | 3     |
| LOW      | 4     |

## Findings

### HIGH-1: storage per feature tells storage managers whether pet medical files exist

- **Where:** `supabase/migrations/20261224090000_data_backed_cards.sql:73-98` (`private.storage_feature`, `private.storage_usage_by_feature`) and `:113-127` (`public.home_storage_by_feature`). The UI is `apps/web/src/components/storage/storage-usage.tsx:155-162` (file count per feature).
- **Impact:** the pets migration has a binding rule (`20261116090000_pets.sql:21-22`): a person without medical view "never receives ... a medical entry, its count, type, date or existence, an attachment's name or file". The new code puts `pet_medical_attachment` into "pets" with `pet_photo` and returns `file_count`. But a pet has at most one photo (`pets.photo_file_id`), and every member sees pet photos on the pets page. So any storage manager (the Owner, or an Administrator granted `manageHomeSettings`, who by default has **no** medical view) can work out the number of medical attachments: pets `file_count` minus the number of pets with a photo. The DB test shows this directly. `tests/db/rls/data_backed_cards.test.sql:188` expects pets `[270, 0, 2]` for one pet photo and one medical file, and Bob (`manageHomeSettings`, no medical view) can read it at `:206-210`. `deleted_bytes` and the byte figures also show when medical files are added or removed (a trashed photo stays in the trash for 7 days). Nothing in the brief or comments raises this; they say the folding "never tells" anyone. That is not true.
- **Remediation:** decide per caller inside `home_storage_by_feature`. Without `private.pet_medical_can_view(p_home_id, v_user_id)`, do not return medical attachments as a separate amount anyone can trace. One option: return pets `file_count` as null (show size only) and fold medical bytes into one feature with no count. Another option: leave medical attachments out of the per-feature list and show them only in the pool total, which has always mixed everything. Add DB tests: a storage-manager Administrator without medical view cannot tell the medical count from the pets row (and adding or deleting a medical file does not change any count they can see). A medical viewer gets the full figures. Fix the comments in the migration header, the component and the brief.

### MEDIUM-1: "last active" is shown for members the viewer cannot manage, including the Owner

- **Where:** `supabase/migrations/20261224090000_data_backed_cards.sql:184-213` (filters only on `m.user_id <> v_user_id`), `apps/web/src/components/members/member-directory.tsx:100-101`, test `tests/db/rls/data_backed_cards.test.sql:287-291` ("Carol and the Owner, never himself").
- **Impact:** the brief bases the view on "member managers" (`removeMembers`). An Administrator with `removeMembers` cannot remove the Owner, and S12 role-hierarchy rules usually stop them acting on other Administrators. Even so, they see the Owner's and the other admins' activity. This reveals more than the management purpose needs. Spec 453-458 says "Managers see management controls only for capabilities actually granted to them", and 333-341 says not to reveal login recency without authorization.
- **Remediation:** return rows only for members the caller may remove under the same role-hierarchy rule the removal RPC uses (the Owner sees everyone; an Administrator sees only those they can remove). In the UI, also limit it to `manageable`. Add a DB test that an Administrator never gets the Owner's row or another Administrator's row.

### MEDIUM-2: new personal data is not in the privacy export, and the member cannot see it

- **Where:** new table `private.home_member_activity` (`...data_backed_cards.sql:140-146`). The privacy export (`20261126090000_privacy_exports.sql`, `account/home_profiles` around line 926, later redefined in `20261219090000_dashboard_drafts_history.sql`) is not extended.
- **Impact:** a per-Home activity day is personal data about the member. Managers can see it, but the member themself can see it nowhere: the function leaves out the caller (`m.user_id <> v_user_id`), and the data export leaves it out too. That gives poor transparency and data-access coverage for a tracking feature.
- **Remediation:** add `last_active_on` (per Home) to the user's export under `account/home_profiles` or its own section, with a test. Consider a line in member/privacy settings stating that Home managers see a coarse "last here" indicator. That is an owner decision; see MEDIUM-3.

### MEDIUM-3: the privacy rule for "last active" was chosen by the agent, and the owner has not confirmed it

- **Where:** `plans/steps/U19-brief.md` ("Privacy rule ... decision, conservative default"; "Ward may widen or narrow this later").
- **Impact:** the owner approved building the four items (4A). The spec does not define "last active", and 333-341 says "Show only existing, authorized status indicators" and not to "reveal their login recency". The implementation shows page-open recency, not sign-in recency, and it is careful. Even so, this is a new status indicator about adults, and CLAUDE.md requires that unresolved product or privacy decisions go to the owner and are not chosen silently. The rule is documented, not silent, but it has not been approved.
- **Remediation:** ask the owner to confirm, in the PR or an ADR, the audience (removal-capable managers vs the hierarchy-limited set in MEDIUM-1), the buckets, whether members are told, and whether there is an opt-out. Do this before merge.

### LOW-1: recording a visit in the Home layout (side effect during render, under-counts)

- **Where:** `apps/web/src/app/(app)/homes/[homeId]/layout.tsx:24-28`.
- **Impact:** a database write runs during a Server Component render. Next 16 does not re-render a shared layout on soft navigation inside the same Home, so a member who keeps a tab or PWA open across days and navigates on the client is recorded only on hard loads, refreshes and server-action revalidations. Managers may then see "this week" or "earlier" for someone who uses the app every day. Today's prefetch risk is low (no `loading.tsx`, so the dynamic layout is not prefetched), but adding a loading boundary or `prefetch` later could record visits for Homes that were never opened.
- **Remediation:** accept and document it, or record from a small client effect or route call once per Home per day. Add a comment that warns against prefetching this layout.

### LOW-2: the per-pet "next care" subquery has no upper date bound and an index needs checking

- **Where:** `...data_backed_cards.sql:37-52`.
- **Impact:** each pet scans all open occurrences from the window start onwards, ordered by a CASE expression. This is fine at current per-Home limits but is not index-friendly. The page also writes (`advance_pet_care_home`) on every render, as the widget does.
- **Remediation:** confirm there is an index on `pet_care_occurrences (activity_id, status, due_on)` or similar. Consider bounding `due_on` (for example by the schedule horizon).

### LOW-3: small points-ring display mismatch

- **Where:** `apps/web/src/components/points/balance-ring.tsx:33,43`.
- **Impact:** a negative balance prints the raw negative number inside the ring, while the text below clamps it to 0 ("0 of N points"). Numbers are not locale-formatted (the rest of the page does the same).
- **Remediation:** show the same clamped value in both places, or label the debt explicitly.

### LOW-4: test gaps

- No DB test that `record_home_visit` and `home_member_last_active` do nothing or return nothing for a Home pending deletion (the view hides it; worth asserting).
- No DB test for a storage manager without medical view (HIGH-1), and no test for an Administrator seeing the Owner's row being refused (MEDIUM-1).
- No test that a pet card does not show concealed medical care's `note` or title for a non-medical viewer _through `list_pet_card_facts`_ beyond what the facts section covers. Check that the occurrence `note` is null for a concealed next item.
- No E2E smoke for the new cards (acceptable for this step under the S34+ rule, but note it).

## Explicit checks

- **Requirements:** 1 met (next care and last vet visit; the vet visit only with medical view). 2 met (ring towards the cheapest redeemable unaffordable reward; full state; hidden with no rewards). 3 met as built, but see MEDIUM-1 and MEDIUM-3. 4 met functionally, but see HIGH-1. 5 mostly met: every new function checks access itself; the concealment gap is HIGH-1.
- **Cross-Home isolation:** good. `list_pet_card_facts` uses `require_pet_home` (42501 for non-members and forged ids). `home_storage_by_feature` uses `can_view_home_storage` and returns the same 42501 for a missing Home. `home_member_last_active` checks membership through `public.home_memberships` (a Home pending deletion is left out). `record_home_visit` is a silent no-op for a foreign or forged Home and only ever writes the caller's own membership. Tests cover foreign and forged ids.
- **Permissions:** `search_path=''` and `security definer` on all; `revoke ... from public, anon`; private helpers revoked from `authenticated`; the table has RLS enabled and no grants. Capability checks reuse `has_home_capability` (role and admin capability). The UI gating (`home.members.remove`, `home.storage.view`) only guides display; the database enforces access.
- **Privacy, last active:** day only, per Home, membership-scoped with a cascade, children and deactivated or pending-deletion accounts left out, the caller left out, coarse buckets, no oracle in `record_home_visit`. Concerns: MEDIUM-1, 2 and 3.
- **Privacy, medical:** the pets card is correct (the concealed title is null, same row shape as the widget, the vet visit only with medical view). The storage figures leak, see HIGH-1.
- **Secrets:** none added. Logs carry only error codes.
- **Input validation:** home ids are Zod-validated before the RPCs. RPC results are parsed (`petCardFactsShape`, `isLastActive`, `toFeatureUsage` folds unknown features and clamps negatives).
- **Migration safety:** additive only (a new table, new functions, no data rewrite). The timestamp sorts last. Rollback is to drop the functions and the table. Activity data is lost, which is acceptable.
- **Test coverage:** a good DB file (access, concealment, the medical grant and revoke, buckets and boundaries, capability grant and revoke, children, deactivated accounts, membership end), plus unit and component tests with axe. Gaps are listed in LOW-4.
- **Accessibility:** rings and bars are `aria-hidden` and the numbers are in text. The bucket is text, not colour. The overdue badge reuses `CareStatus`. The pets card link's accessible name gets longer (name, species, age, care, vet), which is acceptable.
- **Performance:** one extra RPC per Home layout render (a cheap upsert with a guarded update) and one per pets page. LOW-1 and LOW-2.
- **Maintainability:** clear comments and naming, shared helpers reused, i18n en and nl complete with ICU plurals, tokens only (`bg-accent`, `bg-track`), no hardcoded colours.

## Remaining risks

- Merging medical files into another category does not conceal them while photo counts are visible. Any future per-category figure needs the same check.
- The visit-recording semantics depend on how Next.js renders and prefetches layouts.
- The "last active" feature needs explicit owner approval of the privacy rule before release.
