import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";
import { snimek } from "../snimek";

// Jen formuláře – materiál ani složka se nevytváří.
test("TS-USR-028 Moje sbírka – nový materiál a složka (User) @prirucka", async ({ page }) => {
  // Given: uživatel je přihlášen
  await prihlasit(page, "USER");

  // When: ve Veřejné databázi otevře záložku Moje sbírka
  await page.goto("/verejna-databaze");
  const mojeSbirka = page.getByRole("main").getByRole("link", { name: "Moje sbírka" });
  await mojeSbirka.click();

  // Then: zobrazí se vlastní sbírka s tlačítky Vytvořit nový materiál a Nová složka
  await expect(page).toHaveURL(/tab=mine/);
  const vytvorit = page.getByRole("button", { name: "Vytvořit nový materiál" });
  const slozka = page.getByRole("button", { name: "Nová složka" });
  await expect(vytvorit.first()).toBeVisible();
  await expect(slozka).toBeVisible();
  await snimek(page, "user/04-moje-sbirka.png", { region: [mojeSbirka, vytvorit.last(), slozka], annotate: [mojeSbirka, vytvorit.first(), slozka] });

  // When: klikne na Vytvořit nový materiál
  await vytvorit.first().click();

  // Then: otevře se formulář s názvem, kategorií, nahráním podkladů a povolením kopií
  const dialog = page.getByRole("dialog", { name: "Vytvořit nový materiál" });
  const pole = [
    dialog.getByRole("textbox", { name: "Název materiálu" }),
    dialog.getByRole("combobox", { name: "Kategorie" }),
    dialog.getByRole("button", { name: "Nahrát podklady" }),
    dialog.getByRole("checkbox", { name: "Povolit ostatním vytvářet kopie tohoto materiálu" }),
    dialog.getByRole("button", { name: "Vytvořit materiál" }),
  ];
  for (const prvek of pole) await expect(prvek).toBeVisible();
  await snimek(page, "user/04-novy-material.png", { region: dialog, annotate: pole });

  // When: formulář zavře
  await page.keyboard.press("Escape");

  // Then: materiál se nevytvoří a dialog se skryje
  await expect(dialog).toBeHidden();

  // When: klikne na Nová složka
  await slozka.click();

  // Then: otevře se dialog pro název složky
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});
