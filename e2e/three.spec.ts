import { expect, test } from "@playwright/test";

/**
 * The hero's WebGL surface.
 *
 * These assert the things that actually broke while building it: a canvas that
 * mounts at zero size and never re-measures (locking to the browser's 300x150
 * default), a model whose texture fails to decode and leaves the range white,
 * and motion that keeps running when the visitor asked for none.
 */

test.describe("cinematic hero", () => {
  test("fills the viewport rather than falling back to the 300x150 default", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");

    // The WebGL canvas specifically: the headline's particle canvas comes
    // first in the DOM and is deliberately only as wide as the headline.
    const canvas = page.locator("#home-cinematic-hero canvas[data-engine]");
    await expect(canvas).toBeAttached({ timeout: 20_000 });

    // Poll: the canvas is sized by a ResizeObserver a frame or two after mount.
    await expect
      .poll(async () => (await canvas.boundingBox())?.width ?? 0, { timeout: 15_000 })
      .toBeGreaterThan(1000);

    const box = await canvas.boundingBox();
    expect(box!.height).toBeGreaterThan(500);
  });

  test("serves the range and decodes its texture", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    const assets: string[] = [];
    page.on("response", (response) => {
      const url = new URL(response.url()).pathname;
      if (url.startsWith("/models/")) assets.push(`${response.status()} ${url}`);
    });

    // The loader logs and carries on when a texture fails, so the only symptom
    // is a white mountain. This caught a real CSP bug: connect-src did not
    // allow `blob:`, and ImageBitmapLoader reads textures back over fetch().
    const errors: string[] = [];
    page.on("console", (message) => {
      const text = message.text();
      if (/Couldn't load texture|THREE.*(texture|glTF).*(fail|error)/i.test(text)) errors.push(text);
    });

    await page.goto("/en");

    await expect.poll(() => assets, { timeout: 20_000 }).toContain("200 /models/mountain/scene.gltf");
    await page.waitForTimeout(4000);
    expect(errors).toEqual([]);
    expect(assets.filter((a) => !a.startsWith("200"))).toEqual([]);
  });

  test("still renders the range under prefers-reduced-motion", async ({ browser }) => {
    const context = await browser.newContext({
      reducedMotion: "reduce",
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    const requested: string[] = [];
    page.on("request", (request) => requested.push(new URL(request.url()).pathname));

    await page.goto("/en");

    // The range is the hero's subject, not decoration: it mounts either way.
    // What reduced motion removes is the animation, not the picture.
    await expect.poll(() => requested, { timeout: 20_000 }).toContain("/models/mountain/scene.gltf");
    await expect(page.locator("canvas").first()).toBeAttached();

    await context.close();
  });

  test("serves the black hole and its textures", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    const assets: string[] = [];
    page.on("response", (response) => {
      const url = new URL(response.url()).pathname;
      if (url.startsWith("/models/blackhole/")) assets.push(`${response.status()} ${url}`);
    });

    await page.goto("/en");

    await expect
      .poll(() => assets, { timeout: 30_000 })
      .toContain("200 /models/blackhole/scene.gltf");
    // The binary buffer is what the geometry actually comes from; a 200 on the
    // manifest alone proves nothing.
    await expect
      .poll(() => assets, { timeout: 30_000 })
      .toContain("200 /models/blackhole/scene.bin");
    expect(assets.filter((asset) => !asset.startsWith("200"))).toEqual([]);
  });

  test("lifts the loader once the models are in", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");

    const loader = page.locator(".hero-loader");
    await expect(loader).toBeVisible();
    // Removed, not merely faded: a full-stage overlay left in the tree eats
    // every pointer event underneath it.
    await expect(loader).toHaveCount(0, { timeout: 40_000 });
  });

  test("the loading screen covers the page until every model is in", async ({ page }) => {
    // The deployed site's failure: over a real connection the loader lifted on a
    // timer while ~35MB of models were still downloading, uncovering a half-built
    // page. Hold every model file back and the loader must hold with it.
    let lastModelFinished = 0;
    await page.route("**/models/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 6_000));
      await route.continue().catch(() => {});
    });
    page.on("requestfinished", (request) => {
      if (request.url().includes("/models/")) lastModelFinished = Date.now();
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");

    const loader = page.locator(".hero-loader");
    await page.waitForTimeout(4_000);
    await expect(loader).toBeVisible();
    // Full screen and on top: the header underneath is covered, and the page
    // does not scroll behind it.
    const onTop = await page.evaluate(() =>
      Boolean(document.elementFromPoint(40, 30)?.closest(".hero-loader")),
    );
    expect(onTop).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("hidden");

    await expect(loader).toHaveAttribute("data-done", "true", { timeout: 60_000 });
    const liftedAt = Date.now();
    expect(lastModelFinished).toBeGreaterThan(0);
    expect(liftedAt).toBeGreaterThanOrEqual(lastModelFinished);

    await expect(loader).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe("hidden");
    await expect(page.locator("[data-hero-copy] > div")).toHaveAttribute("data-hero-intro", "run");
  });

  test("restores the opening frame after scrolling down and back up", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");
    await expect(page.locator(".hero-loader")).toHaveCount(0, { timeout: 40_000 });

    const copy = page.locator("#home-cinematic-hero h1");
    // The scroll writes the outer layer; the opening tween writes the inner
    // one. This reads the scroll's.
    const layer = page.locator("[data-hero-copy]");
    const opacity = () =>
      layer.evaluate((node) => Number(getComputedStyle(node).opacity));

    // Well past the point where the headline has faded out.
    await page.mouse.wheel(0, 2400);
    await page.waitForTimeout(900);
    expect(await opacity()).toBeLessThan(0.2);

    // This is the reported bug: coming back up used to leave the hero in a
    // state it could not recover from, because two scrubbed timelines were
    // writing the same transforms from opposite directions.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(900);
    expect(await opacity()).toBeGreaterThan(0.9);
    await expect(copy).toBeVisible();
  });
});
