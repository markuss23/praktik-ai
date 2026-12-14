import { test, expect } from "@playwright/test";
import { snimek } from "../snimek";

test("TS-NAV-002 Hlavička a úvodní stránka (Návštěvník) @prirucka", async ({ page }) => {
  // Given: nepřihlášený návštěvník je na stránce aplikace
  await page.goto("/courses");
  const hlavicka = page.getByRole("banner");
  const logo = hlavicka.getByRole("link", { name: "PRAKTIK-AI — úvodní stránka" });
  const menu = hlavicka.getByRole("navigation", { name: "Hlavní navigace" });
  const prihlasit = hlavicka.getByRole("button", { name: "Přihlásit se" });

  // Then: hlavička obsahuje logo, menu Home, Veřejná databáze, Odměny, Tutor a tlačítko Přihlásit se
  await expect(prihlasit).toBeVisible();
  for (const polozka of ["Home", "Veřejná databáze", "Odměny", "Tutor"]) {
    await expect(menu.getByRole("link", { name: polozka, exact: true })).toBeVisible();
  }
  // And: položky pro přihlášené (Moje kurzy, Admin) v menu nejsou
  await expect(menu.getByRole("link", { name: "Moje kurzy" })).toHaveCount(0);
  await expect(menu.getByRole("link", { name: "Admin" })).toHaveCount(0);
  await snimek(page, "navstevnik/00-uvod-hlavicka-vychozi.png", { region: hlavicka, annotate: [logo, menu, prihlasit] });

  // When: klikne na logo
  await logo.click();

  // Then: otevře se úvodní stránka s tlačítky Prozkoumat kurzy, Novinky a kontaktním e-mailem
  await expect(page.getByRole("heading", { level: 1, name: /Připravujeme/ })).toBeVisible();
  const prozkoumat = page.getByRole("link", { name: "Prozkoumat kurzy" });
  const novinky = page.getByRole("button", { name: "Novinky" });
  const email = page.getByRole("link", { name: "praktikai@ujep.cz" });
  await expect(email).toHaveAttribute("href", "mailto:praktikai@ujep.cz");
  await snimek(page, "navstevnik/01-uvodni-stranka.png", { annotate: [prozkoumat, novinky, email] });

  // When: klikne na Prozkoumat kurzy
  await prozkoumat.click();

  // Then: otevře se Přehled kurzů
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
});
