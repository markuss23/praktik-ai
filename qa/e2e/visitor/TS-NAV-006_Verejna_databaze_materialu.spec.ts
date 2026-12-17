import { test, expect } from "@playwright/test";
import { snimek } from "../snimek";

test("TS-NAV-006 Veřejná databáze materiálů (Návštěvník) @prirucka", async ({ page }) => {
  // Given: nepřihlášený návštěvník
  await page.goto("/");

  // When: v menu zvolí Veřejná databáze
  await page.getByRole("banner").getByRole("link", { name: "Veřejná databáze" }).click();

  // Then: zobrazí se kategorie, vyhledávání, filtry a řazení
  await expect(page).toHaveURL(/\/verejna-databaze/);
  await expect(page.getByRole("heading", { name: "Procházejte kategorie" })).toBeVisible();
  const main = page.getByRole("main");
  const zalozkaDatabaze = main.getByRole("link", { name: "Veřejná databáze" });
  const zalozkaSbirky = main.getByRole("link", { name: "Veřejné sbírky" });
  const kategorie = page.getByRole("button", { name: "Český jazyk a literatura" });
  const hledat = page.getByRole("searchbox", { name: "Hledat" });
  const seradit = page.getByRole("combobox", { name: "Seřadit" });
  for (const prvek of [zalozkaDatabaze, zalozkaSbirky, kategorie, hledat, seradit]) await expect(prvek).toBeVisible();

  // And: záložka Moje sbírka je jen pro přihlášené
  await expect(main.getByRole("link", { name: "Moje sbírka" })).toHaveCount(0);
  await snimek(page, "navstevnik/03-verejna-databaze.png", {
    region: [zalozkaDatabaze, hledat, seradit],
    annotate: [zalozkaDatabaze, zalozkaSbirky, kategorie, hledat, seradit],
  });

  // When: vybere kategorii a hledá
  await kategorie.click();
  await hledat.fill("zzz-neexistujici-material-e2e");

  // Then: stránka zůstane funkční a ukáže výsledky (nebo prázdný stav) bez chyby
  await expect(page.getByRole("heading", { name: /^Materiály/ })).toBeVisible();

  // When: přepne na Veřejné sbírky
  await zalozkaSbirky.click();

  // Then: otevře se záložka sbírek
  await expect(page).toHaveURL(/tab=collections/);
});
