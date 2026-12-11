# Fix: completed-today goals missing from the Goal progress picker

Bug: in the "My goal progress" widget settings a goal already achieved today cannot be selected.

Cause: the picker reads the `active` and `completed` goal views. `get_goals`' `completed` view only holds one-off goals (`series_id is null`), and the `active` view holds active/overdue only. An achieved period of a recurring goal (e.g. a daily goal done today) is therefore in neither list.

Fix (client only, no migration): `goal-widget-settings.tsx` also offers the achieved `current` period of each recurring series from the same list response, labelled with the series title (achieved suffix applies). Open periods are not duplicated.

Not changed: Mini ring settings (`mini-ring-settings.tsx`) has the same active-only picker; left alone to avoid conflict with PR 216 and as it was not reported.

Tests: new `goal-widget-settings.test.tsx` (achieved period offered; open period listed once). Local: prettier, eslint, tsc, that test pass.
