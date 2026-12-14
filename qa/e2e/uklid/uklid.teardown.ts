import { test as teardown, expect } from "@playwright/test";
import { PREFIX_BEHU, akceKurzu, pockatNaKurzy, prihlasit } from "../pomocne";
import { kcAdminDostupny, kcNajitPrefix, kcPrihlasit, kcSmazat } from "../keycloak";

// Úklid po všech testech (běží i po pádu). Všechno přes UI aplikace, ne přes API.
// Maže vše s prefixem běhů „E2E “ – i pozůstatky dřívějších přerušených běhů.
// Při ladění jednotlivých kroků (E2E_BEH=<pevný> + --no-deps) lze úklid vypnout: E2E_BEZ_UKLIDU=1.
teardown.skip(!!process.env.E2E_BEZ_UKLIDU, "Úklid vypnutý (E2E_BEZ_UKLIDU)");

teardown("superadmin smaže testovací kurzy", async ({ page }) => {
  teardown.setTimeout(10 * 60_000);
  await prihlasit(page, "SUPERADMIN");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
  await pockatNaKurzy(page);
  await page.getByPlaceholder("Hledat podle názvu…").fill(PREFIX_BEHU.trim());

  const radky = page.locator("tbody tr").filter({ has: page.getByRole("cell", { name: new RegExp(`^${PREFIX_BEHU}`) }) });
  for (let i = 0; i < 50; i++) {
    // výsledek hledání: řádky, nebo prázdný stav
    await expect(radky.first().or(page.getByText("Žádné kurzy neodpovídají zvoleným filtrům.")).first()).toBeVisible({ timeout: 30_000 });
    if (!(await radky.count())) break;
    const nazev = (await radky.first().getByRole("cell").first().innerText()).trim();
    await akceKurzu(page, nazev, "Smazat");
    const dialog = page.getByRole("dialog", { name: "Potvrdit smazání" });
    await dialog.getByRole("button", { name: "Ano, smazat" }).click();
    await expect(page.getByText("Kurz byl smazán.").first()).toBeVisible();
    await expect(page.locator("tbody tr").filter({ has: page.getByRole("cell", { name: nazev, exact: true }) })).toHaveCount(0);
  }
  await expect(radky).toHaveCount(0);
});

teardown("smazání testovacích uživatelů v Keycloaku", async ({ page }) => {
  teardown.skip(!kcAdminDostupny(), "Chybí E2E_KC_ADMIN_* – registrovaní uživatelé zůstanou");
  await kcPrihlasit(page);
  for (const login of await kcNajitPrefix(page, "e2e-")) expect(await kcSmazat(page, login)).toBe(true);
});

teardown("garant smaže testovací tikety", async ({ page }) => {
  teardown.setTimeout(10 * 60_000);
  await prihlasit(page, "GARANTOR");
  for (const zalozka of [/^Nové/, /^V řešení/, /^Vyřešené/]) {
    for (let i = 0; i < 50; i++) {
      await page.goto("/admin/tikety");
      await page.getByRole("tab", { name: zalozka }).click();
      const karty = page.locator("div, li, article").filter({ hasText: PREFIX_BEHU }).filter({ has: page.getByText("Zobrazit detail") });
      await page.waitForTimeout(1500);
      if (!(await karty.count())) break;
      await karty.last().getByText("Zobrazit detail").click();
      await page.getByRole("button", { name: "Smazat tiket" }).click();
      await page.getByRole("button", { name: /^(Smazat|Ano, smazat)$/ }).click();
      await expect(page).toHaveURL(/\/admin\/tikety(\?.*)?$/, { timeout: 15_000 });
    }
    // Then: v záložce už žádný testovací tiket není
    await expect(page.locator("div, li, article").filter({ hasText: PREFIX_BEHU }).filter({ has: page.getByText("Zobrazit detail") })).toHaveCount(0);
  }
});
