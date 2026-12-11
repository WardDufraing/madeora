# Fix: Spotify widget not-connected empty state

Model verdict: Sonnet is enough (small UI change).

Scope: when Spotify is not connected or expired, the widget body is centered horizontally and
vertically, with a not-connected icon (new `UnlinkIcon`, a broken link), the text, and a gap-4
spacing above the "Open Spotify settings" button. No weather widget files touched.

Files: `apps/web/src/components/spotify/spotify-player.tsx`, `packages/icons/svg/unlink.svg`,
generated `icons.ts`, `packages/icons/README.md`.

Tests: spotify component tests, icons tests, tsc, eslint, prettier all pass locally. Full suite on CI.
Review: reviews/steps/fix-spotify-empty-state-review.md
