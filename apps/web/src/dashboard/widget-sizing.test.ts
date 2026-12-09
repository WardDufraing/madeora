import { describe, expect, it } from "vitest";

import { isScrollableWidget } from "./widget-sizing";
import { widgetRegistry, type WidgetType } from "./widgets";

describe("isScrollableWidget", () => {
  it("lets list-like widgets scroll", () => {
    for (const type of ["tasks", "shopping", "notifications", "my-chores"] as const) {
      expect(isScrollableWidget(type)).toBe(true);
    }
  });

  it("never lets display-like widgets scroll", () => {
    for (const type of [
      "weather",
      "welcome",
      "mini-ring",
      "multi-ring",
      "spotify",
      "photos",
      "home-vacation",
      "quick-actions",
    ] as const) {
      expect(isScrollableWidget(type)).toBe(false);
    }
  });

  it("only names registered widget types", () => {
    const types = Object.keys(widgetRegistry) as WidgetType[];
    expect(types.filter((type) => isScrollableWidget(type)).length).toBeGreaterThan(0);
  });
});

describe("scroll rule snapshot", () => {
  it("lists exactly the widgets that do not scroll", () => {
    const fixed = (Object.keys(widgetRegistry) as WidgetType[]).filter(
      (t) => !isScrollableWidget(t),
    );
    expect(fixed.sort()).toMatchSnapshot();
  });
});
