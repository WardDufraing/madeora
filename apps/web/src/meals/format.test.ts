import { describe, expect, it } from "vitest";

import { mealDayHeading } from "./format";

describe("mealDayHeading", () => {
  it("leaves the year out for a day in this year", () => {
    expect(mealDayHeading("2026-12-30", "2026-12-30", "en-GB")).toBe("Wednesday 30 December");
    expect(mealDayHeading("2026-12-30", "2026-12-30", "nl")).toBe("woensdag 30 december");
  });

  it("names the year for the days of a week that runs into next year", () => {
    expect(mealDayHeading("2027-01-03", "2026-12-30", "en-GB")).toBe("Sunday, 3 January 2027");
    expect(mealDayHeading("2026-12-28", "2027-01-01", "en-GB")).toBe("Monday, 28 December 2026");
  });
});
