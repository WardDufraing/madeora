import { isTitleless } from "./widget-shell";

describe("isTitleless", () => {
  it("hides the title of weather, but not when it is bound to a source Home or for other widgets", () => {
    expect(isTitleless({ type: "weather", sourceName: null })).toBe(true);
    expect(isTitleless({ type: "weather", sourceName: "Our Home" })).toBe(false);
    expect(isTitleless({ type: "tasks", sourceName: null })).toBe(false);
  });

  it("shows a Multi ring's title only when the person gave it one, or it names its Home", () => {
    expect(isTitleless({ type: "multi-ring", sourceName: null })).toBe(true);
    expect(isTitleless({ type: "multi-ring", sourceName: null, titled: true })).toBe(false);
    expect(isTitleless({ type: "multi-ring", sourceName: "Our Home" })).toBe(false);
  });
});
