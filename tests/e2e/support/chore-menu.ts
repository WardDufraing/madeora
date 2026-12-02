import { expect, type Page } from "@playwright/test";

/**
 * Opens a page of the chores module from its "More" menu. The menu is a client component, so the
 * click is repeated until the page has hydrated and the item shows.
 */
export async function openChoreMenuItem(page: Page, name: RegExp | string): Promise<void> {
  const item = page.getByRole("menuitem", { name });
  await expect(async () => {
    if (!(await item.isVisible())) {
      await page.getByRole("button", { name: "More chore pages" }).click();
    }
    await expect(item).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await item.click();
}
