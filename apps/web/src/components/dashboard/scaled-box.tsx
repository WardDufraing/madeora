import type { CSSProperties, ReactNode } from "react";

import { cx } from "@/components/ui/cx";

/**
 * A display-like widget's content at a fixed aspect ratio. From tablet width the widget's cell is
 * a fixed-height grid cell, so the box takes the largest rectangle of `ratio` (width / height) that
 * fits the cell and centres it: width and height always change together. On a phone the cell is as
 * tall as its content, so the box simply takes the full width and its height follows from the
 * ratio. Inside, `cqw` units (1cqw = 1% of the box's width) size text and pictures, so everything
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
    <div className="flex h-full w-full items-center justify-center @min-[640px]/dashboard:[container-type:size]">
      <div
        className={cx(
          "@container/scaled w-full overflow-hidden @min-[640px]/dashboard:w-[min(100cqw,calc(100cqh*var(--box-ratio)))]",
          className,
        )}
        style={style}
        data-testid={testId}
      >
        {children}
      </div>
    </div>
  );
}
