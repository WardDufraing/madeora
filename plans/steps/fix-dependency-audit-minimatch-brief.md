# Fix: dependency audit failing on main (minimatch, ws)

**Problem.** New advisories after #180: high minimatch GHSA-cf2h-pxjq-68xw (regression in 11.0.0 to 11.0.6, via eslint) plus two moderate minimatch ones (fixed in 11.0.8), and high ws GHSA-37g9-w4hg-h9qr (ws below 8.23.0, via trigger.dev socket.io-client).

**Fix.**

- minimatch override 11.0.4 to 11.0.10 (same major). The CommonJS default-export patch is regenerated as `patches/minimatch@11.0.10.patch` with the same four edits (old patch did not apply).
- `engine.io-client>ws` override 8.21.3 to 8.23.1 (same major, patched in 8.23.0).
- No exceptions added.

**Model verdict.** Sonnet is enough.

**Checks (local).** `pnpm audit:deps` passes; frozen install OK; prettier OK; patched minimatch still callable as a function; eslint on apps/web run (see PR).

**Review.** `reviews/steps/fix-dependency-audit-minimatch-review.md`.
