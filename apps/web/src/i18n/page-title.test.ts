import { beforeEach, describe, expect, it, vi } from "vitest";

const getHomeContext = vi.hoisted(() => vi.fn());
vi.mock("@/homes/server", () => ({ getHomeContext }));
vi.mock("next-intl/server", () => ({
  getTranslations: () =>
    Promise.resolve((_key: string, values: { page: string }) => `${values.page} · Madeora`),
}));

import { homePageTitle } from "./page-title";

describe("homePageTitle (UI review #27)", () => {
  beforeEach(() => {
    getHomeContext.mockReset();
  });

  it("names the page, the Home and Madeora", async () => {
    getHomeContext.mockResolvedValue({
      status: "ok",
      context: { home: { name: "Familie De Vries" } },
    });
    await expect(homePageTitle("Points", "h1")).resolves.toBe(
      "Points · Familie De Vries · Madeora",
    );
  });

  it("falls back to the page and Madeora for a non-member", async () => {
    getHomeContext.mockResolvedValue({ status: "not-found" });
    await expect(homePageTitle("Points", "h1")).resolves.toBe("Points · Madeora");
  });
});
