/**
 * Every page renders from docs/demo/demo-data.json: all sections, then every event, bout, fighter
 * and club id in the file. Fails on a console error, a page error, a response ≥ 400, the
 * not-found page, or an empty list where data is expected. Then every home link is clicked.
 */
import { expect, test, type Page } from "@playwright/test";
import { DEMO_NOW } from "@/playwright.config";
import data from "@/docs/demo/demo-data.json";

type Fx = {
  fightersList: Record<string, string[]>;
  events: Record<string, string[]>;
  teamSort: Record<string, Record<string, string[]>>;
};
const FX = data.fixtures as unknown as Fx;
const NAMES = Object.fromEntries(data.fighters.map((f) => [f.id, f.name]));
const EVENTS = Object.fromEntries(data.events.map((e) => [e.id, e.name]));

/** Collects errors for the whole test; the caller asserts it stays empty. */
function watch(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()} @ ${page.url()}`);
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message} @ ${page.url()}`));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

async function visit(page: Page, url: string) {
  const res = await page.goto(url);
  expect(res?.status(), url).toBeLessThan(400);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByText("Lapa nav atrasta")).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(DEMO_NOW));
});

test("section pages show data", async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(() =>
    localStorage.setItem("cinu-fav", JSON.stringify({ f: ["sprogis"], e: ["bfn14"] })),
  );
  for (const url of ["/", "/sacensibas", "/cikstoni", "/komandas", "/rezultati", "/favoriti"]) {
    await visit(page, url);
    await expect(page.locator("main .empty"), url).toHaveCount(0);
  }
  await expect(page.locator(".ev-name", { hasText: "Baltic Fight Night 14" })).toBeVisible();
  await expect(page.locator(".tbl-row", { hasText: NAMES.sprogis })).toBeVisible();
  expect(errors).toEqual([]);
});

test("every event and bout opens", async ({ page }) => {
  test.slow();
  const errors = watch(page);
  for (const e of data.events) {
    await visit(page, `/sacensibas/${e.id}`);
    await expect(page.locator("h1.ehead-t")).toHaveText(e.name, { ignoreCase: true });
    await expect(
      page.locator(e.type === "tournament" ? ".bracket" : ".brow").first(),
    ).toBeVisible();
    for (const b of e.bouts) {
      await visit(page, `/sacensibas/${e.id}/${b.index}`);
      await expect(page.locator(".bhead .badge")).toHaveText(e.name);
      await expect(page.locator(".score, .facts.three").first()).toBeVisible();
    }
  }
  expect(errors).toEqual([]);
});

test("every fighter and club opens", async ({ page }) => {
  const errors = watch(page);
  for (const f of data.fighters) {
    await visit(page, `/cikstoni/${f.id}`);
    await expect(page.locator("h1.ehead-t")).toHaveText(f.name, { ignoreCase: true });
    await expect(page.locator(".statband")).toBeVisible();
    await expect(page.locator(".hlist .hrow").first()).toBeVisible();
  }
  for (const c of data.clubs) {
    await visit(page, `/komandas/${c.id}`);
    await expect(page.locator("h1.ehead-t")).toHaveText(c.name, { ignoreCase: true });
    const members = data.fighters.filter((f) => f.club === c.id).length;
    await expect(page.locator(".ftbl .tbl-row")).toHaveCount(members);
  }
  expect(errors).toEqual([]);
});

test("unknown ids and paths show the not-found page inside the shell", async ({ page }) => {
  for (const url of [
    "/xyz",
    "/cikstoni/nobody",
    "/komandas/nobody",
    "/sacensibas/bfn14/99",
    "/sacensibas/bfn14/1e0",
  ]) {
    await page.goto(url);
    await expect(page.getByText("Lapa nav atrasta"), url).toBeVisible();
    await expect(page.locator(".footer")).toBeVisible();
  }
});

