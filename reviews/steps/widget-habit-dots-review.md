# Review: widget habit week dots

**Verdict: PASS** (0 BLOCKER, 0 HIGH, 2 MEDIUM, 3 LOW)

Requirements check: dots in widget (filled/outline, max 7) next to streak - met; text kept as accessible name (role=img + aria-label) - met; habits page/row/detail keep text variant (dots defaults false) - met; no new deps/i18n keys - met (reuses weekProgress/weekPaused/weekAdjusted); tokens only (bg-accent, border-line-control, text-fg-muted, gap utilities) - met; RTL-safe (flex + gap, no left/right) - met; not colour-only (filled vs outline plus text name) - met.

## MEDIUM

1. `habit-today.tsx` ~L134-140 - Filled dot is `bg-accent` with no border. In forced-colors/Windows High Contrast, backgrounds are dropped, so filled and unfilled dots can become indistinguishable (both look like an outline or the fill vanishes). Fix: give the filled dot `border border-accent-edge` (as globals.css does for checked controls) so both states keep a visible border and differ by fill.
2. `habits.test.tsx` (new test) - Coverage is thin: only one case. Missing: paused week (`adjusted === 0`) falls back to text, cap at 7 dots, `completions > adjusted` / adjusted-target note in the accessible name, `dots` omitted keeps `habit-week-progress` text, and a widget-level render check plus axe. Fix: add these cases (the cap and paused fallback are explicit decisions in the brief and untested).

## LOW

3. `habits.test.tsx` - Asserts filled count via the Tailwind class `.bg-accent`; brittle to styling changes. Prefer a `data-state="done|todo"` attribute (or similar) on each dot and query that.
4. `habit-today.tsx` ~L123-125 - `title` duplicates `aria-label`; some screen readers announce it twice and the tooltip is pointer-only. Acceptable (brief asks for tooltip), but consider dropping `title` if double announcement shows up in manual SR checks.
5. `habit-today.tsx` ~L116-119 - Nested template literal inside a template literal is hard to read; compute `base` and `adjustedNote` separately, then join. Also the two near-identical dot class strings could share a base `size-2.5 rounded-full` with a conditional modifier.

## Notes

- Index keys are fine (static, fixed-length list). Dot count follows `adjusted` (capped 7), filled count `completions` naturally saturates when it exceeds the count.
- Widget row now wraps (`flex-wrap`), so narrow widgets and long RTL text are handled.
