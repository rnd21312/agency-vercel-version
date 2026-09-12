import { test } from "@playwright/test";

/**
 * Screenshot capture, not an assertion suite. Skipped unless CAPTURE=1, so it
 * never runs in CI - it exists so a human (or an agent) can look at real
 * renders at real viewport sizes.
 */
test.describe(() => {
  test.skip(process.env.CAPTURE !== "1", "set CAPTURE=1 to capture screenshots");

  const shots: Array<[string, string, { width: number; height: number }]> = [
    ["home-desktop", "/en", { width: 1440, height: 900 }],
    ["home-mobile", "/en", { width: 390, height: 844 }],
    ["home-ar", "/ar", { width: 1440, height: 900 }],
    ["explore", "/en/explore", { width: 1440, height: 900 }],
    ["studio", "/en/studio", { width: 1440, height: 900 }],
    ["contact", "/en/contact", { width: 1440, height: 900 }],
  ];

  for (const [name, path, viewport] of shots) {
    test(`capture ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `.captures/${name}.png`, fullPage: false });
    });
  }

  test("capture cta-plane", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");
    await page.getByRole("heading", { name: /Somewhere worth going/i }).scrollIntoViewIfNeeded();
    // Move the pointer so the plane has something to aim at.
    await page.mouse.move(1100, 400);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: ".captures/cta-plane.png" });
  });

  test("capture craft-3d", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");
    await page.getByRole("heading", { name: /Made to be turned over/i }).scrollIntoViewIfNeeded();
    // Let the model decode and the first frames render.
    await page.waitForTimeout(6000);
    await page.screenshot({ path: ".captures/craft-3d.png" });
  });
});
