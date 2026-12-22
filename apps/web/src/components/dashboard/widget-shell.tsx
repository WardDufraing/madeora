"use client";

import {
  BellIcon,
  CalendarIcon,
  ChoresIcon,
  GoalsIcon,
  HabitsIcon,
  MealsIcon,
  PersonIcon,
  PetsIcon,
  ShoppingIcon,
  TasksIcon,
} from "@madeora/icons";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";

import { OverflowMenu, type OverflowMenuItem } from "@/components/ui/overflow-menu";
import { isScrollableWidget } from "@/dashboard/widget-sizing";
import { hasSettings } from "@/dashboard/widgets";
import type { WidgetEntry } from "@/dashboard/view-types";

import { WidgetFrame } from "./dashboard-grid";

/**
 * Widgets whose card needs no title: the content says what it is. A photo widget bound to a Home
 * keeps its title, which names that Home.
 */
const titlelessTypes: ReadonlySet<string> = new Set(["weather", "welcome", "spotify", "photos"]);
/** The module icon before a widget's quiet title; widgets without a matching module have none. */
function moduleIcon(type: string): ReactNode {
  switch (type) {
    case "tasks":
      return <TasksIcon size="sm" />;
    case "my-chores":
    case "home-chores":
    case "chore-approvals":
    case "chore-schedule":
      return <ChoresIcon size="sm" />;
    case "shopping":
      return <ShoppingIcon size="sm" />;
    case "meal-planner":
    case "recipes":
      return <MealsIcon size="sm" />;
    case "habits":
    case "habit-insights":
    case "habit-progress":
      return <HabitsIcon size="sm" />;
    case "goals":
    case "goal-progress":
      return <GoalsIcon size="sm" />;
    case "pet-care":
      return <PetsIcon size="sm" />;
    case "upcoming-events":
      return <CalendarIcon size="sm" />;
    case "notifications":
      return <BellIcon size="sm" />;
    case "home-members":
      return <PersonIcon size="sm" />;
    default:
      return null;
  }
}

/** Whether a widget shows no title row (its content says what it is; the title stays for screen readers). */
export function isTitleless(entry: Pick<WidgetEntry, "type" | "sourceName" | "titled">): boolean {
  if (entry.sourceName) return false;
  // A Multi ring's rings say what it is; it shows a title only when the person gave it one.
  if (entry.type === "multi-ring") return entry.titled !== true;
  return titlelessTypes.has(entry.type);
}

/**
 * A widget in normal use (UX2a; redesign decisions 18 and 20): the title and one three-dot menu,
 * the same on every widget. The menu only offers what the person may do and what means something
 * for this widget: open its full view, its settings (people who may edit the dashboard), refresh,
 * and Customize dashboard, which is where moving, resizing and removing live (never here, so
 * nothing is moved or removed by accident). Positions are never touched from this menu.
 */
export function WidgetShell({
  entry,
  canEdit,
  onSettings,
  onCustomize,
}: {
  readonly entry: WidgetEntry;
  readonly canEdit: boolean;
  readonly onSettings: (widgetId: string) => void;
  readonly onCustomize: () => void;
}) {
  const t = useTranslations("Dashboard");
  const router = useRouter();
  const [, startRefresh] = useTransition();

  const items: OverflowMenuItem[] = [];
  if (!entry.unavailable) {
    if (entry.href) {
      const href = entry.href;
      items.push({
        id: "open",
        label: t("menuOpen"),
        onSelect: () => {
          router.push(href);
        },
      });
    }
    if (canEdit && hasSettings(entry.type)) {
      items.push({
        id: "settings",
        label: t("menuSettings"),
        onSelect: () => {
          onSettings(entry.id);
        },
      });
    }
    items.push({
      id: "refresh",
      label: t("menuRefresh"),
      onSelect: () => {
        startRefresh(() => {
          router.refresh();
        });
      },
    });
  }
  if (canEdit) {
    items.push({ id: "customize", label: t("menuCustomize"), onSelect: onCustomize });
  }

  return (
    <WidgetFrame
      widget={entry}
      compact={entry.type === "mini-ring"}
      square={entry.type === "mini-ring"}
      bare={isTitleless(entry)}
      // The one soft accent glow on the dashboard (owner-approved exception, 2026-12-22): the Multi ring.
      className={
        entry.type === "multi-ring"
          ? "border-accent-edge shadow-[0_0_28px_-6px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]"
          : undefined
      }
      icon={moduleIcon(entry.type)}
      titleHref={entry.unavailable ? null : entry.href}
      revealActions
      scroll={isScrollableWidget(entry.type)}
      actions={
        items.length > 0 ? (
          <OverflowMenu label={t("menuLabel", { widget: entry.title })} items={items} />
        ) : undefined
      }
    >
      {entry.body}
    </WidgetFrame>
  );
}
