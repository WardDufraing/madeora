# U12: recipes, displays and remaining screens (UI review pass)

Branch `feat/recipes-displays-misc-ui-pass`. Source: `docs/ui-ux-review.md` findings #27, #28, #29, #30, #36 and the remaining target design E screens not covered by U8-U11. Accent colour stays user-adjustable (tokens only, no hardcoded purple).

## Done

- #27 Page titles: new `homePageTitle(page, homeId)` ("Page · Home · Madeora"); the 28 Home pages whose title lacked the Home now use it. Pages whose own title already names the Home are unchanged. Non-members fall back to "Page · Madeora".
- #28 Recipes without photo: slim 64 px accent-tint banner with the recipe's initial (card, detail, drafts, widget). Detail page: actions (Start met koken, Bewerken, Delen, Verwijderen) moved into the page header next to the title.
- #29 Recipe form: no empty cover frame (button follows the help text); sticky save bar (above the phone bottom bar).
- #30 Displays: pairing address in its own read-only field with a Copy button.
- E Notifications: grouped under Vandaag / Eerder (reader's local day).
- E Members: role as a badge (owner in accent tint).
- E Auth: split screen on desktop (accent-tint brand side with tagline, form side), one column on phone. New copy: `Auth.brandTagline`.

## Decisions and deferrals (defaults picked)

- #36 Storage: it already lives under Settings (U7). A usage-by-feature list needs a new database aggregate over `private.stored_files.purpose` (migration + RLS); not a UI-only change, left for a later step.
- Household Display large-type layout: already built to spec in S44/UX8a; not redesigned here.
- Pets cards, points/rewards balance ring and members "last active" need new data (last-active is also a privacy decision); deferred.
- Brand tagline copy is new (en/nl); Ward may reword.

## Tests

Local (relevant only): prettier, eslint on changed files, tsc, vitest for members, notifications, recipes, displays, i18n, app and the token/RTL guards: all pass. New tests: recipe-cover, page-title, notification grouping, display address field. Full suite runs on CI.

## Review

Verdict PASS (0 BLOCKER, 0 HIGH, 2 MEDIUM, 6 LOW), `reviews/steps/U12-review.md`. Fixed: safe-area offset for the sticky bar, icon-fallback test. Remaining LOW/MEDIUM (visual check of sticky bar, helper for Home metadata, role-badge/auth layout tests) are noted for later.
