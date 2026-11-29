# Independent review: UX demo data for shopping and pets

Branch: feat/demo-data-shopping-meals-pets (diff against origin/main). Reviewer: independent agent, fresh context. Scope: pets-view.tsx fix, demo-data.ts seeds, shopping-pets-mobile.spec.ts, docs paragraph. I did not run the E2E suite (needs Supabase); checks below are by reading code and schemas.

## Verdict: PASS

No BLOCKER or HIGH findings. Two LOW and one MEDIUM test-strength note.

## Explicit checks

- Requirements and scope: one coherent change, no product spec, migration, workflow or config files touched. PASS.
- Payloads vs schemas: PASS.
  - Shopping list `{id,name,homeId}` matches `createListSchema` (strict). Category `{id,name}` matches. Items batch matches `addRowSchema`: quantity strings ("2", "500") valid, unit "l"/"g" are in `shoppingUnits`, unit only ever appears with a quantity, `packaging:null`, `allowDuplicate:false`. Longest item name is 80 chars (limit 200), notes under 500, 6 items (limit 100), 3 categories (limit 30), list name under 60.
  - Pets: POST `{id,homeId,name}` matches `createPetSchema`; name is 49 chars (limit 80). Profile body has every `petProfileSchema` key; `speciesLabel:""` becomes null (needed since species is not "other"); age with `ageRecordedOn`, weight with `weightUnit`, no `birthDate` alongside age, `unknown:[]`: all pass the superRefine rules. Revision 1 is the value after create.
- Route verbs: pets update is `PATCH` in `[petId]/route.ts`; the helper's `method` parameter defaults to "post", so existing callers are unchanged. Error text now uses the real verb. PASS.
- Synthetic-only data: names, "Dr. Peeters", "+32 3 555 01 01", clinic name are invented; accounts come from `registerConfirmed`. PASS. (Fictional vet phone is not a real-looking number from a known provider; acceptable.)
- Security and isolation: all seeding goes through the app API with the signed-in session, so RLS and permissions apply; no service-role use. PASS.
- Secrets: none.

## Accessibility and RTL of the changed markup

- `line-clamp-2` is CSS only; the full name stays in the DOM, so screen readers read it whole and the whole card link is named by it. The detail page shows the full name. No `title` attribute is needed: it is not available on touch or to keyboard users and would duplicate the accessible name. Do not add one.
- `<bdi>` stays inside the clamped span, so a name in another script isolates correctly. `break-words` plus `min-w-0` on both the `li` (grid item) and the inner flex span lets unbroken strings wrap. `line-clamp` uses logical inline layout, so it is RTL-safe. PASS.
- Sighted trade-off: a name longer than two lines at 320 px is cut with an ellipsis in the list only (limit 80 characters). Acceptable; the full name is one tap away.

## Findings

1. MEDIUM, tests/e2e/specs/shopping-pets-mobile.spec.ts:70-76. The only assertion that can fail for the pet-card fix is the generic sideways-overflow check, and it only runs when `scrollWidth > clientWidth`. If a future change keeps the page from scrolling but clips the long card (overflow hidden) it passes. Remediation: also assert the long-name card box fits (`getByTestId("pet-card")` `boundingBox().width <= 320`) and that the long name's full text is present on the detail page (`getByText("Sir Reginald Fluffington the Third of Westminster")` visible).
2. LOW, spec lines 71-75. `visit` for `/add-several` and the three pet detail pages passes no `title`, so those pages are only checked for status < 400 and overflow; an error state or empty page rendered with status 200 would pass. Remediation: pass a distinctive visible text (pet name, "Add several" heading text) for each.
3. LOW, tests/e2e/support/demo-data.ts:~305. `ageRecordedOn`/`weightRecordedOn` use `demoDay(0)` in Europe/Brussels. If the database or API refuses "recorded in the future" relative to UTC around midnight, seeding could fail intermittently. I found no such check in the schema (only date validity), so this is theoretical; noted for flakiness only.

## Other notes (no action needed)

- Seeding is sequential (about 10 requests per list, 3 to 6 per pet) and run twice for light and dark with a 4-minute timeout: fine.
- Both scheme tests register separate accounts, so no shared state between runs.
- `getByText(...).first()` could match a hidden duplicate in principle; paired with `toBeVisible` it is acceptable.
- Docs paragraph is accurate (seed names, signatures, `SHOPPING_SHOTS`); it is under `docs/` but the PR also touches `tests/`, so it correctly goes through the normal PR flow.

## Remaining risks and test gaps

- E2E not executed by this review; CI must show the new spec green in both schemes.
- No unit/component test pins the `min-w-0`/clamp classes; coverage depends on the E2E overflow check (see finding 1).
- Only 320 px is exercised; 360-768 px grid breakpoints (`sm:grid-cols-2`) are not covered by this spec.

## Follow-up by the implementer

- MEDIUM fixed: the spec now asserts every pet card is at most 320 px wide and that the long name is visible in full on its detail page.
- LOW accepted: the add-several page and the pet detail pages are checked for status and overflow only.
