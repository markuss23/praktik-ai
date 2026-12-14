import { test, expect, type Page } from "@playwright/test";
import { KURZ, KURZ_2, prihlasit } from "../pomocne";

// Krok 6 životního cyklu: garant zkontroluje a schválí oba kurzy běhu.
// Hlavní kurz je opravená verze po vrácení (TS-LEC-027), druhý první odeslání (TS-LEC-017).
// Schválení na pozadí spouští generování embeddingů (AI) pro vyhledávání a tutora.

async function schvalit(page: Page, nazev: string) {
  // Given: garant je přihlášen a kurz čeká na kontrolu
  await prihlasit(page, "GARANTOR");
  await page.goto("/admin/review");
  await expect(page.getByRole("heading", { name: "Obsah ke schválení" })).toBeVisible();
  const karta = page.getByRole("button", { name: new RegExp(`^Ke kontrole ${nazev} `) }).first();
  await expect(karta).toBeVisible({ timeout: 30_000 });
  return karta;
}

async function projitASchvalit(page: Page, nazev: string) {
  // Then: otevře se průvodce kontrolou na Souhrnu kurzu
  await expect(page.getByRole("heading", { name: "Souhrn kurzu", level: 2 })).toBeVisible();

  // When: klikne na Schválit dřív, než otevře všechny části
  const kroky = page.getByRole("navigation", { name: "Kontrola kurzu" });
  await kroky.getByRole("button", { name: "Rozhodnutí" }).click();
  await page.getByRole("button", { name: "Schválit kurz" }).click();
  // Then: dialog upozorní na neotevřené části; potvrzení je aktivní až po zaškrtnutí prohlášení
  const dialog = page.getByRole("dialog", { name: "Schválit kurz?" });
  await expect(dialog).toContainText("Některé části kurzu nebyly otevřeny");
  await expect(dialog.getByRole("button", { name: "Schválit kurz" })).toBeDisabled();
  await dialog.getByRole("button", { name: /Zrušit|Zpět/ }).first().click();
  await expect(dialog).toBeHidden();

  // When: postupně otevře všechny části kurzu z navigace
  const casti = kroky.getByRole("button", { name: /^Neotevřeno / });
  for (let i = 0; i < 20 && (await casti.count()) > 0; i++) {
    const cast = ((await casti.first().getAttribute("aria-label")) ?? (await casti.first().innerText())).replace(/^Neotevřeno /, "");
    await casti.first().click();
    await expect(page.getByRole("heading", { name: cast, level: 2 })).toBeVisible();
  }
  // Then: v kroku Rozhodnutí jsou prohlédnuté všechny části
  await expect(casti).toHaveCount(0);
  await kroky.getByRole("button", { name: "Rozhodnutí" }).click();
  await expect(page.getByRole("heading", { name: "Rozhodnutí", level: 2 })).toBeVisible();

  // When: klikne na Schválit kurz, zaškrtne prohlášení garanta a schválí
  await page.getByRole("button", { name: "Schválit kurz" }).click();
  const schvalitTl = dialog.getByRole("button", { name: "Schválit kurz" });
  await expect(schvalitTl).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await expect(schvalitTl).toBeEnabled();
  await schvalitTl.click();

  // Then: after the confirmation animation the list opens again and the course is in the Schváleno group
  await expect(page).toHaveURL(/\/admin\/review$/, { timeout: 30_000 });
  const schvaleno = page.getByRole("button", { name: /^Schváleno \(\d+\)$/ });
  if ((await schvaleno.getAttribute("aria-expanded")) !== "true") await schvaleno.click();
  await expect(page.getByRole("button", { name: new RegExp(`^Schváleno ${nazev} `) }).first()).toBeVisible();
}

test("TS-GAR-011 Kontrola a schválení opravené verze kurzu (Garantor)", async ({ page }) => {
  const karta = await schvalit(page, KURZ);
  // Then: karta ukazuje opravenou verzi s vyřešenými komentáři
  await expect(karta).toContainText("Opravená verze");
  await expect(karta).toContainText("Vyřešené komentáře: 1/1");
  // When: klikne na Zkontrolovat opravy
  await karta.getByRole("button", { name: "Zkontrolovat opravy" }).click();
  await projitASchvalit(page, KURZ);
});

test("TS-GAR-011 Kontrola a schválení kurzu (Garantor)", async ({ page }) => {
  const karta = await schvalit(page, KURZ_2);
  // When: klikne na Zkontrolovat
  await karta.getByRole("button", { name: "Zkontrolovat", exact: true }).click();
  await projitASchvalit(page, KURZ_2);
});
