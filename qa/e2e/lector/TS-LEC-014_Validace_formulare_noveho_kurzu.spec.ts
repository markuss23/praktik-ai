import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Generování AI se nespouští: validace délky proběhne dřív, než se kurz vytvoří.
test("TS-LEC-014 Validace formuláře nového kurzu (Lector)", async ({ page }) => {
  // Given: lektor je ve formuláři nového kurzu
  await prihlasit(page, "LECTOR");
  await page.goto("/admin?view=course-ai-create");
  const nazev = page.getByPlaceholder("Výběr zrn kávy");
  const popis = page.getByPlaceholder(/V této kapitole se studenti/);
  const pokracovat = page.getByRole("button", { name: "Pokračovat" });

  // When: název má méně než 3 znaky
  await nazev.fill("ab");
  await popis.fill("Testovací popis");

  // Then: tlačítko Pokračovat je neaktivní
  await expect(pokracovat).toBeDisabled();

  // When: název je platný, ale délka kurzu mimo rozsah 15–300 minut
  await nazev.fill("E2E test kurz");
  await page.locator('input[type="number"][min="15"]').fill("5");
  await pokracovat.click();

  // Then: zobrazí se chyba a zůstává ve formuláři
  await expect(page.getByText("Délka kurzu musí být mezi 15 a 300 minutami.")).toBeVisible();
  await expect(page).toHaveURL(/view=course-ai-create/);
});
