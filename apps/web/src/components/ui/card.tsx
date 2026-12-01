import { useId, type ReactNode } from "react";

import { cx } from "./cx";

export interface CardProps {
  /** Card title. With a title, the card is a labelled region (`section`). */
  readonly title?: string;
  /** Heading level of the title in the page outline (default 2). */
  readonly headingLevel?: 2 | 3 | 4;
  readonly description?: ReactNode;
  /** A relevant action shown next to the title, such as a "View all" link. */
  readonly action?: ReactNode;
  /** An overflow menu (use `OverflowMenu`) shown at the end of the header. */
  readonly menu?: ReactNode;
  /** A quiet footer link, such as "View all" (use a link, not a button). */
  readonly footer?: ReactNode;
  /**
   * `primary` is raised (default). `secondary` is sunken and flat, for supporting content that
   * should not compete with the main cards.
   */
  readonly tone?: "primary" | "secondary";
  readonly children?: ReactNode;
  readonly className?: string;
}

/**
 * A raised surface for grouped content (redesign decisions 14–17: tactile `raised` depth, 14px
 * radius, balanced padding, solid background — never a gradient). It keeps a visible border, so
 * depth is never the only cue that the card is a distinct surface.
 */
export function Card({
  title,
  headingLevel = 2,
  description,
  action,
  menu,
  footer,
  tone = "primary",
  children,
  className,
}: CardProps) {
  const titleId = useId();
  const Heading = `h${String(headingLevel)}` as "h2" | "h3" | "h4";
  const Root = title ? "section" : "div";

  return (
    <Root
      aria-labelledby={title ? titleId : undefined}
      className={cx(
        "rounded-card border p-widget-padding text-fg",
        tone === "primary"
          ? "border-line bg-surface shadow-raised"
          : "border-line bg-surface-sunken",
        className,
      )}
    >
      {title || action || menu ? (
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            {title ? (
              <Heading id={titleId} className="text-section-title font-bold">
                {title}
              </Heading>
            ) : null}
            {description ? <div className="text-helper text-fg-muted">{description}</div> : null}
          </div>
          {action || menu ? (
            <div className="flex shrink-0 items-center gap-2">
              {action}
              {menu}
            </div>
          ) : null}
        </div>
      ) : null}
      {children}
      {footer ? <div className="mt-4 border-t border-line pt-3 text-body">{footer}</div> : null}
    </Root>
  );
}
