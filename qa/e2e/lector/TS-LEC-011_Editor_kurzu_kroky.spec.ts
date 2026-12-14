import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, editorKurzu, prihlasit, promenne } from "../pomocne";
import { snimek } from "../snimek";

// Jen procházení kroků – obsah se neupravuje (editor ukládá automaticky).
test("TS-LEC-011 Editor kurzu – kroky Podklady, Pretest, Testy, Závěrečný test, Souhrn a Rubrika (Lector) @prirucka", async ({ page }) => {
  // Given: lektor má rozpracovaný vlastní kurz (krok 2 cyklu; komentáře garanta ověřuje TS-LEC-027)
  await prihlasit(page, "LECTOR");

  // When: otevře editor kurzu na kroku Podklady
  await editorKurzu(page, KURZ_UPRAVY, /^1 Podklady/);

  // Then: zobrazí se Tvorba obsahu kurzu s editorem, automatickým ukládáním, náhledem a záložkami Text, Podcast a Myšlenková mapa
  await expect(page.getByText("Krok 1 z 5")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Tvorba obsahu kurzu", level: 1 })).toBeVisible();
  const kroky = page.getByRole("navigation", { name: "Tvorba kurzu" });
  const nahled = page.getByRole("button", { name: "Náhled pro studenta" });
  const ukladani = page.getByRole("status", { name: "Změny se ukládají automaticky" });
  const perex = page.getByRole("button", { name: "Perex a zařazení modulu" });
  const tucne = page.getByRole("button", { name: "Tučné (Ctrl+B)" });
  for (const prvek of [kroky, nahled, ukladani, perex, tucne]) await expect(prvek).toBeVisible();
  for (const zalozka of ["Text", "Podcast", "Myšlenková mapa"]) await expect(page.getByRole("tab", { name: zalozka })).toBeVisible();
  await snimek(page, "lector/02-tvorba-obsahu.png", { annotate: [kroky, nahled, ukladani, perex, tucne] });

  // When: přejde na krok Pretest
  await kroky.getByRole("button", { name: /^2 Pretest/ }).click();

  // Then: zobrazí se otázky pretestu s označením správné odpovědi
  await expect(page.getByText("Krok 2 z 5")).toBeVisible({ timeout: 30_000 });
  const otazka = page.getByRole("textbox", { name: "Zadejte otázku..." }).first();
  const spravna = page.getByRole("radio", { name: /^Správná odpověď/ }).first();
  for (const prvek of [otazka, spravna]) await expect(prvek).toBeVisible();
  await expect(otazka).not.toHaveValue("");
  await snimek(page, "lector/02-tvorba-pretestu.png", { annotate: [otazka, spravna] });

  // When: přejde na krok Testy
  await kroky.getByRole("button", { name: /^3 Testy/ }).click();

  // Then: zobrazí se záložky Procvičování a Test modulu s formáty, které lze přidat
  await expect(page.getByText("Krok 3 z 5")).toBeVisible({ timeout: 30_000 });
  const procvicovani = page.getByRole("tab", { name: "Procvičování" });
  const testModulu = page.getByRole("tab", { name: "Test modulu" });
  const pridat = page.getByRole("button", { name: /^(Přidat — |Uzavřené otázky \d)/ }).filter({ visible: true }).first();
  for (const prvek of [procvicovani, testModulu, pridat]) await expect(prvek).toBeVisible();
  await snimek(page, "lector/02-tvorba-testu.png", { annotate: [procvicovani, testModulu, pridat] });

  // When: přejde na krok Závěrečný test
  await kroky.getByRole("button", { name: /^4 Závěrečný test/ }).click();

  // Then: zobrazí se formáty závěrečného testu kurzu
  await expect(page.getByText("Krok 4 z 5")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Závěrečný test kurzu", level: 2 })).toBeVisible();

  // When: přejde na krok Souhrn
  await kroky.getByRole("button", { name: /^5 Souhrn/ }).click();

  // Then: zobrazí se souhrn s názvem kurzu, tlačítkem Uložit a generováním náhledového obrázku
  await expect(page.getByText("Krok 5 z 5")).toBeVisible({ timeout: 30_000 });
  const rubrika = page.getByRole("tab", { name: "Rubrika" });
  const ulozit = page.getByRole("button", { name: "Uložit", exact: true });
  const obrazekAI = page.getByRole("button", { name: "Vygenerovat AI" });
  await expect(page.getByRole("textbox", { name: "Zadejte název kurzu" })).toHaveValue(KURZ_UPRAVY);
  for (const prvek of [rubrika, ulozit, obrazekAI]) await expect(prvek).toBeVisible();
  await snimek(page, "lector/02-souhrn.png", { annotate: [rubrika, ulozit, obrazekAI] });

  // When: otevře záložku Rubrika
  await rubrika.click();

  // Then: zobrazí se základní informace o kurzu a nahrání obrázku
  const obrazek = page.getByRole("button", { name: "Nahrát obrázek" });
  await expect(page.getByRole("heading", { name: "Základní informace o kurzu" })).toBeVisible();
  await expect(obrazek).toBeVisible();
  await snimek(page, "lector/02-rubrika.png", { region: [page.getByRole("heading", { name: "Základní informace o kurzu" }), obrazek], annotate: [obrazek] });

  // When: vrátí se na krok Podklady a klikne na Náhled pro studenta
  await page.getByRole("tab", { name: "Obecné" }).click();
  await kroky.getByRole("button", { name: /^1 Podklady/ }).click();
  await expect(page.getByText("Krok 1 z 5")).toBeVisible({ timeout: 30_000 });
  await nahled.click();

  // Then: zobrazí se obsah modulu tak, jak ho uvidí student
  await page.waitForTimeout(1000);
  await snimek(page, "lector/02-nahled-pro-studenta.png");
});
