import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";
import { snimek } from "../snimek";

// Generování se nespouští – Pokračovat se nestiskne (celý tok ověřuje TS-LEC-016).
test("TS-LEC-010 Formulář nového kurzu pomocí AI (Lector) @prirucka", async ({ page }) => {
  // Given: lektor je přihlášen v administraci
  await prihlasit(page, "LECTOR");
  await page.goto("/admin?view=courses");

  // When: zvolí Přidat kurz → Pomocí AI
  await page.getByRole("button", { name: "Přidat kurz" }).click();
  await page.getByRole("menuitem", { name: "Pomocí AI" }).click();

  // Then: otevře se formulář Nový kurz s průvodcem tvorby a povinnými poli
  await expect(page.getByRole("heading", { name: "Nový kurz", level: 1 })).toBeVisible();
  const kroky = page.getByRole("navigation", { name: "Tvorba kurzu" });
  const nazev = page.getByPlaceholder("Výběr zrn kávy");
  const eqf = page.getByRole("combobox", { name: "EQF úroveň" });
  const krauu = page.getByRole("combobox", { name: "KRAUU kompetence" });
  const napoveda = page.getByRole("button", { name: "Nápověda k výběru více položek" }).first();
  for (const prvek of [kroky, nazev, eqf, krauu, napoveda, page.getByRole("combobox", { name: "Bloomova taxonomie" })]) await expect(prvek).toBeVisible();
  await snimek(page, "lector/02-novy-kurz-popis.png", { region: [kroky, krauu, nazev], annotate: [kroky, nazev, eqf, krauu, napoveda] });

  // And: dole je počet modulů, obtížnost, nahrání podkladů; Pokračovat je bez vyplnění neaktivní
  const pokracovat = page.getByRole("button", { name: "Pokračovat" });
  await expect(pokracovat).toBeDisabled();
  await pokracovat.scrollIntoViewIfNeeded();
  const snizit = page.getByRole("button", { name: "Snížit počet modulů" });
  const obtiznost = page.getByRole("combobox", { name: "Doporučená obtížnost" }).or(page.getByText("Doporučená obtížnost")).first();
  const podklady = page.getByText("Přetáhněte soubory sem nebo klikněte pro výběr");
  for (const prvek of [snizit, obtiznost, podklady]) await expect(prvek).toBeVisible();
  await snimek(page, "lector/02-novy-kurz-podklady.png", { region: [snizit, pokracovat], annotate: [snizit, obtiznost, podklady, pokracovat] });

  // When: klikne na Zpět
  await page.getByRole("button", { name: "Zpět" }).click();

  // Then: vrátí se na Přehled kurzů, nic se nevytvořilo
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
});
