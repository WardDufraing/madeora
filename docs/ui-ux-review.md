# UI/UX review with filled-in data

Reviewed 2026-12-01 on the Vercel `main` deployment with a test account (Home "Familie De Vries", 3 tasks, 1 shopping list with 3 items, 1 measurable goal, 1 mini ring widget, 2 habits, 3 agenda events, 1 chore, 1 pet, 1 recipe). Viewed on the 800 px desktop pane and a 375 px phone, dark mode. This is a living list of things to fix or improve; it is not product specification.

**Coverage so far:** personal dashboard, Home dashboard (including edit mode), tasks, shopping list, goal detail, mini ring, habits, agenda (month desktop, month phone), chores (manage and overview), pet creation, recipe creation and detail, planned meals, rewards, vacations, storage, the dashboard at 1440 px. **Not yet reviewed with data:** light mode beyond the agenda (other pages were checked in whichever mode the pane used). See the list of what cannot be checked with one account at the end.

Priority: P1 = visibly broken or data-corrupting, P2 = clear friction, P3 = polish.

## Findings

| #   | Pri | Area                   | Finding                                                                                                                                                                                                                                                                                                       | Suggested fix                                                                                                                                            |
| --- | --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | P1  | Shopping               | Quick-add field is not cleared or locked while saving; adding items quickly merged two into "Bio-eierenVolkorenbrood".                                                                                                                                                                                        | Clear the field optimistically or disable it while the request is pending.                                                                               |
| 2   | P1  | Shopping               | After "Lijst maken" the dialog closes but the new list is not shown until a manual reload.                                                                                                                                                                                                                    | Refresh/redirect to the new list after creating.                                                                                                         |
| 3   | P1  | Dashboard              | "Snelle acties" card shows an inner scrollbar (chips clipped) on the Home and personal dashboard at desktop-pane width; same class of bug as the mini ring.                                                                                                                                                   | Size the card to its content, or raise its default height; audit all widgets for body scroll at default size.                                            |
| 4   | P2  | Tasks                  | A task title of about 100 characters silently failed to save with no error.                                                                                                                                                                                                                                   | Show the limit in the field and a visible error.                                                                                                         |
| 5   | P2  | Tasks                  | Invalid-character error ("Dit bevat tekens die niet kunnen worden gebruikt") does not say which characters and pushes the form down.                                                                                                                                                                          | Name the offending character; reserve space for the message.                                                                                             |
| 6   | P2  | Tasks                  | After the first list exists, the "Lijst" select is empty by default.                                                                                                                                                                                                                                          | Preselect the only or last-used list.                                                                                                                    |
| 7   | P2  | Dialogs                | New-list dialog puts focus on the close (X) button, so typing does nothing.                                                                                                                                                                                                                                   | Move initial focus to the first field.                                                                                                                   |
| 8   | P2  | Members                | The owner shows as "Lid zonder naam (jij)".                                                                                                                                                                                                                                                                   | Ask for a display name on first sign-in or Home creation.                                                                                                |
| 9   | P2  | Mobile                 | Bottom nav label "Dashboard" is truncated ("Dashboa...").                                                                                                                                                                                                                                                     | Shorter label or smaller text.                                                                                                                           |
| 10  | P2  | Mobile                 | The Ora button overlaps content at the bottom right, covering item buttons.                                                                                                                                                                                                                                   | Add bottom padding, or hide the button while scrolling.                                                                                                  |
| 11  | P2  | Dashboard edit         | In edit mode the widget settings panel sits above the grid, so on a normal screen you must scroll to see the widgets you are editing.                                                                                                                                                                         | Put settings beside or below the grid, or in a side sheet.                                                                                               |
| 12  | P2  | Dashboard edit         | Editing the "gedeelde Thuisstandaard" affects everyone in the Home; the warning is a small banner.                                                                                                                                                                                                            | Make the shared-versus-own-view choice explicit before editing.                                                                                          |
| 13  | P2  | Mini ring              | The card is one and a half columns wide with empty space beside it, and the goal name is cut to one line ("Dit jaar 12 boeken..."). The card title is the generic "Mini-ring".                                                                                                                                | Default the title to the goal or habit name, and give the card more width or allow a second line now that it no longer scrolls.                          |
| 14  | P3  | Dashboard              | "Leden van de Home" card is much taller than its content (large empty area).                                                                                                                                                                                                                                  | Default height from content, not the grid row span.                                                                                                      |
| 15  | P3  | Shopping               | Per-item "Omhoog / Omlaag" buttons take a whole row on phone.                                                                                                                                                                                                                                                 | Move reordering behind "Bewerken" or a drag handle.                                                                                                      |
| 16  | P3  | Shopping               | List switcher chip truncates the list name ("Weekboodschap...").                                                                                                                                                                                                                                              | Allow wrapping or a wider chip.                                                                                                                          |
| 17  | P3  | Goals                  | The default unit for a new measurable goal is "Pagina's", which produced "8 / 12 pagina's" for a "12 books" goal.                                                                                                                                                                                             | No default unit, or require choosing one.                                                                                                                |
| 18  | P3  | Widgets                | Searching "ring" in "Widget toevoegen" also returns "Wacht op goedkeuring" (matches inside the word).                                                                                                                                                                                                         | Match word starts first, or label matches.                                                                                                               |
| 19  | P3  | Dashboard              | A new Home looks nearly empty (welcome, quick actions, members).                                                                                                                                                                                                                                              | Offer a starter layout with tasks and shopping widgets.                                                                                                  |
| 20  | P1  | All create flows       | The stale-list-after-create problem is not only shopping: after creating a habit, a chore or a pet, the list stays on its empty state until a manual reload (meals, rewards and vacations refresh correctly, so those are the pattern to copy) (the habit counter also lags about two seconds after ticking). | Refresh server data after every create (router refresh or query invalidation) and add an end-to-end test that creates then expects the item in the list. |
| 21  | P1  | Agenda month (desktop) | Events wrap onto many lines inside the day cell, so one day with three events becomes a very tall cell and pushes the whole row down. An all-day event also repeats "Hele dag" inside the pill.                                                                                                               | One line per event with ellipsis, a fixed cell height, and "+2 meer" opening the day; keep the all-day marker as an icon or small label.                 |
| 22  | P2  | Habits                 | A new habit created from a template ("3 keer per week sporten") opens its detail page, while one created by name stays on the list; the same template then shows "Elke dag". Inconsistent result and a data mismatch.                                                                                         | Pick one behaviour (stay on the list with a toast and a link) and make templates set their own schedule.                                                 |
| 23  | P2  | Habits                 | In dark mode the progress bar track is invisible, so "1 van 2" reads as a short bar floating in space.                                                                                                                                                                                                        | Give the track a visible token colour.                                                                                                                   |
| 24  | P3  | Agenda detail          | An event with only a title and time is a mostly empty page with two small buttons.                                                                                                                                                                                                                            | Show a compact card with date, who, location and actions in one place; keep it as a side sheet from the calendar.                                        |
| 25  | P2  | Agenda mobile          | Title, button, view switch, navigation chips and three filters fill roughly the first screen before any day appears.                                                                                                                                                                                          | Collapse filters into one menu and put the view switch and Vorige/Volgende on one row.                                                                   |
| 26  | P2  | Chores                 | The overview has a ten-link pill strip (Te beoordelen, Alle voorstellen, Kalender, ..., Klusjes en categorieen beheren) that wraps to two rows, then a filters panel, then the "Nieuw klusje" button; the main column also stops short of the page width.                                                     | Group into a few tabs (Overzicht, Kalender, Beheer) and move secondary links into a menu; put "Nieuw klusje" in the page header like Tasks.              |
| 27  | P3  | Page titles            | Browser tab titles are inconsistent: some name the Home ("Taken van Familie De Vries"), some do not ("Punten · Madeora", "Klusjes beheren · Madeora").                                                                                                                                                        | Use one pattern: page, Home, Madeora.                                                                                                                    |
| 28  | P2  | Recipes                | A recipe without a photo gets a large empty placeholder (tall card on the list, about 200 px blank band on the detail page) that pushes ingredients, steps and the "Start met koken" row below the fold.                                                                                                      | Make the placeholder a slim banner or a small thumbnail; keep the primary actions next to the title.                                                     |
| 29  | P3  | Recipes                | In the new-recipe form the cover-photo section leaves a large blank gap above "Kies een foto" and the last row of actions is far from the fields.                                                                                                                                                             | Compact the empty state; sticky save bar.                                                                                                                |
| 30  | P3  | Displays               | The coupling steps show the raw display address inside a sentence ("Open op de tablet madeora-git-main-...vercel.app/display"), which is long and hard to read or copy.                                                                                                                                       | Show the address in its own copyable field with a "Kopieer" button.                                                                                      |
| 31  | P3  | Layout                 | Content width is inconsistent: Chores and Points use a narrow left-aligned column, Dashboard and Agenda use the full width, with no pattern.                                                                                                                                                                  | Define two page widths (reading and workspace) and apply them per page type.                                                                             |
| 32  | P2  | Dashboard (wide)       | At 1440 px the mini ring card is only about 110 px wide and sits alone in the bottom-left corner, with the whole right half empty. New widgets are appended in the first free spot at the bottom instead of next to related ones.                                                                             | Place a new widget in the first gap that fits, and give small widgets a sensible minimum width.                                                          |
| 33  | P3  | Dashboard (wide)       | "Leden van de Home" stays about 230 px tall for one member, leaving a large empty area at every width.                                                                                                                                                                                                        | Let it size to content, or span two rows only when there are many members.                                                                               |
| 34  | P3  | Vacations              | The member picker shows ".Jij" (leading dot) because the owner has no display name; the same nameless member appears in the Members widget.                                                                                                                                                                   | Fixed by finding 8; until then show a neutral label such as "Jij".                                                                                       |
| 35  | P3  | Meals                  | The weekly planner shows 21 identical "Maaltijd toevoegen" links in a two-column grid, so one planned dinner is hard to see.                                                                                                                                                                                  | Collapse empty slots to a small plus icon and use a seven-day row on wide screens.                                                                       |
| 36  | P3  | Storage                | The Storage page is a single small card (0 byte of 5 GB) that leaves most of the page empty; it has no way to see what takes space.                                                                                                                                                                           | Add a usage-by-feature list once uploads exist; until then link to it from Settings instead of a top-level page.                                         |
| 37  | P2  | Settings               | The section navigation highlights two items at once (Uiterlijk and Taal en regio) after jumping to a section.                                                                                                                                                                                                 | Highlight only the section whose heading is at the top.                                                                                                  |
| 38  | P2  | Settings               | After "Standaardkleur gebruiken" the form keeps showing the custom colour as selected and the Save button and rail keep the old accent, while the preview and the message say the default is back; only a reload fixes it.                                                                                    | Reset the form state and the live accent together.                                                                                                       |
| 39  | P3  | Settings               | The photo help text ("JPEG, PNG of WebP, tot 5 MB...") is shown twice in the same card; the avatar without a photo or name shows a dot instead of initials.                                                                                                                                                   | Show the help once; show a neutral person icon until a name exists.                                                                                      |
| 40  | P3  | Settings               | Links with a Dutch anchor (`/settings#uiterlijk`) do not scroll; the page uses `#appearance`.                                                                                                                                                                                                                 | Accept both or use one language-neutral anchor everywhere.                                                                                               |
| 41  | P2  | Accent                 | Red, orange or amber accents make every primary button, selected tab and "done" state look like an error or warning; a very light custom accent switches to dark text (good) but tinted pills become pale cream with olive text, which reads as disabled.                                                     | See design section, point 4, and the accent rules in the target design.                                                                                  |
| 42  | P2  | Mobile Home            | On a phone the Home dashboard header (title, role, five pills in three rows, layout text, two buttons) fills the first screen before any widget.                                                                                                                                                              | Move Home links into the Home menu (Home name dropdown) and show widgets first.                                                                          |
| 43  | P3  | Menu                   | In the mobile menu "Alle modules" uses the same icon as "Dashboard".                                                                                                                                                                                                                                          | Give it its own icon.                                                                                                                                    |
| 44  | P3  | Ora                    | The Ora panel opens over the page content on desktop and its onboarding card is dense; the bubble has no label.                                                                                                                                                                                               | Dock it as a side panel that pushes content on wide screens; shorten the onboarding to one sentence and one button.                                      |
| 45  | P3  | Notifications          | The empty Notifications page is a single info banner on an otherwise empty page.                                                                                                                                                                                                                              | Use the shared empty state with a short explanation and a link to notification settings.                                                                 |

