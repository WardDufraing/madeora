import { mkdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import { registerConfirmed, signIn } from "../support/accounts";
import { expect, settle, test } from "../support/browser";
import { seedDemoGoals } from "../support/demo-data";
import { createHomeFor, setGlobalProfile } from "../support/database";

// Goals on a phone, with real content: the view switch, long titles, quantities, recurring goals
// and the forms must never scroll the page sideways at the narrowest width, and the view switch
// stays one row.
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
  test(`goals with content stay inside 320 px (${scheme})`, async ({ page, baseURL }) => {
    test.setTimeout(3 * 60_000);
    await page.emulateMedia({ colorScheme: scheme });
    const account = await registerConfirmed(baseURL ?? "");
    setGlobalProfile(account.email, "Ann", "#c026d3");
    const homeId = createHomeFor(account.email, "Ann's flat");
    await signIn(page, account);
    const ids = await seedDemoGoals(page, baseURL ?? "");
    await seedDemoGoals(page, baseURL ?? "", homeId);

    const problems: string[] = [];
    const check = async (label: string) => {
      await settle(page);
      const found = await sidewaysOverflow(page);
      if (found.length > 0) problems.push(`${label}: ${found.join(" | ")}`);
      const dir = process.env.GOALS_SHOTS;
      if (dir) {
        mkdirSync(dir, { recursive: true });
        await page.screenshot({
          path: `${dir}/${scheme}-${label.replace(/[^a-z0-9]+/gi, "-")}.png`,
          fullPage: true,
        });
      }
    };

    for (const path of ["/goals", `/homes/${homeId}/goals`]) {
      await page.goto(path);
      await expect(page.getByTestId("goals-view")).toBeVisible();
      // The view switch is one row of segments, not segments wrapping inside a pill.
      const tops = await page
        .getByTestId("goals-view")
        .locator(".segment")
        .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));
      expect(new Set(tops).size, `${path} view switch rows`).toBe(1);
      await check(`${path} active`);
      for (const view of ["completed", "archived"]) {
        await page.getByTestId(`goals-view-${view}`).click();
        await expect(page).toHaveURL(new RegExp(`view=${view}`));
        await check(`${path} ${view}`);
      }
      await page.goto(path);
      await page.getByTestId("goal-new").click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await check(`${path} new goal`);
      await page.keyboard.press("Escape");
    }
    for (const id of ids.slice(0, 3)) {
      await page.goto(`/goals/${id}`);
      await check(`/goals/${id}`);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });
}
