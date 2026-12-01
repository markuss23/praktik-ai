import { test, expect } from "@playwright/test";
import { KURZ, akceKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";

test("TS-LEC-018 Publikování schváleného kurzu (Lector)", async ({ page }) => {
  // Given: lektor má vlastní schválený a dosud nepublikovaný kurz (schválí TS-GAR-011)
  await prihlasit(page, "LECTOR");
  await page.goto("/admin");
  await pockatNaKurzy(page);
  const radek = radekKurzu(page, KURZ, "Schváleno").filter({ hasNotText: "ANO" });
  test.skip(!(await radek.isVisible()), `Kurz „${KURZ}“ ve stavu Schváleno neexistuje – spusťte TS-GAR-011`);

  // When: v akcích kurzu zvolí Publikovat
  await akceKurzu(page, KURZ, "Publikovat");

  // Then: zobrazí se potvrzovací dialog Publikovat kurz
  const dialog = page.getByRole("dialog", { name: "Publikovat kurz" });
  await expect(dialog).toBeVisible();

  // When: potvrdí Publikovat
  await dialog.getByRole("button", { name: "Publikovat", exact: true }).click();

  // Then: ve sloupci Publikováno je ANO
  await expect(dialog).toBeHidden();
  await expect(radekKurzu(page, KURZ, "Schváleno").filter({ hasText: "ANO" })).toBeVisible();

  // And: kurz je v katalogu kurzů pro studenty
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: KURZ, level: 3 })).toBeVisible();
});
