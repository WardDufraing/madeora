# Review: fix/e2e-sharding (uncommitted working tree)

Verdict: CHANGES_REQUIRED

## Findings

BLOCKER 1 - .github/workflows/ci.yml (after e2e-shard job, ~line 175): the aggregate job `E2E smoke tests` does not exist.
The diff renames the old `e2e` job (name `E2E smoke tests`) to `e2e-shard` and adds no replacement (`grep needs:` finds nothing).
The required check name in docs/github-setup.md:86 would never be reported, so the ruleset blocks every merge, and nothing gates on the shards as a group.
Fix: add a job with `name: E2E smoke tests`, `needs: [e2e-shard]`, `if: ${{ always() }}`, `runs-on: ubuntu-24.04`, `timeout-minutes: 5`, and a step that fails unless `needs.e2e-shard.result == 'success'`.
Pass the result through `env:` and test it in shell, not inline in the script. `success` is the only accepted value, so failure, cancelled and skipped all fail.
Without `always()`, the job is skipped when a shard fails, and a skipped required check can count as passing.

HIGH 2 - .github/workflows/ci.yml, "Keep the Playwright report" step (~line 175): the artifact name `playwright-report` is the same in all four shards.
upload-artifact v4 and later (here v7.0.2) fails on a duplicate name, so a second failing shard's upload errors and loses its report.
Fix: `name: playwright-report-shard-${{ matrix.shard }}` (the `shard` value is a matrix integer, so there is no injection risk).

MEDIUM 3 - the brief and docs/development.md say the aggregate job exists. Both are inaccurate until BLOCKER 1 is fixed.
After the fix, check the wording ("passes only when all four pass").

LOW 4 - tests/e2e/playwright.config.ts:14-18: a malformed `PLAYWRIGHT_SHARD` (e.g. "0/4" or "5/4") is silently ignored or left to Playwright, and the full suite runs.
For "abc" the whole suite runs on one runner with no warning.
Consider throwing on a non-empty value that does not match, and on current < 1 or current > total.
Optional, but it prevents a silent regression to an unsharded run.

LOW 5 - Playwright behaviour (not verified here by running it): with `fullyParallel: true`, sharding is per test, which balances well.
The `setup` project is a dependency of `chromium`. Playwright runs dependency projects in every shard rather than sharding them, so each shard signs in itself.
This relies on each shard having its own storage state, which holds because each job runs on its own runner.
The first CI run should confirm that every shard reports a `setup` pass and a roughly even test count (about 61 per shard).

## Checked and OK

- Matrix: fail-fast false, 45 min timeout, `PLAYWRIGHT_SHARD: ${{ matrix.shard }}/4` set from a trusted matrix integer. No secrets and no untrusted expressions are involved.
- turbo.json `test:e2e` env includes `PLAYWRIGHT_*` and `E2E_*`, so the variable reaches Playwright, and `cache: false` means no cache poisoning between shards.
- The job name `E2E shard 1/4` etc. is not a required check (docs/github-setup.md lists only `E2E smoke tests`), so no ruleset change is needed once the aggregate job exists.
- `pnpm test:e2e` runs the `web#build` dependency in every shard. This is expected overhead.
- The e2e-google job is unaffected, since it does not set `PLAYWRIGHT_SHARD`.
- No test skipped and retries still 0.
- CLAUDE.md only mentions "Playwright E2E smoke tests" generically, so no change is needed.
