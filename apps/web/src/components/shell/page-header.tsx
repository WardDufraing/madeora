import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";

export interface PageHeaderProps {
  /** The heading: text, or text with markup (the dashboard greeting breaks lines on a phone). */
  readonly title: ReactNode;
  /** A quiet line under the title, such as today's date. */
  readonly subtitle?: ReactNode;
  /** Centred, for the welcome of a dashboard; every other page keeps the title at the start. */
  readonly centered?: boolean;
  /** Primary actions, aligned to the end of the title row; they wrap under the title on narrow screens. */
  readonly actions?: ReactNode;
  /** Secondary actions in one overflow menu (use `OverflowMenu`), after the primary actions. */
  readonly menu?: ReactNode;
  /** View tabs under the header (use `Tabs`). */
  readonly tabs?: ReactNode;
}

/** The page's single top-level heading. */
export function PageHeader({
  title,
  subtitle,
  centered = false,
  actions,
  menu,
  tabs,
}: PageHeaderProps) {
  const heading = (
    <div className={cx("flex flex-col gap-1", centered && "items-center text-center")}>
      <h1 className={cx("font-bold", centered ? "text-4xl" : "text-page-title")}>{title}</h1>
      {subtitle ? <p className="text-body text-fg-muted">{subtitle}</p> : null}
    </div>
  );
  const trailing =
    actions || menu ? (
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {menu}
      </div>
    ) : null;
  return (
    <div className="mb-8">
      {trailing ? (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          {heading}
          {trailing}
        </div>
      ) : (
        heading
      )}
      {tabs ? <div className="mt-4">{tabs}</div> : null}
    </div>
  );
}