## What went well (keep)

- Vacations ask for confirmation and show "Wat er verandert voor klusjes" before saving.
- Rewards and meal planning refresh immediately and give a clear message ("Niet genoeg beschikbare punten", "Maaltijd opgeslagen").
- Agenda on a phone uses day dots instead of text, which reads cleanly.
- "Ingrediënten aan een lijst toevoegen" is a clear flow from planner to shopping list.

## Could not be checked with this test account

- Points earned from approved chores and the approvals screens: needs a second member or a child to complete and another to approve.
- Children profiles, Household Display pairing and the display itself: needs a child account and a second device.
- Real Google Calendar sync and notifications from other members.

## Design review (visual hierarchy, consistency, character)

These are design-level observations, separate from the bug list above. They come from looking at the dashboard, tasks, habits, agenda, shopping, recipes and chores in light and dark.

**What is working.** A calm, friendly base: soft light surfaces, rounded cards, generous page padding, one accent colour, and large bold page titles. The dark theme is cohesive. The Ora entry button is unobtrusive. Dutch labels are clear and warm.

**1. The tinted accent pill does too many jobs.** The same pale accent-tinted pill is used for navigation links (Leden, Vakanties, Instellingen), filters, secondary actions and quick actions, and a solid accent pill is the primary action. On the Home dashboard five tinted pills sit under the title with a grey "Jouw rol hier: Eigenaar" label, so nothing is clearly more important. Habits mixes a filled pill (Vandaag), outlined pills (Deze week, Trends bekijken) and the solid "Nieuwe gewoonte" in one row.
_Fix:_ define four roles and give each its own look: primary button (solid), secondary button (outline), tab or filter (segmented control, one style everywhere), and link (text with an underline or chevron). Navigation links to settings areas belong in a menu or a left sub-navigation, not in a row of buttons.

