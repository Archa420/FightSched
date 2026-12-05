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

test("uses the light tokens and both Barlow faces", async ({ page }) => {
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(243, 243, 243)");
  expect(await body.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(
    /Barlow Semi Condensed/,
  );
  const h = page.locator(".wordmark").first();
  expect(await h.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Barlow Condensed/);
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

test.describe("promo bar", () => {
  test("hides for the session with ×, and never shows on its own event", async ({ page }) => {
    await page.goto("/");
    const promo = page.locator(".promo");
    await expect(promo).toContainText("Baltic Fight Night 14");
    await expect(promo.getByRole("link", { name: "Cīņu kartīte" })).toHaveAttribute(
      "href",
      "/sacensibas/bfn14",
    );
    // nothing hides behind it: the page reserves its height
    const pad = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.body).paddingBottom),
    );
    expect(pad).toBeGreaterThanOrEqual((await promo.boundingBox())!.height);

    await page.goto("/sacensibas/bfn14");
    await expect(promo).toHaveCount(0);

    await page.goto("/");
    await promo.getByRole("button", { name: "Aizvērt" }).click();
    await expect(promo).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".wordmark:visible").first()).toBeVisible();
    await expect(promo).toHaveCount(0);
  });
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
