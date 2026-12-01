# Review: fix/dashboard-widget-sizing

Verdict: PASS (0 BLOCKER, 0 HIGH, 2 MEDIUM, 4 LOW)

Tests run: `pnpm exec vitest run src/dashboard src/components/dashboard` gave 19 files and 219 tests, all passing. I did not run lint, typecheck or the browser, so the "no scrollbar" and "menu not clipped" claims are unverified visually.

Done-condition check

1. No inner scrollbar at default sizes: plausible. Quick actions and Home members defaults are 3 rows, and the starters and basic layouts were updated consistently. Not browser-verified. Layouts already saved with quick-actions h=2 keep h=2, because it is still within minH.
2. First free spot: `placeNew` in geometry.ts scans rows then columns on lg/md and appends on sm. It is covered by tests, and `readLayout` reuses it for missing widgets.
3. Compact mini ring: the title is `sr-only` and the article keeps `aria-label`. The `overflow-hidden` on the frame is removed and an open menu lifts the card with `z-30`. The phone selector `[&>article>div:last-child]` still works, because the body stays the last child in both modes.
4. Gallery word-start search: implemented.
5. Edit panels moved below the grid: done.

Findings

MEDIUM

- apps/web/src/dashboard/widgets.ts (mini-ring `minW` 2 to 3 on lg/md) and layout.ts:150. `checkLayout` is strict and now rejects with issue "size" any stored or in-flight layout that has a mini-ring at w=2. `readLayout` clamps, so normal loading is fine. But a cached client draft, an undo/history snapshot or a stored template posted straight to `/api/v1/dashboard*` fails with a validation error. Remediation: confirm every route that calls `checkLayout` is only fed `readLayout` output, and add a test that `readLayout` turns a saved w=2 mini-ring into a `checkLayout`-valid layout with no overlap. Alternatively keep `minW` at 2 and change only the default.
- Test gaps. No test covers the new gallery word-start behaviour ("ring" must not match "goedkeuring", and multi-word queries are untested). No test covers `WidgetFrame compact` (sr-only h2, article name kept, menu still reachable). No test covers `placeNew` on md. Remediation: add a gallery test next to dashboard-board.test.tsx:871, a WidgetFrame test, and an md case.

LOW

- dashboard-grid.tsx and `WidgetFrame`: `has-[[aria-expanded=true]]` matches any descendant with `aria-expanded=true`, for example a disclosure inside a widget body, and not only the menu. Such a card also gets `relative z-30`, so it sits above its neighbours and possibly above sticky headers. Remediation: scope it with a data attribute on the OverflowMenu root, such as `data-open`, or confirm the z-30 stays below the nav and dialog layers.
- widget-shell.tsx and `WidgetFrame` compact: the body has a fixed `pt-8` even when there are no actions and no menu, which wastes space on a small card. Remediation: apply `pt-8` only when `actions` is present. The 56px ring at 2 rows is also not checked at the smallest width (w=3 on md), so check it visually.
- basic-layouts.ts: with quick-actions h=3 beside a welcome widget with h=2, the compact and Home layouts leave a 1-row gap under the welcome widget on lg. This is cosmetic; consider welcome h=3.
- mini-ring.tsx: `line-clamp-2` plus a 56px ring can overflow a 2-row card on md. Verify visually. Keep `title=` on the link, which is already there.