**2. Tab patterns differ per page.** Tasks use a segmented control, Habits use underlined text links (Actief, Beëindigd, Gearchiveerd), Agenda uses a segmented control plus chips, Goals use yet another pill style.
_Fix:_ one tab component with one active state.

**3. Typographic hierarchy is flat below the page title.** Page titles are large and bold, but card titles, section titles and list item titles are all close in size and weight; meta text ("In Huishouden", "Elke dag · Actief", the week range) is small and light grey, and in places looks under 4.5:1 contrast. Body copy is small for a family app that is also used on a kitchen tablet.
_Fix:_ a type scale with clear steps (page title, section title, item title, body, meta), raise the minimum meta size, and check contrast on all grey text in both themes.

**4. The accent colour carries meaning it should not, and it can change.** The accent is user-adjustable (the review was done on the default purple). Today it is the brand, the primary button, "done" on a habit, progress bars and the active nav item. A completed goal ring turns green, but a completed habit stays in the accent, so "success" is shown two ways. Because the accent can be set to any hue, a green or red accent would make "done", "error" and "overdue" ambiguous.
_Fix:_ keep the accent for interaction and brand only; use fixed semantic colours (success, warning, danger, info) that do not follow the accent, with an icon or text as well as colour. Test every accent option, in both themes, for contrast of text on tint, text on solid accent, focus rings and the progress track (the dark-mode track is already nearly invisible with the default accent).

