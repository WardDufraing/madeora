import { mkdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import { registerConfirmed, signIn } from "../support/accounts";
import { expect, settle, test } from "../support/browser";
import {
  seedDemoHomeRewards,
  seedDemoMeals,
  seedDemoPersonalPoints,
  seedDemoRecipes,
} from "../support/demo-data";
import { createHomeFor, setGlobalProfile } from "../support/database";

// Recipes, the meal planner, points and rewards on a phone, with real content: times, fractions,
// many steps, a week of meals, a ledger, rewards and very long names. No page may scroll sideways
// at 320 px, and every page shows its seeded content rather than an empty state.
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

const LONG_RECIPE = "Grandma's slow-cooked Flemish beef and beer stew";

for (const scheme of ["light", "dark"] as const) {
  test(`recipes, meals, points and rewards stay inside 320 px (${scheme})`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(5 * 60_000);
    await page.emulateMedia({ colorScheme: scheme });
    const base = baseURL ?? "";
    const account = await registerConfirmed(base);
    setGlobalProfile(account.email, "Ann", "#0d9488");
    const homeId = createHomeFor(account.email, "Ann's flat");
    await signIn(page, account);
    const recipes = await seedDemoRecipes(page, base);
    await seedDemoMeals(page, base, null, recipes);
    const homeRecipes = await seedDemoRecipes(page, base, homeId);
    await seedDemoMeals(page, base, homeId, homeRecipes);
    await seedDemoPersonalPoints(page, base);
    await seedDemoHomeRewards(page, base, homeId);

    const problems: string[] = [];
    const visit = async (path: string, text?: string) => {
      const response = await page.goto(path);
      expect(response?.status(), `${path} status`).toBeLessThan(400);
      if (text) await expect(page.getByText(text).first()).toBeVisible();
      await settle(page);
      const found = await sidewaysOverflow(page);
      if (found.length > 0) problems.push(`${path}: ${found.join(" | ")}`);
      const dir = process.env.MEALS_SHOTS;
      if (dir) {
        mkdirSync(dir, { recursive: true });
        await page.screenshot({
          path: `${dir}/${scheme}-${path.replace(/[^a-z0-9]+/gi, "-")}.png`,
          fullPage: true,
        });
      }
    };

    await visit("/recipes", LONG_RECIPE);
    for (const id of recipes) await visit(`/recipes/${id}`);
    await visit(`/recipes/${recipes[2] ?? ""}`, "Simmer gently");
    await visit(`/recipes/${recipes[0] ?? ""}/cook`);
    await visit(`/recipes/${recipes[2] ?? ""}/edit`);
    await visit("/recipes/new");
    await visit("/meals", "Leftovers");
    await visit("/meals/shopping");
    await visit("/meals/copy");
    await visit("/meals/settings");
    await visit(`/homes/${homeId}/recipes`, LONG_RECIPE);
    await visit(`/homes/${homeId}/recipes/${homeRecipes[0] ?? ""}`, "Spaghetti");
    await visit(`/homes/${homeId}/meals`, "Pizza night");
    await visit("/points", "Finished the online course");
    await visit("/rewards", "Cinema evening");
    await visit(`/homes/${homeId}/points`);
    await visit(`/homes/${homeId}/rewards`, "Choose the film on Friday");
    expect(problems, problems.join("\n")).toEqual([]);
  });
}
