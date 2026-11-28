import Link from "next/link";

import { cx } from "@/components/ui/cx";

export interface BrandProps {
  /** Accessible name of the link, for example "Madeora, go to the dashboard". */
  readonly label: string;
  /** Collapsed rail: the wordmark fades out; the mark never moves. */
  readonly collapsed: boolean;
}

/**
 * Placeholder mark and wordmark. The Madeora brand mark and its fixed colour are still open
 * (docs/design/design-decisions.md), so this is a neutral letter that does not follow the accent.
 */
export function Brand({ label, collapsed }: BrandProps) {
  return (
    <Link
      href="/"
      aria-label={label}
      className="flex h-11 w-full min-w-0 items-center overflow-hidden rounded-control text-section-title font-semibold text-fg"
    >
      {/* Same cell width as the navigation icons below, so the mark stays in line with them. */}
      <span className="grid w-[2.625rem] shrink-0 place-items-center">
        <span
          aria-hidden="true"
          className="flex size-9 items-center justify-center rounded-control bg-fg text-body font-bold text-page"
        >
          M
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cx(
          "truncate whitespace-nowrap motion-safe:transition-opacity",
          collapsed
            ? "opacity-0 duration-(--md-duration-fast)"
            : "opacity-100 duration-(--md-duration-base) motion-safe:delay-100",
        )}
      >
        Madeora
      </span>
    </Link>
  );
}
