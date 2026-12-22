"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "./button";

/** How long the Undo stays on offer after a quick action. */
export const UNDO_WINDOW_MS = 5000;

interface Offer {
  readonly id: number;
  readonly message: string;
  readonly undo: () => void;
}

/**
 * A short Undo after a quick action on a tile (reel brief, proposal A): one line with the message
 * and an Undo button, on offer for about five seconds. A newer action replaces the offer. It never
 * undoes by itself: the action's own endpoint reverses it, so the database stays authoritative.
 * The timer pauses while the Undo button has focus, so a keyboard user is not
 * timed out mid-reach. The message itself is announced by the caller's own live region.
 */
export function useUndo(): {
  readonly offer: (message: string, undo: () => void) => void;
  readonly region: React.ReactElement | null;
} {
  const t = useTranslations("QuickActions");
  const [current, setCurrent] = useState<Offer | null>(null);
  const counter = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holding = useRef(false);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const start = useCallback(
    (id: number) => {
      clear();
      timer.current = setTimeout(() => {
        setCurrent((now) => (now?.id === id ? null : now));
      }, UNDO_WINDOW_MS);
    },
    [clear],
  );
  useEffect(() => clear, [clear]);

  const offer = useCallback(
    (message: string, undo: () => void) => {
      counter.current += 1;
      const id = counter.current;
      setCurrent({ id, message, undo });
      if (!holding.current) start(id);
    },
    [start],
  );

  const region = current ? (
    <div
      className="flex items-center justify-between gap-2 rounded-control bg-accent-subtle px-3 py-1 text-helper text-fg"
      role="status"
      data-testid="undo-notice"
    >
      <span className="min-w-0 flex-1">
        <bdi>{current.message}</bdi>
      </span>
      <Button
        size="sm"
        variant="ghost"
        data-testid="undo-button"
        onFocus={() => {
          holding.current = true;
          clear();
        }}
        onBlur={() => {
          holding.current = false;
          start(current.id);
        }}
        onClick={() => {
          const { undo } = current;
          clear();
          holding.current = false;
          setCurrent(null);
          undo();
        }}
      >
        {t("undo")}
      </Button>
    </div>
  ) : null;

  return { offer, region };
}
