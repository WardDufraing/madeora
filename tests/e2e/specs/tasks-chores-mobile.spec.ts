import { mkdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import { registerConfirmed, signIn } from "../support/accounts";
import { expect, settle, test } from "../support/browser";
import { seedDemoChores, seedDemoTasks } from "../support/demo-data";
import { createHomeFor, setGlobalProfile } from "../support/database";

// Tasks and chores on a phone, with real content: overdue and undated tasks, long titles, checklists,
// weekly series, finished work, chores with steps. No page may scroll sideways at 320 px.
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
  test(`tasks and chores with content stay inside 320 px (${scheme})`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(4 * 60_000);
    await page.emulateMedia({ colorScheme: scheme });
    const account = await registerConfirmed(baseURL ?? "");
    setGlobalProfile(account.email, "Ann", "#c026d3");
    const homeId = createHomeFor(account.email, "Ann's flat");
    await signIn(page, account);
    const personal = await seedDemoTasks(page, baseURL ?? "");
    const shared = await seedDemoTasks(page, baseURL ?? "", homeId);
    await seedDemoChores(page, baseURL ?? "", homeId);

    const problems: string[] = [];
    const check = async (label: string) => {
      await settle(page);
      const found = await sidewaysOverflow(page);
      if (found.length > 0) problems.push(`${label}: ${found.join(" | ")}`);
      const dir = process.env.TASKS_SHOTS;
      if (dir) {
        mkdirSync(dir, { recursive: true });
        await page.screenshot({
          path: `${dir}/${scheme}-${label.replace(/[^a-z0-9]+/gi, "-")}.png`,
          fullPage: true,
        });
      }
    };

    for (const base of ["", `/homes/${homeId}`]) {
      for (const path of ["/tasks", "/tasks?status=all", "/tasks/manage", "/tasks/calendar"]) {
        const response = await page.goto(`${base}${path}`);
        expect(response?.status(), `${base}${path} status`).toBeLessThan(400);
        // Not an empty state: the seeded tasks are really on the page (undated ones, so the day
        // and the weekday do not matter).
        if (path === "/tasks?status=all") {
          await expect(page.getByText("Sort the garage").first()).toBeVisible();
        }
        await check(`${base}${path}`);
      }
      await page.goto(`${base}/tasks`);
      await page.getByTestId("new-task-open").click();
      await expect(page.getByTestId("new-task-form")).toBeVisible();
      await check(`${base} new task`);
      await page.keyboard.press("Escape");
    }
    // The weekly task (index 3) gets occurrence ids of its own, so it is left out here.
    for (const id of personal.filter((_, index) => index !== 3).slice(0, 4)) {
      await page.goto(`/tasks/${id}`);
      await check(`/tasks/${id}`);
    }
    for (const id of shared.slice(0, 2)) {
      await page.goto(`/homes/${homeId}/tasks/${id}`);
      await check(`/homes/${homeId}/tasks/${id}`);
    }
    for (const path of ["", "/manage", "/calendar", "/history", "/approvals"]) {
      const response = await page.goto(`/homes/${homeId}/chores${path}`);
      expect(response?.status(), `chores${path} status`).toBeLessThan(400);
      if (path === "/manage")
        await expect(page.getByText("Clean the bathroom").first()).toBeVisible();
      await check(`chores${path}`);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });
}
