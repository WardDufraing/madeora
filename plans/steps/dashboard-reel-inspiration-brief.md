---

## 1a build notes (feat/dashboard-card-styling)

Scope: visual only. Madeora's card already matched the reel (radius 20, 1px border, padding 24/20), so no card change.

- Widget header: module icon now sits in a small accent-tinted chip (`bg-accent-subtle text-accent-fg`).
- `WidgetStat`: bigger numeral (text-4xl) plus optional muted `unit` and `/total`.
- New `ui/mini-visual.tsx`: `MiniProgressBar`, `MiniDots`, `MiniBars` (role="img" + text label, accent/neutral tokens).
- New `ui/round-button.tsx`: quiet round 32px icon button, 44px touch target, `ghost`/`solid` tone.
- `ListRow`: optional `divided` hairline. Not yet adopted by any list (habits thread may use it).
- Not adopted per widget yet; widgets adopt these in 1b with the inline actions. No glow, no blur.
- Tests: ui + dashboard unit tests pass (307), tsc and eslint clean locally. Full suite and visual baselines run on CI.
- Review (reviews/steps/dashboard-card-styling-review.md): CHANGES_REQUIRED, 2 HIGH fixed (stat screen-reader text via `valueLabel`, round button 44px target).
- Glow (Ward "Build all", 2026-12-22): soft accent glow + accent edge on the Multi ring tile only (shadow token via color-mix).
- "My day" dropped by Ward; not in this PR.

---

## Update 2026-12-22: inline actions built (PR #242)

Undo after tick/check and a task add line are in the tasks and shopping tiles; chores have no Undo (points, no undo endpoint). Visual baselines regenerated on CI.

Baselines regenerated again after merging main (#235).
