import { test, expect } from "@playwright/test";

test("TS-NAV-009 Chráněné stránky bez přihlášení (Návštěvník)", async ({ page }) => {
  // Given: nepřihlášený návštěvník

  // When: otevře Moje kurzy
  await page.goto("/moje-kurzy");

  // Then: stránka vyzve k přihlášení a nezobrazí žádné kurzy
  await expect(page.getByRole("heading", { name: "Nejprve se přihlaste" })).toBeVisible();

  // When: otevře Moje tikety
  await page.goto("/moje-tikety");

  // Then: aplikace přesměruje na přihlašovací stránku
  await expect(page.locator("#kc-form-login")).toBeVisible();

  // When: otevře Profil
  await page.goto("/profil");

  // Then: aplikace přesměruje na přihlašovací stránku
  await expect(page.locator("#kc-form-login")).toBeVisible();

  // When: otevře administraci
  await page.goto("/admin");

  // Then: zobrazí se chyba 403 a nabídka přihlášení
  await expect(page.getByRole("heading", { name: "Nemáte oprávnění" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Přihlásit se" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Přidat kurz" })).toHaveCount(0);
});
