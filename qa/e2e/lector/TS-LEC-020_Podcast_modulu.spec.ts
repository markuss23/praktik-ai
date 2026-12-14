import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, editorKurzu, modulVNavigaci, prihlasit } from "../pomocne";

// Generování stojí kredit AI (text + dva hlasy) – podcast se generuje jen, když ho modul ještě nemá.
test("TS-LEC-020 Podcast modulu – generování a přehrání (Lector)", async ({ page }) => {
  test.setTimeout(10 * 60_000);

  // Given: lektor má rozpracovaný kurz a je v editoru na kroku Podklady
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ_UPRAVY, /^1 Podklady/);
  await expect(page.getByText("Krok 1 z 5")).toBeVisible({ timeout: 30_000 });
  // modul 1 podle názvu z vygenerování (dřív se pořadí po úpravách měnilo; TS-LEC-022 to hlídá)
  await modulVNavigaci(page, 1).click();

  // When: přepne na záložku Podcast (a podcast vygeneruje, pokud ještě není)
  await page.getByRole("tab", { name: "Podcast" }).click();
  const prehrat = page.getByRole("button", { name: "Přehrát podcast" });
  const vygenerovat = page.getByRole("button", { name: "Vygenerovat podcast" });
  await expect(prehrat.or(vygenerovat).first()).toBeVisible();
  if (await vygenerovat.isVisible()) await vygenerovat.click();

  // Then: po vygenerování se zobrazí přehrávač s posuvníkem, stažením a přepisem rozhovoru
  await expect(prehrat).toBeVisible({ timeout: 8 * 60_000 });
  await expect(page.getByRole("group", { name: "Pozice v podcastu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stáhnout podcast" })).toBeVisible();
  await expect(page.getByText("Přepis", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Vygenerovat znovu" })).toBeVisible();

  // When: spustí přehrávání
  await prehrat.click();

  // Then: tlačítko se změní na Pozastavit
  const pozastavit = page.getByRole("button", { name: "Pozastavit podcast" });
  await expect(pozastavit).toBeVisible();

  // When: přehrávání pozastaví
  await pozastavit.click();

  // Then: tlačítko je zase Přehrát
  await expect(prehrat).toBeVisible();
});
