# Customize button next to the context switcher

Scope: move the dashboard "Customize" button from the page body into the top bar, beside the Personal/Home context switcher. Widget internals untouched.

Design: `AppShell` header renders an empty slot (`#header-actions`, hidden when empty). `DashboardBoard` portals the Customize button into it (via `useSyncExternalStore`, SSR-safe; falls back to in-place when no slot). Small size; the switcher already truncates (`min-w-0`), so the row holds on phones/tablets. Ref focus return and testid unchanged.

Tests: dashboard + shell unit tests pass (incl. new slot test); tsc, eslint, prettier clean.

Review (reviews/steps/customize-next-to-switcher-review.md): CHANGES_REQUIRED, 0 BLOCKER, 1 HIGH. Fixed: constant moved to `shell/header-slot.ts` (no shell import in client bundle); switcher button capped at `min(60vw,100%)` so it shrinks beside the button; slot-ordering invariant documented. Not done: no visual check at 320–1024px; brief post-hydration move of the button (disabled until hydrated anyway).

Visual baselines regenerated on CI (header layout changed intentionally).

Baselines regenerated again after merging main (widget changes from other PRs).
