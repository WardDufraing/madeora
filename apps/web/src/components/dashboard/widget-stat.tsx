import { cx } from "@/components/ui/cx";

/**
 * The headline of a data-first widget: one big number with a quiet label beside it, so the
 * card answers "how much?" at a glance before any list (decision D1). The number is plain text with
 * tabular figures; the label is what a screen reader hears after it.
 */
export function WidgetStat({
  value,
  label,
  className,
  ...rest
}: {
  readonly value: number;
  readonly label: string;
  readonly className?: string;
  readonly "data-testid"?: string;
}) {
  return (
    <p {...rest} className={cx("flex min-w-0 flex-wrap items-baseline gap-x-2", className)}>
      <span className="text-3xl leading-none font-bold text-fg tabular-nums">{value}</span>{" "}
      <span className="text-helper text-fg-muted">{label}</span>
    </p>
  );
}
