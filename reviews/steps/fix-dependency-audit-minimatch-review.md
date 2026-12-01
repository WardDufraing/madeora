# Independent review: fix/dependency-audit-minimatch

Verdict: PASS. Findings: BLOCKER 0, HIGH 0, MEDIUM 0, LOW 2.

## Checks

- Patch: the four edits (CJS .d.ts and ESM .d.ts `export default minimatch`, CJS shim, ESM default) match the old patch's intent. Only context lines and hashes differ. Patched 11.0.10 loads: callable as a function, returns true for `m('a.js','*.js')`, has `.Minimatch`, `.escape`, and `.default === m`.
- Lockfile: changes limited to the two overrides, the patch hash, minimatch 11.0.10 and ws 8.23.1. One extra change is the transitive `@isaacs/nonrecursive-glob-match` 1.0.3 to 1.1.0, which minimatch 11.0.10 requires (`^1.1.0`). No other packages moved.
- Registry: minimatch 11.0.10 and ws 8.23.1 exist, and the lockfile integrity hashes match `npm view`. Both are the same major as before. minimatch requires node `20 || >=22`, as before. ws requires node >=10.
- `pnpm audit:deps` passes. No exceptions were added. The product specification and `docs/` are untouched.

## Findings

- LOW: minimatch 11.0.10 was published 2026-11-30, one day before this review. That is a short soak period for a new release. It is the advisory fix line (11.0.8 or later is needed). Consider 11.0.8 or 11.0.9 if a conservative pin is preferred. The integrity hashes are verified.
- LOW: the 11.0.4 comment block in `pnpm-workspace.yaml` now has one very long line. Prettier passes, but wrapping it would be tidier. The ws override comment still describes the old 8.21 context, and the "current engine.io-client releases use ~8.21.0" remark is stale.

## Remaining risks

- Minimatch 11.0.8 or later changes some matching behavior. The patch is a pure export shim. eslint on apps/web should be confirmed green in CI.
- The patch has no automated test. A broken shim would show up as an eslint plugin crash.
- A stale unpatched `minimatch@11.0.10_patch_hash=408f...` directory exists in the local node_modules. It is a local leftover only and not part of the lockfile.
