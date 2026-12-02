import { cx } from "./cx";

/**
 * A quiet placeholder block that holds the space of content on its way, so the page does not jump
 * when it arrives. Decorative: the container that uses it carries the status label. The pulse
 * stops under reduced motion; the block stays visible without it.
 */
export function Skeleton({ className }: { readonly className?: string }) {
  return (
    <div
      aria-hidden="true"
      data-skeleton=""
      className={cx(
        "animate-pulse rounded-control bg-line motion-reduce:animate-none",
        className ?? "h-4 w-full",
      )}
    />
  );
}

/**
 * The loading shape of a typical page: a heading, a short line and a few cards. It matches the
 * page header and card rhythm, so the real content replaces it in place. The label is visible to
 * assistive technology only, because the shape already says "loading" to sighted people.
 */
export function PageSkeleton({ label }: { readonly label: string }) {
  return (
    <div role="status" aria-busy="true" data-testid="page-skeleton" className="flex flex-col gap-6">
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-3 pt-2">
        <Skeleton className="h-8 w-56 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((key) => (
          <div
            key={key}
            className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5"
          >
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
