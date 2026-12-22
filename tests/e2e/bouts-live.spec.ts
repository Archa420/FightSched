/**
 * The whole evening through the real UI and database: the federation builds a card, publishes
 * it and invites a moderator; the moderator scores on a phone; a visitor's page follows without
 * a reload. Needs a local Supabase with the demo data and `pnpm db:demo-users` (E2E_AUTH=1).
 *
 * Runs in the "db-writes" project, after the specs that compare pages with the fixtures.
 */
import { devices, expect, test, type Browser, type Locator, type Page } from "@playwright/test";

test.skip(!process.env.E2E_AUTH, "needs a local Supabase with demo users (E2E_AUTH=1)");
test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

const PASSWORD = process.env.DEMO_PASSWORD || "demo-parole";
const tag = Date.now().toString(36);
const NAME = `E2e vakars ${tag}`;
// The day the e2e server's clock is pinned to (DEMO_NOW), so the event is "today" and can be live.
const DAY = "2026-12-03";

let eventId = "";
let slug = "";

async function login(page: Page, email: string) {
  await page.goto("/pieslegties");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Pieslēgties" }).click();
  await expect(page).toHaveURL(/\/admin/);
}

async function phone(browser: Browser) {
  const ctx = await browser.newContext({
    ...devices["Pixel 7"],
    viewport: { width: 390, height: 844 },
  });
  return { ctx, page: await ctx.newPage() };
}

