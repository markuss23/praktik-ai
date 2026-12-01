import { test, expect } from "@playwright/test";
import { APP, odhlasitTlacitko, prihlasit } from "../pomocne";

test("TS-USR-006 Zachování přihlášení po obnovení stránky (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a je na úvodní stránce
  await prihlasit(page, "USER");
  await page.goto("/");
  const profil = page.getByRole("banner").locator('a[href="/profil"]');

  // When: obnoví stránku
  await page.reload();

  // Then: zůstane přihlášen na stejné stránce bez přesměrování na Keycloak
  await expect(page).toHaveURL(APP);
  await expect(page.locator("#kc-form-login")).toHaveCount(0);
  await expect(profil).toBeVisible();
  await expect(odhlasitTlacitko(page)).toBeVisible();

  // When: přejde na Moje kurzy a znovu obnoví stránku
  await page.goto("/moje-kurzy");
  await page.reload();

  // Then: je stále přihlášen na stránce Moje kurzy
  await expect(page).toHaveURL(/\/moje-kurzy/);
  await expect(page.getByRole("heading", { name: "Moje kurzy", level: 1 })).toBeVisible();
  await expect(profil).toBeVisible();
  await expect(odhlasitTlacitko(page)).toBeVisible();

  // Úklid: odhlásit
  await odhlasitTlacitko(page).click();
});
