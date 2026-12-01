# Review: fix-dependency-audit-cross-spawn

Verdict: PASS

Findings: BLOCKER 0, HIGH 0, MEDIUM 1, LOW 2

## Checks

- Lockfile: only 3 resolution lines change (override entry, `cross-spawn@7.0.6` -> `7.1.2` in packages and snapshots, and the eslint dependency reference). No other package resolution changes. Transitive deps (path-key 3.1.1, shebang-command 2.0.0, which 2.0.2) unchanged and satisfy 7.1.2's ranges (^3.1.0, ^2.0.1, ^2.0.1).
- Legitimacy: `npm view cross-spawn@7.1.2` exists; tarball integrity in the lockfile matches the registry integrity exactly; registry signature present; same maintainer/repo; `7x` dist-tag points to 7.1.2; not deprecated; engines `node >= 8` unchanged.
- Compatibility: only dependent is eslint (`cross-spawn: ^7.0.6` range accepted by 7.1.2, same major). Override is global but there is a single consumer, so risk is contained.
- Scope: only pnpm-workspace.yaml, pnpm-lock.yaml, audit-exceptions.json (plus the step brief). No unrelated edits. Override comment follows the existing dated/reasoned/removal-condition convention. Emptying the exceptions file is correct since the tool reports the picomatch one as unneeded; no new exception added.

## Findings

- MEDIUM: 7.1.2 was published 2026-11-29 (7.1.0 on 11-28, 7.1.1 and 7.1.2 within ~1 day), i.e. 2 days old, with three releases in 24h. Fresh releases of a widely used package carry supply-chain/regression risk. Mitigated by integrity/signature match, same maintainer, and being the only line (`7x`) carrying the fix. Recommend owner awareness; optionally pin the lower patched 7.1.0 is not safer (equally new). Accept.
- LOW: Override is unscoped (`cross-spawn`) unlike the scoped `jsdom>undici` style; fine since the fix is wanted for every consumer, but a future dependent needing another major would be forced onto 7.x. Consider `eslint>cross-spawn` only if that arises (note: the unscoped form also guards future consumers, so keeping it is defensible).
- LOW: Override comment says "patched in 7.1.0" while pinning 7.1.2; consider one clause explaining why 7.1.2 (latest on the 7.x line) was chosen. Cosmetic.

## Remaining risks / gaps

- I did not re-run `pnpm audit:deps` or the test suite; relying on the author's local results (audit passes, repo-checks 37/37). CI must confirm.
- Behavior differences 7.0.6 -> 7.1.x on Windows not inspected in source; eslint usage of cross-spawn is limited and the lint run in CI will exercise it.
- Open PRs need rebase after merge (noted in brief).
