import { mkdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import { registerConfirmed, signIn } from "../support/accounts";
import { expect, settle, test } from "../support/browser";
import { seedDemoPets, seedDemoShopping } from "../support/demo-data";
import { createHomeFor, setGlobalProfile } from "../support/database";

// Shopping lists and pets on a phone, with real content: quantities, notes, categories, very long
// names and a fuller pet profile. No page may scroll sideways at 320 px.
test.use({
  storageState: { cookies: [], origins: [] },
  locale: "en-GB",
  timezoneId: "Europe/Brussels",
  hasTouch: true,
  isMobile: true,
  viewport: { width: 320, height: 800 },
});

async function sidewaysOverflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= vw) return [];
    return [...document.body.querySelectorAll("*")]
      .filter(
        (el) => !el.closest("nav.fixed, .sr-only") && el.getBoundingClientRect().right > vw + 1,
      )
      .slice(0, 8)
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").slice(0, 60)} ${String(Math.round(el.getBoundingClientRect().right))}`,
      );
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`shopping and pets with content stay inside 320 px (${scheme})`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(4 * 60_000);
    await page.emulateMedia({ colorScheme: scheme });
    const account = await registerConfirmed(baseURL ?? "");
    setGlobalProfile(account.email, "Ann", "#c026d3");
    const homeId = createHomeFor(account.email, "Ann's flat");
    await signIn(page, account);
    const personalList = await seedDemoShopping(page, baseURL ?? "");
    const homeList = await seedDemoShopping(page, baseURL ?? "", homeId);
    const pets = await seedDemoPets(page, baseURL ?? "", homeId);

    const problems: string[] = [];
    const visit = async (path: string, title?: string) => {
      const response = await page.goto(path);
      expect(response?.status(), `${path} status`).toBeLessThan(400);
      // Not an empty state: the seeded content is really on the page.
      if (title) await expect(page.getByText(title).first()).toBeVisible();
      await settle(page);
      const found = await sidewaysOverflow(page);
      if (found.length > 0) problems.push(`${path}: ${found.join(" | ")}`);
      const dir = process.env.SHOPPING_SHOTS;
      if (dir) {
        mkdirSync(dir, { recursive: true });
        await page.screenshot({
          path: `${dir}/${scheme}-${path.replace(/[^a-z0-9]+/gi, "-")}.png`,
          fullPage: true,
        });
      }
    };

    await visit("/shopping", "Weekly shop");
    await visit(`/shopping/${personalList}`, "Tomatoes");
    await visit(`/shopping/${personalList}/add-several`);
    await visit(`/homes/${homeId}/shopping`, "Weekly shop");
    await visit(`/homes/${homeId}/shopping/${homeList}`, "Tomatoes");
    await visit(`/homes/${homeId}/pets`, "Bobbie");
    // The long name wraps inside its card instead of widening it (or being clipped).
    for (const width of await page
      .getByTestId("pet-card")
      .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().width))) {
      expect(width).toBeLessThanOrEqual(320);
    }
    for (const id of pets) await visit(`/homes/${homeId}/pets/${id}`);
    await expect(
      page.getByText("Sir Reginald Fluffington the Third of Westminster").first(),
    ).toBeVisible();
    expect(problems, problems.join("\n")).toEqual([]);
  });
}
