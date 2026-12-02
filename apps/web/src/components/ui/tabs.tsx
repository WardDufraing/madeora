"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { cx } from "./cx";

export interface TabItem {
  /** Stable key; never a display name. */
  readonly id: string;
  readonly label: string;
  /** Shown as a small badge next to the label (not "(0)" in the label text). */
  readonly count?: number;
  /**
   * Id of the panel this tab controls. Give the panel `role="tabpanel"` and
   * `aria-labelledby={`${panelId}-tab`}`. Without a panel (a view filter over one list), label the
   * list region instead.
   */
  readonly panelId?: string;
}

export interface TabsProps {
  /** Accessible name of the tab list, e.g. "Task views" (translated by the caller). */
  readonly label: string;
  readonly items: readonly TabItem[];
  readonly value: string;
  readonly onChange: (id: string) => void;
  /**
   * `segmented` switches a view of the same content (Today, Soon, All). `underline` is for the
   * sub-sections of a page. Both use the same keyboard behaviour.
   */
  readonly variant?: "segmented" | "underline";
  readonly className?: string;
}

/**
 * One tab system for the app (UI/UX review, target design C). A `tablist` with a roving
 * tab stop: Arrow keys, Home and End move between tabs and select them, so keyboard users get
 * the same behaviour as pointer users. The selected tab is marked with `aria-selected`, a fill
 * or underline and bolder text, never by colour alone.
 */
export function Tabs({
  label,
  items,
  value,
  onChange,
  variant = "segmented",
  className,
}: TabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const hasSelection = items.some((item) => item.id === value);

  function move(event: KeyboardEvent<HTMLButtonElement>) {
    const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key) || items.length === 0) return;
    event.preventDefault();
    const current = Math.max(
      0,
      items.findIndex((item) => item.id === value),
    );
    // Direction follows the reading direction, so arrows stay natural in right-to-left layouts.
    const rtl = list.current !== null && getComputedStyle(list.current).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    let next = current;
    if (event.key === forward) next = (current + 1) % items.length;
    else if (event.key === backward) next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else next = items.length - 1;
    const target = items[next];
    if (!target) return;
    onChange(target.id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      className={cx(
        variant === "segmented"
          ? "inline-flex max-w-full gap-1 overflow-x-auto rounded-control bg-surface-sunken p-1"
          : "flex max-w-full gap-6 overflow-x-auto border-b border-line",
        className,
      )}
    >
      {items.map((item, index) => {
        const selected = item.id === value;
        // With no matching value the first tab stays reachable.
        const tabStop = selected || (!hasSelection && index === 0);
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            id={item.panelId ? `${item.panelId}-tab` : undefined}
            aria-controls={item.panelId}
            tabIndex={tabStop ? 0 : -1}
            onClick={() => {
              onChange(item.id);
            }}
            onKeyDown={move}
            className={cx(
              "press-feedback inline-flex min-h-11 shrink-0 items-center gap-2 text-body",
              variant === "segmented"
                ? cx(
                    "rounded-control px-4",
                    selected
                      ? "bg-surface font-semibold text-fg shadow-selected"
                      : "text-fg-muted hover:text-fg",
                  )
                : cx(
                    "-mb-px border-b-2 px-1",
                    selected
                      ? "border-accent-edge font-semibold text-fg"
                      : "border-transparent text-fg-muted hover:text-fg",
                  ),
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined ? " " : null}
            {item.count !== undefined ? (
              <CountBadge selected={selected}>{item.count}</CountBadge>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function CountBadge({ selected, children }: { selected: boolean; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex min-w-5 items-center justify-center rounded-pill px-1.5 text-badge font-semibold tabular-nums",
        selected ? "bg-accent-subtle text-accent-fg" : "bg-surface-sunken text-fg-muted",
      )}
    >
      {children}
    </span>
  );
}
