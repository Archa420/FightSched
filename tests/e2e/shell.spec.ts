import { expect, test } from "@playwright/test";
import { DEMO_NOW } from "@/playwright.config";

const SECTIONS = [
  ["/sacensibas", "Sacensības"],
  ["/cikstoni", "Cīkstoņi"],
  ["/komandas", "Komandas"],
  ["/rezultati", "Rezultāti"],
] as const;

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(DEMO_NOW));
});

test("every section opens and marks its nav item as current", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "lv");
  const nav = isMobile ? page.locator(".tabbar") : page.locator(".topbar");
  await expect(nav).toBeVisible();

  for (const [href, label] of SECTIONS) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(href);
    await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
    await expect(nav.getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
  }
});

test("the wordmark is the home link", async ({ page, isMobile }) => {
  await page.goto("/sacensibas");
  const bar = isMobile ? page.locator(".mtop") : page.locator(".topbar");
  await bar.getByRole("link", { name: "Cīņu kalendārs" }).click();
  await expect(page).toHaveURL("/");
  await expect(bar.getByRole("link", { name: "Cīņu kalendārs" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("uses the white tokens and Chakra Petch everywhere", async ({ page }) => {
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(255, 255, 255)");
  for (const el of [body, page.locator(".wordmark").first(), page.locator("h1").first()]) {
    const family = await el.evaluate((x) => getComputedStyle(x).fontFamily);
    expect(family).toMatch(/Chakra[ _]Petch/);
    expect(family).not.toMatch(/Barlow/);
  }
  // Latvian letters come from the same face, not from a fallback.
  expect(
    await page.evaluate(() => document.fonts.check('16px "Chakra Petch"', "āčēģīķļņšūž")),
  ).toBe(true);
});

test("the header is ink; there is no promo bar", async ({ page, isMobile }) => {
  await page.goto("/");
  const bar = isMobile ? page.locator(".mtop") : page.locator(".topbar");
  await expect(bar).toHaveCSS("background-color", "rgb(17, 17, 20)");
  await expect(bar.getByRole("link", { name: "Pieslēgties" })).toBeVisible();
  await expect(page.locator(".promo")).toHaveCount(0);
  if (isMobile) {
    await expect(page.locator(".tabbar")).toHaveCSS("background-color", "rgb(17, 17, 20)");
    await expect(page.locator(".tabbar [aria-current=page]")).toHaveCSS(
      "background-color",
      "rgb(245, 197, 24)",
    );
  }
});

test("unknown routes show the not-found line", async ({ page }) => {
  for (const url of ["/xyz", "/sacensibas/nope"]) {
    await page.goto(url);
    await expect(page.getByText("Lapa nav atrasta.")).toBeVisible();
  }
});

test("old prototype hash links land on their pages", async ({ page }) => {
  await page.goto("/#e-bfn14");
  await expect(page).toHaveURL("/sacensibas/bfn14");
});

test("no horizontal scroll at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/", "/sacensibas/bfn14", "/sacensibas/rk26", "/sacensibas/kgp26"]) {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w, url).toBeLessThanOrEqual(360);
  }
});
