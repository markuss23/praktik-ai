import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";
import { snimek } from "../snimek";

test("TS-USR-007 Hlavička přihlášeného uživatele (User) @prirucka", async ({ page }) => {
  // Given: uživatel je přihlášen
  await prihlasit(page, "USER");
  await page.goto("/courses");
  const hlavicka = page.getByRole("banner");

  // Then: v menu přibyla položka Moje kurzy, vpravo je odkaz na profil a tlačítko Odhlásit se
  const mojeKurzy = hlavicka.getByRole("link", { name: "Moje kurzy" });
  const tutor = hlavicka.getByRole("link", { name: "Tutor" });
  const profil = hlavicka.locator('a[href="/profil"]');
  const odhlasit = hlavicka.getByRole("button", { name: "Odhlásit se" });
  for (const prvek of [mojeKurzy, tutor, profil, odhlasit]) await expect(prvek).toBeVisible();

  // And: student nemá položku Admin ani tlačítko Přihlásit se
  await expect(hlavicka.getByRole("link", { name: "Admin" })).toHaveCount(0);
  await expect(hlavicka.getByRole("button", { name: "Přihlásit se" })).toHaveCount(0);
  await snimek(page, "user/01-hlavicka-prihlaseny.png", { region: hlavicka, annotate: [mojeKurzy, tutor, profil, odhlasit] });

  // When: klikne na Moje kurzy
  await mojeKurzy.click();

  // Then: otevře se stránka Moje kurzy
  await expect(page).toHaveURL(/\/moje-kurzy/);
  await expect(page.getByRole("heading", { name: "Moje kurzy", level: 1 })).toBeVisible();

  // When: klikne na své jméno
  await profil.click();

  // Then: otevře se profil
  await expect(page).toHaveURL(/\/profil/);
});
