import { test, expect } from "@playwright/test";
import { snimek } from "../snimek";

test("TS-NAV-003 Novinky na platformě (Návštěvník) @prirucka", async ({ page }) => {
  // Given: návštěvník je na úvodní stránce
  await page.goto("/");

  // When: klikne na Novinky
  await page.getByRole("button", { name: "Novinky" }).click();

  // Then: otevře se okno s novinkami po verzích
  const okno = page.getByRole("dialog");
  await expect(okno).toBeVisible();
  await expect(okno.getByRole("heading", { name: /^v\d+\.\d+/ }).first()).toBeVisible();
  await snimek(page, "navstevnik/01-novinky.png", { region: okno });

  // When: klikne na Zavřít
  await okno.getByRole("button", { name: "Zavřít" }).first().click();

  // Then: okno se zavře
  await expect(okno).toBeHidden();

  // When: okno znovu otevře a klikne na Celý přehled novinek
  await page.getByRole("button", { name: "Novinky" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Celý přehled novinek" }).or(page.getByRole("dialog").getByRole("button", { name: "Celý přehled novinek" })).click();

  // Then: otevře se stránka Novinky
  await expect(page).toHaveURL(/\/changelog/);
  await expect(page.getByRole("heading", { name: "Novinky", level: 1 })).toBeVisible();
});
