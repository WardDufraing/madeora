import { widgetRegistry } from "./widgets";

const { config } = widgetRegistry.weather;

describe("weather widget config", () => {
  it("starts without a place, in Celsius", () => {
    expect(config.parse({})).toEqual({ layout: "week", place: null, unit: "celsius" });
  });

  it("accepts a named place and refuses impossible coordinates, odd units and extra keys", () => {
    expect(
      config.safeParse({ place: { name: "Ghent", latitude: 51.05, longitude: 3.72 } }).success,
    ).toBe(true);
    expect(config.safeParse({ place: { name: "X", latitude: 91, longitude: 0 } }).success).toBe(
      false,
    );
    expect(config.safeParse({ place: { name: "X", latitude: 0, longitude: 181 } }).success).toBe(
      false,
    );
    expect(config.safeParse({ place: { name: "", latitude: 0, longitude: 0 } }).success).toBe(
      false,
    );
    expect(config.safeParse({ unit: "kelvin" }).success).toBe(false);
    expect(config.safeParse({ url: "https://example.com" }).success).toBe(false);
  });
});
