import { test, expect } from "@playwright/test";

// Patička a stránka 404 pro návštěvníka.
test("TS-NAV-011 Neexistující stránka – 404 s odkazy zpět (Návštěvník)", async ({ page }) => {
  // When: otevře neexistující adresu
  await page.goto("/tato-stranka-neexistuje-e2e");
  // Then: zobrazí se stránka 404 s rysem a odkazy Zpět na úvod a Prohlédnout kurzy
  await expect(page.getByText("Rys hledal všude, ale tuhle stránku nenašel")).toBeVisible();
  await page.getByRole("link", { name: "Prohlédnout kurzy" }).click();
  // Then: odkaz vede na přehled kurzů
  await expect(page).toHaveURL(/\/courses$/);
  await page.goto("/tato-stranka-neexistuje-e2e");
  await page.getByRole("link", { name: "Zpět na úvod" }).click();
  await expect(page).toHaveURL(/\/$/);
});
