"use client";

import { ChevronDownIcon } from "@madeora/icons";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type MouseEvent, useEffect, useId, useRef, useState } from "react";

import { cx } from "@/components/ui/cx";
import type { MyHome } from "@/homes/types";

import { homeIdFromPath } from "./nav-items";
import { useRoleLabel } from "./use-role-label";

export interface ContextSwitcherProps {
  /** The Homes the person belongs to now, sorted; `null` when they could not be loaded. */
  readonly homes: readonly MyHome[] | null;
}

/** The list is only asked for again on opening when it is older than this. */
const LIST_MAX_AGE_MS = 60_000;
/** A choice that has not arrived by now is shown as not made, so the button never lies for long. */
const PENDING_TIMEOUT_MS = 12_000;

interface PendingPick {
  readonly href: string;
  readonly name: string;
  /** Shown in the button at once; false for pages that are not a context (Create, Join). */
  readonly optimistic: boolean;
}

const homeHref = (home: MyHome) => `/homes/${home.id}`;

const itemClass =
  "flex min-h-10 w-full items-center justify-between gap-3 rounded-control px-3 text-start text-body text-fg hover:bg-accent-subtle";

/**
 * The explicit context switcher in the top bar (spec "Confirmed explicit multi-Home switching"):
 * names the current context, and opens a list with Personal, every Home the person belongs to now
 * (with their role there), Create a Home and Join a Home. A disclosure with plain links rather
 * than an ARIA menu, so it works the same with a keyboard, a screen reader and touch.
 *
 * The context is the URL (`/homes/{id}/...` or a personal page), never this component's state, so
 * two tabs can be in different Homes. Every Home page checks the membership on the server; this
 * list only offers what the server listed when the page was loaded.
 */
