import { isLastActive } from "./last-active-view";

describe("isLastActive", () => {
  it("accepts only the four buckets", () => {
    expect(["today", "week", "month", "earlier"].every(isLastActive)).toBe(true);
    expect(isLastActive("2026-12-01")).toBe(false);
    expect(isLastActive("years")).toBe(false);
    expect(isLastActive(null)).toBe(false);
  });
});