**5. The icon rail has no labels.** The dark floating rail on the left shows only icons, several of which are ambiguous (the Home, habits and "more" icons). It is also the highest-contrast element on every light page, so it pulls the eye away from content.
_Fix:_ expand to icon plus label on wide screens (collapsible), lighten the rail in the light theme or reduce its contrast, and add tooltips.

**6. Page headers are not consistent.** The Home dashboard centres its title; every other page left-aligns. Some pages put the Home name in the title ("Gewoonten · Familie De Vries"), others below it ("Taken" with "Familie De Vries" underneath), others not at all.
_Fix:_ one page-header pattern: left-aligned title, Home name as a quiet subtitle, primary action on the right.

**7. Empty and sparse states look unfinished, not inviting.** A new Home shows welcome text, a list of chips and one member row, then white space. Empty lists use a grey info icon and a sentence. The brand has a friendly character (Ora), but it is not used in empty states.
_Fix:_ illustrated empty states with one clear next action; offer a starter dashboard.

**8. Density is uneven.** Task rows are tall with little content; chores and the agenda month are crowded; the recipe photo placeholder is enormous. There is no shared spacing rhythm between cards.
_Fix:_ a spacing scale (4/8/12/16/24/32) applied to cards, list rows and page sections; set row heights per component.

**9. Cards have the same weight everywhere.** Every block is a white card with the same border and shadow, so a one-line "Welkom" card has the same visual weight as the tasks list. There is no emphasis for the thing a person came to do.
_Fix:_ make the primary content card larger and let supporting cards be quieter (no shadow, tinted background).

