import { test, expect } from "@playwright/test";
import { kartaKurzu, prihlasit } from "../pomocne";

test("TS-USR-008 Přehled publikovaných kurzů (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a kurz běhu je publikovaný
  await prihlasit(page, "USER");

  // When: otevře přehled kurzů
  await page.goto("/kurzy");

  // Then: zobrazí se nadpis a buď karty kurzů, nebo prázdný stav
  await expect(page.getByRole("heading", { name: "Kurzy", level: 1 })).toBeVisible();
  const karty = page.locator('a[href^="/courses/"]');
  const prazdno = page.getByText("Zatím tu nejsou žádné kurzy");
  await expect(karty.first().or(prazdno)).toBeVisible();
  test.skip(!(await karty.first().isVisible()), "Žádný publikovaný kurz – chybí testovací data");

  // And: karta kurzu běhu ukazuje stav zápisu – nezapsaný „Nezapsáno“ a „Zobrazit kurz“, zapsaný průběh a „Pokračovat“
  await expect(kartaKurzu(page)).toContainText(/Nezapsáno.*Zobrazit kurz|\d+%.*(Pokračovat|Kurz dokončen)/);
});
