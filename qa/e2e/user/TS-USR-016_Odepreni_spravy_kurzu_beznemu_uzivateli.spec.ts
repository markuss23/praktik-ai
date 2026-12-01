import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

test("TS-USR-016 Odepření správy kurzů běžnému uživateli (User)", async ({ page }) => {
  // Given: přihlášen běžný uživatel
  await prihlasit(page, "USER");

  // Then: v menu nevidí odkaz do administrace
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);

  // When: přejde přímo na správu kurzů
  await page.goto("/admin");

  // Then: zobrazí se chyba 403 a seznam kurzů ne
  await expect(page.getByRole("heading", { name: "Nemáte oprávnění" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Přidat kurz" })).toHaveCount(0);
});
