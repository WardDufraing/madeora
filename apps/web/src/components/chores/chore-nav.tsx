import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { cx } from "@/components/ui/cx";
import { choresPath } from "@/chores/format";

export type ChoreSection = "overview" | "calendar" | "manage";

/**
 * The sections of the chores module as navigation links (UI/UX review #26, target design E): the
 * overview, the calendar and, for chore managers, the management page. Links rather than client
 * tabs, so every section has its own address and works before the page has hydrated. The look
 * matches the underline `Tabs`.
 */
export async function ChoreNav({
  homeId,
  current,
  canManage,
}: {
  readonly homeId: string;
  readonly current: ChoreSection;
  readonly canManage: boolean;
}) {
  const t = await getTranslations("Chores");
  const base = choresPath(homeId);
  const sections: { id: ChoreSection; href: string; label: string; testId?: string }[] = [
    { id: "overview", href: base, label: t("tabOverview") },
    {
      id: "calendar",
      href: `${base}/calendar`,
      label: t("tabCalendar"),
      testId: "chores-calendar-link",
    },
    ...(canManage
      ? [{ id: "manage" as const, href: `${base}/manage`, label: t("tabManage") }]
      : []),
  ];
  return (
    <nav aria-label={t("tabsLabel")}>
      <ul className="flex max-w-full gap-6 overflow-x-auto border-b border-line">
        {sections.map((section) => {
          const selected = section.id === current;
          return (
            <li key={section.id}>
              <Link
                href={section.href}
                aria-current={selected ? "page" : undefined}
                {...(section.testId ? { "data-testid": section.testId } : {})}
                className={cx(
                  "press-feedback -mb-px inline-flex min-h-11 items-center border-b-2 px-1 text-body",
                  selected
                    ? "border-accent-edge font-semibold text-fg"
                    : "border-transparent text-fg-muted hover:text-fg",
                )}
              >
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
