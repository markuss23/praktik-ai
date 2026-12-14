import { test, expect } from "@playwright/test";
import { KURZ_STUDENT, kartaKurzu, prihlasit } from "../pomocne";

test("TS-USR-012 Detail kurzu a zápis do kurzu (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a ukázkový kurz je publikovaný
  await prihlasit(page, "USER");
  await page.goto("/courses");
  const karta = kartaKurzu(page, KURZ_STUDENT);
  await expect(page.locator('a[href^="/courses/"]').first().or(page.getByText("Žádné kurzy nejsou k dispozici."))).toBeVisible();
  test.skip(!(await karta.isVisible()), `Kurz „${KURZ_STUDENT}“ není publikovaný – chybí testovací data`);

  // When: otevře detail kurzu
  await karta.click();

  // Then: zobrazí se detail kurzu bez chyby
  await expect(page).toHaveURL(/\/courses\/\d+/);
  await expect(page.getByText("Kurz nebyl nalezen.")).toHaveCount(0);
  await expect(page.getByText("Nepodařilo se načíst data kurzu.")).toHaveCount(0);

  // And: kurz běhu je nový – student zapsán není; moduly jsou zamčené s výzvou k zápisu
  const zapsat = page.getByRole("button", { name: "Zapsat se do kurzu" });
  await expect(zapsat).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Zapište se").first()).toBeVisible();

  // When: klikne na Zapsat se do kurzu
  await zapsat.click();

  // Then: zobrazí se Zapsáno!, tlačítko zmizí a modul 1 je aktuálně studovaný
  await expect(page.getByText("Zapsáno!")).toBeVisible();
  await expect(page.getByText("Nepodařilo se zapsat do kurzu.")).toHaveCount(0);
  await expect(zapsat).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText("Aktuálně studujete").first()).toBeVisible();

  // And: po novém načtení zůstane zapsán
  await page.reload();
  await expect(page.getByText("Aktuálně studujete").first()).toBeVisible({ timeout: 30_000 });
  await expect(zapsat).toHaveCount(0);
});
