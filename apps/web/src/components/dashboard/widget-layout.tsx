import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";

/**
 * The shared layout of a list-like widget: notices and actions stay pinned, only the list scrolls.
 * Inside a scrollable widget frame the root takes the card's height (`h-full`), `WidgetPinned` parts keep their
 * size and the single `WidgetScroll` list takes what is left and scrolls on its own. A widget that
 * does not use these simply keeps scrolling as a whole, as before.
 */
export function WidgetLayout({
  children,
  className,
  ...rest
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly "data-testid"?: string;
}) {
  return (
    <div {...rest} className={cx("flex h-full min-h-0 flex-col", className ?? "gap-3")}>
      {children}
    </div>
  );
}

/** Content that stays visible above or below the list: notices, quick add, "open" links. */
export function WidgetPinned({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return <div className={cx("shrink-0 empty:hidden", className)}>{children}</div>;
}

/** The part that scrolls. `min-h-0` lets it shrink below its content inside the flex column. */
export function WidgetScroll({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return <div className={cx("min-h-0 flex-1 overflow-y-auto", className)}>{children}</div>;
}
