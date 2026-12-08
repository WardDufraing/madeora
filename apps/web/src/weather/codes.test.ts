import { weatherKind } from "./codes";

describe("weatherKind", () => {
  it.each([
    [0, "clear"],
    [2, "partlyCloudy"],
    [3, "cloudy"],
    [45, "fog"],
    [53, "drizzle"],
    [63, "rain"],
    [81, "rain"],
    [82, "showers"],
    [73, "snowfall"],
    [86, "snowfall"],
    [95, "thunderstorm"],
    [99, "thunderstorm"],
    [1234, "unknown"],
  ])("groups code %i as %s", (code, kind) => {
    expect(weatherKind(code)).toBe(kind);
  });
});
