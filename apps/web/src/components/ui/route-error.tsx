"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { Button } from "./button";
import { ErrorState } from "./states";

/**
 * The error screen of a route segment: says that something went wrong and offers Try again. It
 * never shows the error's message (it may carry internal detail); only the digest, which is a
 * correlation id and safe, is logged for support.
 */
export function RouteError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  const t = useTranslations("States");
  useEffect(() => {
    console.error("route error", error.digest ?? "no-digest");
  }, [error]);
  return (
    <ErrorState
      announce
      title={t("errorTitle")}
      description={t("errorDescription")}
      action={<Button onClick={reset}>{t("retry")}</Button>}
    />
  );
}
