import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end configuration.
 *
 * The suite runs against a real `next dev` server on port 3100 with its own
 * PGlite data directory, so it never touches the developer's working database
 * and never competes for PGlite's single-writer lock.
 *
 * `workers: 1` is not a performance oversight: the tests share one database,
 * and PGlite allows exactly one writing process.
 *
 * Browser binary: `channel: "chrome"` drives a locally installed Chrome rather
 * than Playwright's bundled build. Set PLAYWRIGHT_CHANNEL="" to use the
 * bundled browsers where `npx playwright install` works; this default exists
 * because Playwright's CDN returns 403 ("not available in your location") in
 * some regions, which makes the bundled download impossible rather than slow.
 */
const CHANNEL = process.env.PLAYWRIGHT_CHANNEL ?? "chrome";
const PORT = Number(process.env.E2E_PORT ?? 3100);
// `localhost`, not `127.0.0.1`: Next 16 blocks cross-origin requests to dev
// resources, and the dev server binds `localhost`. Hitting it by IP made the
// browser fetch client chunks cross-origin, so interactive components never
// hydrated and the editor tests failed against a page that had rendered fine
// on the server.
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        ...(CHANNEL ? { channel: CHANNEL } : {}),
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], ...(CHANNEL ? { channel: CHANNEL } : {}) },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      PGLITE_DIR: process.env.E2E_PGLITE_DIR ?? "./.pglite-e2e",
      SITE_URL: baseURL,
    },
  },
});
