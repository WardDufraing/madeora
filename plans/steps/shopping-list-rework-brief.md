# Shopping list rework — brief

**Branch:** `feat/shopping-list-rework`, from `main` at `b328a04`.
**Asked by Ward (2026-12-09):** a much more compact list, inline editing (no dialogs for the common edit), and a far simpler add flow. Rework the shopping list to be more useful and easier to work with.
**Model:** Sonnet (UI-only rework on existing endpoints; no RLS, auth, schema or API change).
**Done when:** a list reads as one compact card; an item's name and amount are edited in place; adding is one always-visible line with Enter; existing behaviour (duplicates, retries, live updates, completion, categories, item dialog) keeps working.

## Scope

UI only, in `apps/web/src/components/shopping/`. No migration, no new route, no new dependency. All writes use the existing endpoints (`POST …/lists/:id/items`, `PATCH …/items/:id`, completion, clear-completed), so RLS and the server checks are unchanged.

## Decisions (defaults picked, Ward may override)

1. **One-line quick add, always visible.** A single input ("Add an item, e.g. 2 milk") plus Add. Enter adds and keeps focus for the next item. The old "Add details" toggle (separate quantity and unit fields) is gone.
2. **Quantity parsing in the line.** The same reader as Add several (`parseShoppingLine`): "2 milk", "500 g pasta", "1,5 l juice" give quantity, unit and name. Anything doubtful ("2-3 uien", "milk 2", "½ kool") is kept whole as the name, never guessed. A small preview line ("Will add: 1,5 l Milk") shows the reading while typing.
3. **Category next to the field** (only when the list has categories), remembered for the next item, so adding a run of dairy items is one choice.
4. **Suggestions from recent items.** The field offers (native `datalist`) names of items bought on this list that are not on it now, newest first, at most 20. No new data, no cross-list suggestions.
5. **Inline edit.** Pressing an item's text turns it into one input holding "2 milk" / "1,5 kg potatoes" / the name. Enter or leaving the field saves; Escape cancels; nothing is sent when nothing changed. It is read back with the same parser: a certain reading sets quantity and unit, otherwise the whole line is the name and the quantity is cleared. An item counted in pieces keeps that unit while it keeps a quantity. Packaging, notes and category are sent back unchanged. The save is revision-checked like the dialog (a stale revision answers conflict and the page re-reads).
6. **Item dialog stays for the rest** (notes, packaging, category, repeat, move/copy, delete, history), behind a compact "⋯" button per row ("More options for {name}").
7. **Compact list.** All groups in one card; category names are small uppercase subheadings (still `h3`); rows are one line with tight padding; notes are clamped to one line; the repeat badge sits inline. The "To buy (n)" heading is kept for screen readers only; the progress line stays visible.
8. **Checked items** keep the existing behaviour: a checked row lingers 1.5 s with Undo, then moves to the collapsed Completed section at the bottom; Clear completed (with confirmation, trash-restorable) stays there. Completed rows are tighter.
9. Kept as is: Add several page, Change order (move up/down), list switcher, settings, category manager, widget, live updates.

## Access

Inline edit only shows for people with edit rights on an active list and only for unchecked rows; check-only and view-only members see plain text (tested).

## Files

- `quick-add.tsx`: one-line add, parsing, preview, category select, suggestions.
- `inline-edit.tsx` (new): in-place edit of name and amount.
- `shopping-list-view.tsx`: compact single-card layout, rows use inline edit, "⋯" opens the dialog, suggestions computed.
- `shopping.test.tsx`: quick-add tests rewritten for line parsing; new inline-edit tests (save, amount round trip with category kept, Escape, no-op, empty name, no edit without access, suggestions).
- `en.json`, `nl.json`: new strings; unused `quickAddShowDetails`, `quickAddHideDetails`, `editItem` removed.

## Progress

- Implemented; local format, lint, typecheck and shopping + i18n unit tests pass (72 tests). Full suite runs on CI.
- Review: `reviews/steps/shopping-list-rework-review.md` (project files).

## Review follow-up

Independent review: CHANGES_REQUIRED, 1 HIGH, 6 MEDIUM (`reviews/steps/shopping-list-rework-review.md`). Fixed:

- HIGH-1: an untouched inline field now sends nothing (compared with the line it opened with), so names like "6 appels" or amounts like 1.125 kg are never rewritten by opening and leaving. Test added.
- MEDIUM-1: the save sends the revision read when the field opened (a live change meanwhile answers conflict).
- MEDIUM-2: focus returns to the item after Enter or Escape (tested).
- MEDIUM-3: after a failed save, reopening the field offers the typed line again.
- MEDIUM-4: the item button's name is its visible text; the edit hint is a description.
- MEDIUM-6: leaving the field with an empty line drops the edit instead of pulling focus back (tested). Inline errors are linked with `aria-describedby`.
- LOW: "Done" no longer announced twice.
  Kept by decision: MEDIUM-5 (quick add has an accessible name plus placeholder rather than a visible label, for compactness; matches Ward's ask for a minimal add line). Other LOWs noted, not changed.
