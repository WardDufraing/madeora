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
  href,
  className,
  ...rest
}: {
  /** A number, or text such as "50+" when the real count is only known up to a limit. */
  readonly value: number | string;
  readonly label: string;
  /** Makes the number and label one quiet link to the module page (no button look). */
  readonly href?: string | null;
  readonly className?: string;
  readonly "data-testid"?: string;
}) {
  const content = (
    <>
      <span className="text-3xl leading-none font-bold text-fg tabular-nums">{value}</span>{" "}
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
