import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, editorKurzu, prihlasit } from "../pomocne";

// Generování stojí kredit AI – obrázek se generuje jen, když kurz ještě má výchozí obrázek.
test("TS-LEC-021 Náhledový obrázek kurzu – generování AI (Lector)", async ({ page }) => {
  test.skip(true, "AI náhledové obrázky jsou ve frontendu dočasně vypnuté (commit 1ea89d0) – po zapnutí smazat");
  test.setTimeout(6 * 60_000);

  // Given: lektor má rozpracovaný kurz a je v editoru na kroku Souhrn
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ_UPRAVY, /^5 Souhrn/);
  await expect(page.getByText("Krok 5 z 5")).toBeVisible({ timeout: 30_000 });
  const odebrat = page.getByRole("button", { name: "Odebrat", exact: true });
  const vygenerovat = page.getByRole("button", { name: "Vygenerovat AI" });
  await expect(vygenerovat).toBeVisible();

  // When: kurz má výchozí obrázek – klikne na Vygenerovat AI
  if (!(await odebrat.isVisible())) {
    await expect(page.getByText("Výchozí obrázek")).toBeVisible();
    await vygenerovat.click();

    // Then: během generování je tlačítko neaktivní a po dokončení se zobrazí potvrzení
    await expect(page.getByRole("button", { name: "Generuji…" })).toBeDisabled();
    await expect(page.getByText("Náhledový obrázek je vygenerovaný.")).toBeVisible({ timeout: 5 * 60_000 });
  }

  // Then: kurz má vlastní náhledový obrázek (lze ho odebrat) a zůstane i po obnovení stránky
  await expect(odebrat).toBeVisible();
  await expect(page.getByText("Výchozí obrázek")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Krok 5 z 5")).toBeVisible({ timeout: 30_000 });
  await expect(odebrat).toBeVisible();
});
