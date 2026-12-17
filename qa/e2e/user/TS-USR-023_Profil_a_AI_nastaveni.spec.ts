import { test, expect } from "@playwright/test";
import { prihlasit, promenne } from "../pomocne";
import { snimek } from "../snimek";

// Ukládá jméno a AI nastavení beze změny – opakovatelné.
test("TS-USR-023 Profil uživatele a AI nastavení (User) @prirucka", async ({ page }) => {
  // Given: uživatel je přihlášen
  await prihlasit(page, "USER");

  // When: v hlavičce klikne na své jméno (odkaz na profil)
  await page.getByRole("banner").locator('a[href="/profil"]').click();

  // Then: zobrazí se profil s rolí „Uživatel“, sekcí Můj progress, tikety a rozpracovanými kurzy
  await expect(page).toHaveURL(/\/profil/);
  const upravit = page.getByRole("button", { name: "Upravit profil" });
  const aiNastaveni = page.getByRole("button", { name: /^AI Nastavení/ });
  const progress = page.getByRole("heading", { name: "Můj progress" });
  const zeptatSe = page.getByRole("button", { name: "Zeptat se AI" });
  const rozpracovane = page.getByRole("heading", { name: /^(Rozpracované|Dokončené) kurzy$/ }).first();
  for (const prvek of [upravit, aiNastaveni, progress, zeptatSe, rozpracovane]) await expect(prvek).toBeVisible();
  await expect(page.getByText("Uživatel", { exact: true })).toBeVisible();
  // statistika = hodnota a popisek ve stejném rodiči
  const statistika = async (popisek: string) =>
    Number((await page.getByText(popisek, { exact: true }).first().locator("..").innerText()).match(/\d+/)?.[0]);
  // zápisy se načítají až po vykreslení – počkat na nenulový počet (uživatel je zapsán v ukázkovém kurzu)
  await expect.poll(() => statistika("Zapsaných kurzů")).toBeGreaterThan(0);
  const zapsanych = await statistika("Zapsaných kurzů");
  const splnenych = await statistika("Splněných modulů");
  await snimek(page, "user/03-profil.png", {
    region: [upravit, progress, zeptatSe, page.getByText("Celkový progress").first()],
    mask: promenne(page),
    annotate: [upravit, aiNastaveni, progress, zeptatSe, rozpracovane],
  });

  // When: otevře Upravit profil
  await upravit.click();
  const profil = page.getByRole("dialog", { name: "Upravit profil" });

  // Then: dialog obsahuje vyplněné Jméno a Příjmení
  await expect(profil.getByRole("textbox", { name: "Jméno" })).not.toHaveValue("");
  await expect(profil.getByRole("textbox", { name: "Příjmení" })).toBeVisible();
  await snimek(page, "user/03-upravit-profil.png", { region: profil });

  // When: uloží údaje beze změny
  await profil.getByRole("button", { name: "Uložit změny" }).click();

  // Then: dialog se zavře
  await expect(profil).toBeHidden();

  // When: otevře AI Nastavení
  await aiNastaveni.click();
  const ai = page.getByRole("dialog", { name: "AI Nastavení" });

  // Then: dialog obsahuje volby stylu AI – Tón a Informační hustota (dřív „AI Tón“ a „AI Vyjadřování“)
  const ton = ai.getByRole("radiogroup", { name: "Tón" });
  const hustota = ai.getByRole("radiogroup", { name: "Informační hustota" });
  const ulozit = ai.getByRole("button", { name: "Uložit" });
  await expect(ton).toBeVisible();
  await expect(hustota).toBeVisible();
  // Uložit je aktivní až po změně volby
  await expect(ulozit).toBeDisabled();
  await snimek(page, "user/03-ai-nastaveni.png", { region: ai, annotate: [ton, hustota, ulozit] });

  // When: změní tón, uloží a pak původní tón obnoví (nastavení zůstane beze změny)
  // shortcut: bez uložené volby se obnoví první volba – výchozí stav „nic nevybráno“ nejde v UI vrátit
  const radia = ton.getByRole("radio");
  const puvodniIndex = Math.max(0, (await radia.evaluateAll((r) => r.map((e) => e.getAttribute("aria-checked") === "true"))).indexOf(true));
  await radia.nth(puvodniIndex === 0 ? 1 : 0).click();
  await ulozit.click();

  // Then: dialog se zavře bez chyby
  await expect(ai).toBeHidden();

  // Úklid: obnovit původní tón
  await aiNastaveni.click();
  await ton.getByRole("radio").nth(puvodniIndex).click();
  await ulozit.click();
  await expect(ai).toBeHidden();

  // And: počty zapsaných kurzů a splněných modulů odpovídají stránce Moje kurzy
  await page.goto("/moje-kurzy");
  await expect(page.getByRole("combobox", { name: "Stav kurzu" })).toContainText(new RegExp(`(^|\\D)${zapsanych}(\\D|$)`));
  // souhrnná statistika „Celkový pokrok“ (stejný text má i karta „Pokračuj“)
  await expect(page.getByTitle(new RegExp(`^${splnenych}/\\d+ modulů$`))).toBeVisible();
});
