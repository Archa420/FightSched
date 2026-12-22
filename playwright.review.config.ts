import { defineConfig, devices } from "@playwright/test";

/**
 * Design-review screenshots: `STEP=04 pnpm review` writes
 * docs/design-review/step-04/{before,after}/<page>-<width>.png.
 * "before" is the approved sketch (home, docs/design-v2) or prototype; "after" is the app. Both run with the clock pinned.
 */
const port = Number(process.env.PORT ?? 3100);
export const DEMO_NOW = "2026-12-03T12:00:00+02:00";

export default defineConfig({
  testDir: "tests/visual",
  workers: 1,
  use: {
    baseURL: `http://localhost:${port}`,
    timezoneId: "Europe/Riga",
    locale: "lv-LV",
  },
  projects: [
    { name: "1366", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
    {
      name: "390",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: `pnpm start -p ${port}`,
    port,
    reuseExistingServer: false,
    env: { DEMO_NOW },
  },
});
