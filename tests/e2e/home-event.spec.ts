import { expect, test, type Page } from "@playwright/test";
import fixtures from "@/tests/fixtures/prototype.json";
import { DEMO_NOW } from "@/playwright.config";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(DEMO_NOW));
});

const hrefs = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => els.map((a) => a.getAttribute("href")));

test.describe("home", () => {
  test("shows the prototype's lists in order", async ({ page }) => {
    await page.goto("/");
    // hero = the next main event, matchup links to its main bout
    await expect(page.locator(".hero-m a")).toHaveAttribute(
      "href",
      `/sacensibas/${fixtures.home.hero}/0`,
    );
    expect(await hrefs(page, ".car-track .ev-a")).toEqual(
      fixtures.home.upcoming.map((id) => `/sacensibas/${id}`),
    );
    expect(await hrefs(page, ".rcs .rc")).toEqual(
      fixtures.home.latestResults.map((k) => `/sacensibas/${k.replace(/-(\d+)$/, "/$1")}`),
    );
    expect(await hrefs(page, ".topf-row")).toEqual(
      fixtures.home.topFighters.map((f) => `/cikstoni/${f.id}`),
    );
    await expect(page.locator(".topf-row .num:not(.rank)")).toHaveText(
      fixtures.home.topFighters.map((f) => f.rec),
    );
    expect(await hrefs(page, ".board .tbl-row")).toEqual(
      fixtures.home.topClubs.map((c) => `/komandas/${c.id}`),
    );
  });

  test("live strip links to the live event", async ({ page }) => {
    await page.goto("/");
    const strip = page.locator(".live-strip");
    await expect(strip).toContainText("Tiešraide");
    await expect(strip).toContainText("2. raunds");
    await strip.click();
    await expect(page).toHaveURL("/sacensibas/rk26");
  });

  test("countdown ticks without moving anything", async ({ page }) => {
    await page.clock.install({ time: new Date(DEMO_NOW) });
    await page.goto("/");
    const box = page.locator(".band .count");
    const secs = box.locator(".cu b").nth(3);
    const before = await box.boundingBox();
    const t0 = await secs.textContent();
    await page.clock.runFor(1500);
    await expect(secs).not.toHaveText(t0!);
    expect(await box.boundingBox()).toEqual(before);
    await expect(box.locator(".cu small").first()).toHaveText(/^dien(a|as)$/);
  });

  test("save survives a reload, in the prototype's storage shape", async ({ page }) => {
    await page.goto("/");
    const save = page.locator(".hero-cta .fav");
    await expect(save).toHaveText("Saglabāt");
    await save.click();
    await expect(save).toHaveText("Saglabāts");
    await expect(save).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem("cinu-fav")))!)).toEqual({
      f: [],
      e: ["bfn14"],
    });
    await page.reload();
    await expect(page.locator(".hero-cta .fav")).toHaveText("Saglabāts");
    // the same event's star on other pages agrees
    await page.goto("/sacensibas/bfn14");
    await expect(page.locator(".ehead .fav")).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("event page", () => {
  test("fight night lists every bout and opens the popup", async ({ page }) => {
    await page.goto("/sacensibas/bfn14");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Baltic Fight Night 14");
    await expect(page.locator(".card-sec .aside")).toHaveText("4 cīņas");
    await expect(page.locator(".brow")).toHaveCount(4);
    await expect(page.locator(".ehead .count")).toBeVisible();
  });

  test("popup closes with ×, Esc and the backdrop, and returns focus", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/sacensibas/bfn13");
    const row = page.locator(".brow").first();
    const dlg = page.getByRole("dialog");

    await row.click();
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole("heading", { level: 2 })).toHaveText(/Ozols vs Liepiņš/i);
    await expect(dlg.locator(".score tbody tr")).toHaveCount(3);
    await expect(dlg.getByRole("button", { name: "Aizvērt" }).first()).toBeFocused();
    await dlg.locator(".x").click();
    await expect(dlg).toBeHidden();
    await expect(row).toBeFocused();

    await row.click();
    await page.keyboard.press("Escape");
    await expect(dlg).toBeHidden();

    if (!isMobile) {
      // phones show the popup full screen, so there is no backdrop to click
      await row.click();
      await page.mouse.click(5, 5);
      await expect(dlg).toBeHidden();
    }

    await row.click();
    await dlg.getByRole("link", { name: "Skatīt cīņu" }).click();
    await expect(page).toHaveURL("/sacensibas/bfn13/0");
  });

  test("bracket pickers follow the prototype's rules", async ({ page }) => {
    await page.goto("/sacensibas/rk26");
    const pick = fixtures.brackets.find((b) => b.id === "rk26")!.pick;
    const weights = page.getByRole("group", { name: "Svara kategorija" });
    // default: the live division, marked live
    await expect(weights.locator('[aria-pressed="true"]')).toContainText("60 kg");
    await expect(page.locator(".div-sec .sec-title")).toHaveText(/Vīrieši, 60 kg/);
    expect(pick.d).toBe("E-M-60");
    await expect(page.locator(".bm.now")).toHaveCount(1);

    await page
      .getByRole("group", { name: "Dzimums" })
      .getByRole("button", { name: "Sievietes" })
      .click();
    await expect(page.locator(".div-sec .sec-title")).toHaveText(/Sievietes, 51 kg/);

    await page
      .getByRole("group", { name: "Vecuma grupa" })
      .getByRole("button", { name: "Juniori" })
      .click();
    // Juniori have women too, so the gender stays and the first weight is picked
    await expect(page.locator(".div-sec .sec-title")).toHaveText(/Juniores, 48 kg/);

    await weights.getByRole("button").first().click();
    await page.locator(".bm").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("sticky event bar appears once the header scrolls away", async ({ page }) => {
    await page.goto("/sacensibas/bfn14");
    const bar = page.locator(".evbar");
    await expect(bar).not.toHaveClass(/show/);
    await page.mouse.wheel(0, 1200);
    await expect(bar).toHaveClass(/show/);
    await expect(bar).toContainText("Baltic Fight Night 14");
  });
});
