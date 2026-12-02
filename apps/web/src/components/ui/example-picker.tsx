"use client";

import { useId, useMemo, useState, type ReactNode } from "react";

import { CheckIcon } from "@madeora/icons";

import { Button } from "./button";
import { Tabs } from "./tabs";
import { TextField } from "./text-field";
import { cx } from "./cx";

export interface ExampleItem {
  readonly id: string;
  readonly group: string;
  readonly name: string;
  /** One line that says what choosing it creates, e.g. "3 times a week". */
  readonly summary: string;
  /** Among the first examples shown before "More examples". */
  readonly featured?: boolean;
  readonly icon: ReactNode;
}

export interface ExamplePickerProps {
  readonly title: string;
  readonly hint?: string;
  readonly searchLabel: string;
  readonly filterLabel: string;
  readonly allLabel: string;
  readonly moreLabel: string;
  readonly continueLabel: string;
  readonly noMatchLabel: (query: string) => string;
  readonly groups: readonly { readonly id: string; readonly label: string }[];
  readonly items: readonly ExampleItem[];
  /** The always-first card that starts from an empty form. */
  readonly custom: { readonly name: string; readonly hint: string; readonly icon: ReactNode };
  /** `null`: the custom card. */
  readonly onPick: (id: string | null) => void;
  readonly testId: string;
}

const CUSTOM = "__custom__";

/**
 * "Start from an example" for habits and goals (UI/UX review, template redesign). A radio group of
 * cards, filtered by category tabs and a search field, that only chooses a starting point: nothing
 * is created here. A pointer click chooses and continues at once; the keyboard moves the choice
 * with the arrow keys (native radio behaviour) and continues with the button, so arrowing through
 * the cards never jumps away.
 */
export function ExamplePicker(props: ExamplePickerProps) {
  const { groups, items, custom, onPick } = props;
  const headingId = useId();
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [pick, setChosen] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  const filtering = group !== "all" || needle !== "";
  const matching = useMemo(
    () =>
      items.filter(
        (item) =>
          (group === "all" || item.group === group) &&
          (needle === "" ||
            item.name.toLowerCase().includes(needle) ||
            item.summary.toLowerCase().includes(needle)),
      ),
    [items, group, needle],
  );
  const collapsed = !filtering && !expanded && items.some((item) => item.featured);
  const visible = collapsed ? matching.filter((item) => item.featured) : matching;
  // A chosen example that a filter hides cannot be continued with.
  const chosen =
    pick !== null && pick !== CUSTOM && !visible.some((item) => item.id === pick) ? null : pick;
  const choose = (id: string, pointer: boolean) => {
    setChosen(id);
    if (pointer) onPick(id === CUSTOM ? null : id);
  };
  const card = (id: string, name: string, summary: string, icon: ReactNode) => (
    <label
      key={id}
      className={cx(
        "relative flex min-h-16 cursor-pointer items-start gap-3 rounded-card border-2 p-3 text-start [forced-color-adjust:none] forced-colors:border-[Highlight]",
        "focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-edge",
        chosen === id
          ? "border-accent-edge bg-accent-subtle"
          : "border-line bg-surface hover:border-accent-edge",
      )}
    >
      <input
        type="radio"
        name={`${props.testId}-choice`}
        value={id}
        checked={chosen === id}
        onChange={() => {
          setChosen(id);
        }}
        onClick={(event) => {
          // detail > 0: a pointer click. The keyboard (arrows, Space) only moves the choice.
          choose(id, event.detail > 0);
        }}
        className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
        data-testid={`${props.testId}-${id === CUSTOM ? "custom" : id}`}
      />
      <span aria-hidden="true" className="mt-0.5 shrink-0 text-accent-edge">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body font-medium text-fg">{name}</span>
        <span className="text-helper text-fg-muted">{summary}</span>
      </span>
      {chosen === id ? (
        <span aria-hidden="true" className="shrink-0 text-accent-edge">
          <CheckIcon size="sm" />
        </span>
      ) : null}
    </label>
  );
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4" data-testid={props.testId}>
      <div className="flex flex-col gap-1">
        <h3 id={headingId} className="text-body font-medium text-fg">
          {props.title}
        </h3>
        {props.hint ? <p className="text-helper text-fg-muted">{props.hint}</p> : null}
      </div>
      <TextField
        label={props.searchLabel}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        data-testid={`${props.testId}-search`}
      />
      <Tabs
        label={props.filterLabel}
        variant="segmented"
        value={group}
        onChange={setGroup}
        items={[
          { id: "all", label: props.allLabel },
          ...groups.map((entry) => ({ id: entry.id, label: entry.label })),
        ]}
      />
      <div role="radiogroup" aria-labelledby={headingId} className="grid gap-2 sm:grid-cols-2">
        {card(CUSTOM, custom.name, custom.hint, custom.icon)}
        {visible.map((item) => card(item.id, item.name, item.summary, item.icon))}
      </div>
      <p role="status" className="text-helper text-fg-muted">
        {visible.length === 0 ? props.noMatchLabel(query.trim()) : ""}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {collapsed ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setExpanded(true);
            }}
            data-testid={`${props.testId}-more`}
          >
            {props.moreLabel}
          </Button>
        ) : (
          <span />
        )}
        <Button
          disabled={chosen === null}
          onClick={() => {
            if (chosen !== null) onPick(chosen === CUSTOM ? null : chosen);
          }}
          data-testid={`${props.testId}-continue`}
        >
          {props.continueLabel}
        </Button>
      </div>
    </section>
  );
}
