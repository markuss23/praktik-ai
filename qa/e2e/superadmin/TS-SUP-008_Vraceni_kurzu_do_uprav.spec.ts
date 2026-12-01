import { test, expect } from "@playwright/test";
import { KURZ_2, akceKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";

// Krok 9 životního cyklu: superadmin chce vrátit schválený publikovaný kurz do úprav.
// Známá chyba BUG-008: potvrzovací dialog počítá s publikovaným kurzem („bude zároveň zrušeno jeho publikování“),
// ale nabídka akcí „Vrátit do úprav“ ukazuje jen u schváleného NEpublikovaného kurzu. Po opravě test projde.
test("TS-SUP-008 Vrácení schváleného publikovaného kurzu do úprav (Superadmin)", async ({ page }) => {
  test.fail();
  // Given: druhý kurz běhu je schválený a publikovaný (TS-GAR-009)
  await prihlasit(page, "SUPERADMIN");
  await page.goto("/admin");
  await pockatNaKurzy(page);
  await expect(radekKurzu(page, KURZ_2, "Schváleno").filter({ hasText: "ANO" })).toBeVisible();

  // When: otevře nabídku akcí
  const menu = await akceKurzu(page, KURZ_2);

  // Then: nabídka obsahuje Vrátit do úprav
  await expect(menu.getByRole("menuitem", { name: "Vrátit do úprav" })).toBeVisible({ timeout: 5000 });
  await menu.getByRole("menuitem", { name: "Vrátit do úprav" }).click();

  // When: potvrdí dialog, který upozorní na zrušení publikování
  const dialog = page.getByRole("dialog").filter({ hasText: /zrušeno jeho publikování/ });
  await dialog.getByRole("button", { name: "Vrátit do úprav" }).click();

  // Then: kurz je Rozpracováno a v katalogu už není
  await expect(page.getByText("Kurz byl vrácen do úprav.").first()).toBeVisible();
  await expect(radekKurzu(page, KURZ_2, "Rozpracováno")).toBeVisible();
});