test("every link on home opens a page with data", async ({ page }) => {
  test.slow();
  const errors = watch(page);
  await page.goto("/");
  const hrefs = await page
    .locator("main a[href^='/']")
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  expect(hrefs.length).toBeGreaterThan(20);
  for (const href of hrefs) {
    await page.goto("/");
    await page.locator(`main a[href='${href}']:visible`).first().click();
    await expect(page).toHaveURL(href);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByText("Lapa nav atrasta"), href).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test("top fighter #1 opens their profile", async ({ page, isMobile }) => {
  test.skip(isMobile, "the board is the same on phones");
  await page.goto("/");
  await page.locator(".topf-row").first().click();
  await expect(page).toHaveURL("/cikstoni/sprogis");
  await expect(page.locator("h1.ehead-t")).toHaveText(NAMES.sprogis, { ignoreCase: true });
  await expect(page.locator(".statband")).toContainText("8");
});

/* ---------- filters keep the prototype's results ---------- */

const chip = (page: Page, name: string) =>
  page.getByRole("group", { name: "Sporta veids" }).getByRole("button", { name, exact: true });

const ids = (page: Page, sel: string, attr = "href") =>
  page
    .locator(sel)
    .evaluateAll((as, a) => as.map((x) => x.getAttribute(a)!.split("/").pop()!), attr);

test("Sacensības: tabs and sport chips", async ({ page }) => {
  await page.goto("/sacensibas");
  for (const when of ["upcoming", "past"] as const) {
    await page
      .getByRole("button", { name: when === "upcoming" ? "Gaidāmās" : "Notikušās" })
      .click();
    for (const [s, label] of [
      ["all", "Visi sporta veidi"],
      ["mma", "MMA"],
      ["boks", "Bokss"],
      ["kik", "Kikbokss"],
    ]) {
      await chip(page, label).click();
      expect(await ids(page, ".ev-a")).toEqual(FX.events[`${when}:${s}`]);
    }
  }
});

test("Cīkstoņi: sport, weight and search", async ({ page }) => {
  await page.goto("/cikstoni");
  for (const [s, label] of [
    ["mma", "MMA"],
    ["boks", "Bokss"],
    ["kik", "Kikbokss"],
    ["all", "Visi sporta veidi"],
  ]) {
    await chip(page, label).click();
    expect(await ids(page, ".ftbl .tbl-row")).toEqual(FX.fightersList[s]);
  }
  await page.getByRole("searchbox", { name: "Meklēt cīkstoni" }).fill("rīgas");
  const club = data.fighters.filter((f) => f.club === "rigas-cinu-centrs").map((f) => f.id);
  expect((await ids(page, ".ftbl .tbl-row")).sort()).toEqual(club.sort());
  await page.getByRole("searchbox", { name: "Meklēt cīkstoni" }).fill("zzz");
  await expect(page.getByText("Nekas netika atrasts")).toBeVisible();
  await page.getByRole("searchbox", { name: "Meklēt cīkstoni" }).fill("");
  await page.getByLabel("Svara kategorija").selectOption({ label: "75 kg" });
  expect((await ids(page, ".ftbl .tbl-row")).sort()).toEqual(["lacis", "mets"]);
});

test("Komandas: sort tabs and sport chips match the prototype's orders", async ({ page }) => {
  await page.goto("/komandas");
  const labels = { wr: "Uzvaru %", wins: "Uzvaras", ko: "KO %", size: "Cīkstoņi" } as const;
  const sports = { all: "Visi sporta veidi", mma: "MMA", boks: "Bokss", kik: "Kikbokss" } as const;
  for (const [s, bySort] of Object.entries(FX.teamSort))
    for (const [k, want] of Object.entries(bySort)) {
      await chip(page, sports[s as keyof typeof sports]).click();
      await page
        .getByRole("group", { name: "Kārtot" })
        .getByRole("button", { name: labels[k as keyof typeof labels], exact: true })
        .click();
      expect(await ids(page, ".ttbl .tbl-row"), `${s}:${k}`).toEqual(want);
    }
});

test("Rezultāti: sport chips and the results count", async ({ page }) => {
  await page.goto("/rezultati");
  const counts = (data.fixtures as unknown as { resultsCount: Record<string, number> })
    .resultsCount;
  for (const [s, label] of [
    ["mma", "MMA"],
    ["boks", "Bokss"],
    ["kik", "Kikbokss"],
    ["all", "Visi sporta veidi"],
  ]) {
    await chip(page, label).click();
    await expect(page.locator(".rc")).toHaveCount(counts[s]);
  }
  await expect(page.locator(".rgroup h2").first()).toHaveText(EVENTS.rk26, { ignoreCase: true });
});

test("Favorīti: a fighter saved on the profile survives a reload", async ({ page }) => {
  await page.goto("/favoriti");
  await expect(page.getByText("Vēl nav saglabātu cīkstoņu")).toBeVisible();
  await page.goto("/cikstoni/kask");
  await page.getByRole("button", { name: "Saglabāt" }).click();
  await page.goto("/favoriti");
  await page.reload();
  await expect(page.locator(".ftbl .tbl-row")).toHaveText(new RegExp(NAMES.kask, "i"));
  expect(await page.evaluate(() => localStorage.getItem("cinu-fav"))).toBe('{"f":["kask"],"e":[]}');
});
