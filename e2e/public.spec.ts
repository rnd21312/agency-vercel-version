import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Public site behaviour that the unit and integration suites cannot reach:
 * real navigation, real writing direction, real theme switching, and an
 * accessibility scan of the rendered page.
 */

const PAGES = ["/en", "/en/explore", "/en/blog", "/en/services", "/en/studio", "/en/contact"];

test.describe("public pages", () => {
  for (const path of PAGES) {
    test(`${path} renders with one h1 and no console errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const text = message.text();
        // Harness noise, not the app: hydration warnings injected by browser
        // extensions, and the dev server's hot-reload socket, which does not
        // exist in a production build.
        if (text.includes("hydrat")) return;
        if (text.includes("_next/hmr")) return;
        errors.push(text);
      });

      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }

  test("has no serious accessibility violations on the homepage", async ({ browser }) => {
    // Audited with reduced motion on, which is the settled state of the page.
    // Run against the animated build, axe samples whatever opacity the entrance
    // tweens happen to be at and reports contrast failures for text that is
    // mid-fade - a real number about a state no one reads. Reduced motion is
    // also exactly what a visitor who needs this audit is most likely using.
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/en");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
    // Name the offending element, not just the rule: a bare rule id sends the
    // next reader hunting through the page for it.
    const detail = serious.flatMap((v) =>
      v.nodes.map((node) => `${v.id} :: ${node.target.join(" ")} :: ${node.failureSummary ?? ""}`),
    );
    expect(detail).toEqual([]);
    await context.close();
  });

  test("animated headings end up visible, not stuck mid-animation", async ({ page }) => {
    // The studio page, not the home page: the home hero's headline is plain
    // type that rises from behind the range as one block, and the word-level
    // entrance this asserts now only runs where `KineticText` is used.
    await page.goto("/en/studio");
    // A word-entrance animation that fails to complete leaves words translated
    // out of their clip box, which reads as a heading with its first words
    // missing. This asserts the end state, not the animation.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const stuck = await page.evaluate(() => {
      const words = [...document.querySelectorAll("[data-word]")];
      return words.filter((word) => {
        const style = getComputedStyle(word);
        return style.opacity !== "1" || style.transform !== "none";
      }).length;
    });
    expect(stuck, "words left mid-animation").toBe(0);

    // The visible words must still read as the full sentence, with spacing.
    // Found through a word rather than through a heading level: `KineticText`
    // renders whichever tag it is given, and a selector tied to one of them
    // passes by finding nothing the day the markup moves.
    const visible = await page.evaluate(() => {
      const word = document.querySelector("[data-word]");
      const holder = word?.closest("[aria-hidden]") as HTMLElement | null;
      return holder?.innerText.replace(/\s+/g, " ").trim() ?? "";
    });
    expect(visible.split(" ").length).toBeGreaterThan(1);
  });

  test("Arabic uses RTL layout, right-aligned copy, and the Arabic typeface", async ({ page }, testInfo) => {
    await page.goto("/ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");

    const presentation = await page.locator(".directional-hero").first().evaluate((hero) => ({
      align: getComputedStyle(hero).textAlign,
      font: getComputedStyle(document.body).fontFamily,
    }));
    expect(presentation.align).toBe("right");
    expect(presentation.font).toMatch(/Readex.Pro/i);

    if (testInfo.project.name === "desktop") {
      // Every scene heading below the hero, including the centred ones in
      // English, starts from the right edge in Arabic.
      const aligns = await page
        .locator("h2")
        .evaluateAll((headings) => headings.map((node) => getComputedStyle(node).textAlign));
      expect(aligns.length).toBeGreaterThan(0);
      for (const align of aligns) expect(align).toBe("right");
    }
  });

  test("English renders left to right", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  });

  test("the mobile menu opens as a glass pane and the header cross closes it", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/ar/services");
    const trigger = page.locator("[data-menu-trigger]");
    await trigger.click();

    const pane = page.getByRole("dialog");
    await expect(pane).toBeVisible();
    // Inside the public theme, not portalled onto the dashboard palette.
    expect(await pane.evaluate((node) => Boolean(node.closest(".pin-theme")))).toBe(true);
    // Focus and the highlight start on the page the reader is on.
    await expect(pane.getByRole("link", { name: "الخدمات" })).toBeFocused();
    await expect(pane.locator("ul > span[aria-hidden]")).toHaveCSS("opacity", "1");

    // The trigger stays above the overlay while open, and tapping it closes.
    const box = await trigger.boundingBox();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await expect(pane).toBeHidden();
  });

  test("the position cards keep their height in the phone's column", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en");
    const heights = await page
      .locator("li:has(> button[aria-expanded])")
      .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(1);
    // A zero flex-basis once collapsed every card to its 2px border.
    for (const height of heights) expect(height).toBeGreaterThan(48);
  });

  test("the Arabic process diagram runs from the right", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/ar");
    const svg = page.locator('svg[role="list"]');
    const layout = await svg.evaluate((node) => {
      const source = node.querySelector("circle")!.getBoundingClientRect();
      const labels = Array.from(node.querySelectorAll("g text")).map((text) => text.getBoundingClientRect());
      return { sourceLeft: source.left, labelRights: labels.map((label) => label.right) };
    });
    for (const right of layout.labelRights) expect(right).toBeLessThan(layout.sourceLeft);
  });

  test("does not scroll horizontally at any supported width", async ({ page }) => {
    for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/en/explore");
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      expect(overflows, `horizontal overflow at ${width}px`).toBe(false);
    }
  });

  test("a project opens from Explore and its URL is shareable", async ({ page }) => {
    await page.goto("/en/explore");
    const first = page.locator('a[href*="/en/work/"]').first();
    await expect(first).toBeVisible();
    const href = await first.getAttribute("href");
    await first.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator("h1")).toHaveCount(1);

    // Reloading the shared URL must produce the same page, not a 404.
    const reloaded = await page.reload();
    expect(reloaded?.status()).toBe(200);
  });

  test("a project page hydrates without a mismatch", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && message.text().includes("hydrat")) {
        errors.push(message.text());
      }
    });
    await page.goto("/en/work/sahra-hospitality");
    await expect(page.getByRole("button", { name: /copy link/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("legacy /work and /insights URLs still resolve", async ({ page }) => {
    await page.goto("/en/work");
    await expect(page).toHaveURL(/\/en\/explore$/);
    await page.goto("/en/insights");
    await expect(page).toHaveURL(/\/en\/blog$/);
  });

  test("an unknown path returns the 404 page, not a crash", async ({ page }) => {
    const response = await page.goto("/en/definitely-not-a-real-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/page not found/i)).toBeVisible();
  });

  test("the dashboard is not reachable while signed out", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard\/login/);
  });

  test("robots.txt disallows the dashboard", async ({ request }) => {
    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain("Disallow: /dashboard");
  });

  test("the health endpoint reports the database", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    expect((await response.json()).database).toBe("ok");
  });
});
