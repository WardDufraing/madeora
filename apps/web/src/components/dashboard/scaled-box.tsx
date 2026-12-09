import type { CSSProperties, ReactNode } from "react";

import { cx } from "@/components/ui/cx";

/**
 * A display-like widget's content at a fixed aspect ratio. Where the widget's cell is a fixed-height grid
 * cell (tablet and desktop, and always while editing), so the box takes the largest rectangle of `ratio` (width / height) that
 * fits the cell and centres it: width and height always change together. On the live phone layout the cell is as
 * tall as its content; the dashboard grid then switches size containment off (it targets
 * `data-scaled-outer` / `data-scaled-inner`), so the box takes the full width and its height
 * follows from the ratio. Inside, `cqw` units (1cqw = 1% of the box's width) size text and pictures, so everything
 * scales together and nothing can overflow at any size.
 */
export function ScaledBox({
  ratio,
  children,
  className,
  testId,
}: {
  /** Width divided by height. */
  readonly ratio: number;
  readonly children: ReactNode;
  readonly className?: string | undefined;
  readonly testId?: string | undefined;
}) {
  const style = { aspectRatio: String(ratio), "--box-ratio": String(ratio) } as CSSProperties;
  return (
    <div
      className="flex h-full w-full items-center justify-center [container-type:size]"
      data-scaled-outer
    >
      <div
        className={cx(
          "@container/scaled w-[min(100cqw,calc(100cqh*var(--box-ratio)))] overflow-hidden",
          className,
        )}
        style={style}
        data-scaled-inner
        data-testid={testId}
      >
        {children}
      </div>
    </div>
  );
}
