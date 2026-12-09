"use client";

import { ModulesIcon, SidebarCollapseIcon, SidebarExpandIcon } from "@madeora/icons";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { cx } from "@/components/ui/cx";
import { saveSidebar } from "@/preferences/client";
import type { SidebarState } from "@/preferences/preferences";

import { Brand } from "./brand";
import { useFavorites } from "./favorites";
import { NavLink, RailContent, railItemClass } from "./nav-link";
import {
  contextHref,
  coreNav,
  homeIdFromPath,
  isActive,
  isItemActive,
  modulesHref,
  moduleNav,
  secondaryNav,
  type NavItem,
} from "./nav-items";

/** All modules is a destination of its own, not a module, so it has no `NavId`. */
const allModulesItem = { icon: ModulesIcon };

export interface SidebarProps {
  /** The state saved on this device, read by the server so the first paint is right. */
  readonly initialState: SidebarState;
}

/**
 * The persistent desktop navigation (redesign decisions 10 and 41, UX review target design D): a
 * softly raised, rounded surface that follows the theme (spec "Sidebar" token: white in light,
 * dark in dark). Dashboard, Calendar and Tasks stay prominent under an "Overview" label, then the
 * shortcuts the person pinned (or the context's defaults), then All modules; Settings and Help sit
 * apart at the bottom. Expanded (~240px, icons and labels) or collapsed (~72px, icons only);
 * collapsing gives the width back to the main content. Hidden below the `md` breakpoint, where the
 * bottom bar takes over.
 */
export function Sidebar({ initialState }: SidebarProps) {
  const t = useTranslations("Shell");
  const tNav = useTranslations("Nav");
  const pathname = usePathname();
  const [state, setState] = useState(initialState);
  const [tooltipHidden, setTooltipHidden] = useState(false);
  const collapsed = state === "collapsed";
  const shortcutsId = useId();
  const overviewId = useId();

  function toggle() {
    const next: SidebarState = collapsed ? "expanded" : "collapsed";
    setState(next);
    saveSidebar(next);
  }

  // Escape hides a visible tooltip without moving focus or the pointer (WCAG 1.4.13). The next
  // item the pointer or focus reaches shows its tooltip again.
  useEffect(() => {
    if (!collapsed) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setTooltipHidden(true);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [collapsed]);

  function showTooltips() {
    setTooltipHidden(false);
  }

  const ToggleIcon = collapsed ? SidebarExpandIcon : SidebarCollapseIcon;
  const toggleLabel = collapsed ? t("expandSidebar") : t("collapseSidebar");
  const toggleButton = (
    <button
      type="button"
      onClick={toggle}
      aria-label={toggleLabel}
      onPointerEnter={showTooltips}
      onFocus={showTooltips}
      className={railItemClass(false)}
    >
      <RailContent
        // The arrow points towards the edge it moves to, so it mirrors in right-to-left layouts.
        icon={<ToggleIcon className="rtl:-scale-x-100" />}
        label={toggleLabel}
        collapsed={collapsed}
        tooltipHidden={tooltipHidden}
      />
    </button>
  );

  const homeId = homeIdFromPath(pathname);
  const { pinned } = useFavorites();
  const shortcuts = pinned
    .map((id) => moduleNav.find((item) => item.id === id))
    .filter((item): item is NavItem => item !== undefined);
  const modulesLink = modulesHref(homeId);
  // The heading row keeps its height when collapsed: its text fades and a short rule takes its
  // place, so the items below do not move.
  const groupHeading = (id: string, text: string) => (
    <div className="relative flex h-6 items-center">
      <h2
        id={id}
        className={cx(
          "truncate px-4 text-helper font-semibold tracking-wide whitespace-nowrap text-fg-muted uppercase motion-safe:transition-opacity",
          collapsed ? "opacity-0 duration-(--md-duration-fast)" : "duration-(--md-duration-base)",
        )}
      >
        {text}
      </h2>
      <hr
        aria-hidden="true"
        className={cx(
          "absolute inset-x-3 top-1/2 border-line motion-safe:transition-opacity",
          collapsed
            ? "opacity-100 duration-(--md-duration-base)"
            : "opacity-0 duration-(--md-duration-fast)",
        )}
      />
    </div>
  );
  const renderItems = (items: readonly NavItem[]) => (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.id}>
          <NavLink
            item={item}
            href={contextHref(item, homeId)}
            label={tNav(item.id)}
            active={isItemActive(item, homeId, pathname)}
            collapsed={collapsed}
            tooltipHidden={tooltipHidden}
            rail
            onPointerEnter={showTooltips}
            onFocus={showTooltips}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <aside
      data-state={state}
      className={cx(
        // The padding never changes between states; only the width does, so nothing jumps.
        "sticky top-0 z-20 hidden h-dvh shrink-0 p-3 md:flex",
        // A sticky box is its own stacking context: without a z-index the tooltips inside it
        // paint under positioned page content (e.g. buttons) beside the rail.
        "motion-safe:transition-[width] duration-(--md-duration-slow) ease-standard",
        collapsed ? "w-(--md-shell-sidebar-collapsed)" : "w-(--md-shell-sidebar-expanded)",
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col rounded-card border border-line bg-sidebar text-fg shadow-raised">
        <div className="shrink-0 px-0.5 pt-3 pb-2">
          <Brand label={t("brandLink")} collapsed={collapsed} />
        </div>
        <nav
          aria-label={t("mainNavigation")}
          className="flex min-h-0 flex-1 flex-col justify-between gap-4 overflow-x-hidden overflow-y-auto px-0.5 pt-1 pb-3 [scrollbar-width:none]"
        >
          <div className="flex flex-col gap-4">
            <section aria-labelledby={overviewId} className="flex flex-col gap-1">
              {groupHeading(overviewId, t("overview"))}
              {renderItems(coreNav)}
            </section>
            {shortcuts.length > 0 ? (
              <section aria-labelledby={shortcutsId} className="flex flex-col gap-1">
                {groupHeading(shortcutsId, t("shortcuts"))}
                {renderItems(shortcuts)}
              </section>
            ) : null}
            <ul className="flex flex-col gap-1">
              <li>
                <NavLink
                  item={allModulesItem}
                  href={modulesLink}
                  label={t("allModules")}
                  active={isActive(modulesLink, pathname)}
                  collapsed={collapsed}
                  tooltipHidden={tooltipHidden}
                  rail
                  onPointerEnter={showTooltips}
                  onFocus={showTooltips}
                />
              </li>
            </ul>
          </div>
          <div className="flex flex-col gap-1 border-t border-line pt-3">
            {renderItems(secondaryNav)}
            {toggleButton}
          </div>
        </nav>
      </div>
    </aside>
  );
}
