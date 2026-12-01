import { test, expect } from "@playwright/test";
import { kartaKurzu, prihlasit } from "../pomocne";

test("TS-USR-008 Přehled publikovaných kurzů (User)", async ({ page }) => {
  // Známá chyba: katalog /courses (CoursesContent.tsx) nenačítá zápisy – každá karta ukazuje „Nezapsán“ a 0/N modulů.
  // Po opravě test „neočekávaně projde“ – pak řádek test.fail() smazat.
  test.fail();
  // Given: uživatel je přihlášen a je zapsán v ukázkovém kurzu
  await prihlasit(page, "USER");

  // When: otevře přehled kurzů
  await page.goto("/courses");

  // Then: zobrazí se nadpis a buď karty kurzů, nebo prázdný stav
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
  await expect(page.getByText("Načítání kurzů...")).toHaveCount(0);
  const karty = page.locator('a[href^="/courses/"]');
  const prazdno = page.getByText("Žádné kurzy nejsou k dispozici.");
  await expect(karty.first().or(prazdno)).toBeVisible();
  test.skip(!(await karty.first().isVisible()), "Žádný publikovaný kurz – chybí testovací data");

  // And: karta zapsaného kurzu ukazuje průběh a „Pokračovat“
  const zapsany = kartaKurzu(page);
  await expect(zapsany).toContainText(/\d+%|Dokončeno/);
  await expect(zapsany).toContainText("Pokračovat");

  // And: karta nezapsaného kurzu ukazuje „Nezapsán“ a „Zobrazit kurz“
  const nezapsany = karty.filter({ hasText: "Nezapsán" }).first();
  if (await nezapsany.isVisible()) await expect(nezapsany).toContainText("Zobrazit kurz");
});
