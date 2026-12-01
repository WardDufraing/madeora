"use client";

import { CheckIcon, CloseIcon } from "@madeora/icons";
import type { ReactNode } from "react";

import { cx } from "./cx";

export interface ChipProps {
  readonly children: ReactNode;
  /**
   * Shows a remove button. `removeLabel` is its accessible name and must say what is removed,
   * e.g. "Remove filter: Kitchen" (translated by the caller).
   */
  readonly onRemove?: () => void;
  readonly removeLabel?: string;
  readonly className?: string;
}

const base =
  "inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-control border px-3 text-helper";

/**
 * A tag or an applied filter. Chips are never navigation (use Tabs or links). A removable chip
 * carries its own remove button with an accessible name.
 */
export function Chip({ children, onRemove, removeLabel, className }: ChipProps) {
  return (
    <span className={cx(base, "border-line-control bg-surface-sunken text-fg", className)}>
      <span className="truncate">{children}</span>
      {onRemove ? (
        <button
          type="button"
          aria-label={removeLabel}
          onClick={onRemove}
          className="press-feedback relative -me-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-control hover:bg-accent-subtle after:absolute after:-inset-2 after:content-['']"
        >
          <CloseIcon size="sm" />
        </button>
      ) : null}
    </span>
  );
}

export interface FilterChipProps {
  readonly children: ReactNode;
  readonly selected: boolean;
  readonly onToggle: () => void;
  readonly className?: string;
}

/** A chip that switches a filter on or off. The check mark and `aria-pressed` mark it, not colour. */
export function FilterChip({ children, selected, onToggle, className }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cx(
        base,
        "press-feedback relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']",
        selected
          ? "border-accent-edge bg-accent-subtle font-semibold text-fg"
          : "border-line-control bg-surface text-fg hover:bg-accent-subtle",
        className,
      )}
    >
      {selected ? <CheckIcon size="sm" className="shrink-0" /> : null}
      <span className="truncate">{children}</span>
    </button>
  );
}