**10. Delight is missing at the moments that matter.** Ticking a habit gives a small toast, but the checkbox, counter and bar do not animate together; creating a Home, goal or recipe has no moment of reward.
_Fix:_ small motion (check pop, bar fill, ring fill) with reduced-motion support, as the animation strategy already allows.

**Suggested order for design work:** (1) button, tab and pill system, (2) type scale and contrast, (3) page header and spacing scale, (4) icon rail with labels, (5) empty states, (6) motion.

## Habit templates: a better way to choose a starting point

Today the new-habit panel shows about twenty small pill buttons in four groups (Gezondheid, Mentaal, Huis en geld) above the rest of the form. It reads as a wall of chips: the groups have no visual weight, the pills do not say what they will create, and choosing one gives an unexpected result (see finding 22).

Proposal:

1. **Start with a short list of cards, not pills.** The panel opens on "Wat wil je bijhouden?" with a two-column grid of cards. First card is always "Eigen gewoonte" (empty form). Each template card shows a custom icon, the name and one line of what it creates ("Elke dag", "3 keer per week", "8 glazen per dag").
2. **Filter instead of listing everything.** Three or four tabs or chips (Alles, Gezondheid, Mentaal, Thuis) with a search field; show the six most common first and "Meer voorbeelden" for the rest.
3. **Choosing a card fills the form, it does not create anything.** The panel moves to step two with name, schedule and target pre-filled and editable, and a visible "Terug naar voorbeelden". Only the final button creates the habit, and it always returns to the list with a confirmation.
4. **Templates carry their schedule.** Each template defines name, frequency and target together, so "3 keer per week sporten" really is weekly, and the card text matches the result.
5. **Keep it keyboard and screen-reader friendly:** a radio group of cards with visible focus, not a set of unrelated buttons; text in Dutch and English via the existing translation files; no new dependencies.
6. **Do the same for goals** (the new-goal form currently defaults to the unit "Pagina's", finding 17): one pattern for "start from an example" across habits, goals and tasks.

## Notes

- Fixed already: mini ring card scrolling (PR 175), confirmed gone on the live deployment.
- Findings 1 to 3 are the first candidates for a fix PR.

## Target design: what Madeora should become

This section describes the end state, screen by screen, so the bug list and design notes above can be turned into a plan. It stays inside the approved stack and the product specification: Tailwind tokens, custom Madeora components and icons, Motion for React, `next-intl`, React Grid Layout. It changes how things look and flow, not what the product does; anything that would change product behaviour must be checked against the specification first.

### A. Principles

1. **One glance, one action.** Every screen answers "what needs me now?" at the top and offers the one most likely action in the same place (top right on desktop, the centre "Maken" button on a phone).
2. **Calm by default, loud only when needed.** Neutral surfaces carry the content; the accent marks what you can press; fixed semantic colours mark state. Nothing else competes.
3. **Same thing, same look.** One button system, one tab system, one list row, one card, one empty state, one dialog, used everywhere.
4. **Content first, chrome second.** Navigation, filters and settings links collapse; the household's tasks, meals and events fill the screen.
5. **Warm, not cute.** Ora, illustration and motion appear at moments of success and emptiness, never in the way of work.
6. **Works for everyone in the house:** large targets, readable type, full keyboard use, reduced motion, any accent, light and dark, a kitchen tablet across the room.

### B. Foundations (design tokens)

**Colour**

- Neutrals: a 10-step neutral scale for background, surface, raised surface, sunken surface, border, muted text and text, defined for light and dark.
- Accent: the user's chosen accent produces a generated scale (tint 50 to 900) per theme. The app only uses four accent roles: solid (primary button, active nav), tint (selected tab or chip background), text-on-tint, focus ring. Each role is checked for at least 4.5:1 text contrast (3:1 for the focus ring) when the accent is saved; if a custom accent fails, the app adjusts lightness for that role and says so in the preview.
- Semantic, fixed and independent of the accent: success (green), warning (amber), danger (red), info (blue), each with an icon. When the accent is close in hue to a semantic colour (red, orange, amber, green), the semantic colour gets its icon and a label, never colour alone.
- Member colours: today the accent also identifies you to other members. Keep identity colours on avatars and name chips only; do not let another member's colour tint shared UI.

