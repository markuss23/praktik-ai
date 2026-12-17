import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Scénář nebyl ověřen v běžící aplikaci. Veřejná databáze nemá výběr „Kategorie“ a „Téma“ jako přehled kurzů:
// kategorie = tlačítka v „Procházejte kategorie“, téma = filtr „Tematický blok“. Resetovat je vidět jen s aktivním filtrem.
test("TS-USR-027 Filtrování veřejné databáze podle kategorie a tématu (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a v hlavním menu otevře Veřejnou databázi
  await prihlasit(page, "USER");
  await page.getByRole("banner").getByRole("link", { name: "Veřejná databáze" }).click();
  const nadpis = page.getByRole("heading", { name: /^Materiály/ });
  await expect(nadpis).not.toContainText("…");
  const pocet = async () => Number((await nadpis.innerText()).match(/\((\d+)\)/)?.[1]);
  const vse = await pocet();

  // When: vybere kategorii a téma
  const kategorie = page.getByRole("heading", { name: "Procházejte kategorie" }).locator("xpath=ancestor::section[1]").locator("button[aria-pressed]").first();
  await kategorie.click();
  await expect(kategorie).toHaveAttribute("aria-pressed", "true");
  const tema = page.getByRole("combobox", { name: "Tematický blok" });
  await tema.click();
  await page.getByRole("option").filter({ hasNotText: /^Tematický blok$/ }).first().click();
  // text spouštěče obsahuje i šipku „▼“
  await expect(tema).not.toHaveText(/^Tematický blok\W*$/);

  // Then: seznam se zúží jen na odpovídající položky
  await expect(nadpis).not.toContainText("…");
  expect(await pocet()).toBeLessThanOrEqual(vse);

  // When: klikne na Resetovat
  await page.getByRole("button", { name: "Resetovat" }).click();

  // Then: filtry jsou prázdné a seznam opět zobrazuje veškerý obsah
  await expect(kategorie).toHaveAttribute("aria-pressed", "false");
  await expect(tema).toHaveText(/^Tematický blok\W*$/);
  await expect(nadpis).toContainText(`(${vse})`);
});
