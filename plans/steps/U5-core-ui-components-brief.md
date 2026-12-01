# U5: core UI components (branch feat/core-ui-components)

Source: `reviews/ui-ux-review.md`, target design C and finding #45. Builds on U2 tokens (`title`, `item`, `surface-sunken`, `track`).

## Already in the repo (kept)

Button (primary, secondary, ghost = tertiary, destructive; 36 and 44 px; loading keeps width), Dialog / CreateDialog (bottom sheet on phone, centred dialog, 28rem side sheet; focus, Escape, unsaved-changes prompt), TextField / TextArea / SelectField (label, help, error with icon, counter, reserved space), Toast (5 s, pauses on hover and focus, Undo action), EmptyState / ErrorState / LoadingState, Card, PageHeader, OverflowMenu, AdaptiveSwitcher.

## Added or changed

1. `Tabs` (new): segmented (views) and underline (page sub-sections), `tablist` with roving tab stop, Arrow/Home/End keys (RTL aware), count shown as a badge, selected marked by fill or underline plus bold.
2. `Chip` and `FilterChip` (new): tags and filters only; removable chip with named remove button; filter chip uses `aria-pressed` plus a check mark.
3. `ListRow` (new): leading control, Item title, one Meta line, trailing info, one overflow menu slot, desktop hover/focus-within quick actions (always in the accessibility tree).
4. `FormField` (new): shared label / help / error / counter frame for non-text controls (render prop passes id and ARIA links).
5. `Card`: `menu` and `footer` slots, `tone="secondary"` (sunken, flat).
6. `EmptyState`: `icon` and `learnMore` slots.
7. `PageHeader`: `menu` (overflow after primary actions) and `tabs` slots.
8. `Toast`: bottom centre on phone (above the mobile nav), bottom left on desktop so Ora keeps bottom right.
9. #45: empty Notifications page now uses `EmptyState` (bell icon, explanation, link to notification settings); the duplicate top link is hidden while empty. New `emptyHint` message in en and nl.
10. Dev preview page shows tabs, chips and a row.

## Decisions made without Ward (defaults)

- Pill-shaped buttons kept: the earlier approved UI makeover (decision 16) chose fully rounded buttons; the review asks for radius 12. Not changed. Raise with Ward if wanted.
- Swipe actions on phone and drag-handle reorder (target design C, list row) not built here: they change interaction behaviour per module and belong in the Wave 3 module passes (U8 to U12). The `ListRow` slots are ready for them.
- Existing screens are not migrated to the new components in this package; module passes adopt them (U8 to U12).
- Existing TextField/TextArea/SelectField are not refactored onto `FormField` (identical layout, no user-visible gain, avoids churn).

## Local checks

prettier, tsc (web), eslint on touched dirs, vitest for components/ui, shell page-header, notifications, dev preview, token-class guards and i18n tests. Full suite runs on CI.

## Independent review (reviews/steps/U5-review.md): PASS, 0 blocker, 0 high, 3 medium, 4 low

Fixed: removable `Chip` now requires `removeLabel` (type union); Tabs no longer take Up/Down arrows on the horizontal list and tabs get `${panelId}-tab` ids for panel wiring; hover-only list actions hide only on hover-capable devices; demo menu has an item. Left as is (low): 24px chip remove target with 40px hit area, phone toast always lifted above the nav.