**Typography** (one family, current brand font)

- Display 32/40 bold (page title on desktop), Title 24/32 semibold (page title on phone, dialog title), Section 18/26 semibold, Item 16/24 medium (list item and card titles), Body 16/24 regular, Meta 14/20 regular (minimum size for any visible text except badges), Badge 12/16 semibold.
- Meta text uses the "muted text" token with at least 4.5:1 contrast in both themes.
- Numbers in rings, counters and points use tabular figures.

**Spacing, radius, elevation**

- Spacing scale 4, 8, 12, 16, 24, 32, 48. Card padding 16 (phone) / 24 (desktop); gap between cards 16 / 24; list rows 12 vertical padding.
- Radius: 8 inputs and chips, 12 buttons, 16 cards, 24 sheets and dialogs. Pills only for chips and tags, not for buttons.
- Elevation: flat (in-page), raised (cards: subtle border, no heavy shadow), overlay (menus, dialogs, sheets). One shadow per level.

**Iconography**: the custom Madeora set at 20 px in lists and 24 px in navigation, one stroke width, every module with a distinct icon (fix the duplicated Dashboard / Alle modules icon), tooltips on icon-only buttons.

**Motion**: 150 ms for hover and press, 200 to 250 ms for enter and exit, spring for check marks and ring fills, all disabled or reduced with `prefers-reduced-motion`.

### C. Components (build once, use everywhere)

| Component      | Target                                                                                                                                                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button         | Primary (solid accent), Secondary (outline), Tertiary (text), Destructive (danger). Sizes 36 and 44 px high; 44 px minimum touch target on phone. Loading state with spinner and kept width.                                                                                          |
| Tabs           | One segmented control for views (Vandaag, Binnenkort, Alle); underline tabs only for page sub-sections. Shows counts as badges, not "(0)".                                                                                                                                            |
| Chip           | Only for filters and tags, removable, never for navigation.                                                                                                                                                                                                                           |
| List row       | Leading control (checkbox, ring, avatar), title (Item style), one meta line (Meta style), trailing info and a single overflow menu. Swipe actions on phone (complete, snooze, delete), hover actions on desktop. Reorder via drag handle in edit mode, not permanent up/down buttons. |
| Card           | Header (title, optional subtitle, overflow menu), body, optional footer link. Two weights: primary (raised) and secondary (sunken, no shadow). Height follows content on phone; on the grid, content scrolls only when the user made the card smaller than its minimum.               |
| Dialog / sheet | Bottom sheet on phone, centred dialog (max 560 px) on desktop, side sheet (420 px) for create and edit forms with many fields. Focus starts in the first field; Enter submits; Escape closes; unsaved changes ask before closing.                                                     |
| Form field     | Label above, help below the label, error below the field with an icon and the exact reason, character counter when there is a limit, space reserved so errors do not push the layout.                                                                                                 |
| Empty state    | Small illustration in the module's colourway, one sentence, one primary action, optional "Leer meer". Same component everywhere.                                                                                                                                                      |
| Toast          | Bottom centre on phone, bottom left on desktop (Ora stays bottom right), with Undo where possible, 5 seconds, pauses on hover.                                                                                                                                                        |
| Progress       | Bar and ring share tokens; visible track in both themes; success colour when complete; animated fill.                                                                                                                                                                                 |
| Page header    | Left-aligned title, Home name as a quiet subtitle with the Home switcher, one primary action on the right, secondary actions in an overflow menu, optional view tabs underneath. Same on every page, including the dashboard.                                                         |

### D. Navigation and information architecture

- **Desktop:** a light left sidebar (not a black rail) that expands to 240 px with icon and label and collapses to 72 px icons with tooltips. Groups: Overzicht (Dashboard, Agenda, Taken), Huishouden (Klusjes, Maaltijden, Boodschappen, Recepten, Huisdieren, Gewoonten, Doelen, Punten en beloningen), then Instellingen and Help at the bottom. The Home switcher sits at the top of the sidebar, with the Home's own links (Leden, Vakanties, Mensen uitnodigen, Zo zien anderen je hier, Home-instellingen) in its dropdown instead of a row of pills on the dashboard.
- **Phone:** keep the bottom bar (Dashboard, Agenda, Maken, Taken, Meer), shorten labels so none truncate, make "Maken" a sheet with the six most used create actions plus "Alles". Ora moves into the header or sits above the bottom bar with safe spacing so it never covers rows.
- **Tablet / kitchen:** sidebar collapsed by default, larger targets, the Household Display stays its own surface.
- **Search and command:** a global search (Ctrl/Cmd+K) for tasks, recipes, events, members and settings.
- **Breadcrumb-free:** every detail page has a back link in the header and keeps the list position when you return.

