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
  const order = visiblePlacements(layout, "sm")
    .slice()
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((p) => p.id);
  if (order.length === 0) return <>{emptyState}</>;

  return (
    <div className="@container/dashboard" data-testid="dashboard-grid">
      <ol
        className={cx(
          // On a phone the widgets stack at the height of their content, so nothing is cut off or
          // scrolls inside a card; from 640 px they sit on the fixed-height grid of edit mode.
          "flex flex-col gap-5",
          "@min-[640px]/dashboard:grid @min-[640px]/dashboard:auto-rows-[88px]",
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
                "min-h-0",
                // Hide when empty (decision 9): render-only, the position stays reserved so
                // nothing around it jumps when content appears.
                "[&:has([data-widget-empty=hide])]:hidden",
                // On a phone a widget is as tall as its content: nothing is cut off, and nothing
                // scrolls inside a card (the frame's body is the last child of its article).
                "@max-[39.99rem]/dashboard:[&>article]:h-auto @max-[39.99rem]/dashboard:[&>article>div:last-child]:overflow-visible",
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
  className,
}: {
  readonly widget: Pick<WidgetEntry, "title" | "unavailable">;
  readonly children: ReactNode;
  /** Edit-mode controls next to the title. */
  readonly actions?: ReactNode;
  readonly className?: string | undefined;
}) {
  return (
    // An article, not a region: a widget named like a part of the app (Notifications) must not add
    // a second landmark of that name.
    <article
      aria-label={widget.title}
      className={cx(
        "@container/widget flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface text-fg shadow-raised",
        className,
      )}
    >
      <div className="mx-6 flex items-center gap-2 border-b border-line pt-5 pb-2">
        {/* Wraps instead of truncating, so a Home widget's source Home stays readable on a phone. */}
        <h2 className="min-w-0 flex-1 text-section-title font-bold break-words">{widget.title}</h2>
        {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-6 pt-3 pb-6">{children}</div>
    </article>
  );
}
