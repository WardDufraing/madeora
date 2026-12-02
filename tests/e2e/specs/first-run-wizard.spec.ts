import type { Page } from "@playwright/test";

import { newAccount, registerConfirmed, signIn } from "../support/accounts";
import { setGlobalProfile } from "../support/database";
import { axeViolations, expect, test } from "../support/browser";

// U18: the first-run wizard (name, accent colour, Home). It is a landing page for new accounts,
// never a gate: skipping works, and an account with a name or a Home never sees it.
test.use({ storageState: { cookies: [], origins: [] } });

const dashboardHeading = (page: Page) =>
  page.getByRole("main").getByRole("heading", {
    level: 1,
    name: /^(Good (morning|afternoon|evening)|Goedemorgen|Goedemiddag|Goedenavond)/,
  });

test("a new account saves a name, an accent and a Home in the wizard", async ({
  page,
  baseURL,
}) => {
  const account = await registerConfirmed(baseURL ?? "");
  await signIn(page, account, "/welcome");
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByTestId("welcome-step")).toHaveText("Step 1 of 3");

  await page.getByRole("textbox", { name: /Display name/ }).fill("Wizard Sam");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("welcome-step")).toHaveText("Step 2 of 3");
  await page.getByRole("radio", { name: "Teal" }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("welcome-step")).toHaveText("Step 3 of 3");
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole("textbox", { name: /Home name/ }).fill("Wizard Home");
  await page.getByRole("button", { name: "Create Home" }).click();
  await expect(page).toHaveURL(/\/homes\/[0-9a-f-]+$/);

  // Saved on the account: the dashboard greets by name and the wizard no longer opens.
  await page.goto("/?context=personal");
  await expect(dashboardHeading(page)).toContainText("Wizard Sam");
  await page.goto("/welcome");
  await expect(page).not.toHaveURL(/\/welcome/);
});

test("an existing account with a name is sent straight to the dashboard, with no loop", async ({
  page,
  baseURL,
}) => {
  const account = await registerConfirmed(baseURL ?? "", newAccount());
  await signIn(page, account);
  setGlobalProfile(account.email, "Existing Sam", "#0d9488");
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/$/);
  await expect(dashboardHeading(page)).toBeVisible();
});

test("the wizard needs an account", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fwelcome$/);
});

test("leaving the wizard applies the saved name and accent at once", async ({ page, baseURL }) => {
  const account = await registerConfirmed(baseURL ?? "");
  await signIn(page, account, "/welcome");
  await page.getByRole("textbox", { name: /Display name/ }).fill("Later Sam");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: "Teal" }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("link", { name: "Do this later" }).click();
  await expect(dashboardHeading(page)).toContainText("Later Sam");
  await expect(page.getByRole("main").getByRole("region", { name: "Getting started" })).toHaveCount(
    1,
  );
});
