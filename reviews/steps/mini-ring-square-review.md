# Review: square Mini ring card

Verdict: PASS (no BLOCKER or HIGH findings)

## Checks

- CSS logic: the wrapper (`container-type:size`, `h-full w-full`, centred) measures the grid cell. The article is `size-[min(100cqw,100cqh)]`, so it is the largest centred square. `cq` units on the article resolve against the wrapper, because an element is not its own query container. This is correct. The ring `36cqw` resolves against the article's own `@container/widget` (inline-size), so it scales with the card.
- Size containment: the wrapper has no content-based size. It relies on `li` being a grid item with a definite area, and `h-full` resolves against that area. This is fine on the fixed 88px rows. It is only applied at >=640px, so the phone is not collapsed to 0 height.
- Phone: the wrapper is a plain flex box, and the article gets `h-auto flex-1` plus a visible-overflow body, which mirrors the li rules that no longer match the nested article (`[&>article]`). Duplication is necessary and correct. Width follows the column, height follows content, so it is not square on the phone, as intended.
- RTL: no physical left/right classes. The centring is symmetric. OK.
- Saved layouts: lg w=3 and md w=2 and 3 stay inside the new min/max. maxH 3 -> 4 (lg) only widens. The old "w:2 -> 3" migration test was rewritten correctly. Placement defaults and tests match the registry.

## Findings

- MEDIUM, `dashboard-grid.tsx` ~L218-225 / `mini-ring.tsx` L195: no test covers the new behaviour. jsdom cannot evaluate container queries, but there is no `square` prop test (wrapper present, article class applied, non-square widgets unchanged) and no Playwright/visual check of 2x2, 3x2, 4x4 and phone. Add at least a render test and a browser check that article width == height for several sizes.
- MEDIUM, `mini-ring.tsx` L195: the ring is a fixed 36% of card width, but the number and name text beside/below it are not scaled or clamped. At lg 2x2 the card is about 150px square, and long localized names (nl) or large numbers could overflow or truncate. Verify visually, and consider clamping with `max()` or `line-clamp`.
- LOW, `dashboard-grid.tsx` ~L172: in edit mode, the cell-based selection, drop outline and resize affordances (if any are tied to the `li`) may no longer coincide with the visible card when the cell is not square (for example 4x2). Confirm the edit UX. Keyboard move/resize still works because it acts on the cell.
- LOW, `dashboard-grid.tsx` L222: the long Tailwind arbitrary-variant string duplicates the one on the `li` (including the `39.99rem` vs `640px` boundary, which is pre-existing). Consider a shared constant or a `data-` attribute to keep them in sync.
- LOW, `widgets.ts`: the sm entry has `maxH: 4` while the lg/md maxima are 4/3, so a tall cell is mostly empty margin. Square-fit makes extra height useless, so consider maxH equal to maxW for md/lg.

## Remaining risks / test gaps

Visual and a11y (axe, focus ring on a smaller centred card, menu button position) are unverified for the nested wrapper. The `@container/widget` article is now inside another container, which is harmless but worth a smoke test.
