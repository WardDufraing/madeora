import { checkLayout, type LayoutContext } from "./layout";
import { builtInTemplateIds } from "./schema";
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

describe("the built-in layouts", () => {
  it("each pass the real validator, place every widget once per breakpoint without overlap", () => {
    for (const template of builtInTemplates) {
      const context = template.kind === "personal" ? personal : home;
      expect(checkLayout(template.layout, context).ok, template.id).toBe(true);
      const ids = template.layout.widgets.map((w) => w.id).sort();
      expect(new Set(ids).size).toBe(ids.length);
      for (const placements of Object.values(template.layout.placements)) {
        expect(placements.map((p) => p.id).sort(), template.id).toEqual(ids);
        for (const [i, a] of placements.entries()) {
          for (const b of placements.slice(i + 1)) {
            const apart =
              a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
            expect(apart, `${template.id} ${a.id}/${b.id}`).toBe(true);
          }
        }
      }
    }
  });

  it("offers a starter first for each kind, and every id is accepted by the API schema", () => {
    expect(builtInTemplates.find((t) => t.kind === "personal")?.id).toBe("starter-personal");
    expect(builtInTemplates.find((t) => t.kind === "home")?.id).toBe("starter-home");
    expect(builtInTemplates.map((t) => t.id).sort()).toEqual([...builtInTemplateIds].sort());
  });
});
