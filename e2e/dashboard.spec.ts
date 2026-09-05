import { expect, test } from "@playwright/test";

/**
 * Signed-in CMS behaviour.
 *
 * Requires a seeded database with an owner account. Run `npm run db:setup`
 * against `E2E_PGLITE_DIR` first, or set E2E_EMAIL / E2E_PASSWORD to point at
 * an existing account. The suite skips rather than failing when no credentials
 * are configured, so a fresh checkout does not report a false failure.
 */

const EMAIL = process.env.E2E_EMAIL ?? process.env.OWNER_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD ?? process.env.OWNER_PASSWORD;

test.describe("dashboard", () => {
  test.skip(!EMAIL || !PASSWORD, "Set E2E_EMAIL and E2E_PASSWORD (or OWNER_*) to run these.");

  test.beforeEach(async ({ page }) => {
    await page.goto("/dashboard/login");
    await page.getByLabel("Email").fill(EMAIL!);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("shows real counts on the overview", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Published projects/i)).toBeVisible();
  });

  const SECTIONS = [
    ["Portfolio", "/dashboard/portfolio"],
    ["Blog", "/dashboard/posts"],
    ["Media", "/dashboard/media"],
    ["Services", "/dashboard/services"],
    ["Leads", "/dashboard/leads"],
    ["SEO", "/dashboard/seo"],
    ["Analytics", "/dashboard/analytics"],
    ["Settings", "/dashboard/settings"],
    ["Users", "/dashboard/users"],
  ] as const;

  for (const [name, path] of SECTIONS) {
    test(`${name} loads`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  }

  test("the article editor mounts a real rich-text toolbar", async ({ page }) => {
    await page.goto("/dashboard/posts");
    await page.locator('a[href^="/dashboard/posts/"]').first().click();
    await expect(page.getByRole("button", { name: "Bold" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Heading 2" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Insert table" })).toBeVisible();
  });

  test("switching the editor to Arabic flips the writing direction", async ({ page }) => {
    await page.goto("/dashboard/posts");
    await page.locator('a[href^="/dashboard/posts/"]').first().click();
    await page.getByRole("tab", { name: "العربية" }).click();
    await expect(page.locator('[role="textbox"][aria-label*="Arabic"]')).toHaveAttribute(
      "dir",
      "rtl",
    );
  });

  test("editing marks the document unsaved, then saves", async ({ page }) => {
    await page.goto("/dashboard/posts");
    await page.locator('a[href^="/dashboard/posts/"]').first().click();
    const excerpt = page.getByLabel("Excerpt");
    await excerpt.click();
    await excerpt.pressSequentially(" ");
    await expect(page.getByText(/Unsaved changes/).first()).toBeVisible();
    // Autosave settles two seconds after the last keystroke.
    await expect(page.getByText("Saved").first()).toBeVisible({ timeout: 15_000 });
  });

  test("signing out ends the session", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /account|menu|nawa owner/i }).first().click();
    await page.getByRole("menuitem", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/login/);

    // The back button must not resurrect the session.
    await page.goto("/dashboard/users");
    await expect(page).toHaveURL(/\/dashboard\/login/);
  });
});
