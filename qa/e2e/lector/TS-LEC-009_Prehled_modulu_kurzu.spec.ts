import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, akceKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";
import { snimek } from "../snimek";

test("TS-LEC-009 Přehled modulů kurzu (Lector) @prirucka", async ({ page }) => {
  // Given: lektor má kurz ve stavu Rozpracováno
  await prihlasit(page, "LECTOR");
  await page.goto("/admin?view=courses");
  await pockatNaKurzy(page);
  await page.getByRole("checkbox", { name: "Pouze moje kurzy" }).check();

  // When: v nabídce akcí kurzu zvolí Úpravy
  await akceKurzu(page, KURZ_UPRAVY, "Úpravy");

  // Then: rozbalí se Přehled modulů s tlačítkem Editovat kurz a akcemi u každého modulu
  const nadpis = page.getByRole("heading", { name: "Přehled modulů" });
  await expect(nadpis).toBeVisible();
  const editovat = page.getByRole("button", { name: "Editovat kurz" });
  const upravit = page.getByRole("button", { name: "Upravit", exact: true }).first();
  const udaje = page.getByRole("button", { name: "Upravit údaje" }).first();
  const deaktivovat = page.getByRole("button", { name: "Deaktivovat" }).first();
  for (const prvek of [editovat, upravit, udaje, deaktivovat]) await expect(prvek).toBeVisible();
  await nadpis.scrollIntoViewIfNeeded();
  await snimek(page, "lector/01-prehled-modulu.png", {
    region: nadpis.locator("xpath=ancestor::*[.//button[normalize-space()='Editovat kurz']][2]"),
    annotate: [editovat, upravit, udaje, deaktivovat],
  });

  // When: klikne na Editovat kurz
  await editovat.click();

  // Then: otevře se průvodce tvorbou kurzu
  await expect(page.getByRole("navigation", { name: "Tvorba kurzu" })).toBeVisible({ timeout: 30_000 });
});
