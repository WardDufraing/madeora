import { useTranslations } from "next-intl";
import Link from "next/link";

import { cx } from "@/components/ui/cx";
import { dashboardTabHref, dashboardTabs, type DashboardTab } from "@/dashboard/view-tabs";

/**
 * The dashboard's view switch: Today (the widgets) and Week (the timeline). Plain links with
 * `aria-current`, so it works without JavaScript and each view has its own address.
 */
export function DashboardTabs({
  basePath,
  active,
}: {
  readonly basePath: string;
  readonly active: DashboardTab;
}) {
  const t = useTranslations("DashboardTabs");
  const labels: { readonly [T in DashboardTab]: string } = { today: t("today"), week: t("week") };
  return (
    <nav aria-label={t("label")} className="mb-6 flex justify-center" data-testid="dashboard-tabs">
      <ul className="m-0 flex list-none gap-1 rounded-full border border-border bg-surface-sunken p-1">
        {dashboardTabs.map((tab) => (
          <li key={tab}>
            <Link
              href={dashboardTabHref(basePath, tab)}
              aria-current={tab === active ? "page" : undefined}
              data-testid={`dashboard-tab-${tab}`}
              className={cx(
                "inline-flex min-h-10 min-w-24 items-center justify-center rounded-full px-4 text-body font-medium",
                tab === active
                  ? "bg-accent text-on-accent"
                  : "text-fg hover:bg-accent-subtle forced-colors:border forced-colors:border-[CanvasText]",
              )}
            >
              {labels[tab]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
