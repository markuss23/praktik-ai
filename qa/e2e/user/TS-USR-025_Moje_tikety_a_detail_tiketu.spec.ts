import { test, expect } from "@playwright/test";
import { prihlasit, promenne } from "../pomocne";
import { snimek } from "../snimek";

// Jen čtení: nový dotaz se neodešle (vytvoření tiketu ověřuje TS-USR-024), tiket se nemaže.
test("TS-USR-025 Moje tikety a detail tiketu (User) @prirucka", async ({ page }) => {
  // Given: student je přihlášen a má alespoň jeden tiket (TS-USR-024)
  await prihlasit(page, "USER");

  // When: otevře Moje tikety
  await page.goto("/moje-tikety");

  // Then: stránka má tlačítko Nový dotaz a záložky Nevyřešené a Vyřešené
  const novy = page.getByRole("button", { name: "Nový dotaz" });
  const nevyresene = page.getByRole("tab", { name: /^Nevyřešené/ });
  const vyresene = page.getByRole("tab", { name: /^Vyřešené/ });
  for (const prvek of [novy, nevyresene, vyresene]) await expect(prvek).toBeVisible();
  const detail = page.getByRole("button", { name: "Zobrazit detail" }).first();
  await expect(detail.or(page.getByText("Nemáte žádné nevyřešené tikety."))).toBeVisible();
  test.skip(!(await detail.isVisible()), "Student nemá žádný tiket – spusťte TS-USR-024");
  await snimek(page, "user/03-moje-tikety.png", {
    region: [page.getByRole("heading", { name: "Moje tikety", level: 1 }), novy, detail],
    mask: promenne(page),
    annotate: [novy, nevyresene, vyresene],
  });

  // When: klikne na Nový dotaz
  await novy.click();

  // Then: otevře se formulář; Modul je neaktivní, dokud není vybrán kurz
  const dialog = page.getByRole("dialog", { name: "Nový dotaz" });
  const pole = [
    dialog.getByRole("combobox", { name: "Kurz" }),
    dialog.getByRole("combobox", { name: "Modul" }),
    dialog.getByRole("combobox", { name: "Typ dotazu" }),
    dialog.getByRole("textbox", { name: "Název" }),
    dialog.getByRole("textbox", { name: "Popis" }),
    dialog.getByRole("button", { name: "Odeslat dotaz" }),
  ];
  for (const prvek of pole) await expect(prvek).toBeVisible();
  await expect(pole[1]).toBeDisabled();
  await snimek(page, "user/03-novy-dotaz.png", { region: dialog, annotate: pole });

  // When: formulář zruší
  await dialog.getByRole("button", { name: "Zrušit" }).click();

  // Then: dialog se zavře bez vytvoření tiketu
  await expect(dialog).toBeHidden();

  // When: otevře detail tiketu
  await detail.click();

  // Then: zobrazí se konverzace s podporou a možnost tiket smazat
  const konverzace = page.getByRole("heading", { name: "Konverzace" });
  await expect(konverzace).toBeVisible();
  const smazat = page.getByRole("button", { name: "Smazat tiket" });
  await expect(smazat).toBeVisible();
  await expect(page.getByRole("button", { name: "Odeslat komentář" })).toBeVisible();
  await snimek(page, "user/03-tiket-detail.png", {
    region: [smazat, konverzace, page.getByRole("button", { name: "Odeslat komentář" })],
    mask: promenne(page),
    annotate: [konverzace, smazat],
  });
});
