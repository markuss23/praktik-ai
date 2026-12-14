import { test, expect } from "@playwright/test";
import { snimek } from "../snimek";

// Zpráva se neodesílá – odpověď by generovala AI.
test("TS-NAV-007 Okno Nápověda a podpora (Návštěvník) @prirucka", async ({ page }) => {
  // Given: návštěvník je na stránce aplikace (mimo administraci)
  await page.goto("/courses");
  const tlacitko = page.getByRole("button", { name: /^Nápověda a podpora/ });
  await expect(tlacitko).toBeVisible();

  // When: klikne na kulaté tlačítko nápovědy vpravo dole
  await tlacitko.click();

  // Then: otevře se okno s AI asistentem a polem pro otázku
  const okno = page.getByRole("dialog", { name: "Nápověda a podpora" });
  await expect(okno).toBeVisible();
  const pole = okno.getByRole("textbox");
  const odeslat = okno.getByRole("button", { name: "Odeslat zprávu" });

  // And: Odeslat zprávu je neaktivní, dokud není napsaná otázka
  await expect(odeslat).toBeDisabled();
  await snimek(page, "navstevnik/03-napoveda.png", { region: okno, annotate: [pole, odeslat] });
  await pole.fill("Co je Praktik AI?");
  await expect(odeslat).toBeEnabled();

  // When: okno zavře
  await okno.getByRole("button", { name: "Zavřít" }).click();

  // Then: okno se skryje
  await expect(okno).toBeHidden();
});
