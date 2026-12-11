# Review: Customize button next to the context switcher

Verdict: CHANGES_REQUIRED

Reviewed: /tmp/cust.diff (dashboard-board.tsx, dashboard-board.test.tsx, app-shell.tsx) plus surrounding code. I did not run the test suite or the build, and I did not view the UI at any width.

## Summary

The approach is reasonable. AppShell renders an empty `#header-actions` slot, and the dashboard portals its Customize button into it. `useSyncExternalStore` with a `null` server snapshot keeps hydration consistent. When no slot exists, the button falls back to rendering in place. Widget internals are untouched, security is unaffected (UI placement only), and the existing focus-return effect keeps working. The unmet part of the done-condition, "responsive on mobile/tablet", is neither verified nor tested, and the diff has real gaps in tests and structure.

## Findings

### HIGH-1: Responsiveness is not verified or tested (done-condition)

- File: app-shell.tsx, the header (`h-20 flex items-center gap-3`) and the slot (`shrink-0`).
- Impact: the header now holds the context switcher, the Customize button (`shrink-0`, no wrapping) and the `ms-auto` bell and account pill. On a 320-375px phone, or with a long Dutch label or Home name, there is no truncation or wrap strategy for the switcher or the slot. The row can overflow horizontally or squeeze the switcher. Nothing in the diff (no test, no breakpoint class, no screenshot or Playwright check) shows mobile or tablet behaviour. The required "responsive" criterion is unmet.
- Fix: verify at 320, 375, 768 and 1024px in `nl` and `en`. Let the switcher shrink (`min-w-0`, truncate), or collapse the button to a shorter or icon-with-accessible-name form on narrow screens. Add a Playwright viewport smoke check or a documented manual check.

### MEDIUM-1: Client component imports a server-component module just for a constant

- File: dashboard-board.tsx imports `HEADER_ACTIONS_ID` from `@/components/shell/app-shell`.
- Impact: `app-shell.tsx` has no `"use client"` directive and pulls in Sidebar, ContextSwitcher, account menu and others. Importing it from a client module drags that tree into the dashboard client bundle and the test module graph. It also couples the dashboard to the shell, and any future server-only import in the shell would break the build.
- Fix: move the constant to a tiny dependency-free module, e.g. `components/shell/header-slot.ts`. Import it from both places.

### MEDIUM-2: Test coverage is thin for the behaviour that moved

- File: dashboard-board.test.tsx. It adds one test, that the button lands in the slot.
- Missing:
  1. Focus return to the portaled button after the edit session ends. This is the "focus return preserved" criterion. The ref now points at a portaled node that unmounts when editing starts and remounts when it ends.
  2. A disabled-until-hydrated check in the slot.
  3. Cleanup and unmount behaviour of the portal.
  4. Fallback in place without a slot. Existing tests cover this implicitly, but it is not named.
  5. A real shell plus board composition, covering SSR and hydration.
- Also, the test appends the slot after `document.body` is set up, but the snapshot is read at render. That works only because the slot exists before `renderBoard()`. A slot that mounts after the board renders is never picked up, because `subscribeNever` never notifies. The code does not cover that ordering. It holds today only because the layout renders before page children, and that assumption is undocumented.
- Fix: add focus-return and slot-appears-late tests, or document the invariant at the helper.

### MEDIUM-3: Layout shift and remount on hydration

- File: dashboard-board.tsx, `CustomizeButton`.
- Impact: SSR and the first hydration render place the button in the body, because the server snapshot is `null`. After hydration it moves to the header. This causes a visible jump (a layout shift) and a DOM remount, and it can drop focus if the user tabbed in during the first render. The button is disabled before hydration, so the impact is mostly visual. It also leaves the header without the action in the server HTML.
- Fix: accept it and document it, or render a placeholder in the body until the portal is ready (no visible duplicate). Consider `useLayoutEffect`-style resolution, or hiding the in-body fallback until hydrated.

### LOW-1: Portal into a React-managed element, and `empty:hidden`

- The slot is an empty React-rendered div that React also portals into. This is supported. `empty:hidden` reacts correctly to the portaled child, but any whitespace or comment node would defeat it. The `{/* */}` comment is JSX and emits nothing, so it is fine today.

### LOW-2: Customize is now separated from related controls

- `dashboard-customize-other` ("Start my view" and "Edit shared") and the notice stay in the body. Two entry points to editing are now in different places. This is a UX consistency point for the owner, not a defect.

### LOW-3: Accessibility nuance

- The header button sits outside the `<main>` landmark and appears in tab order before the page content. That is acceptable and arguably intended. The label is bare "Customize" with no page context for screen readers. Consider an `aria-label` or description that names the dashboard. No keyboard trap or focus problem is introduced.

## Checks

- Requirements: Customize is placed in the header slot. Responsiveness is unproven (HIGH-1).
- Widget internals: unchanged.
- SSR and hydration: consistent, with a post-hydration jump (MEDIUM-3).
- Focus ref: preserved by the existing effect, but untested (MEDIUM-2).
- Edit-mode flow: the button is only rendered outside edit mode, so it unmounts while editing. This is the same as before.
- Security, authorization and cross-Home: not affected.
- Accessibility: no regressions found. Mobile and screen-reader checks were not performed.
- Maintainability: acceptable apart from MEDIUM-1.