export function ContextSwitcher({ homes }: ContextSwitcherProps) {
  const t = useTranslations("Shell");
  const roleLabel = useRoleLabel();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const homeId = homeIdFromPath(pathname);
  const current = homeId === null ? null : (homes?.find((home) => home.id === homeId) ?? null);

  // The context just chosen, shown at once while the server renders its page (optimistic).
  const [pending, setPending] = useState<PendingPick | null>(null);

  // Any navigation closes the list and ends the pending choice. Adjusted during render, as in
  // MobileNav.
  const [shownPath, setShownPath] = useState(pathname);
  if (pathname !== shownPath) {
    setShownPath(pathname);
    setOpen(false);
    setPending(null);
  }

  // A choice that never completes (a failed or superseded navigation) goes back to the real
  // context instead of staying "opening" for ever.
  useEffect(() => {
    if (pending === null) return;
    const timer = setTimeout(() => {
      setPending(null);
    }, PENDING_TIMEOUT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [pending]);

  // A Home page this list does not know yet (just created, or joined in another tab): ask the
  // server for the current list once. The layout is not rendered again on navigation by itself.
  const refreshedFor = useRef<string | null>(null);
  const listAskedAt = useRef<number | null>(null);
  useEffect(() => {
    listAskedAt.current ??= Date.now();
  }, []);
  useEffect(() => {
    if (homeId === null || homes === null || current !== null) return;
    if (refreshedFor.current === homeId) return;
    refreshedFor.current = homeId;
    listAskedAt.current = Date.now();
    router.refresh();
  }, [homeId, homes, current, router]);

  // While open: a pointer press outside closes the list without moving focus, Escape closes it
  // and returns focus to the button, and tabbing out of it closes it, so it never stays open
  // behind the page.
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
      if (!(event.relatedTarget instanceof Node) || !element?.contains(event.relatedTarget)) {
        // Focus moving to nothing (for example a click on the page) is handled by the pointer.
        if (event.relatedTarget !== null) setOpen(false);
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

  // A context was chosen: the list closes and focus goes to the page, not to a link in the
  // hidden list, so keyboard users do not restart from the top (S09-L5). Not `defaultPrevented`:
  // Link prevents the default itself for a client navigation.
  const onPick = (event: MouseEvent<HTMLAnchorElement>, target: PendingPick) => {
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setOpen(false);
    // Only a context that is not already open is pending; Create and Join are not contexts.
    if (target.href === "/?context=personal" ? !(homeId === null && pathname === "/") : true) {
      if (target.optimistic && target.href.split("?")[0] !== pathname) setPending(target);
    }
    requestAnimationFrame(() => {
      document.getElementById("main")?.focus();
    });
  };

  const currentName =
    pending?.name ??
    (homeId === null ? t("personalContext") : (current?.name ?? t("unknownHomeContext")));

  return (
    // Below `sm` the panel spans the header (positioned there) instead of this button, so it never
    // runs past a 320px screen (S09-L4).
    <div ref={container} className="min-w-0 sm:relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-busy={pending !== null}
        aria-controls={panelId}
        onClick={() => {
          if (!open) {
            // Warm the pages behind the list, so a choice shows its page at once.
            for (const href of ["/?context=personal", ...(homes ?? []).map(homeHref)]) {
              router.prefetch(href);
            }
            // A Home joined or lost in another tab shows up without a full reload, but only when
            // the list is old: a refresh re-renders the whole layout and must not compete with the
            // navigation that follows a quick choice.
            if (
              listAskedAt.current !== null &&
              Date.now() - listAskedAt.current > LIST_MAX_AGE_MS
            ) {
              listAskedAt.current = Date.now();
              router.refresh();
            }
          }
          setOpen((value) => !value);
        }}
        className="flex min-h-11 max-w-[min(60vw,100%)] items-center gap-2 rounded-pill border border-line bg-surface px-4 text-body font-semibold text-fg shadow-selected hover:bg-accent-subtle sm:max-w-xs"
      >
        <span className="sr-only">{`${t("currentContext")}:`}</span>{" "}
        <bdi className="truncate">{currentName}</bdi>
        <ChevronDownIcon
          size="sm"
          className={cx(
            "shrink-0 text-fg-muted transition-transform duration-(--md-duration-fast) motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <span role="status" className="sr-only">
        {pending !== null ? t("switchingTo", { name: pending.name }) : ""}
      </span>
      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-4 top-full z-40 mt-2 rounded-card border border-line bg-surface-elevated p-2 shadow-overlay sm:inset-x-auto sm:start-0 sm:w-72 sm:max-w-[calc(100vw-2rem)]"
      >
        <nav aria-label={t("switchContext")}>
          <ul className="flex flex-col gap-1">
            <li>
              <Link
                onClick={(event) => {
                  onPick(event, {
                    href: "/?context=personal",
                    name: t("personalContext"),
                    optimistic: true,
                  });
                }}
                href="/?context=personal"
                aria-current={homeId === null && pathname === "/" ? "page" : undefined}
                className={cx(itemClass, homeId === null && "font-semibold")}
              >
                <span>{t("personalContext")}</span>{" "}
                {homeId === null ? (
                  <span className="text-helper font-normal text-fg-muted">
                    {t("currentMarker")}
                  </span>
                ) : null}
              </Link>
            </li>
            {homes?.map((home) => (
              <li key={home.id}>
                <Link
                  onClick={(event) => {
                    onPick(event, { href: homeHref(home), name: home.name, optimistic: true });
                  }}
                  href={homeHref(home)}
                  aria-current={pathname === `/homes/${home.id}` ? "page" : undefined}
                  className={cx(itemClass, home.id === homeId && "font-semibold")}
                >
                  <bdi className="min-w-0 truncate">{home.name}</bdi>{" "}
                  <span className="shrink-0 text-helper font-normal text-fg-muted">
                    {home.id === homeId
                      ? t("roleAndCurrent", { role: roleLabel(home.role) })
                      : roleLabel(home.role)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {homes === null ? (
            <p className="px-3 py-2 text-helper text-fg-muted">{t("homesUnavailable")}</p>
          ) : null}
          <div className="mt-1 border-t border-line pt-1">
            <Link
              href="/homes/new"
              onClick={(event) => {
                onPick(event, { href: "/homes/new", name: t("createHome"), optimistic: false });
              }}
              className={itemClass}
            >
              {t("createHome")}
            </Link>
            <Link
              href="/homes/join"
              onClick={(event) => {
                onPick(event, { href: "/homes/join", name: t("joinHome"), optimistic: false });
              }}
              className={itemClass}
            >
              {t("joinHome")}
            </Link>
          </div>
        </nav>
      </div>
    </div>
  );
}
