import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, akceKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";
import { snimek } from "../snimek";

// Dialog se zruší – kurz se neodešle (odeslání ověřuje TS-LEC-017).
test("TS-LEC-012 Dialog Odeslat ke schválení (Lector) @prirucka", async ({ page }) => {
  // Given: lektor má kurz ve stavu Rozpracováno
  await prihlasit(page, "LECTOR");
  await page.goto("/admin?view=courses");
  await pockatNaKurzy(page);
  await expect(radekKurzu(page, KURZ_UPRAVY, "Rozpracováno")).toBeVisible();

  // When: v nabídce akcí kurzu zvolí Odeslat ke schválení
  await akceKurzu(page, KURZ_UPRAVY, "Odeslat ke schválení");

  // Then: otevře se potvrzovací dialog s upozorněním, že kurz nepůjde upravovat
  const dialog = page.getByRole("dialog", { name: "Odeslat ke schválení" });
  await expect(dialog).toContainText("nebudete ho moci upravovat");
  const odeslat = dialog.getByRole("button", { name: "Odeslat", exact: true });
  await expect(odeslat).toBeVisible();
  await snimek(page, "lector/03-odeslat-ke-schvaleni.png", { region: dialog, annotate: [odeslat] });

  // When: klikne na Zrušit
  await dialog.getByRole("button", { name: "Zrušit" }).click();

  // Then: dialog se zavře a kurz zůstane ve stavu Rozpracováno
  await expect(dialog).toBeHidden();
  await expect(radekKurzu(page, KURZ_UPRAVY, "Rozpracováno")).toBeVisible();
});
