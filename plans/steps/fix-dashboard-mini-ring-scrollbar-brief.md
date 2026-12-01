# fix/dashboard-mini-ring-scrollbar

## Request (Ward)
Mini ring cards (PR 174) show a scrollbar on desktop; then re-check the whole UI with filled-in data.

## Cause
Mini ring widget is 2 grid rows = 2*88 + 20 gap = 196 px. Frame header (~57 px) + body padding (12 top, 16-24 bottom) leave ~103-115 px, but the content was a 72 px ring + 8 px gap + up to 2 name lines (~36 px) = 116 px, so the body (`overflow-auto`) scrolled.

## Change
`components/dashboard/mini-ring.tsx`: ring 72 -> 56 px, gap-2 -> gap-1.5 (content now ~98 px, fits with a 2-line name). No layout/schema change, stored layouts unaffected.

## Checks
prettier, mini-ring unit tests (7 pass) run locally. Full suite on CI.

## Not done (needs an environment with a database)
Whole-app pass with seeded data on desktop/mobile, light/dark: this container has no Docker/Supabase, so the app can't be rendered with data. Suggested follow-up: run it locally or give a seeded preview URL.
