# Review: fix/goal-widget-sizing

Verdict: CHANGES_REQUIRED (one HIGH; otherwise sound)

## Requirements check

- goal-progress default/min 3 rows (264+40 px region, 3 rows = 3*88+2*20 = 304px): meets "compact, not oversized". Default h=3 satisfies minH=3 at lg, md, sm.
- goals list/rings: editor minimum 3 rows via variantMinimum. It is used: dashboard-editor.tsx:592 feeds it into RGL minH (max of type minH and variant min). Defaults satisfy it: list lg/md 4, sm 5; rings 3/3/3. Compact keeps 2 (variantMinimum returns null). Good.
- withWidgetConfig variant-switch sizes are untouched and all >= new minimums.

## Findings

### HIGH - Narrowing goal-progress maxW/maxH invalidates saved layouts

widgets.ts: goal-progress went from habitSizes (lg maxW 12, maxH 10; md maxW 6; sm maxH 10) to lg maxW 8/maxH 6, md maxW 6/maxH 6, sm maxH 6. layout.ts:150 (checkLayout) rejects any placement with w > maxW or h > maxH with issue "size", while readLayout (layout.ts:217) silently clamps. Any saved layout where a user enlarged a goal-progress widget (lg w 9-12, or h 7-10) now fails strict validation on save/validate, and is clamped on read (visible resize, possible reflow). h=4 and the minimum change are fine (4 is within [3,6]; the old saved minH was 3 too). The brief says only minimum/default should change; the max cut is unrequested and the comment in variants.ts itself states type bounds are kept as saved-layout limits so nothing saved earlier becomes invalid. Remediation: keep the old maxW/maxH (12/6/10 as in habitSizes, i.e. only change w/h defaults; minW/minH are already 3). Optionally cap via variantMinimum-style editor-only limits if a smaller max is wanted.

### MEDIUM - Saved goals widgets at h=2 in list/rings become sub-minimum in the editor only

Type minH stays 2 (correct for validity), so existing list/rings layouts with h=2 remain valid and render cut off until edited; in the editor RGL minH=3 applies to a placement with h=2 (RGL typically clamps on next interaction, behaviour is not tested). Acceptable per the "saved layouts stay valid" design, but add a test or note; consider that the render path is not fixed for already-saved small widgets.

### LOW - Test coverage

- variants.test.ts covers variantMinimum for goals only; no test asserts goal-progress sizes (default h=3, minH=3) or that every widget default placement satisfies its type minimum plus variantMinimum (a generic invariant test over widgetRegistry x widgetVariants would guard regressions).
- No test that checkLayout still accepts goal-progress h=4 and rejects/accepts expected bounds (would have caught the HIGH).
- basic-layouts.ts still places goal-progress at h=4 (lines ~133, ~150): valid, but leaves oversized cards in templates; consider h=3 for consistency (not required).
- Duplicate "3 rows" literals in variants.ts across lg/md/sm; a small helper would reduce repetition. Minor.

### LOW - Hygiene

Brief file under plans/steps is fine. No security, RLS, i18n or accessibility impact. Run pnpm typecheck/test was not part of this read-only review.
