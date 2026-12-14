import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Vyhledávání je na úvodní stránce (/).
test("TS-USR-010 Vyhledávání – okrajové vstupy (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a je v nabídce kurzů
  await prihlasit(page, "USER");
  let dialogy = 0;
  page.on("dialog", (d) => {
    dialogy++;
    void d.dismiss();
  });
  await page.goto("/");
  const hledat = page.getByPlaceholder("Najděte kurz!");
  const karty = page.locator('a[href^="/courses/"]');
  const prazdno = page.getByText("Žádné kurzy neodpovídají vašemu hledání");
  await expect(karty.first()).toBeVisible();

  // When: zadá postupně mezery, <script>, % a 300 znaků
  for (const dotaz of ["   ", "<script>alert(1)</script>", "%", "a".repeat(300)]) {
    await hledat.fill(dotaz);

    // Then: stránka zůstane funkční – výsledek je prázdný, nebo odpovídá shodě; žádná chyba serveru
    await expect(karty.first().or(prazdno)).toBeVisible();
    await expect(page.getByText(/^(Chyba serveru|Backend není dostupný)$/)).toHaveCount(0);
    await expect(hledat).toHaveValue(dotaz);

    // And: pole jen s mezerami by se mělo chovat jako prázdné – zatím jen zaznamenat (ověřit, zda je to záměr)
    if (dotaz.trim() === "" && (await prazdno.isVisible())) {
      test.info().annotations.push({ type: "k ověření", description: "Hledání jen z mezer zobrazí 0 kurzů" });
    }
  }

  // And: neotevřel se žádný dialog (vložený kód se nevykonal)
  expect(dialogy).toBe(0);

  // Úklid: vymazat vyhledávání
  await hledat.fill("");
});
