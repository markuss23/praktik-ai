import { test, expect } from "@playwright/test";
import { KURZ_2, prihlasit } from "../pomocne";

// Krok 7 životního cyklu: garant publikuje schválený kurz jiného lektora (druhý kurz běhu).
// Kurz zůstane publikovaný – student do něj není zapsán (TS-USR-014, TS-GAR-012); smaže ho úklid.
test("TS-GAR-009 Publikování schváleného kurzu garantem (Garantor)", async ({ page }) => {
  // Given: garant je přihlášen a v Ke schválení je schválený, dosud nepublikovaný kurz
  await prihlasit(page, "GARANTOR");
  await page.goto("/admin/review");
  const schvaleno = page.getByRole("button", { name: /^Schváleno \(\d+(, nepublikováno \d+)?\)$/ });
  await expect(schvaleno).toBeVisible({ timeout: 30_000 });
  if ((await schvaleno.getAttribute("aria-expanded")) !== "true") await schvaleno.click();
  const karta = page.getByRole("button", { name: new RegExp(`^Schváleno Nepublikováno ${KURZ_2} `) }).first();
  await expect(karta).toBeVisible();

  // When: u kurzu klikne na Publikovat
  await karta.getByRole("button", { name: "Publikovat", exact: true }).click();

  // Then: zobrazí se potvrzovací dialog s názvem kurzu
  const dialog = page.getByRole("dialog", { name: "Publikovat kurz" });
  await expect(dialog).toContainText(KURZ_2);

  // When: dialog nejdřív zruší
  await dialog.getByRole("button", { name: "Zrušit" }).click();
  // Then: kurz zůstane nepublikovaný
  await expect(dialog).toBeHidden();
  await expect(karta).toBeVisible();

  // When: znovu klikne na Publikovat a potvrdí
  await karta.getByRole("button", { name: "Publikovat", exact: true }).click();
  await dialog.getByRole("button", { name: "Publikovat", exact: true }).click();

  // Then: zobrazí se potvrzení a kurz je mezi publikovanými
  await expect(page.getByText("Kurz publikován")).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: new RegExp(`^Schváleno Publikováno ${KURZ_2} `) }).first()).toBeVisible();

  // And: kurz je v katalogu kurzů
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: KURZ_2, level: 3 })).toBeVisible({ timeout: 30_000 });
});
