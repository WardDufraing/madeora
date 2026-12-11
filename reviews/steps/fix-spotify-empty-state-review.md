# Review: fix-spotify-empty-state

Verdict: CHANGES_REQUIRED (no BLOCKER or HIGH; one MEDIUM test gap should be fixed first)

## Done-condition

- Centered both axes: `flex h-full flex-col items-center justify-center text-center` inside the WidgetFrame body (`min-h-0 flex-1`, direct child of the body, no wrapper between). Meets it. Spotify is a bare widget, so the body has no title row and the centering is true to the card.
- Spacing: `gap-4` between icon, text and link. The link was previously inline after the text; it is now a separate flex item. Meets it.
- Icon: new `UnlinkIcon` (broken chain), decorative (`aria-hidden`), `text-fg-muted`. Meets it.

## Findings

- MEDIUM, `apps/web/src/components/spotify/spotify.test.tsx` (~line 87): the existing test is unchanged and nothing covers the new behaviour. Add an assertion on `data-testid="spotify-not-connected"` (present for both `not_connected` and `expired`), and that the icon is `aria-hidden`. jsdom cannot check layout, so say so, or add a Playwright or visual check. Without this the `data-testid` is dead code.
- LOW, small widget heights: the body is `overflow-hidden` (non-scroll widget) and the new content is about 24 + 16 + text + 16 + 40 px, which is at least 130 px. On a minimum-size widget or with a wrapped Dutch string, the link can be clipped. Check the widget's minimum grid height, or use `min-h-full` with `py-2` so it degrades predictably.
- LOW, consistency: the Suspense fallback ("Loading") in `spotify-widget.tsx` is left-aligned and the not-connected state is centered, so there is a visible jump when the state resolves. Optional: center the fallback too. The `failed`, `idle` and `not_allowed` states are also still left-aligned plain text. This is acceptable if intentionally out of scope, but note it.
- LOW, `h-full` inside a `flex-1` child depends on the percentage-height-of-flex-item behaviour. It works in current Chromium, Firefox and Safari because the article is `h-full` with a definite height. `flex-1` or `min-h-full` is more robust. Confirm visually in at least one browser.
- LOW, process: `plans/steps/fix-spotify-empty-state-brief.md` says "Model verdict: Sonnet is enough" and claims tests pass locally. I did not run them. The brief is in the step-brief format, but confirm it is expected for a fix of this size.

## Checks

- Icon system: correct. `unlink.svg` is original artwork using `currentColor`, stroke 2 and round caps like the other icons. `icons.ts` is regenerated, and the README inventory row is added (the icons test requires an exact match). No icon pack was added. The row sits among the nav items rather than in alphabetical order, which is cosmetic. Check that the generated file matches the output of the generator script, since `icons.ts` is generated.
- Accessibility: the icon is decorative and the text carries the meaning. The link keeps a 40 px minimum target and its existing `link-action` focus styles. Status is not conveyed by the icon alone. Fine. `text-center` with `[overflow-wrap:anywhere]` handles long Dutch strings.
- i18n: no new strings. RTL-safe, since only centering is used.
- Security, permissions, performance: not affected.
- Scope: no weather widget files and no spec files are touched. The icons README is the only docs change.

## Remaining risks

- Layout is unverified by automated tests (see the MEDIUM finding).
- I did not run the tests, lint or tsc, so I cannot confirm the author's claim that they pass.
