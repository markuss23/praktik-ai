import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

test("TS-GAR-010 Seznam kurzů ke schválení (Garantor)", async ({ page }) => {
  // Given: garant je přihlášen v administraci
  await prihlasit(page, "GARANTOR");
  await page.goto("/admin");

  // When: v menu zvolí Ke schválení
  await page.getByRole("link", { name: /Ke schválení/ }).click();

  // Then: otevře se seznam kurzů ke schválení bez chyby 403
  await expect(page).toHaveURL(/\/admin\/review/);
  await expect(page.getByText("Nemáte oprávnění")).toHaveCount(0);
});
