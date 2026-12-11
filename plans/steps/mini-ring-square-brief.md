# Mini ring square (brief)

Ward: the Mini ring should scale as a square (was always wider than tall); one widget holding several mini rings.

## Decisions

- Model: Sonnet is enough (CSS/sizing change, no auth/RLS).
- The Multi ring widget already exists (`multi-ring`, settings, gallery, tests) so no new widget is built. Nothing changed there.
- Mini ring card is now the largest square fitting its grid cell (tablet/desktop), centred, via `square` prop on `WidgetFrame` (size container wrapper, `min(100cqw,100cqh)`). On phone it keeps content height.
- Ring scales with the card (`36cqw`) instead of fixed 56px.
- Default size 2x2 (was 3x2), min width 2 (was 3); max unchanged except lg maxH 3→4, so earlier saved 3-wide rings stay valid.
- Edit mode (RGL frame) unchanged: still shows the cell shape with title.

## Files

dashboard-grid.tsx, widget-shell.tsx, mini-ring.tsx, widgets.ts, geometry.test.ts, layout.test.ts.

## Tests

Local: tsc, eslint, prettier, vitest (src/dashboard, src/components/dashboard) pass. Not checked visually in a browser.
