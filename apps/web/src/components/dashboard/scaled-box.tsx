import type { CSSProperties, ReactNode } from "react";

import { cx } from "@/components/ui/cx";

/**
 * A display-like widget's content at a fixed aspect ratio. Where the widget's cell is a fixed-height grid
 * cell (tablet and desktop, and always while editing), so the box takes the largest rectangle of `ratio` (width / height) that
 * fits the cell and centres it: width and height always change together. On the live phone layout the cell is as
 * tall as its content; the dashboard grid then keeps only width containment (it targets
 * `data-scaled-outer` / `data-scaled-inner`), so the box takes the full width and its height
 * follows from the ratio. Inside, `cqw` units (1cqw = 1% of the box's width) size text and pictures, so everything
 * scales together and nothing can overflow at any size.
 */
export function ScaledBox({
  ratio,
  children,
  className,
  testId,
  phoneRatio,
  vars,
}: {
  /** Width divided by height. */
  readonly ratio: number;
  readonly children: ReactNode;
  readonly className?: string | undefined;
  readonly testId?: string | undefined;
  /**
   * A different ratio when the widget itself is narrow (under 24 rem: a phone, or a narrow card on
   * a wider screen), for content that reflows there. The content reads `--cols`, switched between
   * the `--cols-wide` and `--cols-phone` it is given in `vars`.
   */
  readonly phoneRatio?: number | undefined;
  /** Extra custom properties for the inner box, such as `--cols-wide` and `--cols-phone`. */
  readonly vars?: Readonly<Record<`--${string}`, string>> | undefined;
}) {
  const style = {
    ...vars,
    ...(phoneRatio === undefined
      ? { aspectRatio: String(ratio), "--box-ratio": String(ratio) }
      : {
          aspectRatio: "var(--box-ratio)",
          "--box-ratio-wide": String(ratio),
          "--box-ratio-phone": String(phoneRatio),
        }),
  } as Record<string, string> as CSSProperties;
  return (
    <div
      className="flex h-full w-full items-center justify-center [container-type:size]"
      data-scaled-outer
    >
      <div
        className={cx(
          "@container/scaled w-[min(100cqw,calc(100cqh*var(--box-ratio)))] overflow-hidden",
          // The narrow arrangement follows the widget's own width (the outer box is the nearest
          // container), never the dashboard's, so edit mode and normal view always agree, and a
          // half-width phone widget gets it too. `--cols` lets the content follow the same switch.
          phoneRatio !== undefined &&
            "[--box-ratio:var(--box-ratio-wide)] [--cols:var(--cols-wide,1)] @max-[24rem]:[--box-ratio:var(--box-ratio-phone)] @max-[24rem]:[--cols:var(--cols-phone,1)]",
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
