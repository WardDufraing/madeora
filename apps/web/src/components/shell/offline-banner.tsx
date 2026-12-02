"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Tells the person when this device has lost its connection, so a failed save is not a mystery.
 * It reads the browser's online flag only (no request is made). Hidden on the server and on first
 * render, so hydration stays consistent.
 */
export function OfflineBanner() {
  const t = useTranslations("States");
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
  // The live region stays mounted, so the message is announced when it appears.
  return (
    <div role="status" data-testid="offline-banner-region">
      {offline ? (
        <p
          data-testid="offline-banner"
          className="border-b border-line bg-warning-subtle px-4 py-2 text-center text-helper text-fg"
        >
          {t("offline")}
        </p>
      ) : null}
    </div>
  );
}
