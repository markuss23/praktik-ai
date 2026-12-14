import { test, expect } from "@playwright/test";
import { otevritKurz, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

test("TS-USR-013 Detail zapsaného kurzu se stavem modulů (User) @prirucka", async ({ page }) => {
  // Given: student se právě zapsal do kurzu běhu (TS-USR-012), nic ještě nesplnil
  await prihlasit(page, "USER");

  // When: otevře detail kurzu
  await otevritKurz(page);

  // Then: tlačítko pro zápis se nezobrazuje
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Zapsat se do kurzu" })).toHaveCount(0);

  // And: modul 1 je aktuálně studovaný, modul 2 zamčený („Splňte modul 1“), závěrečný test zamčený
  const moduly = page.getByRole("listitem").locator('a[href^="/modules/"]');
  // zamčený modul není odkaz – odkaz má jen modul 1
  await expect(moduly).toHaveCount(1);
  const aktualne = page.getByText("Aktuálně studujete").first();
  const zamceny = page.getByText("Splňte modul 1").first();
  await expect(aktualne).toBeVisible();
  await expect(zamceny).toBeVisible();
  await expect(page.getByText("Dokončeno")).toHaveCount(0);
  await expect(page.getByText("Odemkne se po dokončení všech modulů.").first()).toBeVisible();
  await snimek(page, "user/02-detail-kurzu-moduly.png", { annotate: [aktualne, zamceny] });

  // When: otevře aktuálně studovaný modul
  await page.getByRole("link").filter({ hasText: "Aktuálně studujete" }).first().click();

  // Then: otevře se modul s příručkou
  await expect(page).toHaveURL(/\/modules\/\d+/);
  await expect(page.getByRole("button", { name: /^Příručka/ })).toBeVisible({ timeout: 30_000 });
});
