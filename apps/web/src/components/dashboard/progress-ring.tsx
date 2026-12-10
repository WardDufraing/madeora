import type { ReactNode } from "react";

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A progress ring: a track and an arc that starts at the top and fills clockwise. Purely visual
 * (the SVG is hidden from assistive technology); the number it stands for is always printed in the
 * `children` and in the caller's text, so the ring is never the only way to read the value. The
 * arc stops at 100% however far above target the value is. Colours come from the design tokens
 * (`text-line` for the track, `text-accent` for the arc) via `currentColor`.
 */
export function ProgressRing({
  fraction,
  size = 84,
  tone = "accent",
  children,
}: {
  /** 0–1; anything outside is clamped and a non-number reads as 0. */
  readonly fraction: number;
  /** Pixels, or a CSS length such as `10cqw` so the ring scales with its widget. */
  readonly size?: number | string;
  readonly tone?: "accent" | "success";
  readonly children?: ReactNode;
}) {
  const safe = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rtl:scale-x-[-1]"
      style={{ width: size, height: size }}
      data-testid="progress-ring"
      data-fraction={safe.toFixed(3)}
    >
      <svg
        viewBox="0 0 100 100"
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
        className="-rotate-90"
      >
        <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="9" className="stroke-track" />
        {safe > 0 ? (
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${(safe * CIRCUMFERENCE).toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`}
            className={`ring-fill ${tone === "success" ? "stroke-success" : "stroke-accent"}`}
          />
        ) : null}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-body font-semibold text-fg rtl:scale-x-[-1]">
        {children}
      </span>
    </span>
  );
}
