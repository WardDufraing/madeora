# Independent review: Mini ring widget

Verdict: PASS (no BLOCKER, no HIGH)

Counts: BLOCKER 0, HIGH 0, MEDIUM 3, LOW 4

## Checks

- Requirements: widget type `mini-ring`, config {source, targetId, label}, three surfaces, sizes, both growth layouts, en+nl strings, settings and preview all present.
- Cross-Home isolation: reads go through `readGoal`/`readHabit` (viewer's own server Supabase session, RPC under RLS). Context check `value.homeId !== (home?.id ?? null)` and archived check match the Goal progress widget. Source-Home widgets resolve the Home from the viewer's current memberships (widget-content.tsx, case "mini-ring") and fall back to `unavailable` otherwise. A forged targetId from another Home/user yields not-found or a context mismatch. OK.
- Config validation: `z.strictObject`, `z.uuid().nullable()`, label trimmed and max 24; invalid stored config falls back to defaults at render and in settings. OK.
- Phone: `isSmall` in dashboard-grid.tsx uses the md width <= 3; layouts give md w=3 and the registry default md w=2, so two per row works without grid changes.
- RTL/theme: reuses `ProgressRing` (rtl flip, tokens), `<bdi>` for names. OK.

## Findings

### MEDIUM

1. mini-ring.tsx:~100-107 (daily habit branch) and :~92 - A habit that is paused, not scheduled today, skipped, or untracked collapses to the same "–" / empty ring as "not done yet". Impact: misleading status for a glance widget; habit-summary.tsx already distinguishes `not_scheduled`/`untracked`. Remediation: handle `todayState` values other than completed/open explicitly (e.g. show "–" with an accessible "not scheduled/paused" text, or a muted tone) and add tests.
2. mini-ring.tsx:~139-146 - Accessibility: the ring prints only "–" or a check glyph; screen readers get "en dash"/"check mark" with no meaning, and the linked name is read after it. Impact: state of a completion goal/daily habit is not conveyed in words. Remediation: add visually hidden text (e.g. "Done"/"Not done yet") or an `aria-label`/described-by on the figure combining name and value; i18n en+nl.
3. Test coverage gaps: (a) axe is only run on the failed-read branch (mini-ring.test.tsx last test), not on the success render; (b) no test for the widget-content `entryFor` "mini-ring" scopes (home, personal, source-Home with a Home the viewer no longer belongs to, label as title); (c) no test for `MiniRingWidgetSettings` (source switch resets targetId, unavailable option, load failure); (d) no test that the two growth layouts validate and place four rings (layout.test.ts only covers registry lists). Remediation: add these; CLAUDE.md requires failure/authorization/edge-case tests.

### LOW

4. mini-ring.tsx:~134 - `<span className="text-body">` inside `ProgressRing` is redundant (ring already applies text-body font-semibold); and a long "100%"/"12/12" in a 72px ring is untested for fit at larger font scales. Check at 200% text zoom.
5. mini-ring.tsx - habit/goal reading logic (numeric/week/daily) partly duplicates habit-widgets.tsx and goal-widgets.tsx; the percent rule differs (habit uses `Math.floor`, goal uses `goalProgress`). Consider a shared helper to avoid drift.
6. basic-layouts.ts `miniRings` - four rings come preconfigured as "choose in settings" cards, so a new user's growth dashboard shows four placeholder cards; spec says never fabricate content, so acceptable, but consider whether the placeholders hide when empty (`data-widget-empty`) like other widgets.
7. widget-preview.tsx - the preview ring is a decorative element without `aria-hidden`; check the surrounding preview wrapper hides it (other shapes follow the same pattern, so low). Also Prettier-style formatting of the `PreviewShape` union was hand-wrapped; run `prettier --check`.

## Residual risks / gaps

- Full suite not run by the reviewer; relied on the author's reported 257 passing targeted tests.
- Settings option lists use the active-goals/habits endpoints; large lists are not paginated (same as sibling widgets).
