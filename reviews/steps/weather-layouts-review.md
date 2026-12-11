# Review: weather-layouts.diff

Verdict: CHANGES_REQUIRED (0 BLOCKER, 1 HIGH, 2 MEDIUM, 3 LOW). Vitest src/components/weather: 5/5 pass. Layout was reasoned from source and CSS, not rendered in a browser.

## HIGH

1. weather-widget.tsx (today layout, ~L110-135): content can clip at the minimum desktop size. Weather minW is 2 columns (widgets.ts, weather sizes), which on a 12-col grid is roughly 154px wide. After the card body's px-4 and the panel's own px-4, about 90px remains. The 4rem icon, 2.5rem temperature, wrapped place name, the long details string (feels / wind / high-low / rain, about 5-6 lines) and the 3-line credit add up to roughly 290px or more. The cell is 304px high, minus the frame padding, minus the panel's py-3. The frame body is overflow-hidden, so the credit link or details are cut off. Remediation: lower the padding at narrow widths (drop the panel's px-4 or use px-3), stack the icon above the temperature rather than beside it, and/or let the details drop the lowest-priority parts. Verify in a browser at ~154px and ~250px widths with a long place name.

## MEDIUM

1. Both layouts: the card body sets `[overflow-wrap:anywhere]` (widget-frame, dashboard-grid.tsx), which makes the min-content of flex items near zero. `flex-wrap` on the icon/temperature row therefore never wraps the text group below the icon. Instead, "12°" and "Thunderstorm" break mid-word, letter by letter, in a narrow column (the 2.5rem temperature in today is the worst case). Remediation: give the temperature/text group a sensible `min-w-[Nch]` or `basis`, so the row wraps before breaking, or set `[overflow-wrap:normal]` plus `break-words` only on the place and details text.
2. compact layout: `pe-8` is applied to the whole icon row, and the compact cell is 196px high (~162px body). With a narrow card (~122px), the width left is about 90px, and the place plus the credit wrap to 2-3 lines each. It probably fits (~125px), but with no margin. Apply `pe-8` only to the first line that the menu overlaps, and check at the minimum size.

## LOW

1. Accessibility: the temperature and the condition are sibling spans in a flex `<p>` with no whitespace. Screen readers may read "12°Rain". The old compact markup had `{" "}`. Add a space or a visually hidden separator. Tests assert "12°Rain", which locks this in.
2. weather-widget.tsx: `data-scaled-outer` / `data-scaled-inner` are kept on elements that are no longer ScaledBox. The phone rule in dashboard-grid.tsx still matches them harmlessly (`w-full!`, container-type normal), but the hooks are now misleading. Remove them, or comment why they are kept. Also, `text-[0.6875rem]` is a hardcoded size where the other text uses tokens.
3. Tests: no new test covers the done-condition (no ScaledBox, no truncation classes, credit link present in compact and today, place shown in both). The existing tests still pass but do not assert the compact credit link or the place name. Add small assertions and an axe check for compact and today.

## Checks

- Accent tokens used (`bg-accent-subtle`, `text-accent-fg`), no gradient: OK.
- Credit link kept with `rel=noopener noreferrer`: OK.
- Phone layout: article `h-auto`, body overflow-visible, so heights follow the content: OK.
- No ellipsis/truncate/line-clamp left: OK.
