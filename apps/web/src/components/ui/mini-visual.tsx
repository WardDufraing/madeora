import { cx } from "./cx";

/**
 * The small visual under a big number: a thin progress bar, a dot row or a bar strip. Each one is
 * one image with a text label (`label`), so the meaning never rests on colour alone. Filled parts use
 * the accent token and empty parts a visible neutral token.
 */

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

export function MiniProgressBar({
  value,
  max,
  label,
  className,
}: {
  readonly value: number;
  readonly max: number;
  /** What the bar says in words, such as "4 of 8 done". */
  readonly label: string;
  readonly className?: string;
}) {
  const share = max > 0 ? clamp(value / max, 0, 1) : 0;
  return (
    <div
      role="img"
      aria-label={label}
      className={cx("h-1.5 w-full overflow-hidden rounded-pill bg-line-control/30", className)}
    >
      <div className="h-full rounded-pill bg-accent" style={{ width: `${String(share * 100)}%` }} />
    </div>
  );
}

export function MiniDots({
  value,
  total,
  label,
  className,
}: {
  readonly value: number;
  readonly total: number;
  readonly label: string;
  readonly className?: string;
}) {
  const dots = Array.from({ length: clamp(total, 0, 24) }, (_, i) => i);
  return (
    <div role="img" aria-label={label} className={cx("flex flex-wrap gap-1", className)}>
      {dots.map((i) => (
        <span
          key={i}
          className={cx("size-2 rounded-pill", i < value ? "bg-accent" : "bg-line-control/30")}
        />
      ))}
    </div>
  );
}

export function MiniBars({
  values,
  label,
  className,
}: {
  /** One value per bar (for example the last 7 days); bars scale to the largest value. */
  readonly values: readonly number[];
  readonly label: string;
  readonly className?: string;
}) {
  const top = Math.max(1, ...values);
  return (
    <div role="img" aria-label={label} className={cx("flex h-10 items-end gap-1", className)}>
      {values.map((v, i) => {
        const last = i === values.length - 1;
        return (
          <span
            key={i}
            className={cx(
              "min-h-1 flex-1 rounded-control",
              last ? "bg-accent" : "bg-line-control/40",
            )}
            style={{ height: `${String(clamp(v / top, 0, 1) * 100)}%` }}
          />
        );
      })}
    </div>
  );
}
