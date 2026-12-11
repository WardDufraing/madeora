# @madeora/icons

Madeora's own SVG icons (`architecture.md` §16). No general-purpose icon pack is used.

## Rules

- Draw on a 24×24 grid with a 2px round stroke and no fill. Colour comes only from `currentColor`.
- One file per icon in `svg/`, named in lower-case words joined by hyphens (`arrow-left.svg` becomes `ArrowLeftIcon`).
- Only flat `path`, `circle`, `line`, `polyline` and `rect` elements with geometry attributes are accepted. The generator refuses anything else (scripts, event handlers, `href`, styles, groups, comments, entities).
- After adding or changing an SVG, run `pnpm --filter @madeora/icons generate` and commit `src/generated/icons.ts`. A test fails if it is out of date.
- Icons are decorative by default (`aria-hidden`). Pass `title` only when the icon alone carries meaning; icon-only buttons put their accessible name on the button instead.
- Sizes: `sm` 16px, `md` 20px (default), `lg` 24px.

## Inventory

All icons were drawn for Madeora on 13 October 2026 (S04 and S05; `chevron-down.svg` on 14 October 2026, S09; `bell.svg` on 15 October 2026, S14; `drag-handle.svg` on 16 October 2026, S17; `repeat.svg` on 17 October 2026, S19; `goals.svg` on 29 October 2026, S30; `modules.svg` and `pin.svg` on 25 November 2026, UX1b; `person.svg` on 1 December 2026, U7; `play.svg`, `pause.svg`, `skip-next.svg` and `skip-previous.svg` on 5 December 2026, S52) as original artwork: simple geometric shapes, not copied or adapted from any icon set. A test checks that this table lists exactly the exported icons.

| Component             | File                   | Used for                                                        |
| --------------------- | ---------------------- | --------------------------------------------------------------- |
| `BellIcon`            | `bell.svg`             | Notification centre link in the top bar (S14)                   |
| `CheckIcon`           | `check.svg`            | Checked checkbox                                                |
| `CloseIcon`           | `close.svg`            | Close and dismiss buttons (dialog, toast)                       |
| `InfoIcon`            | `info.svg`             | Information messages                                            |
| `SuccessIcon`         | `success.svg`          | Success messages                                                |
| `WarningIcon`         | `warning.svg`          | Warning messages                                                |
| `ErrorIcon`           | `error.svg`            | Error messages, field errors, the error state                   |
| `SpinnerIcon`         | `spinner.svg`          | Loading button and loading state (stops when motion is reduced) |
| `DashboardIcon`       | `dashboard.svg`        | Dashboard navigation item                                       |
| `CalendarIcon`        | `calendar.svg`         | Calendar navigation item                                        |
| `TasksIcon`           | `tasks.svg`            | Tasks navigation item                                           |
| `UnlinkIcon`          | `unlink.svg`           | Not connected / not signed in to an integration                 |
| `ChoresIcon`          | `chores.svg`           | Chores navigation item                                          |
| `MealsIcon`           | `meals.svg`            | Meals navigation item                                           |
| `ShoppingIcon`        | `shopping.svg`         | Shopping navigation item                                        |
| `HabitsIcon`          | `habits.svg`           | Habits navigation item                                          |
| `GoalsIcon`           | `goals.svg`            | Goals navigation item (S30)                                     |
| `PetsIcon`            | `pets.svg`             | Pets navigation item                                            |
| `PhotosIcon`          | `photos.svg`           | Photos navigation item                                          |
| `IntegrationsIcon`    | `integrations.svg`     | Integrations navigation item                                    |
| `SettingsIcon`        | `settings.svg`         | Settings navigation item                                        |
| `HelpIcon`            | `help.svg`             | Help navigation item                                            |
| `PlayIcon`            | `play.svg`             | Spotify widget: play (S52)                                      |
| `PauseIcon`           | `pause.svg`            | Spotify widget: pause (S52)                                     |
| `SkipNextIcon`        | `skip-next.svg`        | Spotify widget: next track (S52)                                |
| `SkipPreviousIcon`    | `skip-previous.svg`    | Spotify widget: previous track (S52)                            |
| `MenuIcon`            | `menu.svg`             | Opens the navigation on small screens                           |
| `ChevronDownIcon`     | `chevron-down.svg`     | Opens the context switcher (turned over while it is open)       |
| `SidebarCollapseIcon` | `sidebar-collapse.svg` | Collapse the sidebar (mirrored in right-to-left layouts)        |
| `SidebarExpandIcon`   | `sidebar-expand.svg`   | Expand the sidebar (mirrored in right-to-left layouts)          |
| `DragHandleIcon`      | `drag-handle.svg`      | Drag handle of a dashboard widget in edit mode (S17)            |
| `MoreVerticalIcon`    | `more-vertical.svg`    | Overflow (three-dot) menu trigger                               |
| `ModulesIcon`         | `modules.svg`          | All modules destination (four-tile grid)                        |
| `PersonIcon`          | `person.svg`           | Neutral avatar for a member without a name or picture           |
| `PinIcon`             | `pin.svg`              | Pin or unpin a module as a navigation shortcut                  |
| `SearchIcon`          | `search.svg`           | Search fields and searchable pickers                            |
| `PlusIcon`            | `plus.svg`             | Create actions such as + New Task                               |
| `RepeatIcon`          | `repeat.svg`           | Marks an occurrence of a recurring task (S19)                   |
