# Review: data-first widget stat (Tasks + Shopping)

**Verdict: PASS** (no BLOCKER/HIGH; medium items are worth fixing before merge)

Checked: correctness of totals, a11y, small-size layout, RTL, nl/en plurals, tests, tokens.

## Correctness

- Shopping: `shopping_widget` RPC `total` = non-deleted, non-completed items across _visible_ lists of the chosen set
  (multi-list summed; checked items excluded; unavailable lists excluded). Matches "items to buy". OK.
- Tasks: `page.total` = `total_count` of `tasks_list`, i.e. the count of ALL rows matching the widget's filters,
  not just the page (page size limits rows only). Matches `showing x of total` usage. OK.

## Findings

### MEDIUM-1 — Task label overclaims when other filters are active

`widget-content.tsx:409-414`. Gate is only `status === "open"`. With a priority/label/assignee/when/list filter
the number is the filtered count, yet the label says "tasks to do" (as if all open tasks). The scope line below
lists the filters, but the headline alone can mislead (e.g. "3 tasks to do" for "high priority only").
Fix: accept it deliberately (scope text is adjacent; document in a comment/ADR) or use neutral wording ("matching tasks")
when any filter beyond status is set. Also `hideFuture`/`when` can exclude open tasks: same concern.

### MEDIUM-2 — Test coverage is thin

`widget-stat.test.tsx` only asserts text concatenation (`"7items to buy"`, which tests DOM implementation, not
what a user hears). Nothing covers the integration conditions: tasks stat hidden when status != open or total 0,
shown with correct plural (1 vs many) in en and nl; shopping stat shown when total > 0, hidden at 0, count
= total not items.length (e.g. total 12, limit 5 → "12"), unaffected by unavailable/error notices.
Fix: add RTL tests in the existing shopping/tasks widget tests (shopping.test.tsx has the harness) incl. an nl plural
case; add an axe check on WidgetStat.

### LOW-1 — Screen-reader reading has no separator

`widget-stat.tsx:19-22`. Two adjacent spans in a `<p>` with `gap-2` (visual only): the text content is "7tasks to do"
with no whitespace. Most SRs pause between inline spans but some concatenate/read "7tasks". Fix: put a real space
between the spans ({" "}) or render the label as one string, and update the test to expect "7 items to buy".

### LOW-2 — Small-card overflow / text size

`text-3xl leading-none` plus flex row without `min-w-0`/wrap: a 4–5 digit number with a long Dutch label
("artikelen te kopen") at the smallest widget width can overflow, since the pinned wrapper is `shrink-0`
and the label cannot wrap beside the number. Fix: `flex-wrap`, `min-w-0` on label (`break-words`),
and consider hiding/shrinking via `WidgetDetail minSize` or container-query size at the tiniest size. The pinned stat
also takes ~2 lines of height from the scrolling list in a 1-row widget; verify the list stays visible.
`text-helper` label is the project's small token: confirm contrast on `fg-muted` (token, expected fine).

### LOW-3 — Semantics / duplication

Number is not exposed as a stat to AT beyond a `<p>`; fine. But the Shopping widget also has a "more" line
(`data.total - items.length`) and Tasks has "showing x of total": the total now appears twice. Acceptable;
just ensure the copy doesn't contradict. Shopping wraps the stat in `WidgetPinned` while Tasks renders it inside an existing
pinned `flex gap-3` block: slight inconsistency, harmless.

## Checks

- i18n: en/nl keys added in matching sections; nl has only `one`/`other` (CLDR nl = one/other) — correct. ICU `count`
  is passed, `#` not needed. "taak te doen"/"taken te doen" and "artikel/artikelen te kopen" read naturally.
- Tokens only (`text-fg`, `text-fg-muted`, `text-helper`, `tabular-nums`); `text-3xl font-bold` are Tailwind scale
  not custom tokens — check against typography tokens if the project defines a display size.
- RTL: flex row + gap uses logical flow, no left/right classes. OK; the digits render correctly in RTL.
- No data/behavior change: pure presentation, no extra queries. Server/client boundaries unchanged
  (`WidgetStat` has no hooks; usable from both). Security/isolation: unaffected.

## Test gaps

Tasks stat gating; plural one/other in both locales; total vs items.length; zero state; narrow-width overflow
(visual/E2E); axe on the new component.
