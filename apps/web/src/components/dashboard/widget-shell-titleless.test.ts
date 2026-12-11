import { isTitleless } from "./widget-shell";

describe("isTitleless", () => {
  it("hides the title of weather, but not when it is bound to a source Home or for other widgets", () => {
    expect(isTitleless({ type: "weather", sourceName: null })).toBe(true);
    expect(isTitleless({ type: "weather", sourceName: "Our Home" })).toBe(false);
    expect(isTitleless({ type: "tasks", sourceName: null })).toBe(false);
  });
});
