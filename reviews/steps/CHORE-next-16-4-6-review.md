# Independent review: chore/next-16-4-6 (next 16.4.1 to 16.4.6)

Verdict: PASS

## Findings

- LOW: docs/adr/0001-stack.md line 23 still lists "Next.js 16.4.1". It is a stack snapshot. Remediation: update to 16.4.6 in this PR, or record that the ADR is historical. CLAUDE.md does not require an ADR for a patch bump. architecture.md has no pinned Next version.
- LOW: GitHub release notes for 16.4.2 to 16.4.6 could not be read (no GitHub access in this session). The review has no changelog evidence about proxy, cookies, image optimization, use cache or Turbopack. Remediation: the implementer or owner should skim the notes. Patch releases on one minor line are low risk, and the 4017 unit tests, build and 83 browser smoke tests passed.

No BLOCKER, HIGH or MEDIUM findings.

## Explicit checks

1. Lockfile scope: pass. The diff touches 3 files (apps/web/package.json, packages/config/package.json, pnpm-lock.yaml). In the lockfile, every changed line is next, @next/env, @next/eslint-plugin-next, the 8 @next/swc-* platform packages, or the next-intl peer-suffix string that references next. There are no @swc/helpers, postcss, caniuse-lite or other unrelated changes. The npm registry shows next@16.4.6 still depends on postcss 8.5.23, @swc/helpers 0.5.23 and styled-jsx 5.1.6, which the lockfile already resolved, so nothing else moves. Integrity hashes were replaced only for next-family packages, and next@16.4.6 matches `npm view` dist.integrity exactly. A grep of the added lines found no tarball, git, github or file: sources, so everything resolves from the registry.
2. Exact pins: pass. "16.4.6" is exact, with no caret or tilde, in both package.json files, and the lockfile specifiers match.
3. Peers: pass. The peer set in the resolved snapshot is unchanged: react/react-dom 19.3.0 (next accepts ^19.0.0), @playwright/test 1.56.1 (^1.51.1), @opentelemetry/api 1.9.1 (^1.1.0). next-intl 4.14.7 now resolves against next 16.4.6 only, and @supabase/ssr has no next peer.
4. Release notes: not verified (see LOW). npm shows 16.4.2 to 16.4.6 were released 2026-10-15 to 2026-11-09, and none is marked deprecated. The upgrade is within the same minor line.
5. Patches and overrides: pass. pnpm-workspace.yaml has one patch (minimatch@11.0.4) and overrides for use-intl, icu-minify, ws, undici, systeminformation and minimatch. None reference next, so none are affected.
6. Docs: only the ADR 0001 mention above (LOW). Not touched: architecture.md and the docs/product specification files.

Other checks (requirements, tenant isolation, permissions, secrets, input validation, migrations, accessibility, performance): not affected. This is a dependency-only change with no source, SQL or config change. It adds no new dependency and no spend (€0 preserved).

## Remaining risks and test gaps

- Behavior changes in Next patch releases are not independently confirmed from release notes.
- CI on the PR (including the Playwright smoke run and audit:deps) should be green before merge, and I did not rerun the suite.
- The product spec is unchanged.
