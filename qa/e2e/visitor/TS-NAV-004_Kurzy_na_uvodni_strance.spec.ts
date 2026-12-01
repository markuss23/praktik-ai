import { test, expect } from "@playwright/test";
import { KURZ_STUDENT, kartaKurzu } from "../pomocne";
import { snimek } from "../snimek";

test("TS-NAV-004 Kurzy na úvodní stránce – vyhledávání, filtry a zobrazení (Návštěvník) @prirucka", async ({ page }) => {
  // Given: návštěvník je na úvodní stránce a existuje publikovaný ukázkový kurz
  await page.goto("/");
  const hledat = page.getByPlaceholder("Najděte kurz!");
  const karta = kartaKurzu(page);
  // nabídka se po načtení kurzů vykreslí znovu – posouvat až na hotovou stránku
  await expect(karta).toBeAttached();
  await hledat.scrollIntoViewIfNeeded();
  await expect(karta).toBeVisible();

  // Then: nabídka kurzů má přepínač zobrazení, vyhledávání, filtry Kategorie a Téma a tlačítko Resetovat
  const karty = page.getByRole("button", { name: "Karty" });
  const kategorie = page.getByRole("combobox", { name: "Kategorie" });
  const tema = page.getByRole("combobox", { name: "Téma" });
  const resetovat = page.getByRole("button", { name: "Resetovat" });
  for (const prvek of [karty, page.getByRole("button", { name: "Řádky" }), kategorie, tema, resetovat]) await expect(prvek).toBeVisible();
  await snimek(page, "navstevnik/01-kurzy-na-uvodu.png", {
    region: page.getByRole("heading", { name: "Kurzy", level: 2 }).locator("xpath=ancestor::*[.//input[@placeholder='Najděte kurz!']][1]"),
    annotate: [karty, hledat, kategorie, tema, resetovat],
  });

  // When: vyhledá neexistující název
  await hledat.fill("zzz-neexistujici-kurz-e2e");

  // Then: ukázkový kurz se nezobrazí
  await expect(karta).toBeHidden();

  // When: vyhledá název ukázkového kurzu
  await hledat.fill(KURZ_STUDENT);

  // Then: kurz se zobrazí
  await expect(karta).toBeVisible();

  // When: klikne na Resetovat
  await resetovat.click();

  // Then: vyhledávání se vymaže
  await expect(hledat).toHaveValue("");

  // When: přepne zobrazení na Řádky a zpět na Karty
  await page.getByRole("button", { name: "Řádky" }).click();
  await expect(karta).toBeVisible();
  await karty.click();

  // Then: kurz je stále v nabídce
  await expect(karta).toBeVisible();
});
