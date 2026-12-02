import { mkdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import { registerConfirmed, signIn } from "../support/accounts";
import { axeViolations, expect, settle, test } from "../support/browser";
import { seedDemoHabits } from "../support/demo-data";
import { createHomeFor, setGlobalProfile } from "../support/database";

// Habits on a phone, with real content: a long name, a numeric habit, a weekly habit and the week
// view must never scroll the page sideways at the narrowest supported width.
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

test("habits with content do not scroll sideways at 320 px", async ({ page, baseURL }) => {
  test.setTimeout(3 * 60_000);
  const account = await registerConfirmed(baseURL ?? "");
  setGlobalProfile(account.email, "Ann", "#2563eb");
  const homeId = createHomeFor(account.email, "Ann's flat");
  await signIn(page, account);
  await page.context().addCookies([{ name: "md-locale", value: "nl", url: baseURL ?? "" }]);
  const ids = await seedDemoHabits(page, baseURL ?? "");
  await seedDemoHabits(page, baseURL ?? "", homeId);

  const problems: string[] = [];
  const check = async (label: string) => {
    await settle(page);
    const found = await sidewaysOverflow(page);
    if (found.length > 0) problems.push(`${label}: ${found.join(" | ")}`);
    const dir = process.env.HABITS_SHOTS;
    if (dir) {
      mkdirSync(dir, { recursive: true });
      await page.screenshot({
        path: `${dir}/${label.replace(/[^a-z0-9]+/gi, "-")}.png`,
        fullPage: true,
      });
    }
  };

  // The dashboard with all three habit widgets, which the default layout does not include.
  await page.goto("/");
  await page.getByTestId("dashboard-customize").click();
  for (const type of ["habits", "habit-insights", "habit-progress"]) {
    await page.getByTestId("dashboard-add-widget").click();
    await page
      .locator(`[data-testid="gallery-card"][data-widget-type="${type}"]`)
      .getByRole("button")
      .first()
      // A programmatic click: the gallery is a long scrolling sheet whose buttons Playwright's
      // stability check never settles on at this width; the widget it adds is what is under test.
      .dispatchEvent("click");
  }
  await page.getByTestId("dashboard-save").click();
  await expect(page.getByTestId("dashboard-editor")).toHaveCount(0);
  // A widget on a phone is as tall as its content: no card clips or scrolls its own content.
  await page.goto("/");
  await expect(page.getByTestId("dashboard-widget").first()).toBeVisible();
  const clipped = await page.evaluate(() =>
    [...document.querySelectorAll("[data-testid=dashboard-widget] article > div:last-child")]
      .filter(
        (body) =>
          body.scrollHeight > body.clientHeight + 1 || body.scrollWidth > body.clientWidth + 1,
      )
      .map((body) => body.parentElement?.getAttribute("aria-label") ?? "?"),
  );
  expect(clipped, "widgets whose content is cut off or scrolls").toEqual([]);
  for (const path of ["/", `/homes/${homeId}`, "/calendar", "/settings/notifications"]) {
    await page.goto(path);
    await check(path);
  }
  for (const path of ["/habits", `/homes/${homeId}/habits`]) {
    await page.goto(path);
    await expect(page.getByTestId("habit-list")).toBeVisible();
    await check(`${path} today`);
    await page.getByTestId("habits-mode-week").click();
    await expect(page.getByTestId("habit-week-strip").first()).toBeVisible();
    await check(`${path} week`);
    await page.getByTestId("habits-view-trends").click();
    await check(`${path} trends`);
    await page.getByTestId("habit-new").first().click();
    await expect(page.getByTestId("habit-template")).toBeVisible();
    await check(`${path} new habit examples`);
    await page.getByTestId("habit-template-custom").click();
    await expect(page.getByTestId("habit-form")).toBeVisible();
    await check(`${path} new habit form`);
    await page.keyboard.press("Escape");
  }
  for (const id of ids) {
    await page.goto(`/habits/${id}`);
    await expect(page.getByTestId("habit-detail")).toBeVisible();
    await check(`/habits/${id}`);
    // On a phone the secondary sections start closed, so the page stays short.
    for (const heading of [
      "habit-insights-heading",
      "habit-schedule-heading",
      "habit-history-heading",
    ]) {
      await expect(page.locator(`details:has(#${heading})`)).not.toHaveAttribute("open", "");
    }
    for (const dialog of [
      "habit-edit",
      "habit-change-schedule",
      "habit-change-tracking",
      "habit-set-end",
      "habit-pause",
      "habit-reminders",
      "habit-archive",
      "habit-delete",
    ]) {
      const button = page.getByTestId(dialog);
      if (!(await button.isVisible())) continue;
      await button.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await check(`/habits/${id} ${dialog}`);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("a habit template fills the new-habit form on a phone and opens its sections on tap", async ({
  page,
  baseURL,
}) => {
  const account = await registerConfirmed(baseURL ?? "");
  setGlobalProfile(account.email, "Ann", "#2563eb");
  await signIn(page, account);
  await page.goto("/habits");
  await page.getByTestId("habit-new").first().click();
  await page.getByTestId("habit-template-water").click();
  const form = page.getByTestId("habit-form");
  await expect(form.getByTestId("habit-name")).toHaveValue("Drink water");
  expect(await axeViolations(page)).toEqual([]);
  await form.getByTestId("habit-save").click();
  await page.getByRole("button", { name: "Open habit" }).click();
  await expect(page.getByTestId("habit-detail")).toBeVisible();
  const insights = page.locator("details:has(#habit-insights-heading)");
  await expect(insights).not.toHaveAttribute("open", "");
  await insights.locator(":scope > summary").click();
  await expect(insights).toHaveAttribute("open", "");
  await expect(page.getByTestId("habit-insights-30")).toBeVisible();
  expect(await sidewaysOverflow(page)).toEqual([]);
});
