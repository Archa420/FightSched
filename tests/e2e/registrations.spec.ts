/**
 * Coach → federation, through the real UI and database. Needs a local Supabase with the demo data
 * and `pnpm db:demo-users` (CI sets E2E_AUTH=1 after doing both).
 *
 * Only the decline path is driven here, so the public pages the other specs compare with the
 * fixtures do not change. Accepting (public fighter, filled corner) is covered by
 * supabase/tests/004_coach_registrations.sql.
 */
import { expect, test, type Page } from "@playwright/test";

test.skip(!process.env.E2E_AUTH, "needs a local Supabase with demo users (E2E_AUTH=1)");
test.skip(({ isMobile }) => isMobile, "one run (desktop) is enough: it writes data");
test.describe.configure({ mode: "serial" });

/** Same rule as scripts/admin-lib.mjs: the default only works against a local database. */
const PASSWORD = process.env.DEMO_PASSWORD || "demo-parole";
const last = `Testiņš${Date.now().toString(36)}`;
const name = `E2e ${last}`;

async function login(page: Page, email: string) {
  await page.goto("/pieslegties");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Pieslēgties" }).click();
  await expect(page).toHaveURL(/\/admin/);
}

async function logout(page: Page) {
  await page.getByRole("button", { name: "Iziet" }).click();
  await expect(page).toHaveURL(/\/pieslegties/);
}

test("a coach waiting for approval sees only the waiting page", async ({ page }) => {
  await login(page, "jauns@demo.lv");
  await expect(page).toHaveURL(/\/admin\/gaida/);
  await expect(page.getByText("gaida, kad federācija")).toBeVisible();
});

test("the panel needs a login", async ({ page }) => {
  await page.goto("/admin/cikstoni");
  await expect(page).toHaveURL(/\/pieslegties/);
});

test("coach adds a fighter, registers with a warning; the federation declines with a reason", async ({
  page,
}) => {
  // Coach: add a fighter. Age is shown from the birth date as it is typed.
  await login(page, "treneris@demo.lv");
  await expect(page).toHaveURL(/\/admin\/cikstoni/);
  await page.getByRole("link", { name: "Pievienot cīkstoni" }).click();
  await page.locator("input[name=first_name]").fill("E2e");
  await page.locator("input[name=last_name]").fill(last);
  await page.locator("input[name=club]").fill("Daugavpils Kikbokss");
  await page.locator("input[name=birth_date]").fill("2000-01-01");
  await expect(page.getByText(/Vecums: \d+ g\./)).toBeVisible();
  await page.locator("select[name=sport]").selectOption("kik");
  await page.locator("input[name=weight_kg]").fill("80");
  await page.getByLabel("71 kg").check();
  await page.getByRole("button", { name: "Pievienot cīkstoni" }).click();
  await page.waitForURL(/\/admin\/cikstoni$/, { timeout: 15_000 }).catch(async () => {
    const err = await page.locator(".adm-err").allTextContents();
    throw new Error(`Fighter not saved: ${err.join(" ") || "(no message)"}`);
  });
  const row = page.locator(".adm-row", { hasText: name });
  await expect(row).toContainText("nav publisks");

  // Register for Daugavas kauss: the database warns that 80 kg is over the 71 kg limit.
  await row.getByRole("link", { name: "Pieteikt" }).click();
  const option = page.locator("select[name=event] option", { hasText: "Daugavas kauss" });
  await page.locator("select[name=event]").selectOption((await option.getAttribute("value"))!);
  await page.getByLabel("71 kg").check();
  await expect(page.locator(".adm-warn")).toContainText("Svars 80 kg pārsniedz limitu 71 kg");
  await page.getByRole("button", { name: "Pieteikt" }).click();
  await expect(page).toHaveURL(/\/admin\/pieteikumi\?zina=pieteikts/);
  const reg = page.locator(".adm-row", { hasText: name }).filter({ hasText: "Daugavas kauss" });
  await expect(reg).toContainText("Gaida");
  await logout(page);

  // Federation: the registration waits, with the warning; decline it with a reason.
  await login(page, "federacija@demo.lv");
  await expect(page).toHaveURL(/\/admin$/);
  const pending = page.locator(".adm-row", { hasText: name }).filter({ hasText: "Daugavas kauss" });
  await expect(pending).toContainText("Svars 80 kg pārsniedz limitu 71 kg");
  await expect(pending).toContainText("Daugavas kauss");
  await pending.getByRole("button", { name: "Noraidīt" }).click();
  await pending.locator("input[name=reason]").fill("Svars neatbilst kategorijai");
  await pending.getByRole("button", { name: "Noraidīt" }).click();
  // Decided: the list refreshes and the registration no longer waits.
  await expect(pending).toHaveCount(0);
  await logout(page);

  // Coach: sees the decision and the reason.
  await login(page, "treneris@demo.lv");
  await page.goto("/admin/pieteikumi");
  const done = page.locator(".adm-row", { hasText: name }).filter({ hasText: "Daugavas kauss" });
  await expect(done).toContainText("Noraidīts");
  await expect(done).toContainText("Svars neatbilst kategorijai");
});
