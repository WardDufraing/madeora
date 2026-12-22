import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cx } from "./cx";

export interface RoundButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "className" | "aria-label" | "children"
> {
  /** The accessible name: the button shows only an icon. */
  readonly label: string;
  /** Decorative icon, such as a plus or minus. */
  readonly children: ReactNode;
  /** `solid` is the one accent action of a tile; `ghost` is quiet and the default. */
  readonly tone?: "ghost" | "solid";
}

/**
 * A quiet round icon button for a tile's small control (such as "-" and "+"). It is 32px visible
 * with a 44px touch target and a focus ring; the ghost tone has a hairline ring, never a fill.
 */
export function RoundButton({
  label,
  children,
  tone = "ghost",
  type = "button",
  ...rest
}: RoundButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      className={cx(
        "press-feedback relative inline-flex size-8 shrink-0 items-center justify-center rounded-pill after:absolute after:-inset-1.5 after:content-['']",
        tone === "solid"
          ? "bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed"
          : "border border-line-control text-fg hover:bg-accent-subtle active:bg-accent-subtle",
        rest.disabled && "cursor-not-allowed opacity-60",
      )}
    >
      {children}
    </button>
  );
}
