# Widget redesign: pet-care headline

Scope: the Pet care widget shows a big headline number first: "N care tasks overdue" when any is overdue, otherwise "N care tasks due" (links to Pets). Counted from the rows the widget already loads; no backend change. A completion ring was not built: the widget only loads open care, so a done/total ring needs a new query (left for later).

Files: `components/pets/pet-care-widget-body.tsx`, `care.test.tsx`, i18n `Pets.widgetCareOverdue/widgetCareDue` en + nl.
Checks: tsc, eslint, prettier, vitest pets + i18n (70 passed). Full suite on CI.

## Review outcome

CHANGES_REQUIRED (1 HIGH, 2 MEDIUM, 3 LOW). Fixed: "N+" when more care is not shown (hasMore), tests for hasMore, link href, singular and no-stat. The headline follows the widget scope (filters) while linking to the Pets page: accepted. Checks green.
