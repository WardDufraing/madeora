"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";

import { cx } from "@/components/ui/cx";

const PHONE = "(max-width: 39.99rem)";

function subscribePhone(callback: () => void) {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", callback);
  return () => {
    query.removeEventListener("change", callback);
  };
}

function isPhone(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(PHONE).matches;
}

export interface DetailSectionProps {
  /** The id of the heading, for the section's name. */
  readonly headingId: string;
  readonly title: string;
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * A secondary section of a long page (insights, schedule, history). It is open on larger screens,
 * as before, and closed on a phone until the person opens it, so the page stays short; the
 * person's own choice wins from then on. Server render and tests start open, so nothing is hidden
 * from anyone before the browser knows its width. A native disclosure: the summary holds the
 * heading, so keyboard, screen readers and "find in page" work without extra code.
 */
export function DetailSection({ headingId, title, children, className }: DetailSectionProps) {
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? !phone;
  return (
    <section aria-labelledby={headingId} className={className}>
      <details
        open={open}
        onToggle={(event) => {
          const next = event.currentTarget.open;
          if (next !== open) setChosen(next);
        }}
        className="group flex flex-col gap-4"
      >
        <summary className="press-feedback flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
          <h2 id={headingId} className="min-w-0 text-section-title font-semibold break-words">
            {title}
          </h2>
          <span
            aria-hidden="true"
            className={cx(
              "shrink-0 text-fg-muted transition-transform group-open:rotate-180 motion-reduce:transition-none",
            )}
          >
            ▾
          </span>
        </summary>
        <div className="flex flex-col gap-4">{children}</div>
      </details>
    </section>
  );
}
