"use client";

import { ChevronDownIcon } from "@madeora/icons";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cx } from "@/components/ui/cx";

export interface HomeMenuProps {
  /** The Home's own links (members, vacations, settings, ...), already permission-filtered by the server. */
  readonly children: ReactNode;
  /** Join requests waiting; shown on the button so the Owner still notices them while it is closed. */
  readonly badge?: number;
}

/**
 * The Home's links in one disclosure (UX review #42): the dashboard opens with its widgets instead
 * of a row of text links. A disclosure with plain links, like the context switcher, so it behaves
 * the same with a keyboard, a screen reader and touch. Which links appear is decided on the
 * server from the person's permissions; the destinations check them again.
 */
export function HomeMenu({ children, badge = 0 }: HomeMenuProps) {
  const t = useTranslations("Shell");
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const element = container.current;
    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !element?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    }
    function closeOnFocusLeaving(event: FocusEvent) {
      if (event.relatedTarget instanceof Node && !element?.contains(event.relatedTarget)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    element?.addEventListener("focusout", closeOnFocusLeaving);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
      element?.removeEventListener("focusout", closeOnFocusLeaving);
    };
  }, [open]);

  return (
    <div ref={container} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="flex min-h-11 items-center gap-2 rounded-control border border-line bg-surface px-4 text-body font-semibold text-fg hover:bg-accent-subtle"
      >
        {t("homeMenu")}
        {badge > 0 ? (
          <span className="inline-flex min-w-6 items-center justify-center rounded-pill bg-accent px-2 text-helper font-semibold text-on-accent">
            <span className="sr-only">{t("homeMenuWaiting", { count: badge })}</span>
            <span aria-hidden="true">{badge}</span>
          </span>
        ) : null}
        <ChevronDownIcon
          size="sm"
          className={cx(
            "shrink-0 text-fg-muted transition-transform duration-(--md-duration-fast) motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute start-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-surface-elevated p-2 shadow-overlay"
      >
        <nav aria-label={t("homeMenuTitle")} className="flex flex-col gap-1">
          {children}
        </nav>
      </div>
    </div>
  );
}
