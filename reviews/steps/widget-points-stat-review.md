# Review: Weekly points widget headline stat

Verdict: PASS

Scope: points-widgets.tsx, en.json, nl.json (diff /tmp/pts.diff). Read-only review; nothing run.

## Checks

- Number/label agreement: `WidgetStat` gets `value={week.me.earned}` and a label from the same `week.me.earned`, so they cannot drift. ICU plural: en `one` = 1, `other` = 0 and 2+ ("0 points earned", "1 point earned"). nl `one` = 1, `other` = 0 and 2+ ("0 punten verdiend", "1 punt verdiend"). Both are correct.
- Removed key: grep finds no remaining `widgetEarned` in code, tests or messages. The only hit is a prose note in plans/steps/widget-data-first-brief.md:36, which records the removal. `widgetEarnedLabel` is present in both locales (line 4031), so the key sets match.
- Accessibility: the stat renders as `<p>` with number and label in sibling spans separated by a literal space. A screen reader reads "3 points earned", and the label is a full phrase, not a bare unit. No heading or role was added or removed. `text-fg` / `text-fg-muted` are semantic tokens. The shopping widget already uses this component, so the pattern is consistent.
- `data-testid="weekly-points-earned"` is forwarded through `...rest`, so the hook is kept.

## Findings

- LOW (test gap) points-widgets.tsx:85-89 — Grep found no tests that reference `weekly-points-earned` or `WeeklyPointsWidget`, so the new rendering is untested. Fix: add an RTL or server-render test that checks 0, 1 and 5 in en and nl (number and label text), or extend the existing widget-content test if there is one.
- LOW (cosmetic) points-widgets.tsx:85 — `value` is rendered raw, with no `Intl` number formatting. Fine for small weekly totals. If totals can reach 1000 or more, use locale grouping. This is a limitation of `WidgetStat` shared with the other widgets, so it is out of scope here.
- LOW (note) The label drops the figure, so the key `widgetEarnedLabel` cannot be reused for plain sentences. The `{points}` argument is needed only for plural selection, which is intended.

No BLOCKER, HIGH or MEDIUM findings.
