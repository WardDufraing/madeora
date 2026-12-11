# Widget redesign review (calm frame)

Verdict: CHANGES_REQUIRED

Reviewed: /tmp/widget-redesign.diff against plans/steps/widget-redesign-brief.md and CLAUDE.md. Read-only; tests not run.

## Findings

### HIGH-1 Edit-mode controls are hidden on hover-capable devices (dashboard-editor.tsx ~847-895, dashboard-grid.tsx:186)

The editor reuses `WidgetFrame` and passes the drag handle, the "Hidden" badge and the "Hides when empty" badge as `actions`.
The new wrapper makes all of these `opacity-0` on mouse devices until hover or focus-within. Impact: in edit mode on desktop
the drag handle (the main way to arrange widgets) and the status badges are invisible, so state such as "hidden" cannot be
seen at a glance and the handle cannot be discovered. The brief only intends the three-dot menu to be revealed.
Fix: add a `revealActions` prop (default false), set only by `WidgetShell`, or put the reveal classes on the menu in
`WidgetShell` instead of the shared frame. Add a test for both modes.

### HIGH-2 Chevron points up in RTL, and the RTL selector is invalid (globals.css:330-341)

`&:dir(rtl)` is nested inside `&::after`, which compiles to `::after:dir(rtl)`. A pseudo-class after a pseudo-element is
invalid, so the rule is dropped and the chevron points the wrong way (it still points right in RTL). If the selector were
valid, `rotate(135deg)` is also wrong: the left+bottom corner already sits at 135 degrees, so it needs `rotate(45deg)` to point left.
Impact: CLAUDE.md requires RTL-safe output and the comment claims the chevron flips. Fix: put the rule on the element,
`&:dir(rtl)::after { transform: rotate(45deg); }`, or use `[dir="rtl"] &::after`. Add a CSS or computed-style test.
Note: the repo has no other `:dir()` usage, so also confirm Tailwind v4 and the browser target accept it.

### MEDIUM-1 Hover reveal depends on opacity only, with no touch or hybrid fallback (dashboard-grid.tsx:186)

`@media(hover:hover)` tests the primary input. Hybrid laptops with a touchscreen get opacity-0 and cannot reveal the menu by
touch tap on an empty card area (tap triggers :hover only briefly). Keyboard reveal via `focus-within` works, and the menu stays
visible while expanded (`has-[[aria-expanded=true]]`), which is good. Consider `@media(hover:hover) and (pointer:fine)`
and confirm the menu button is reachable by touch on hybrids. Also `has-[...]:opacity-100` is applied on the actions
wrapper, so it works only when the trigger is a descendant; verify OverflowMenu sets aria-expanded on its trigger, not a wrapper.

### MEDIUM-2 Muted title contrast and size (dashboard-grid.tsx:177)

Title is `text-helper font-semibold text-fg-muted`. This is the card's heading and its only visible name, so it needs 4.5:1 on
`bg-surface` in light and dark. No contrast check is in the diff. Verify the `fg-muted`/`surface` pair against the token
table, or use `text-fg` at small size if it is under 4.5:1. The widget `Home` source name also lives in the title.

### MEDIUM-3 `widget-link` hover animates `gap` (globals.css:326-345)

Animating `gap` causes layout (a reflow per frame) and shifts wrapped links. No `prefers-reduced-motion` guard.
Fix: drop the gap change; use `transform: translateX` on the chevron (and `:dir(rtl)` mirrored) or only underline. Reduced
motion should disable the transition if the project does this elsewhere.

### MEDIUM-4 No focus style or forced-colors handling in `widget-link`

It depends on the global `:focus-visible` (globals.css:41). Verify the outline is visible on a link without a pill
background and not clipped by the body's `overflow-hidden/auto`. In forced-colors the chevron uses `currentColor`
so it follows LinkText; fine. Link text under `font-semibold` accent-fg on surface needs the same contrast check.

### LOW-1 Touch target is 2rem (globals.css:319)

Down from 2.5rem (`link-action`). Meets WCAG 2.2 AA minimum (24px) but is below the 44px project convention on touch.
Consider `@media(pointer:coarse){min-height:2.75rem}`.

### LOW-2 Editor preview has no icon (dashboard-editor.tsx:847)

`WidgetFrame` in the editor does not get `moduleIcon`, so edit and view modes differ. Share `moduleIcon` from a small module or note it.

### LOW-3 `moduleIcon` is a growing switch in a client component (widget-shell.tsx:31-64)

It imports ten icons into the client bundle and must be kept in sync with the widget registry. A `Record<WidgetType, ...>`
typed against the registry would give compile-time coverage. Icon is `aria-hidden` and inherits `text-fg-muted`, which is right.

### LOW-4 Decorative `h2` spacing change affects `bare` and `compact` branches only partly

Body `pt-3` became `pt-2` for the titled case; confirm there is no visual regression for widgets that draw their own top
content (screenshots were not part of the diff).

## Test gaps

- `widget-frame.test.tsx` was not updated: no test for the `icon` prop (rendered `aria-hidden`, heading name unchanged),
  no test that actions render in the DOM and stay focusable (opacity-only reveal), none for the reveal classes.
- No test that the editor's drag handle and badges stay visible (see HIGH-1).
- No RTL test for the chevron; jsdom cannot compute it, so use a Playwright computed-style or screenshot check in `dir=rtl`.
- No axe run on a dashboard with muted titles; no E2E check that the menu appears on keyboard focus and stays when open.
- No check that remaining `link-action` usages in widgets are only add/save actions (e.g. shopping-widget.tsx, chore-schedule-widget.tsx still use it).

## Checks passed

Reveal uses focus-within and aria-expanded, so keyboard users can reach the menu; the element stays in layout (no shift); touch
keeps it visible; no new dependencies; colours come from tokens; accessible names are unchanged; the icons are decorative.
