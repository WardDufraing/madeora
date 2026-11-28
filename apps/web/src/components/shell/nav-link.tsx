"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";

import type { IconComponent } from "@madeora/icons";

export interface NavLinkProps {
  readonly item: { readonly icon: IconComponent };
  /** Where the link leads in the current context (see `contextHref`). */
  readonly href: string;
  readonly label: string;
  readonly active: boolean;
  /** Collapsed sidebar: icon only, with the label kept as the accessible name and a tooltip. */
  readonly collapsed?: boolean;
  /** Collapsed only: hides the tooltip after Escape until the pointer or focus moves on. */
  readonly tooltipHidden?: boolean;
  /**
   * The desktop rail: the icon sits in a fixed cell and the label fades, so nothing moves when
   * the sidebar collapses or expands (only the width changes).
   */
  readonly rail?: boolean;
  readonly onNavigate?: () => void;
  readonly onPointerEnter?: () => void;
  readonly onFocus?: () => void;
}

/** One navigation destination, used by the sidebar and the small-screen menu. */
export function NavLink({
  item,
  href,
  label,
  active,
  collapsed = false,
  tooltipHidden = false,
  rail = false,
  onNavigate,
  onPointerEnter,
  onFocus,
}: NavLinkProps) {
  const Icon = item.icon;
  if (rail) {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        {...(onNavigate ? { onClick: onNavigate } : {})}
        {...(onPointerEnter ? { onPointerEnter } : {})}
        {...(onFocus ? { onFocus } : {})}
        className={railItemClass(active)}
      >
        <RailContent
          icon={<Icon size="md" />}
          label={label}
          active={active}
          collapsed={collapsed}
          tooltipHidden={tooltipHidden}
        />
      </Link>
    );
  }
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      {...(onNavigate ? { onClick: onNavigate } : {})}
      {...(onPointerEnter ? { onPointerEnter } : {})}
      {...(onFocus ? { onFocus } : {})}
      className={cx(
        "group relative flex h-11 items-center rounded-pill text-body transition-colors duration-(--md-duration-fast)",
        // The current page is marked by weight and an inverted fill, not by colour alone.
        active
          ? "bg-accent font-semibold text-on-accent forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
          : "font-medium text-fg-muted hover:bg-accent-subtle hover:text-fg",
        collapsed ? "mx-auto w-11 justify-center" : "gap-3 px-4",
      )}
    >
      <Icon size="md" className="shrink-0" />
      {collapsed ? (
        <>
          <span className="sr-only">{label}</span>
          {/* The tooltip is a fixed-position box left at its static position, at the link's end
              edge, so the scrolling navigation never clips it and it mirrors in right-to-left
              layouts. It is inside the link, so the pointer can move onto it (WCAG 1.4.13). */}
          <span aria-hidden="true" className="absolute inset-y-0 end-0 flex items-center">
            <span
              className={cx(
                "invisible fixed z-30 ms-3 whitespace-nowrap rounded-control border border-line bg-surface-elevated px-2 py-1 text-helper font-normal text-fg shadow-overlay",
                !tooltipHidden && "group-hover:visible group-focus-visible:visible",
              )}
            >
              {label}
            </span>
          </span>
        </>
      ) : (
        <span className="truncate">{label}</span>
      )}
    </Link>
  );
}

/**
 * The look of one rail item (sidebar link or button): a pill the full width of the rail. The
 * current page is a soft accent tint with a bar at its start edge and a heavier weight, never
 * colour alone.
 */
export function railItemClass(active: boolean) {
  return cx(
    "group relative flex h-11 w-full items-center overflow-hidden rounded-pill text-body motion-safe:transition-colors duration-(--md-duration-fast)",
    // The ring sits inside the item: the rail clips anything outside its narrow gutter.
    "focus-visible:-outline-offset-2",
    active
      ? "bg-accent-subtle font-semibold text-accent-fg forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
      : "font-medium text-fg-muted hover:bg-accent-subtle hover:text-fg",
  );
}

/** Icon cell: 4.5rem rail - 2 x 0.75rem padding - 2px border - 2 x 2px gutter = 2.625rem, so icons never shift. */
const iconCell = "grid w-[2.625rem] shrink-0 place-items-center";

export interface RailContentProps {
  readonly icon: ReactNode;
  readonly label: string;
  readonly active?: boolean;
  readonly collapsed: boolean;
  readonly tooltipHidden: boolean;
}

/**
 * Icon cell, label and tooltip of a rail item. The label stays in the page (it is the accessible
 * name) and fades out when collapsed; it never reflows because the item clips it.
 */
export function RailContent({
  icon,
  label,
  active = false,
  collapsed,
  tooltipHidden,
}: RailContentProps) {
  return (
    <>
      {active ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-3 start-1 w-[3px] rounded-full bg-accent forced-colors:bg-[HighlightText]"
        />
      ) : null}
      <span className={iconCell}>{icon}</span>
      <span
        className={cx(
          "truncate pe-4 whitespace-nowrap motion-safe:transition-opacity",
          collapsed
            ? "opacity-0 duration-(--md-duration-fast)"
            : "opacity-100 duration-(--md-duration-base) motion-safe:delay-100",
        )}
      >
        {label}
      </span>
      {collapsed ? (
        // The tooltip is a fixed-position box left at its static position, at the item's end
        // edge, so the scrolling navigation never clips it and it mirrors in right-to-left
        // layouts. It is inside the item, so the pointer can move onto it (WCAG 1.4.13).
        <span aria-hidden="true" className="absolute inset-y-0 end-0 flex items-center">
          <span
            className={cx(
              "invisible fixed z-30 ms-3 whitespace-nowrap rounded-control border border-line bg-surface-elevated px-2 py-1 text-helper font-normal text-fg shadow-overlay",
              !tooltipHidden && "group-hover:visible group-focus-visible:visible",
            )}
          >
            {label}
          </span>
        </span>
      ) : null}
    </>
  );
}
