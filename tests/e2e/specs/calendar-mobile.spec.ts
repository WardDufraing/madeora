import { mkdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import { registerConfirmed, signIn } from "../support/accounts";
import { expect, settle, test } from "../support/browser";
import { seedDemoCalendar } from "../support/demo-data";
import { createHomeFor, setGlobalProfile } from "../support/database";

// The calendar on a phone, with real events: a compact month with dots that jumps to a day in the
// list, the same strip for a week, and no page may scroll sideways at 320 px.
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
  test(`calendar with events stays inside 320 px (${scheme})`, async ({ page, baseURL }) => {
    test.setTimeout(4 * 60_000);
    await page.emulateMedia({ colorScheme: scheme });
    const account = await registerConfirmed(baseURL ?? "");
    setGlobalProfile(account.email, "Ann", "#c026d3");
    const homeId = createHomeFor(account.email, "Ann's flat");
    await signIn(page, account);
    await seedDemoCalendar(page, baseURL ?? "");
    await seedDemoCalendar(page, baseURL ?? "", homeId);

    const problems: string[] = [];
    const visit = async (path: string) => {
      const response = await page.goto(path);
      expect(response?.status(), `${path} status`).toBeLessThan(400);
      await settle(page);
      const found = await sidewaysOverflow(page);
      if (found.length > 0) problems.push(`${path}: ${found.join(" | ")}`);
      const dir = process.env.CALENDAR_SHOTS;
      if (dir) {
        mkdirSync(dir, { recursive: true });
        await page.screenshot({
          path: `${dir}/${scheme}-${path.replace(/[^a-z0-9]+/gi, "-")}.png`,
          fullPage: true,
        });
      }
    };

    for (const base of ["/calendar", `/homes/${homeId}/calendar`]) {
      for (const view of ["month", "week", "day", "agenda"]) {
        await visit(`${base}?view=${view}`);
      }
      await visit(`${base}/new`);
    }

    // The month: today holds the seeded events, so its day is a link to its place in the list.
    await page.goto("/calendar?view=month");
    const today = page.locator('[data-testid="calendar-mini-day"][aria-current="date"]');
    await expect(today).toBeVisible();
    await expect(today).toContainText("3 items");
    const target = await today.getAttribute("href");
    expect(target).toMatch(/^#calendar-day-\d{4}-\d{2}-\d{2}$/u);
    await expect(page.locator(String(target))).toContainText("Dentist");
    // No link leads nowhere: every day link in the grid has its day in the list.
    for (const href of await page
      .locator('a[data-testid="calendar-mini-day"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))) {
      await expect(page.locator(href), href).toHaveCount(1);
    }
    // Each day is a comfortable touch target: 44 px tall, and as wide as seven columns allow.
    const box = await today.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(38);
    expect(problems, problems.join("\n")).toEqual([]);
  });
}