### E. Screen by screen

**Dashboard (personal and Home)**

- Header: greeting and date on the left, "Aanpassen" in the overflow menu; no role text or link pills.
- Default layout for a new Home: Vandaag (tasks due, chores due, events today), Boodschappen, Maaltijden deze week, Gewoonten (rings), Leden. Welcome becomes a dismissible first-run card with three setup steps (invite people, add a first chore, plan a meal) and progress.
- Grid: new widgets are placed in the first gap that fits; small widgets have a minimum width so names stay readable; cards size to content on phone; no inner scrollbars at default sizes (add a visual test per widget at each breakpoint).
- Mini rings: card title is the goal or habit name, ring 56 to 64 px, value inside, one meta line ("8 van 12 boeken"), tap opens the item.
- Edit mode: grid stays in view; widget settings open in a side sheet; a clear choice between "Mijn weergave" and "Gedeelde standaard" before editing, with the shared one marked.

**Tasks**

- Views as one segmented control; list grouped by Vandaag, Te laat (danger), Binnenkort, Zonder datum; quick-add row at the top of each group with natural-language date chips (Vandaag, Morgen, Volgende week).
- Row: checkbox, title, meta (list, due date, assignee avatar), priority as a small coloured flag; completed tasks animate out and can be undone.
- New task: side sheet with title focused, list preselected, due date chips; long titles wrap and show the limit.

**Habits**

- Today view as a grid of habit cards with a large tappable ring per habit (tap to check, long-press for amount), streak with a small flame icon, week strip of seven dots.
- New habit: the template picker described above (cards, filters, pre-filled form, templates carry their schedule).
- Header summary: "1 van 2 vandaag" with a ring, not a thin bar.

**Goals**

- Card per goal with ring, value ("8 / 12 boeken"), deadline and a "+ voortgang" button; detail page with a history chart and contributions per member.
- No default unit; unit picker with common units and custom text.

**Agenda**

- Month: fixed cell height, one line per event with time and colour dot, "+2 meer" opens the day; today highlighted with the accent ring; vacations as a thin band across days.
- Week and day: time grid with all-day row; event blocks use the member or calendar colour as a left stripe, not a full fill.
- Event detail as a side sheet from the calendar (date, time, location with map link, participants, notes, Bewerken); full page only on phone.
- Phone: compact header (month name, view switch and arrows on one row), filters in a menu, list of the selected day under the month dots.

**Chores**

- Tabs: Overzicht (mine, unassigned, today and this week), Kalender, Beheer; secondary links (Afwezigheden, Vakanties, Geschiedenis, Punten, Beloningen, Te beoordelen) in a "Meer" menu with badges for items waiting.
- Chore row shows who, when, points and estimated time; claim and complete with one tap; approval queue with large Approve and Reject buttons.
- New chore in a side sheet (title, repeat, assignee, points) with advanced fields collapsed.

**Shopping**

- One list fills the page; quick-add at the top that clears instantly and supports pasting several lines; items grouped by category with sticky category headers; checked items move to a collapsed "In de kar" section with undo.
- List switcher as a dropdown in the header showing full names and item counts.
- Reordering through drag handle in edit mode; quantity and note shown as meta.

**Meals**

- Week as seven columns on desktop and a vertical day list on phone; empty slots show a quiet "+" only; planned meals show the recipe photo or icon and title; drag a recipe from a side panel onto a slot.
- "Ingrediënten naar boodschappen" as a primary action in the header with a count.

**Recipes**

- Grid of cards with a photo or a generated colour/initial cover (no large blank placeholder); detail page with title, meta row (porties, tijd, tags), actions next to the title, ingredients and steps side by side on desktop; cooking mode with large step text and keep-awake.
- New recipe as a stepped form (basis, ingrediënten, stappen, foto) with a sticky save bar.

