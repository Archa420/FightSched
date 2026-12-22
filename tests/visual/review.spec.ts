import { test, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { DEMO_NOW } from "@/playwright.review.config";

const STEP = process.env.STEP ?? "00";
const OUT = `docs/design-review/step-${STEP}`;
const PROTO = pathToFileURL(resolve("docs/prototype/cinu-kalendars.html")).href;
// Design v2: the approved home page sketch. Other pages keep the prototype's layout.
const SKETCH = pathToFileURL(resolve("docs/design-v2/skice.html")).href;

/** [file name, prototype hash, app path, optional action before the shot] */
type Shot = [string, string, string, ((p: Page) => Promise<void>)?];

const openFirstBout = async (p: Page) => {
  await p.locator("button.bout, button[data-bout]").first().click();
  await p.waitForTimeout(300);
};

const SHOTS: Shot[] = [
  ["home", "#sakums", "/"],
  ["sacensibas", "#sacensibas", "/sacensibas"],
  ["event-bfn14", "#e-bfn14", "/sacensibas/bfn14"],
  ["event-rk26", "#e-rk26", "/sacensibas/rk26"],
  ["event-kgp26", "#e-kgp26", "/sacensibas/kgp26"],
  ["popup-bfn14", "#e-bfn14", "/sacensibas/bfn14", openFirstBout],
  ["bout-bfn13-0", "#f-bfn13-0", "/sacensibas/bfn13/0"],
  ["cikstoni", "#cikstoni", "/cikstoni"],
  ["fighter-ozols", "#c-ozols", "/cikstoni/ozols"],
  ["komandas", "#komandas", "/komandas"],
  ["team-terauds-mma", "#k-terauds-mma", "/komandas/terauds-mma"],
  ["rezultati", "#rezultati", "/rezultati"],
  ["favoriti", "#favoriti", "/favoriti"],
];
const only = process.env.PAGES?.split(",");

async function settle(p: Page) {
  // Full-page shots draw fixed bars at the first viewport's bottom, over the content.
  // Put them in normal flow at the end of the page instead (screenshots only).
  await p.addStyleTag({
    content: ".tabbar{position:static!important} body{padding-bottom:0!important}",
  });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
}

for (const [name, hash, path, act] of SHOTS) {
  if (only && !only.includes(name)) continue;

  test(`before: ${name}`, async ({ page }, info) => {
    await page.route(/^https?:\/\/fonts\./, (r) => r.abort());
    await page.clock.setFixedTime(new Date(DEMO_NOW));
    await page.goto(name === "home" ? SKETCH : PROTO + hash);
    await settle(page);
    if (act) await act(page);
    await page.screenshot({
      path: `${OUT}/before/${name}-${info.project.name}.png`,
      fullPage: true,
    });
  });

  test(`after: ${name}`, async ({ page }, info) => {
    await page.clock.setFixedTime(new Date(DEMO_NOW));
    await page.goto(path);
    await settle(page);
    if (act) await act(page).catch(() => {});
    await page.screenshot({
      path: `${OUT}/after/${name}-${info.project.name}.png`,
      fullPage: true,
    });
  });
}