/** Press a score button until the page has it (a click before hydration does nothing). */
async function pick(button: Locator) {
  await expect(async () => {
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

/** A guest in a corner of the open bout form. */
async function guest(page: Page, side: "Sarkanais" | "Zilais", name: string) {
  const box = page.locator(".bout-form fieldset.corner-pick", { hasText: `${side} stūris` });
  await box.getByLabel("Viesis", { exact: true }).check();
  await box.getByLabel(/Viesa vārds/).fill(name);
}

test("the federation builds a card of three bouts, reorders it and publishes it", async ({
  page,
}) => {
  await login(page, "federacija@demo.lv");
  await page.goto("/admin/sacensibas/jauns");
  await page.locator("input[name=name]").fill(NAME);
  await page.locator("select[name=sport]").selectOption("mma");
  await page.locator("select[name=type]").selectOption("fight_night");
  await page.locator("select[name=status]").selectOption("draft");
  await page.locator("input[name=date]").fill(DAY);
  await page.locator("input[name=time]").fill("18:00");
  await page.locator("input[name=venue]").fill("E2e zāle");
  await page.locator("input[name=city]").fill("Rīga");
  await page.getByRole("button", { name: "Izveidot pasākumu" }).click();
  await expect(page).toHaveURL(/\/admin\/sacensibas\/[0-9a-f-]{36}\?zina=saglabats/);
  eventId = page.url().match(/sacensibas\/([0-9a-f-]{36})/)![1];

  // Bout 1: a public fighter (found by search) against a guest, with three new judges.
  await page.getByRole("button", { name: "Pievienot cīņu" }).click();
  const form = page.locator(".bout-form");
  await form.locator("select").first().selectOption({ label: "Vieglā" });
  const red = form.locator("fieldset.corner-pick", { hasText: "Sarkanais stūris" });
  await red.getByLabel("Cīkstonis", { exact: true }).check();
  await red.getByRole("searchbox").fill("Ozols");
  await red.getByRole("combobox", { name: /^Cīkstonis/ }).selectOption({ index: 1 });
  await guest(page, "Zilais", `Zilais Viens ${tag}`);
  for (const [i, j] of ["Viens", "Divi", "Trīs"].entries()) {
    await form.getByLabel("Jauna tiesneša vārds").fill(`E2e Tiesnesis ${j} ${tag}`);
    await form.getByRole("button", { name: "Pievienot tiesnesi" }).click();
    await expect(
      form.getByLabel(`${i + 1}. tiesnesis`).locator("option", { hasText: `${j} ${tag}` }),
    ).toHaveCount(1);
    await form
      .getByLabel(`${i + 1}. tiesnesis`)
      .selectOption({ label: `E2e Tiesnesis ${j} ${tag}` });
  }
  await form.getByRole("button", { name: "Saglabāt cīņu" }).click();
  await expect(page.locator(".adm-ok", { hasText: "Cīņa saglabāta" })).toBeVisible();

  // Bouts 2 and 3: guests.
  for (const n of ["Divi", "Trīs"]) {
    await page.getByRole("button", { name: "Pievienot cīņu" }).click();
    await guest(page, "Sarkanais", `Sarkanais ${n} ${tag}`);
    await guest(page, "Zilais", `Zilais ${n} ${tag}`);
    await page.locator(".bout-form").getByRole("button", { name: "Saglabāt cīņu" }).click();
    await expect(page.locator(".bout-form")).toHaveCount(0);
  }
  const rows = page.locator(".bout-row");
  await expect(rows).toHaveCount(3);

  // The same judges for every bout, then bout 3 moves to the top.
  await rows.first().getByRole("button", { name: "Tie paši tiesneši visām cīņām" }).click();
  await expect(rows.nth(2)).toContainText("tiesneši: 3");
  await page.getByRole("button", { name: "Pārvietot 3. cīņu augšup" }).click();
  await expect(rows.nth(1)).toContainText(`Sarkanais Trīs ${tag}`);
  await page.getByRole("button", { name: "Pārvietot 2. cīņu augšup" }).click();
  await expect(rows.nth(0)).toContainText(`Sarkanais Trīs ${tag}`);
  await expect(rows.nth(1)).toContainText("Mārtiņš Ozols");
  await expect(rows.nth(2)).toContainText(`Sarkanais Divi ${tag}`);

  // A draft is not public.
  await expect(page.getByRole("link", { name: "Publiskā lapa" })).toHaveCount(0);

  // Publish; the public page lists the bouts in the new order.
  // The previous route (the new-event form) stays in the page, hidden: use the visible form.
  const eventForm = page.locator("form:visible", { has: page.locator("input[name=venue]") });
  await eventForm.locator("select[name=status]").selectOption("published");
  await eventForm.getByRole("button", { name: "Saglabāt", exact: true }).click();
  await expect(page).toHaveURL(/zina=saglabats/);
  const link = page.getByRole("link", { name: "Publiskā lapa" }).first();
  slug = (await link.getAttribute("href"))!.split("/").pop()!;

  // The moderator, invited by email (an existing account gets the role at once).
  await page.getByLabel("Moderatora e-pasts").fill("moderators@demo.lv");
  await page.getByRole("button", { name: "Uzaicināt moderatoru" }).click();
  await expect(
    page.locator(".adm-ok", { hasText: "tagad ir šī pasākuma moderators" }),
  ).toBeVisible();

  await page.goto(`/sacensibas/${slug}`);
  // The card streams in after the static shell. Names are split into first and last name
  // elements, so compare the text without whitespace.
  await expect(page.locator("main .brow").first()).toBeVisible({ timeout: 10_000 });
  const text = ((await page.locator("main").textContent()) ?? "").replace(/\s+/g, "");
  const at = (s: string) => text.indexOf(s.replace(/\s+/g, ""));
  expect(at(`Sarkanais Trīs ${tag}`)).toBeGreaterThan(-1);
  expect(at(`Sarkanais Trīs ${tag}`)).toBeLessThan(at(`Zilais Viens ${tag}`));
  expect(at(`Zilais Viens ${tag}`)).toBeLessThan(at(`Sarkanais Divi ${tag}`));
});

test("a moderator reaches only the live pages of their own events", async ({ browser }) => {
  const { ctx, page } = await phone(browser);
  await login(page, "moderators@demo.lv");
  await expect(page).toHaveURL(/\/admin\/tiesraide/);
  await page.goto("/admin/sacensibas/00000000-0000-4000-8000-000000000000/tiesraide");
  await expect(page).toHaveURL(/\/admin\/tiesraide$/);
  await page.goto(`/admin/sacensibas/${eventId}`);
  await expect(page).not.toHaveURL(new RegExp(`/admin/sacensibas/${eventId}$`));
  await ctx.close();
});

test("the moderator scores three rounds on a phone; the public page follows without a reload", async ({
  browser,
}) => {
  const visitor = await browser.newPage();
  await visitor.goto(`/sacensibas/${slug}`);
  const { ctx, page } = await phone(browser);
  await login(page, "moderators@demo.lv");
  await page.getByRole("link", { name: NAME }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/sacensibas/${eventId}/tiesraide$`));
  const first = page.locator(".live-row").first();
  await expect(first).toContainText(`Sarkanais Trīs ${tag}`);

  await first.getByRole("button", { name: "Sākt cīņu" }).click();
  // The visitor's page shows the live bout within 3 seconds, without a reload.
  await expect(visitor.locator(".status.live").first()).toBeVisible({ timeout: 3_000 });

  for (const r of [1, 2, 3]) {
    await page
      .locator(".live-row.is-live")
      .getByRole("button", { name: `Sākt ${r}. raundu` })
      .click();
    await page.locator(".live-row.is-live").getByRole("button", { name: "Beigt raundu" }).click();
    // The round has ended on the server once the button is gone.
    await expect(
      page.locator(".live-row.is-live").getByRole("button", { name: "Beigt raundu" }),
    ).toHaveCount(0);
    await page
      .locator(".live-row.is-live")
      .getByRole("link", { name: /Vērtēt raundus|Punkti un lēmums/ })
      .click();
    // Wait for the scoring screen: all three judges' rows.
    await expect(page.locator(".judge-row")).toHaveCount(3);
    for (const row of await page.locator(".judge-row").all()) {
      await pick(row.getByRole("button", { name: /sarkanais 10, zilais 9/ }));
    }
    await page.getByRole("button", { name: `Apstiprināt ${r}. raundu` }).click();
    await expect(page.getByRole("tab", { name: `${r}. raunds • saglabāts` })).toBeVisible();
    if (r < 3) await page.getByRole("link", { name: "Atpakaļ uz tiešraidi" }).click();
  }
  // The decision is computed from the cards; the moderator only confirms it.
  await expect(page.locator(".decision-line")).toContainText(
    "Vienbalsīgs lēmums (30-27, 30-27, 30-27)",
  );
  await page.getByRole("button", { name: "Apstiprināt lēmumu" }).click();
  await expect(page.getByText("Cīņa beigusies")).toBeVisible();
  // The visitor's card row shows the winner and the method ("Lēmums", "3 raundi").
  await expect(visitor.locator(".brow").first()).toContainText(/Uzvara\s*Lēmums\s*3 raundi/, {
    timeout: 5_000,
  });

  // Bout 2: KO in round 2 — round 2 is not scored, method, round and time are shown.
  await page.getByRole("link", { name: "Atpakaļ uz tiešraidi" }).click();
  const ko = page.locator(".live-row", { hasText: "Mārtiņš Ozols" });
  await ko.getByRole("button", { name: "Sākt cīņu" }).click();
  await ko.getByRole("button", { name: "Sākt 1. raundu" }).click();
  await ko.getByRole("button", { name: "Beigt raundu" }).click();
  await ko.getByRole("button", { name: "Sākt 2. raundu" }).click();
  await ko.getByRole("button", { name: "Rezultāts" }).click();
  const sheet = ko.locator(".result-sheet");
  await sheet.getByLabel("Uzvarētājs").selectOption("blue");
  await sheet.getByLabel("Kā beidzās").selectOption("KO");
  await sheet.getByLabel("Raunds").selectOption("2");
  await sheet.getByLabel(/Laiks raundā/).fill("1:15");
  await sheet.getByRole("button", { name: "Apstiprināt rezultātu" }).click();
  await expect(ko).toContainText("KO/TKO • 2. raunds 1:15");
  await expect(visitor.getByText("1:15").first()).toBeVisible({ timeout: 5_000 });

  // Bout 3: two rounds scored offline reach the server in order once the connection is back.
  const last = page.locator(".live-row", { hasText: `Sarkanais Divi ${tag}` });
  await last.getByRole("button", { name: "Sākt cīņu" }).click();
  for (const r of [1, 2]) {
    await last.getByRole("button", { name: `Sākt ${r}. raundu` }).click();
    await last.getByRole("button", { name: "Beigt raundu" }).click();
    await expect(last.getByRole("button", { name: "Beigt raundu" })).toHaveCount(0);
  }
  await last.getByRole("link", { name: "Vērtēt raundus" }).click();
  // Go offline only once the scoring screen has loaded.
  await expect(page.locator(".judge-row")).toHaveCount(3);
  await ctx.setOffline(true);
  for (const r of [1, 2]) {
    await page.getByRole("tab", { name: new RegExp(`^${r}\\. raunds`) }).click();
    for (const row of await page.locator(".judge-row").all())
      await pick(row.getByRole("button", { name: /sarkanais 9, zilais 10/ }));
    await page.getByRole("button", { name: `Apstiprināt ${r}. raundu` }).click();
  }
  await expect(page.locator(".offline-bar")).toContainText(
    "Nav savienojuma, 2 raundi gaida nosūtīšanu",
  );
  await expect(page.getByText("saglabāts")).toHaveCount(0);
  await ctx.setOffline(false);
  await expect(page.getByRole("tab", { name: "1. raunds • saglabāts" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("tab", { name: "2. raunds • saglabāts" })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("link", { name: "Atpakaļ uz tiešraidi" }).click();
  await expect(page.locator(".live-row.is-live")).toContainText("novērtēti raundi: 2/2");

  await ctx.close();
  await visitor.close();
});
