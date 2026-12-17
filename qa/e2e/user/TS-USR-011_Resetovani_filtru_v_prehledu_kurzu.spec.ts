import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Filtry jsou na úvodní stránce (/).
test("TS-USR-011 Resetování filtrů v přehledu kurzů (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a je v nabídce kurzů
  await prihlasit(page, "USER");
  await page.goto("/");
  const hledat = page.getByPlaceholder("Najděte kurz!");
  const kategorie = page.getByRole("combobox", { name: "Kategorie" });
  const tema = page.getByRole("combobox", { name: "Téma" });
  const karty = page.locator('a[href^="/courses/"]');
  await expect(karty.first()).toBeVisible();
  const vse = await karty.count();

  // And: zadal hledaný text a zvolil Kategorii i Téma
  await hledat.fill("zzz-neexistujici-kurz-e2e");
  for (const [filtr, prazdny] of [[kategorie, "Kategorie"], [tema, "Téma"]] as const) {
    await filtr.click();
    await page.getByRole("option").filter({ hasNotText: new RegExp(`^${prazdny}$`) }).first().click();
    await expect(filtr).not.toHaveText(new RegExp(`^${prazdny}\\W*$`));
  }

  // When: klikne na Resetovat
  await page.getByRole("button", { name: "Resetovat" }).click();

  // Then: vyhledávání i filtry jsou prázdné a zobrazí se všechny kurzy
  await expect(hledat).toHaveValue("");
  // text spouštěče obsahuje i šipku „▼“
  await expect(kategorie).toHaveText(/^Kategorie\W*$/);
  await expect(tema).toHaveText(/^Téma\W*$/);
  await expect(karty).toHaveCount(vse);
});
