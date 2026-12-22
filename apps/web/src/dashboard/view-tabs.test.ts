import { describe, expect, it } from "vitest";

import { dashboardTabHref, parseDashboardTab } from "./view-tabs";

describe("dashboard view tabs", () => {
  it("reads the tab from the address and falls back to Today", () => {
    expect(parseDashboardTab("week")).toBe("week");
    expect(parseDashboardTab("today")).toBe("today");
    expect(parseDashboardTab(undefined)).toBe("today");
    expect(parseDashboardTab("nonsense")).toBe("today");
    expect(parseDashboardTab(["week", "today"])).toBe("week");
  });

  it("leaves the default tab out of the address", () => {
    expect(dashboardTabHref("/", "today")).toBe("/");
    expect(dashboardTabHref("/", "week")).toBe("/?view=week");
    expect(dashboardTabHref("/homes/abc", "week")).toBe("/homes/abc?view=week");
    // Personal keeps its context marker, so the remembered-Home redirect does not drop the view.
    expect(dashboardTabHref("/?context=personal", "week")).toBe("/?context=personal&view=week");
  });
});
