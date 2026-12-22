import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3100);
/** Server and browser clocks are pinned to the same instant the unit tests use. */
export const DEMO_NOW = "2026-12-03T12:00:00+02:00";

export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${port}`,
    timezoneId: "Europe/Riga",
    locale: "lv-LV",
  },
  projects: [
    {
      name: "desktop",
      testIgnore: /bouts-live/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } },
    },
    {
      name: "phone",
      testIgnore: /bouts-live/,
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
    // Writes public data (a new event, results): runs after the specs that compare with fixtures.
    {
      name: "db-writes",
      testMatch: /bouts-live/,
      dependencies: ["desktop", "phone"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: `pnpm start -p ${port}`, port, reuseExistingServer: false, env: { DEMO_NOW } },
});
