import Link from "next/link";
import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";
import { WidgetShell } from "./widget-shell";
import { visiblePlacements, type DashboardLayout } from "@/dashboard/layout";
import { breakpoints } from "@/dashboard/widgets";
import type { WidgetEntry } from "@/dashboard/view-types";

/**
 * A dashboard in normal use (S17): a plain CSS grid, laid out by container queries on the
 * dashboard's own width with the same breakpoints, columns and row height as edit mode. Nothing
 * here can be dragged or resized, so normal use never changes the layout (spec: "normal dashboard
 * use must not accidentally trigger layout edits"), and the server renders the final positions, so
 * nothing shifts when the page becomes interactive. Hidden widgets are left out and the rest close
 * up. Widgets follow the reading order of the phone layout (top to bottom) for keyboard and screen
 * reader users, whatever the screen size.
 */
const PHONE_WIDE: ReadonlySet<string> = new Set([
  "habits",
  "habit-insights",
  "habit-progress",
  "weather",
  "multi-ring",
]);

export function DashboardGrid({
  layout,
  widgets,
  emptyState,
  canEdit,
  onSettings,
  onCustomize,
}: {
  readonly layout: DashboardLayout;
  readonly widgets: readonly WidgetEntry[];
  /** Shown when no widget is visible. */
  readonly emptyState: ReactNode;
  readonly canEdit: boolean;
  readonly onSettings: (widgetId: string) => void;
  readonly onCustomize: () => void;
}) {
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  const positions = Object.fromEntries(
    breakpoints.map((breakpoint) => [
      breakpoint,
      new Map(visiblePlacements(layout, breakpoint).map((p) => [p.id, p])),
    ]),
  );
  // On a phone a widget that is at most half as wide as the tablet layout (3 of 6 columns) is a small
  // card and shares its row with the next one; a wider widget takes the full width.
  // Widgets of dense, week-wide content (the habit strips, the weather's day row) always take the full width.
  const isSmall = (id: string): boolean => {
    const type = byId.get(id)?.type;
    if (type !== undefined && PHONE_WIDE.has(type)) return false;
    return (positions.md?.get(id)?.w ?? 6) <= 3;
  };
  const order = visiblePlacements(layout, "sm")
    .slice()
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((p) => p.id);
  if (order.length === 0) return <>{emptyState}</>;

  return (
    <div className="@container/dashboard" data-testid="dashboard-grid">
      <ol
        className={cx(
          // On a phone the widgets sit in two columns at the height of their content (small cards
          // side by side, wide ones across both), so nothing is cut off or scrolls inside a card;
          // from 640 px they sit on the fixed-height grid of edit mode.
          "grid grid-cols-2 gap-3 @min-[640px]/dashboard:gap-5",
          "@min-[640px]/dashboard:auto-rows-[88px]",
          "@min-[640px]/dashboard:[grid-template-columns:repeat(6,minmax(0,1fr))]",
          "@min-[1024px]/dashboard:[grid-template-columns:repeat(12,minmax(0,1fr))]",
        )}
      >
        {order.map((id) => {
          const widget = byId.get(id);
          if (!widget) return null;
          const style: Record<string, string> = {};
          for (const breakpoint of breakpoints) {
            const p = positions[breakpoint]?.get(id);
            if (!p) continue;
            style[`--dash-${breakpoint}-col`] = `${String(p.x + 1)} / span ${String(p.w)}`;
            style[`--dash-${breakpoint}-row`] = `${String(p.y + 1)} / span ${String(p.h)}`;
          }
          return (
            <li
              key={id}
              style={style}
              className={cx(
                "min-h-0 min-w-0",
                // An open widget menu rises above the cards around it.
                "has-[[aria-expanded=true]]:relative has-[[aria-expanded=true]]:z-30",
                isSmall(id) ? "col-span-1" : "col-span-2",
                // Hide when empty (decision 9): render-only; on the tablet and desktop grid the position stays reserved so
                // nothing around it jumps when content appears.
                "[&:has([data-widget-empty=hide])]:hidden",
                // On a phone a widget is as tall as its content: nothing is cut off, and nothing
                // scrolls inside a card (the frame's body is the last child of its article).
                "@max-[39.99rem]/dashboard:[&_[data-scaled-outer]]:[container-type:normal]! @max-[39.99rem]/dashboard:[&_[data-scaled-inner]]:w-full! @max-[39.99rem]/dashboard:flex @max-[39.99rem]/dashboard:[&>article]:h-auto @max-[39.99rem]/dashboard:[&>article]:flex-1 @max-[39.99rem]/dashboard:[&>article>div:last-child]:overflow-visible",
                "@min-[640px]/dashboard:[grid-column:var(--dash-md-col)] @min-[640px]/dashboard:[grid-row:var(--dash-md-row)]",
                "@min-[1024px]/dashboard:[grid-column:var(--dash-lg-col)] @min-[1024px]/dashboard:[grid-row:var(--dash-lg-row)]",
              )}
              data-testid="dashboard-widget"
              data-widget-id={id}
            >
              <WidgetShell
                entry={widget}
                canEdit={canEdit}
                onSettings={onSettings}
                onCustomize={onCustomize}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A widget's surface and title. A Home widget's source Home is part of its title everywhere. */
export function WidgetFrame({
  widget,
  children,
  actions,
  revealActions = false,
  icon,
  titleHref = null,
  className,
  compact = false,
  square = false,
  bare = false,
  scroll = true,
}: {
  readonly widget: Pick<WidgetEntry, "title" | "unavailable">;
  readonly children: ReactNode;
  /** Decorative module icon shown before the title (the title is the accessible name). */
  readonly icon?: ReactNode;
  /**
   * Where the title leads. The title becomes a quiet link: no button look, a chevron slides in on
   * hover or focus. Edit mode and widgets without a module page pass nothing.
   */
  readonly titleHref?: string | null;
  /** Edit-mode controls next to the title. */
  readonly actions?: ReactNode;
  /** Show `actions` only on hover or focus (normal use). Edit-mode controls must stay visible. */
  readonly revealActions?: boolean;
  readonly className?: string | undefined;
  /** No visible title: a small card such as a Mini ring shows only its content and the menu. */
  readonly compact?: boolean;
  /**
   * A card that stays a square at any size (a Mini ring): on the tablet and desktop grids it is the
   * largest square that fits its cell, centred, so resizing the cell never makes it wider than
   * tall. On the phone it is as wide as its column and as tall as its content.
   */
  readonly square?: boolean;
  /**
   * No visible title row, for a widget that explains itself (weather, greeting, photos): only the
   * menu floats in the corner, and the widget keeps its end of its first row free for it. The title
   * stays as the card's accessible name and a screen-reader-only heading.
   */
  readonly bare?: boolean;
  /**
   * Whether the body may scroll. Only list-like widgets (tasks, shopping …) do; any other widget
   * fits its card and is clipped rather than given a scrollbar.
   */
  readonly scroll?: boolean;
}) {
  const article = (
    // An article, not a region: a widget named like a part of the app (Notifications) must not add
    // a second landmark of that name.
    <article
      aria-label={widget.title}
      className={cx(
        // Not overflow-hidden: the widget menu may reach outside a small card. A list-like body scrolls
        // by itself, any other body is clipped to the card, and nothing in the frame has a background that needs clipping.
        "group/card @container/widget relative flex h-full flex-col rounded-card border border-line bg-surface text-fg shadow-raised has-[[aria-expanded=true]]:z-30",
        square && "@min-[640px]/dashboard:size-[min(100cqw,100cqh)]",
        className,
      )}
    >
      {compact || bare ? (
        <>
          <h2 className="sr-only">{widget.title}</h2>
          {actions ? (
            <div className="absolute end-1 top-1 z-10 flex items-center gap-1">{actions}</div>
          ) : null}
        </>
      ) : (
        <div className="flex items-center gap-2 px-4 pt-4 @min-[16rem]/widget:px-6 @min-[16rem]/widget:pt-5">
          {icon ? (
            <span aria-hidden="true" className="shrink-0 text-fg-muted">
              {icon}
            </span>
          ) : null}
          {/* A quiet label, not a heading bar: the data below is the content. It wraps instead of
              truncating, so a Home widget's source Home stays readable on a phone. */}
          <h2 className="min-w-0 flex-1 text-helper font-semibold break-words text-fg-muted">
            {titleHref ? (
              <Link
                href={titleHref}
                className="group/title -mx-1 inline-flex min-h-6 items-center gap-1 rounded-control px-1 hover:text-fg hover:underline hover:underline-offset-4 focus-visible:text-fg"
              >
                {widget.title}
                {/* Drawn with borders so it follows the text colour and flips in right-to-left. */}
                <span
                  aria-hidden="true"
                  className="inline-block size-1.5 shrink-0 -rotate-45 border-e-2 border-b-2 border-current opacity-0 transition-opacity [@media(hover:none)]:opacity-60 group-hover/title:opacity-100 group-focus-visible/title:opacity-100 motion-reduce:transition-none rtl:rotate-[135deg]"
                />
              </Link>
            ) : (
              widget.title
            )}
          </h2>
          {actions ? (
            // On devices with a pointer the menu shows while the card is hovered or has focus; on
            // touch it is always there. It stays in the layout, so nothing shifts.
            <div
              className={cx(
                "flex shrink-0 items-center gap-1",
                revealActions &&
                  "transition-opacity motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within/card:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover/card:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:has-[[aria-expanded=true]]:opacity-100",
              )}
            >
              {actions}
            </div>
          ) : null}
        </div>
      )}
      <div
        className={cx(
          // One rule for every widget action link: as wide as its label, never stretched across the card.
          "min-h-0 flex-1 px-4 pb-4 [overflow-wrap:anywhere] [&_.link-action]:w-fit @min-[16rem]/widget:px-6 @min-[16rem]/widget:pb-6",
          scroll ? "overflow-auto" : "overflow-hidden",
          compact ? "pt-8" : bare ? "pt-4 @min-[16rem]/widget:pt-5" : "pt-2",
        )}
      >
        {children}
      </div>
    </article>
  );
  if (!square) return article;
  // The wrapper measures the grid cell; on the phone it lets the card follow its content instead.
  return (
    <div className="flex h-full w-full items-center justify-center @min-[640px]/dashboard:[container-type:size] @max-[39.99rem]/dashboard:[&>article]:h-auto @max-[39.99rem]/dashboard:[&>article]:flex-1 @max-[39.99rem]/dashboard:[&>article>div:last-child]:overflow-visible">
      {article}
    </div>
  );
}
