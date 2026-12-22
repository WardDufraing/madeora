import Link from "next/link";

import { cx } from "@/components/ui/cx";

/**
 * The headline of a data-first widget: one big number with a quiet label beside it, so the
 * card answers "how much?" at a glance before any list (decision D1). The number is plain text with
 * tabular figures; the label is what a screen reader hears after it.
 */
export function WidgetStat({
  value,
  label,
  unit,
  total,
  valueLabel,
  href,
  className,
  ...rest
}: {
  /** A number, or text such as "50+" when the real count is only known up to a limit. */
  readonly value: number | string;
  readonly label: string;
  /** A quiet unit right after the number, such as "h". Part of the number's text for screen readers. */
  readonly unit?: string;
  /** A quiet "/total" after the number, such as 8 for "4/8". */
  readonly total?: number | string;
  /** What a screen reader hears for the number, such as "4 of 8" or "7.5 hours" (translated by the caller). Defaults to the value. */
  readonly valueLabel?: string;
  /** Makes the number and label one quiet link to the module page (no button look). */
  readonly href?: string | null;
  readonly className?: string;
  readonly "data-testid"?: string;
}) {
  const content = (
    <>
      {unit || total !== undefined ? <span className="sr-only">{valueLabel ?? value}</span> : null}
      <span
        aria-hidden={unit || total !== undefined ? true : undefined}
        className="text-4xl leading-none font-bold text-fg tabular-nums"
      >
        {value}
        {unit ? <span className="ms-0.5 text-body font-medium text-fg-muted">{unit}</span> : null}
        {total === undefined ? null : (
          <span className="ms-0.5 text-section-title font-medium text-fg-muted">/{total}</span>
        )}
      </span>{" "}
      <span className="text-helper text-fg-muted">{label}</span>
    </>
  );
  return (
    <p {...rest} className={cx("flex min-w-0 flex-wrap items-baseline gap-x-2", className)}>
      {href ? (
        <Link
          href={href}
          className="flex min-w-0 flex-wrap items-baseline gap-x-2 rounded-control hover:underline hover:underline-offset-4"
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </p>
  );
}
