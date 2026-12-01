import { test, expect } from "@playwright/test";
import { KURZ, akceKurzu, pockatNaKurzy, prihlasit } from "../pomocne";

// Krok 9 životního cyklu (před archivací lektorem): garant nesmí archivovat cizí publikovaný kurz
// (backend povolí jen vlastníka nebo superadmina) – nabídka by mu akci neměla nabízet.
test("TS-GAR-013 Garant nemůže archivovat cizí publikovaný kurz (Garantor)", async ({ page }) => {
  // Známá chyba BUG-007 (qa/bugs/nalezene-chyby.md). Po opravě test „neočekávaně projde“ – pak řádek smazat.
  test.fail();
  // Given: hlavní kurz běhu je publikovaný a vlastní ho lektor
  await prihlasit(page, "GARANTOR");
  await page.goto("/admin");
  await pockatNaKurzy(page);

  // When: garant otevře nabídku akcí cizího publikovaného kurzu
  const menu = await akceKurzu(page, KURZ);

  // Then: akce Archivovat se mu nenabízí (BUG-007: nabídka ji ukazuje a backend vrátí 403)
  await expect(menu.getByRole("menuitem", { name: "Archivovat" })).toHaveCount(0);
  await page.keyboard.press("Escape");
});
