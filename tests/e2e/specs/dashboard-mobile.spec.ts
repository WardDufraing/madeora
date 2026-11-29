import { mkdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import { registerConfirmed, signIn } from "../support/accounts";
import { expect, settle, test } from "../support/browser";
import { setGlobalProfile } from "../support/database";
import { seedDemoGoals, seedDemoHabits } from "../support/demo-data";

// The dashboard on a phone is a dashboard, not a list: small cards sit two to a row, wide ones span
// the row, and nothing scrolls sideways or clips its own content.
test.use({
  storageState: { cookies: [], origins: [] },
  locale: "en-GB",
  timezoneId: "Europe/Brussels",
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
});

async function sidewaysOverflow(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

for (const scheme of ["light", "dark"] as const) {
  for (const width of [320, 390]) {
    test(`dashboard cards share rows at ${String(width)} px in the ${scheme} theme`, async ({
      page,
      baseURL,
    }) => {
      test.setTimeout(3 * 60_000);
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 844 });
      const account = await registerConfirmed(baseURL ?? "");
      setGlobalProfile(account.email, "Ann", "#2563eb");
      await signIn(page, account);
      await seedDemoHabits(page, baseURL ?? "");
      await seedDemoGoals(page, baseURL ?? "");
      await page.goto("/");
      const widgets = page.getByTestId("dashboard-widget");
      await expect(widgets.first()).toBeVisible();
      await settle(page);

      const boxes = await widgets.evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width) };
        }),
      );
      expect(boxes.length).toBeGreaterThan(1);
      const rowsWithTwo = boxes.filter((a, i) =>
        boxes.some((b, j) => i !== j && Math.abs(a.top - b.top) < 4 && a.left !== b.left),
      );
      expect(rowsWithTwo.length, "at least two widgets share a row").toBeGreaterThanOrEqual(2);
      expect(await sidewaysOverflow(page)).toBe(false);

      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll("[data-testid=dashboard-widget] article > div:last-child")]
          .filter((b) => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1)
          .map((b) => b.parentElement?.getAttribute("aria-label") ?? "?"),
      );
      expect(clipped, "widgets whose content is cut off").toEqual([]);

      const dir = process.env.DASHBOARD_SHOTS;
      if (dir) {
        mkdirSync(dir, { recursive: true });
        await page.screenshot({
          path: `${dir}/dash-${scheme}-${String(width)}.png`,
          fullPage: true,
        });
      }
    });
  }
}
