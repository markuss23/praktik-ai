import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, editorKurzu, modulVNavigaci, prihlasit } from "../pomocne";

// Generování stojí kredit AI – mapa se generuje jen, když ji modul ještě nemá; jinak se ověří její zobrazení.
test("TS-LEC-019 Myšlenková mapa modulu – generování a zobrazení (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);

  // Given: lektor má rozpracovaný kurz (TS-LEC-016 až TS-GAR-008) a je v editoru na kroku Podklady
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ_UPRAVY, /^1 Podklady/);
  await expect(page.getByText("Krok 1 z 5")).toBeVisible({ timeout: 30_000 });
  // modul 1 podle názvu z vygenerování (dřív se pořadí po úpravách měnilo; TS-LEC-022 to hlídá)
  await modulVNavigaci(page, 1).click();

  // When: přepne na záložku Myšlenková mapa (a mapu vygeneruje, pokud ještě není)
  await page.getByRole("tab", { name: "Myšlenková mapa" }).click();
  const mapa = page.getByRole("group", { name: /^Myšlenková mapa: / }).first();
  const vygenerovat = page.getByRole("button", { name: "Vygenerovat mapu" });
  await expect(mapa.or(vygenerovat).first()).toBeVisible();
  if (await vygenerovat.isVisible()) {
    await vygenerovat.click();
    await expect(page.getByRole("button", { name: "Generuji mapu…" }).or(mapa).first()).toBeVisible();
  }

  // Then: zobrazí se mapa s hlavním tématem a tlačítky Zobrazit větší a Vygenerovat znovu
  await expect(mapa).toBeVisible({ timeout: 3 * 60_000 });
  await expect(page.getByRole("button", { name: "Vygenerovat znovu" })).toBeVisible();

  // When: klikne na Zobrazit větší
  await page.getByRole("button", { name: "Zobrazit větší" }).click();

  // Then: mapa se otevře v dialogu
  const dialog = page.getByRole("dialog", { name: "Myšlenková mapa" });
  await expect(dialog.getByRole("group", { name: /^Myšlenková mapa: / })).toBeVisible();

  // When: dialog zavře
  await dialog.getByRole("button", { name: "Zavřít" }).click();

  // Then: dialog zmizí
  await expect(dialog).toBeHidden();
});
