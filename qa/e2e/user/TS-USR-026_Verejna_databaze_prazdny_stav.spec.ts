import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

test("TS-USR-026 Veřejná databáze – kategorie a prázdný stav (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a databáze neobsahuje žádné materiály
  await prihlasit(page, "USER");

  // When: otevře Veřejnou databázi
  await page.getByRole("banner").getByRole("link", { name: "Veřejná databáze" }).click();
  await expect(page).toHaveURL(/\/verejna-databaze/);

  // Then: zobrazí se 17 kategorií, „Materiály (0)“ a prázdný stav
  const kategorie = page.getByRole("heading", { name: "Procházejte kategorie" }).locator("xpath=ancestor::section[1]").locator("button[aria-pressed]");
  await expect(kategorie).toHaveCount(17);
  await expect(page.getByRole("heading", { name: /^Materiály\s*\(0\)$/ })).toBeVisible();
  await expect(page.getByText("Pro zvolený filtr nebyly nalezeny žádné materiály")).toBeVisible();

  // And: filtry (Úroveň vzdělání, Obtížnost, EQF úroveň) se dají otevřít
  for (const nazev of ["Úroveň vzdělání", "Obtížnost", "EQF úroveň"]) {
    await page.getByRole("combobox", { name: nazev }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toBeHidden();
  }

  // When: přepne záložky Veřejné sbírky a Moje sbírka
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Veřejné sbírky" }).click();
  await expect(page).toHaveURL(/tab=collections/);
  await main.getByRole("link", { name: "Moje sbírka" }).click();
  await expect(page).toHaveURL(/tab=mine/);

  // And: zpět na Veřejnou databázi
  await main.getByRole("link", { name: "Veřejná databáze" }).click();
  await expect(page.getByRole("heading", { name: "Procházejte kategorie" })).toBeVisible();
});
