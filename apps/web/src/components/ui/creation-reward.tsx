"use client";

import { SuccessIcon } from "@madeora/icons";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

export type CreationKind = "home" | "goal" | "recipe";

/** How long the moment stays: brief, so it never holds anything up. */
export const CREATION_REWARD_MS = 2200;

type Listener = (kind: CreationKind) => void;
const listeners = new Set<Listener>();

/**
 * Fires the short celebratory moment after something was really created (a Home, a goal, a
 * recipe). Call it only after the server confirmed the creation. It never blocks navigation: the
 * host lives in the app shell, so it survives the redirect that usually follows.
 */
export function celebrateCreation(kind: CreationKind): void {
  for (const listener of listeners) listener(kind);
}

/**
 * Shows the creation moment (only the signed-in app shell hosts it; events fired elsewhere are dropped): a check mark that pops in a ring in the person's accent colour (the
 * accent is user-adjustable, so only tokens are used), with one line of text. It is a polite status
 * message, never a dialog, takes no focus and ignores the pointer. The pop is the shared
 * `animate-pop` utility, so under reduced motion it is instant and only the message remains.
 */
export function CreationRewardHost() {
  const t = useTranslations("Components");
  const [kind, setKind] = useState<{ readonly kind: CreationKind; readonly key: number } | null>(
    null,
  );

  useEffect(() => {
    let key = 0;
    const listener: Listener = (next) => {
      key += 1;
      setKind({ kind: next, key });
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!kind) return;
    const timer = window.setTimeout(() => {
      setKind(null);
    }, CREATION_REWARD_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [kind]);

  const text: Record<CreationKind, string> = {
    home: t("creationReward.home"),
    goal: t("creationReward.goal"),
    recipe: t("creationReward.recipe"),
  };
  // The status region is always present and empty, so screen readers announce the text when it is
  // added (a live region that appears together with its text is often not announced).
  return (
    <div
      role="status"
      data-testid="creation-reward"
      className="pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top)+1rem)] z-50 flex justify-center"
    >
      {kind ? (
        <div
          key={kind.key}
          className="animate-enter flex items-center gap-3 rounded-card border border-line bg-surface-elevated py-2 ps-2 pe-4 text-fg shadow-overlay"
        >
          <span
            aria-hidden="true"
            className="animate-pop flex size-9 items-center justify-center rounded-full bg-accent text-on-accent ring-4 ring-accent-subtle"
          >
            <SuccessIcon className="size-5" />
          </span>
          <p className="text-body font-medium">{text[kind.kind]}</p>
        </div>
      ) : null}
    </div>
  );
}
