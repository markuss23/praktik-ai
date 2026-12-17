import { test, expect } from "@playwright/test";
import { KURZ_STUDENT, kartaKurzu, prihlasit } from "../pomocne";

// Pole „Najděte kurz!“ je v nabídce kurzů na úvodní stránce (/), stránka /courses vyhledávání nemá.
// Vše nad ukázkovým kurzem „Ukázkový kurz – Základy AI“.
test("TS-USR-009 Vyhledávání kurzu podle názvu a popisu (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a v nabídce je ukázkový kurz
  await prihlasit(page, "USER");
  await page.goto("/");
  const hledat = page.getByPlaceholder("Najděte kurz!");
  const karty = page.locator('a[href^="/courses/"]');
  const kurz = kartaKurzu(page, KURZ_STUDENT);
  await expect(karty.first()).toBeVisible();

  // When: zadá „Základy“ a poté „ZÁKLADY“
  // Then: ukázkový kurz se najde podle názvu bez ohledu na velikost písmen
  for (const dotaz of ["Základy", "ZÁKLADY"]) {
    await hledat.fill(dotaz);
    await expect(kurz).toBeVisible();
  }

  // When: zadá slova, která jsou jen v popisu kurzu („budoucí učitele“)
  await hledat.fill("budoucí učitele");

  // Then: ukázkový kurz se najde podle shody v popisu
  await expect(kurz).toBeVisible();

  // When: zadá „zzzxxx“
  await hledat.fill("zzzxxx");

  // Then: zobrazí se prázdný stav
  await expect(page.getByText("Žádné kurzy neodpovídají vašemu hledání")).toBeVisible();
  await expect(karty).toHaveCount(0);

  // Úklid: vymazat vyhledávání
  await hledat.fill("");
});
