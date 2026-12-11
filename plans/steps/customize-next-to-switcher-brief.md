# Customize button next to the context switcher

Scope: move the dashboard "Customize" button from the page body into the top bar, beside the Personal/Home context switcher. Widget internals untouched.

Design: `AppShell` header renders an empty slot (`#header-actions`, hidden when empty). `DashboardBoard` portals the Customize button into it (via `useSyncExternalStore`, SSR-safe; falls back to in-place when no slot). Small size; the switcher already truncates (`min-w-0`), so the row holds on phones/tablets. Ref focus return and testid unchanged.

Tests: dashboard + shell unit tests pass (incl. new slot test); tsc, eslint, prettier clean.
