# U1 review (fix stale lists after create)

Verdict: CHANGES_REQUIRED

Local run: `vitest run src/components/shopping src/components/pets` gives 3 files, 46 tests, all pass.

The push-instead-of-refresh fix is sound. The quick-add rewrite introduces regressions.

## HIGH

1. `shopping/quick-add.tsx` (submit, about lines 140-160): "Add anyway" loses quantity and unit.
   - `submit` clears `name`, `quantity` and `unit` before `add.mutate`. On the `duplicate` outcome only `name` is restored.
   - "Add anyway" calls `submit(true, duplicate)`. It rebuilds `extra` from the now-empty `quantity` and `unit`, so the item is added without them.
   - Category survives because it is never cleared, so the result is inconsistent.
   - Fix: keep the full pending payload (`id`, `value`, `extra`) in the duplicate and failed-attempt state, and have "Add anyway" and retry resend that payload. Alternatively, restore quantity and unit on duplicate and on error.

2. `shopping/quick-add.tsx`: per-call `mutate` callbacks do not fire for superseded mutations.
   - In TanStack Query v5, `mutate(vars, { onSuccess, onError })` callbacks fire only for the observer's latest mutation. With fast typing (the very scenario this change targets), the first add's `onSuccess` and `onError` never run when a second `mutate` is queued behind it.
   - Consequences: `failedAttempt` is never recorded for a failed first add, so the lost-answer retry protection (same id) silently does not apply. `failedAttempt` also is not cleared on success.
   - Fix: move this bookkeeping into the hook-level `onSuccess` and `onError`, which run per mutation. Or track attempts in a `Map<id, payload>` in `mutationFn` (a `try/catch` there is enough).

## MEDIUM

3. `shopping/quick-add.tsx`: `failedAttempt` is keyed by name only, so the id can be reused for a different payload.
   - Retrying "Milk" with a different quantity, unit or category reuses the old id.
   - If the earlier request did commit (a lost answer), the server answers `exists` and the new details are silently dropped. The hook treats `exists` as success.
   - Fix: key on a hash of the whole payload (value, allowDuplicate and `extra`), or store the full payload as in item 1.
   - Related: `allowDuplicate` also differs between the original add and "Add anyway". That is fine only because the first add did not create the item. A lost-answer duplicate is not covered.

4. `shopping/quick-add.tsx`: `failedAttempt` is a single slot.
   - Two overlapping failures overwrite each other, so only the last one is retry-safe.
   - Restoring the name only when the field is empty means that if the person already typed the next item, the failed item is lost and only the error message remains.
   - Fix: keep the failed items in a visible list or queue, or a map keyed by payload.

5. Tests are thin for the riskiest paths.
   - Shopping: the only new test checks that the field clears. It does not check id reuse on retry, "Add anyway" payload, or failure restore. Its final assertion (`fetchMock` called once) does not prove the second typed item was not merged.
   - Missing coverage: `new-task` preselect after the first list is created; push-without-refresh for the shopping, habit and goal hooks (only the pet create path is tested); the early `return` in the goal-series branch.
   - Add tests for each of these.

## LOW

6. Next.js client router cache and shared layouts.
   - Dropping `router.refresh()` is correct for the new page, which is fetched dynamically.
   - A layout shared between the old and new route is not re-rendered on `push`. Any server-rendered data in a shared layout (counts, nav badges, the lists overview) can stay stale. Back navigation can also show a cached overview.
   - Previously `refresh()` hid this. Check that no shared layout shows counts. If one does, push first and refresh after the transition settles, or tag-revalidate on the server.

7. `use-*-mutation.ts` (four copies): `onSuccess` is typed `=> unknown` and a path is detected with `typeof === "string"`.
   - Any callback that accidentally returns a string will navigate.
   - The hook logic is duplicated four times.
   - Fix: use an explicit discriminated return type such as `{ open: string }`, or a separate `openAfter` parameter. Consider extracting a shared helper.

8. `shopping/quick-add.tsx`: the submit button is no longer disabled or loading.
   - Double Enter or double click on a cleared field shows the "required" field error, which flickers.
   - `aria-busy` on the input is a weak substitute for a status announcement.

9. `tasks/new-task.tsx:197`: the key `${formKey}:${firstList}` remounts the form when the default list changes, which discards any in-progress input.
   - This is acceptable because the change only happens after a list is created.
   - Still, preserve the typed title by creating the list with the form's current title state.

## Remaining risks

- The server idempotency contract for item ids (`exists` semantics, behavior for a soft-deleted id) was not verified in the diff.
- No Playwright coverage, so the real navigation-cancel behavior is untested here.
- Security: no new issues found. Only client navigation and ids change, and the server still enforces permissions.
