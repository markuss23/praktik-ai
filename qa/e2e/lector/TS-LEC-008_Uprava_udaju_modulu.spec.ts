import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, akceKurzu, pockatNaKurzy, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

// Dialog se zruší – údaje modulu se nemění.
test("TS-LEC-008 Úprava údajů modulu v přehledu (Lector) @prirucka", async ({ page }) => {
  // Given: lektor má kurz ve stavu Rozpracováno a rozbalí jeho Přehled modulů
  await prihlasit(page, "LECTOR");
  await page.goto("/admin?view=courses");
  await pockatNaKurzy(page);
  await akceKurzu(page, KURZ_UPRAVY, "Úpravy");
  await expect(page.getByRole("heading", { name: "Přehled modulů" })).toBeVisible();

  // When: u prvního modulu klikne na Upravit údaje
  await page.getByRole("button", { name: "Upravit údaje" }).first().click();

  // Then: otevře se dialog Editovat modul s vyplněným názvem, perexem a pedagogickým zařazením
  const dialog = page.getByRole("dialog", { name: "Editovat modul" });
  const nazev = dialog.getByRole("textbox", { name: "Název modulu *" });
  await expect(nazev).not.toHaveValue("");
  for (const pole of ["Neurovědní principy", "KRAUU kompetence modulu", "Bloomova taxonomie modulu"]) {
    await expect(dialog.getByRole("combobox", { name: pole })).toContainText(/Vybráno: \d+/);
  }
  const ulozit = dialog.getByRole("button", { name: "Uložit změny" });
  const zrusit = dialog.getByRole("button", { name: "Zrušit" });
  await snimek(page, "lector/01-upravit-udaje-modulu.png", { region: dialog, annotate: [nazev, ulozit, zrusit] });

  // When: klikne na Zrušit
  const puvodni = await nazev.inputValue();
  await zrusit.click();

  // Then: dialog se zavře a název modulu zůstane beze změny
  await expect(dialog).toBeHidden();
  // NÁLEZ: Zrušit v dialogu zároveň sbalí Přehled modulů (klik probublá z dialogu na řádek kurzu) – znovu rozbalit
  const prehled = page.getByRole("heading", { name: "Přehled modulů" });
  if (!(await prehled.isVisible())) await akceKurzu(page, KURZ_UPRAVY, "Úpravy");
  await expect(prehled.locator("xpath=ancestor::td[1]")).toContainText(puvodni);
});
