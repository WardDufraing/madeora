/**
 * The dashboard's view tabs. "Today" is the widget dashboard that was always there; "Week" is the
 * week timeline. The tab lives in the address (`?view=`), so a view is shareable, works without
 * JavaScript and is never cached across people. An address without a view shows Today.
 */

export const dashboardTabs = ["today", "week"] as const;
export type DashboardTab = (typeof dashboardTabs)[number];

export const DEFAULT_DASHBOARD_TAB: DashboardTab = "today";

/** The tab an address asks for; anything unknown (or repeated) means the default. */
export function parseDashboardTab(value: string | string[] | undefined): DashboardTab {
  const first = Array.isArray(value) ? value[0] : value;
  return dashboardTabs.find((tab) => tab === first) ?? DEFAULT_DASHBOARD_TAB;
}

/** A tab's address on a dashboard page; the default tab is the bare page. */
export function dashboardTabHref(basePath: string, tab: DashboardTab): string {
  if (tab === DEFAULT_DASHBOARD_TAB) return basePath;
  return `${basePath}${basePath.includes("?") ? "&" : "?"}view=${tab}`;
}
