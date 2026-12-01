import { test, expect } from "@playwright/test";
import { KURZ, kontrolaKurzu, prihlasit, promenne } from "../pomocne";
import { snimek } from "../snimek";

// Jen kontrola – nic se neschvaluje, nevrací ani nekomentuje.
test("TS-GAR-007 Kontrola modulu, procvičování a komentáře (Garantor) @prirucka", async ({ page }) => {
  // Given: garant je přihlášen a lektorův kurz čeká na kontrolu
  await prihlasit(page, "GARANTOR");

  // When: u kurzu klikne na Zkontrolovat
  await kontrolaKurzu(page, KURZ);

  // Then: otevře se průvodce Kontrola kurzu na kroku Souhrn kurzu, v navigaci jsou moduly a Rozhodnutí
  const kroky = page.getByRole("navigation", { name: "Kontrola kurzu" });
  await expect(page.getByText(/^Krok 1 ze? \d+$/)).toBeVisible();
  await expect(kroky.getByRole("button", { name: "Rozhodnutí" })).toBeVisible();

  // When: v navigaci otevře první modul
  await kroky.getByRole("button", { name: /^(Neotevřeno|Otevřeno) / }).nth(1).click();

  // Then: zobrazí se modul se záložkami Příručka a Procvičování
  const prirucka = page.getByRole("tab", { name: "Příručka" });
  const procvicovani = page.getByRole("tab", { name: "Procvičování" });
  await expect(page.getByText(/^Krok 2 ze? \d+$/)).toBeVisible();
  await expect(prirucka).toHaveAttribute("aria-selected", "true");
  await snimek(page, "guarantor/02-kontrola-modul.png", { mask: promenne(page), annotate: [kroky, prirucka, procvicovani] });

  // When: přepne na záložku Procvičování
  await procvicovani.click();

  // Then: zobrazí se pretest a přehled procvičování a testu modulu
  await expect(procvicovani).toHaveAttribute("aria-selected", "true");
  const pretest = page.getByRole("heading", { name: "Pretest", level: 3 });
  const prehled = page.getByRole("heading", { name: "Procvičování a test modulu", level: 3 });
  await expect(pretest).toBeVisible();
  await expect(prehled).toBeVisible();
  await snimek(page, "guarantor/02-kontrola-procvicovani.png", { region: [prirucka, procvicovani, pretest], mask: promenne(page) });

  // When: otevře Komentáře
  await page.getByRole("button", { name: "Komentáře ke schválení" }).click();

  // Then: v panelu je pole pro komentář k aktuální části a Odeslat je bez textu neaktivní
  const panel = page.getByRole("dialog", { name: "Komentáře" });
  const pole = panel.getByRole("textbox", { name: "Komentář k: Procvičování" });
  await expect(pole).toBeVisible();
  await expect(panel.getByRole("button", { name: "Odeslat komentář" })).toBeDisabled();
  await snimek(page, "guarantor/02-komentare.png", { region: panel, mask: promenne(page), annotate: [pole] });
  await panel.getByRole("button", { name: "Zavřít komentáře" }).click();
  await expect(panel).toBeHidden();

  // When: přejde na krok Rozhodnutí
  await kroky.getByRole("button", { name: "Rozhodnutí" }).click();

  // Then: vidí, kolik částí prohlédl, automatickou kontrolu a tlačítka Vrátit k úpravám a Schválit kurz
  await expect(page.getByRole("heading", { name: "Rozhodnutí", level: 2 })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Prohlédnuté části kurzu" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Automatická kontrola", level: 3 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Vrátit k úpravám" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Schválit kurz" })).toBeVisible();
});
