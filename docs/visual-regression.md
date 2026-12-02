# Visual regression tests (U15)

Playwright screenshots of the main screens with seeded data, so a layout regression (an inner scrollbar on a card, a clipped title, a broken dark theme) fails CI. Source: `docs/ui-ux-review.md`, target design F.

## What is compared

`tests/e2e/visual/screens.spec.ts` seeds one synthetic account, Home and demo content (tasks, habits, goals, shopping, chores, pets, recipes) once, then shoots 12 screens in four variants: phone (390 px) and desktop (1280 px), each in light and dark. The two dashboards also get a viewport-sized "shell" picture with the navigation and Ora button. That is 56 pictures in `tests/e2e/visual/__screenshots__/`, named `<screen>-<variant>.png`.

## How it stays deterministic

- Own Playwright project `visual`, only added when `PLAYWRIGHT_VISUAL=1`. The four E2E shards never run it, so it adds no time and no flakiness there.
- Its own CI job "Visual regression" on the same self-contained stack as the Google job (estimated 1 to 2 minutes of test time).
- Reduced motion, animations frozen, fixed locale (`en-GB`) and timezone, device scale factor 1, pointer parked in the corner, fonts awaited.
- Content that depends on the clock is removed, not compared: seeds use `stable` mode (no weekday-, week- or month-dependent items such as weekly habits or recurring goals), absolute dates and weekdays in the text are rewritten to a fixed date before the picture, `<time>` elements and the dashboard greeting are masked, and fixed-position chrome is hidden in full-page pictures (it would land mid-page).
- Left out on purpose: the agenda, meal planner and point screens, whose layout is a month or week of the current date. The behaviour specs cover them.
- The visual account has a fixed email address (`visual@madeora.test`) so no picture shows a random one.
- Known window: a run that straddles midnight in Brussels (22:00 to 24:00 UTC on the runner) can show "Today" labels from two different days; a retry normally clears it.
- Tolerance: `maxDiffPixelRatio 0.0005`, `threshold 0.2`: anti-aliasing noise passes, a moved or resized element does not.
- Baselines have no OS suffix and must come from CI's Linux runner. Pictures taken on another OS or browser build differ in text rendering.

## Run it

```
PLAYWRIGHT_VISUAL=1 pnpm test:e2e:fallback -- --project=visual
```

(needs Go and PostgreSQL 16, like the Google tests; see `docs/development.md`).

## When a comparison fails

1. Open the failed "Visual regression" job, download the artifact `visual-regression-output`. It holds `*-actual.png`, `*-expected.png` and `*-diff.png` per failed picture.
2. If the change is a bug, fix it.
3. If the change is intended (a redesign, a new widget), regenerate the baselines on CI: add the label `update-visual-baselines` to the pull request. The workflow "Update visual baselines" rebuilds every picture on CI's runner and commits them to the branch (remove the label afterwards so it can be added again). Pushes made by that workflow do not start CI, so push one more commit to get a fresh "Visual regression" result. Reviewers see the new pictures in the diff.
4. Without the label, the artifact route also works: unpack it into a folder and run `node tests/e2e/scripts/accept-visual-pictures.ts <folder>`.

Other branches that change the UI will conflict on the same pictures after a merge; take the baselines from the latest `main` plus a fresh CI artifact.

## Cost

An estimated 3 to 5 billed minutes per CI run, within the GitHub Actions free quota. Baselines add about 8 MB to the repository; each accepted update adds changed pictures only.
