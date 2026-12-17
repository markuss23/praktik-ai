import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Doporučení ze scénáře (zatím se neověřuje): hláška má odlišit „neexistuje“ od „bez oprávnění“ – stránka 404.
test("TS-USR-015 Neexistující kurz a modul (User)", async ({ page }) => {
  // Given: uživatel je přihlášen
  await prihlasit(page, "USER");
  const zpet = page.getByRole("link", { name: /^← Zpět na (přehled|kurzy)$/ });

  // When: otevře neexistující kurz
  await page.goto("/courses/99999");

  // Then: zobrazí se srozumitelná hláška s odkazem zpět
  await expect(page.getByText(/^(Nepodařilo se načíst data kurzu\.|Kurz nebyl nalezen\.)$/)).toBeVisible({ timeout: 30_000 });
  await expect(zpet).toBeVisible();

  // When: otevře neexistující modul a modul s neplatným ID
  for (const id of ["99999", "abc"]) {
    await page.goto(`/modules/${id}`);

    // Then: zobrazí se hláška s odkazem zpět, ne prázdná stránka
    await expect(page.getByText("Nepodařilo se načíst data modulu.").first()).toBeVisible({ timeout: 30_000 });
    await expect(zpet).toBeVisible();
  }
});
