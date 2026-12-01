# Fix: dependency audit failing on main (cross-spawn)

**Problem.** CI "Dependency audit" fails on main: critical `cross-spawn` GHSA-ghv9-86vm-4v8m (via eslint, 7.0.6) and a stale picomatch exception GHSA-fc5q-39xc-vjpf.

**Fix.** Add pnpm override `cross-spawn: 7.1.2` (same major, patched in 7.1.0) in `pnpm-workspace.yaml`, update lockfile, remove the stale picomatch exception from `tools/repo-checks/audit-exceptions.json`. No new exception added.

**Model verdict.** Sonnet is enough (tiny dependency change).

**Checks (local).** `pnpm audit:deps` passes; prettier check on touched files OK; repo-checks tests 37/37.

**Review.** `reviews/steps/fix-dependency-audit-cross-spawn-review.md`.

**Note.** Other open PRs (e.g. 175, 176, 177) must rebase on or merge main after this lands.
