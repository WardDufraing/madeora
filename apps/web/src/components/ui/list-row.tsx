import type { ReactNode } from "react";

import { cx } from "./cx";

export interface ListRowProps {
  /** Leading control: a checkbox, a progress ring or an avatar. */
  readonly leading?: ReactNode;
  /** Item title (Item style). */
  readonly title: ReactNode;
  /** One quiet line under the title (Meta style). */
  readonly meta?: ReactNode;
  /** Trailing information, such as a due date or a points badge. */
  readonly trailing?: ReactNode;
  /**
   * A single overflow menu (use `OverflowMenu`). Always visible, so touch and keyboard users
   * reach it without hovering.
   */
  readonly menu?: ReactNode;
  /**
   * Quick actions that appear on hover or keyboard focus on desktop (for example complete or
   * delete). Anything shown here must also be reachable through the overflow menu.
   */
  readonly hoverActions?: ReactNode;
  /** A hairline under the row (not under the last one), for roomy lists without row fills. */
  readonly divided?: boolean;
  readonly className?: string;
}

/**
 * The one list row: leading control, title, one meta line, trailing info and a single overflow
 * menu, with 12px vertical padding. Render it inside a `<ul>` or `<ol>`; it is the `<li>`.
 */
export function ListRow({
  leading,
  title,
  meta,
  trailing,
  menu,
  hoverActions,
  divided = false,
  className,
}: ListRowProps) {
  return (
    <li
      className={cx(
        "group flex items-center gap-3 py-3",
        divided && "border-b border-line last:border-b-0",
        className,
      )}
    >
      {leading ? <div className="shrink-0">{leading}</div> : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="text-item font-medium text-fg [overflow-wrap:anywhere]">{title}</div>
        {meta ? <div className="text-helper text-fg-muted">{meta}</div> : null}
      </div>
      {hoverActions ? (
        <div className="flex shrink-0 items-center gap-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:transition-opacity [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
          {hoverActions}
        </div>
      ) : null}
      {trailing ? <div className="shrink-0 text-helper text-fg-muted">{trailing}</div> : null}
      {menu ? <div className="shrink-0">{menu}</div> : null}
    </li>
  );
}
