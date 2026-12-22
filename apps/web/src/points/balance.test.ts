import { describe, expect, it } from "vitest";

import { balanceShares } from "./balance";

const rows = (...counts: number[]) =>
  counts.map((completed, index) => ({ member: `m${String(index)}`, completed }));

describe("balanceShares", () => {
  it("is all zero when nothing was completed", () => {
    expect(balanceShares(rows(0, 0)).map((row) => row.percent)).toEqual([0, 0]);
    expect(balanceShares([])).toEqual([]);
  });

  it("adds up to 100 and keeps the input order", () => {
    const shares = balanceShares(rows(1, 1, 1));
    expect(shares.map((row) => row.percent)).toEqual([34, 33, 33]);
    expect(shares.map((row) => row.member)).toEqual(["m0", "m1", "m2"]);
  });

  it("gives a lone member everything and an idle member nothing", () => {
    expect(balanceShares(rows(5, 0)).map((row) => row.percent)).toEqual([100, 0]);
  });

  it("hands the spare points to the largest remainders", () => {
    expect(balanceShares(rows(2, 1, 0)).map((row) => row.percent)).toEqual([67, 33, 0]);
    const total = balanceShares(rows(7, 11, 13, 1)).reduce((sum, row) => sum + row.percent, 0);
    expect(total).toBe(100);
  });
});
