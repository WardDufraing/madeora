# Fix: consistent widget action buttons

Rule: every action link (`link-action`) inside a dashboard widget is as wide as its label (`w-fit`), never stretched across the card. Set once on the widget body in `WidgetFrame` (`dashboard-grid.tsx`), so all widgets (Habits, Shopping, Agenda, Tasks, Meals, Pets, ...) follow without per-widget edits. Non-widget pages are unaffected.

Duplicate: the Habits widget showed a per-habit "Openen" next to the footer "Gewoonten openen". The per-habit link is now hidden in the widget (the habit name is already a link, and the footer opens the list); the habit list and detail pages keep it.

Files: dashboard-grid.tsx, habit-progress.tsx, widget-frame.test.tsx. Avoids PR 211 (spotify) and 212 (weather/globals.css).
Tests (local, relevant only): dashboard + habits + goal-links vitest 248 pass; eslint, tsc, prettier clean.
