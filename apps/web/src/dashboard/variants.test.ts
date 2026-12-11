import type { DashboardLayout } from "./layout";
import en from "@/i18n/messages/en.json";
import nl from "@/i18n/messages/nl.json";

import { clampSize } from "./geometry";
import { breakpoints, defaultConfig, widgetRegistry, widgetTypes } from "./widgets";
import {
  variantIds,
  variantMinimum,
  variantOf,
  variantSize,
  widgetVariants,
  withWidgetConfig,
} from "./variants";

describe("widget layout variants", () => {
  it("only declares types whose config has a layout field with the same ids and default", () => {
    for (const type of widgetTypes) {
      const variants = widgetVariants[type];
      if (!variants) continue;
      const config = defaultConfig(type);
      expect(config.layout).toBe(variants.defaultId);
      for (const id of variantIds(type)) {
        expect(widgetRegistry[type].config.safeParse({ layout: id }).success).toBe(true);
      }
      expect(widgetRegistry[type].config.safeParse({ layout: "nope" }).success).toBe(false);
    }
  });

  it("asks only for sizes the widget's bounds allow", () => {
    for (const type of widgetTypes) {
      for (const id of variantIds(type)) {
        for (const breakpoint of breakpoints) {
          const size = variantSize(type, id, breakpoint);
          expect(size).not.toBeNull();
          if (!size) continue;
          const bounds = widgetRegistry[type].sizes[breakpoint];
          const clamped = clampSize(type, breakpoint, size.w ?? bounds.w, size.h);
          expect(clamped.h).toBe(size.h);
          if (size.w !== null) expect(clamped.w).toBe(size.w);
        }
      }
    }
  });

  it("names every layout in English and Dutch", () => {
    for (const messages of [en, nl]) {
      const dashboard = messages.Dashboard as unknown as Record<string, unknown>;
      for (const type of widgetTypes) {
        for (const id of variantIds(type)) {
          expect(dashboard[`variant_${type}_${id}`], `${type}/${id}`).toBeTruthy();
        }
      }
    }
  });

  it("reads a widget saved before layouts as its default and ignores an unknown layout", () => {
    expect(variantOf("weather", {})).toBe("week");
    expect(variantOf("goals", { count: 5 })).toBe("list");
    expect(variantOf("goals", { layout: "bogus" })).toBe("list");
    expect(variantOf("goals", { layout: "rings" })).toBe("rings");
    expect(variantOf("tasks", {})).toBeNull();
  });
});

describe("withWidgetConfig", () => {
  const widget = (type: "weather" | "goals", layout?: string) => ({
    id: "w1",
    type,
    hidden: false,
    config: layout ? { layout } : {},
  });
  const placement = (w: number, h: number) => ({ id: "w1", x: 0, y: 0, w, h });
  const layoutOf = (type: "weather" | "goals", layout?: string): DashboardLayout =>
    ({
      version: 1,
      widgets: [widget(type, layout)],
      placements: { lg: [placement(4, 4)], md: [placement(3, 4)], sm: [placement(1, 4)] },
    }) as unknown as DashboardLayout;

  it("gives the widget its new layout's size at every breakpoint", () => {
    const next = withWidgetConfig(layoutOf("weather", "week"), "w1", { layout: "compact" });
    expect(next.widgets[0]?.config).toEqual({ layout: "compact" });
    expect(next.placements.lg[0]).toMatchObject({ w: 4, h: 2 });
    expect(next.placements.md[0]).toMatchObject({ w: 3, h: 2 });
    expect(next.placements.sm[0]).toMatchObject({ h: 2 });
  });

  it("keeps the size when only another setting changes", () => {
    const layout = layoutOf("goals", "list");
    const next = withWidgetConfig(layout, "w1", { layout: "list", count: 10 });
    expect(next.placements).toEqual(layout.placements);
  });
});

describe("variantMinimum", () => {
  it("asks the week forecast for a long row and leaves the other layouts alone", () => {
    expect(variantMinimum("weather", { layout: "week" }, "lg")).toEqual({ w: 5, h: 2 });
    expect(variantMinimum("weather", {}, "md")).toEqual({ w: 4, h: 2 });
    expect(variantMinimum("weather", { layout: "compact" }, "lg")).toBeNull();
    expect(variantMinimum("goals", { layout: "list" }, "lg")).toEqual({ h: 3 });
    expect(variantMinimum("goals", { layout: "rings" }, "sm")).toEqual({ h: 3 });
    expect(variantMinimum("goals", { layout: "compact" }, "lg")).toBeNull();
  });
});