**Pets, points, rewards, vacations, storage**

- Pets: card per pet with photo or icon, next care task and last vet visit.
- Points and rewards: a balance card with a ring towards the next reward, reward catalogue as cards with cost and availability, history as a list.
- Vacations: keep the confirmation with impact preview (good); show vacations on the agenda as bands.
- Storage: move under Settings > Je gegevens with a usage bar per feature.

**Members and Home settings**

- Members as a list with avatar, name, role badge and last active; invite as a primary action; role change in a side sheet with an explanation of each role.
- Home settings as a settings page with the same structure as personal settings (below).

**Settings (personal)**
Today it is one long page with every section and several separate Save buttons, while some settings save instantly (theme) and others need Opslaan (accent, name), and several sections are only links to other pages.

- **Structure:** a two-level settings layout. Desktop: left list of categories (Profiel, Uiterlijk, Taal en regio, Meldingen, Beveiliging, Privacy, Koppelingen, Gegevens en opslag) where selecting a category shows only that category on the right (not one long scroll). Phone: the category list is the first screen and each category opens its own page with a back button.
- **Save model:** single-field and toggle settings save instantly with an inline "Opgeslagen" tick; multi-field forms (profile, regional formats) use one sticky Save bar that appears only when something changed, with Cancel.
- **Profiel:** avatar and name together in one card; the avatar shows initials or a neutral person icon; a nudge to set a name if empty (fixes "Lid zonder naam").
- **Uiterlijk:** theme as three visual previews (Licht, Donker, Systeem); accent as a grid of large swatches with a live mini preview of a card, a button, a tab and a progress ring in both themes; custom colour behind "Meer kleuren" with the contrast check described above; Ora options here too.
- **Taal en regio:** language and formats with a live preview (as today, it works well) and one Save bar.
- **Beveiliging and Privacy:** status summary at the top (2FA aan/uit, aanmeldmethoden, actieve apparaten) with clear next steps.
- **Koppelingen and Meldingen:** consistent rows with icon, name, status and one action.
- Search field at the top of Settings on desktop.

**Ora**

- A docked side panel on desktop that does not cover content, a bottom sheet on phone; Ora's suggestions appear as cards with one action each; first-run explanation in one sentence and one button.

**Notifications**

- Grouped by Vandaag, Eerder; each with icon, actor avatar, short text and time; mark all read; empty state as the shared component with a link to notification settings.

**Household Display**

- High-contrast, large-type layout readable from three metres, no hover-only actions, slow transitions only, a clock and today's agenda, chores with large tap targets for children, automatic dark mode at night.

**Auth, onboarding, first run**

- Sign-in and sign-up on a split screen (brand side with Ora, form side) on desktop; one column on phone.
- First run: ask for display name and accent, then "Create or join a Home", then the setup card on the dashboard.

### F. States, feedback and quality bar

- Every list and widget has loading (skeleton matching the final layout), empty, error (with retry) and offline states.
- Every create, edit and delete updates the visible list immediately (optimistic with rollback) and offers Undo for deletes.
- Every form keeps the user's input on error and names the problem.
- Accessibility: visible focus everywhere, logical focus order, dialogs trap focus and return it, all icon buttons labelled, contrast checked for every accent in both themes, 200% zoom without horizontal scroll.
- Responsive breakpoints tested at 360, 390, 768, 1024, 1280 and 1440 px; no inner scrollbars and no clipped text at any of them.
- Visual regression: Playwright screenshots of each main screen with seeded data in light and dark and at phone and desktop width, so regressions like the mini ring scrollbar are caught in CI.

### G. Suggested delivery order

1. Foundations: tokens (neutral scale, accent roles with contrast guard, semantic colours, type scale, spacing, radius, elevation).
2. Core components: button, tabs, chip, list row, card, dialog and sheet, form field, empty state, toast, page header.
3. Navigation: sidebar with labels, Home menu, phone bottom bar and Maken sheet, Ora placement.
4. Data freshness: fix stale lists after create across modules (finding 20) and optimistic updates.
5. Settings restructure.
6. Dashboard defaults, grid placement and widget sizing.
7. Module passes in order of daily use: Tasks, Shopping, Agenda, Chores, Meals, Habits, Goals, Recipes, then the rest.
8. Empty states, onboarding and first run.
9. Motion and delight.
10. Visual regression suite in CI.
