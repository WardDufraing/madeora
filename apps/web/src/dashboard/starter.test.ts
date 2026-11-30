import { checkLayout, type LayoutContext } from "./layout";
import { builtInTemplates, homeStarterLayout, personalStarterLayout } from "./starter";

const personal: LayoutContext = { dashboard: "personal", allowedSourceHomeIds: new Set() };
const home: LayoutContext = { dashboard: "home", allowedSourceHomeIds: new Set() };

describe("the personal starter layout", () => {
  it("has no Welcome widget, because the page heading already greets the person", () => {
    expect(personalStarterLayout.widgets.map((w) => w.type)).toEqual([
      "quick-actions",
      "notifications",
      "tasks",
      "upcoming-events",
    ]);
  });

  it("places every widget once in every breakpoint", () => {
    const ids = personalStarterLayout.widgets.map((w) => w.id).sort();
    for (const placements of Object.values(personalStarterLayout.placements)) {
      expect(placements.map((p) => p.id).sort()).toEqual(ids);
    }
  });

  it("passes the real layout validator, as does the Home starter", () => {
    expect(checkLayout(personalStarterLayout, personal).ok).toBe(true);
    expect(checkLayout(homeStarterLayout, home).ok).toBe(true);
  });

  it("has no overlapping widgets in any breakpoint", () => {
    for (const placements of Object.values(personalStarterLayout.placements)) {
      for (const [i, a] of placements.entries()) {
        for (const b of placements.slice(i + 1)) {
          const apart =
            a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
          expect(apart).toBe(true);
        }
      }
    }
  });
});

describe("the built-in templates", () => {
  it("every one passes the real layout validator for its own kind", () => {
    for (const template of builtInTemplates) {
      const context = template.kind === "personal" ? personal : home;
      const result = checkLayout(template.layout, context);
      expect(result.ok, template.id).toBe(true);
    }
  });

  it("have unique ids and widget ids, with no overlaps in any breakpoint", () => {
    expect(new Set(builtInTemplates.map((t) => t.id)).size).toBe(builtInTemplates.length);
    const widgetIds = builtInTemplates.flatMap((t) => t.layout.widgets.map((w) => w.id));
    expect(new Set(widgetIds).size).toBe(widgetIds.length);
    for (const template of builtInTemplates) {
      for (const placements of Object.values(template.layout.placements)) {
        for (const [i, a] of placements.entries()) {
          for (const b of placements.slice(i + 1)) {
            const apart =
              a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
            expect(apart, `${template.id} ${a.id} / ${b.id}`).toBe(true);
          }
        }
      }
    }
  });

  it("offers the Progress widget in the progress layouts", () => {
    for (const id of ["personal-progress", "home-progress"]) {
      const template = builtInTemplates.find((t) => t.id === id);
      expect(template?.layout.widgets.map((w) => w.type)).toContain("progress-overview");
    }
  });
});
