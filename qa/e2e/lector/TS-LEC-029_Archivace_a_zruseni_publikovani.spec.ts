import { test, expect, type Page } from "@playwright/test";
import { KURZ, akceKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";

// Krok 9 životního cyklu: lektor spravuje vlastní publikovaný kurz (student ho už dokončil).
// Archivace → kurz zmizí z katalogu; Zrušit publikování / Publikovat u archivovaného kurzu.

async function vKatalogu(page: Page, nazev: string, ocekavano: boolean) {
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
  const karta = page.getByRole("heading", { name: nazev, level: 3 });
  if (ocekavano) await expect(karta).toBeVisible({ timeout: 30_000 });
  else await expect(karta).toHaveCount(0, { timeout: 30_000 });
}

async function prehled(page: Page) {
  await page.goto("/admin");
  await pockatNaKurzy(page);
}


test("TS-LEC-029 Publikovaný kurz – akce a zákaz smazání (Lector)", async ({ page }) => {
  // Given: lektor má vlastní schválený a publikovaný kurz
  await prihlasit(page, "LECTOR");
  await prehled(page);
  await expect(radekKurzu(page, KURZ, "Schváleno").filter({ hasText: "ANO" })).toBeVisible();

  // When: otevře nabídku akcí kurzu
  const menu = await akceKurzu(page, KURZ);

  // Then: publikovaný kurz má jen Náhled a Archivovat – Úpravy ani Smazat nejsou
  await expect(menu.getByRole("menuitem")).toHaveText(["Náhled", "Archivovat"]);
  await page.keyboard.press("Escape");

  // And: editace je zamčená s vysvětlením u rozbaleného řádku
  await radekKurzu(page, KURZ, "Schváleno").getByRole("cell").first().click();
  await expect(page.getByText(/schválený/i).first()).toBeVisible();
});

test("TS-LEC-029 Archivace publikovaného kurzu (Lector)", async ({ page }) => {
  await prihlasit(page, "LECTOR");
  await prehled(page);

  // When: zvolí Archivovat a dialog nejdřív zruší
  await akceKurzu(page, KURZ, "Archivovat");
  const dialog = page.getByRole("dialog", { name: "Archivovat kurz" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Zrušit" }).click();
  // Then: kurz zůstane schválený a publikovaný
  await expect(dialog).toBeHidden();
  await expect(radekKurzu(page, KURZ, "Schváleno").filter({ hasText: "ANO" })).toBeVisible();

  // When: zvolí Archivovat a potvrdí
  await akceKurzu(page, KURZ, "Archivovat");
  await dialog.getByRole("button", { name: "Archivovat", exact: true }).click();

  // Then: zobrazí se potvrzení a kurz má stav Archivováno
  await expect(page.getByText("Kurz byl archivován.").first()).toBeVisible();
  await expect(radekKurzu(page, KURZ, "Archivováno")).toBeVisible();
});

test("TS-LEC-029 Archivovaný kurz už studenti v katalogu nevidí (Lector)", async ({ page }) => {
  // Given: lektor kurz archivoval – dialog sliboval „Přestane být dostupný studentům.“
  // Then: návštěvník ho v katalogu nenajde
  await vKatalogu(page, KURZ, false);
});

test("TS-LEC-029 Zrušení a obnovení publikování archivovaného kurzu (Lector)", async ({ page }) => {
  await prihlasit(page, "LECTOR");
  await prehled(page);

  // When: u archivovaného kurzu zvolí Zrušit publikování
  await akceKurzu(page, KURZ, "Zrušit publikování");
  const zrusit = page.getByRole("dialog").filter({ hasText: /publikování/i });
  if (await zrusit.isVisible().catch(() => false)) await zrusit.getByRole("button", { name: /^(Zrušit publikování|Potvrdit|Ano)/ }).click();

  // Then: kurz není publikovaný a v katalogu ho studenti nevidí
  await expect(radekKurzu(page, KURZ, "Archivováno").filter({ hasNotText: "ANO" })).toBeVisible({ timeout: 30_000 });
  await vKatalogu(page, KURZ, false);

  // When: kurz znovu publikuje
  await prehled(page);
  await akceKurzu(page, KURZ, "Publikovat");
  const dialog = page.getByRole("dialog", { name: "Publikovat kurz" });
  await dialog.getByRole("button", { name: "Publikovat", exact: true }).click();

  // Then: kurz je publikovaný a v katalogu zase je
  await expect(radekKurzu(page, KURZ, "Archivováno").filter({ hasText: "ANO" })).toBeVisible({ timeout: 30_000 });
  await vKatalogu(page, KURZ, true);
});
