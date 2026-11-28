# Independent review: UX habits mobile (feat/ui-habits-mobile-examples, eacc1e2 vs origin/main)

Verdict: PASS

Scope reviewed: dashboard-grid.tsx, habit-row.tsx, tests/e2e/support/demo-data.ts, tests/e2e/specs/habits-mobile.spec.ts, docs/development.md. Product specification untouched. I did not run the tests; I checked the Tailwind output in `apps/web/.next/static/chunks/0vmfo5cs4d23u.css` and read the code.

## Findings

No BLOCKER or HIGH findings.

- LOW, apps/web/src/components/dashboard/dashboard-grid.tsx:80. Tailwind v4 compiles `@max-[639px]/dashboard` to `@container dashboard not (min-width:639px)`, which is width < 639px. A container between 639px and 640px (fractional widths) gets neither the stacked rules (h-auto, overflow-visible) nor the grid (`@min-[640px]`). The list is flex-col there with fixed-height widgets (`h-full` of an auto-height li). The cut-off content only shows in that 1px band. Fix: use `@max-[39.99rem]` or pair a `@min-[640px]` reset. Not blocking.
- LOW, dashboard-grid.tsx:80. `[&_article]` is a descendant selector, so `h-auto` applies to any `<article>` nested inside a widget, such as recipe or goal cards. `[&_article>div:last-child]:overflow-visible` has the same reach. That is mostly harmless (h-full on nested cards was rarely meaningful) but wider than intended. Prefer a child combinator, `[&>article]` on the `li`, or a `data-` hook on WidgetFrame.
- LOW, tests/e2e/specs/habits-mobile.spec.ts:~75. The dashboard test asserts only that no widget body clips. It does not assert the stacked layout (for example, widgets share the same x and increasing y at 320px). It also does not assert the ≥640px grid is unchanged. The clip check would still catch a regression back to fixed heights, so the gap is small.
- LOW, spec:~66. `.dispatchEvent("click")` on the gallery card button bypasses actionability checks. It is documented by neighbouring specs as a workaround, but it hides a real overlap or visibility problem. Add a short comment explaining why it is needed.
- LOW, spec/demo-data. The seeding makes about 6 habits x 2 contexts plus 11 check-ins, all sequential, against a 3-minute timeout. This is acceptable, but could be flaky on a slow CI. `demoDay` uses Europe/Brussels while the browser context is also set to Brussels, which is consistent. Near midnight, `new Date()` versus server "today" could differ for a backdating edge (check-in 5 days ago is well inside the 7-day limit, so low risk).
- LOW, spec. `HABITS_SHOTS` requires the directory to exist, and nothing creates it. Add `mkdirSync(dir, { recursive: true })` or document it. `docs/development.md` says it "writes a screenshot per step" without mentioning this.

## Checks

- Tailwind variants compile: Yes. The built CSS contains `@container dashboard (min-width:640px)` and `(min-width:1024px)` rules, plus `@container dashboard not (min-width:639px){ .…[&_article]:h-auto article{height:auto} .…[&_article>div:last-child]:overflow-visible article>div:last-child{overflow:visible} }`. `@container/dashboard` emits `container:dashboard/inline-size`. The built file is from the working build and matches the source. Specificity of the overrides is higher than `.h-full` and `.overflow-auto` on the frame, so they win. A mobile order is the DOM order, so the `--dash-sm-*` variables are no longer needed; the removed `[grid-column:var(--dash-sm-*)]` is dead and unused.
- Edit mode not affected: The editor renders `WidgetFrame` from dashboard-editor.tsx (line ~879) outside the `ol` and outside `@container/dashboard`. The change is scoped by the variants on the view `li`. `WidgetFrame` itself is unchanged (`h-full`, `overflow-auto` body), so edit-mode previews behave as before. The `.test.tsx` for WidgetFrame is unaffected.
- Other container queries: Unnamed queries match the nearest ancestor container of any name. Naming the wrapper does not change this. `widget-empty.tsx` already uses `/widget`, and `@container/widget` on each article is nearer than the wrapper anyway. `chore-schedule-widget` defines its own `@container`. No query resolves differently than before.
- Requirements: Behaviour is a presentation fix only. No product behaviour changed. The spec is not touched.
- Cross-Home isolation: The seed helper posts as the signed-in user. It seeds a personal context and then the user's own Home (via the existing `createHomeFor` helper), through the public API, so RLS and permissions apply. The change adds no new access paths and no new tests of cross-Home denial (not in scope).
- Permissions: No change. The helper does not use the service role.
- Secrets: None in the diff. Accounts come from the existing `registerConfirmed` helper; data is synthetic (made-up names); the origin header is set for the CSRF check.
- Accessibility: Stacked, content-height cards remove nested scrolling, which is better for touch and for screen magnification. `hyphens:manual` on the habit name keeps the `overflow-wrap:anywhere` fallback, so long words wrap without inserted hyphens. Heading order and landmarks are untouched. The test does not run axe on the new states (existing suites cover them).
- Performance: Pure CSS; no new JS. Container-query evaluation cost is negligible. The test is heavy (many page loads) and sits inside a 3-minute timeout.
- Test coverage gaps: See the LOW findings above. There is no unit/visual coverage at 639/640px or 1024px for the grid. There is no test that hidden-empty widgets (`data-widget-empty=hide`) behave in flex-col layout (the `hidden` class still applies, so it collapses, but there is no assertion).
- Docs: The development.md section is accurate and consistent with the code. It adds a mention of `HABITS_SHOTS`.

## Remaining risks

- Subpixel band at 639px (LOW). Descendant `article` selector reach (LOW).
- CI timing of the single long E2E test.
