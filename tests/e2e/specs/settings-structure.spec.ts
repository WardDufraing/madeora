import { registerConfirmed, signIn } from "../support/accounts";
import { axeViolations, expect, test } from "../support/browser";

// U7: Settings show one category at a time. The breakpoint CSS cannot be checked in jsdom, so
// this runs the real layout at a desktop and a phone size.
test.use({ storageState: { cookies: [], origins: [] }, locale: "en-GB" });

test.describe("settings categories on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("show the first category, switch on click and accept a Dutch anchor", async ({
    page,
    baseURL,
  }) => {
    await signIn(page, await registerConfirmed(baseURL ?? ""));
    await page.goto("/settings");
    await expect(page.getByRole("region", { name: "Accent colour" })).toBeHidden();
    await expect(page.getByRole("textbox", { name: /Display name/ })).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Settings sections" });
    await nav.getByRole("link", { name: "Appearance" }).click();
    await expect(page.getByRole("region", { name: "Accent colour" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: /Display name/ })).toBeHidden();
    await expect(nav.locator("[aria-current]")).toHaveCount(1);

    // Every category is scanned, since hidden ones are never seen by the other checks.
    for (const id of ["profile", "appearance", "language", "security", "data", "connections"]) {
      await page.goto(`/settings#${id}`);
      await expect(page.locator(`#${id}`)).toBeVisible();
      expect(await axeViolations(page), id).toEqual([]);
    }

    await page.goto("/settings#beveiliging");
    await expect(page.getByRole("region", { name: "Sign-in methods" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Accent colour" })).toBeHidden();
  });
});

test.describe("settings categories on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("start with the list, open a category and come back", async ({ page, baseURL }) => {
    await signIn(page, await registerConfirmed(baseURL ?? ""));
    await page.goto("/settings");
    const nav = page.getByRole("navigation", { name: "Settings sections" });
    await expect(nav.getByRole("link", { name: "Appearance" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: /Display name/ })).toBeHidden();

    await nav.getByRole("link", { name: "Appearance" }).click();
    await expect(page.getByRole("region", { name: "Accent colour" })).toBeVisible();
    await expect(nav).toBeHidden();

    await page.getByTestId("settings-back").click();
    await expect(nav.getByRole("link", { name: "Appearance" })).toBeFocused();
    await expect(page.getByRole("region", { name: "Accent colour" })).toBeHidden();

    await page.goto("/settings#appearance");
    await expect(page.getByRole("region", { name: "Accent colour" })).toBeVisible();
  });
});
