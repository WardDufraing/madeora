import { describe, expect, it } from "vitest";

import { habitLook, missingReadyMade } from "./looks";

const numeric = (unit: string, unitKind: "preset" | "custom" = "preset") =>
  ({ mode: "numeric", unit, unitKind }) as const;
const once = { mode: "once", unit: null, unitKind: null } as const;

describe("habitLook", () => {
  it("fills a glass for glasses and volumes, a book for pages, a bar otherwise", () => {
    expect(habitLook(numeric("glasses"))).toBe("glass");
    expect(habitLook(numeric("ml"))).toBe("glass");
    expect(habitLook(numeric("l"))).toBe("glass");
    expect(habitLook(numeric("pages"))).toBe("book");
    expect(habitLook(numeric("min"))).toBe("plain");
    expect(habitLook(numeric("pages", "custom"))).toBe("plain");
    expect(habitLook(once)).toBe("plain");
  });
});

describe("missingReadyMade", () => {
  const habit = (status: string, tracking: Parameters<typeof habitLook>[0]) => ({
    status,
    tracking: { ...tracking, effectiveOn: null, target: 1, quickAdds: [] },
  });
  it("offers both when nothing covers them", () => {
    expect(missingReadyMade([]).map((entry) => entry.id)).toEqual(["water", "reading"]);
  });
  it("leaves out what an active habit already covers, but not an archived one", () => {
    expect(
      missingReadyMade([habit("active", numeric("glasses"))]).map((entry) => entry.id),
    ).toEqual(["reading"]);
    expect(
      missingReadyMade([habit("archived", numeric("pages"))]).map((entry) => entry.id),
    ).toEqual(["water", "reading"]);
  });
});
