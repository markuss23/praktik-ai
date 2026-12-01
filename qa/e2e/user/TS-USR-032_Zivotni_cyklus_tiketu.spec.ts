import { test, expect, type Browser, type Page } from "@playwright/test";
import { BEH, prihlasit, type Role } from "../pomocne";

// Celý životní cyklus tiketu: student založí obecný dotaz, garant (vidí všechny tikety) ho převezme,
// odpoví, přidá interní poznámku a vyřeší; student potvrdí a uzavře. Tikety „E2E <běh>“ smaže úklid.
const unikat = () => `E2E ${BEH} tiket ${Date.now().toString(36)}`;

async function jako(browser: Browser, role: Role) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await prihlasit(page, role);
  return page;
}

// Karta tiketu v seznamu (nejvnitřnější prvek s názvem i tlačítkem detailu).
function karta(page: Page, nazev: string) {
  return page.locator("div, li, article").filter({ hasText: nazev }).filter({ has: page.getByText("Zobrazit detail") }).last();
}
async function otevritTiket(page: Page, nazev: string) {
  await karta(page, nazev).getByText("Zobrazit detail").click();
  await expect(page.getByText(nazev).first()).toBeVisible();
}

// „Čeho se dotaz týká“: Modul kurzu / Kurz jako celek / Veřejný materiál / Obecný dotaz (rozbalovací seznam)
async function tykaSe(page: Page, volba: string) {
  await page.getByRole("dialog", { name: "Nový dotaz" }).getByRole("combobox", { name: "Čeho se dotaz týká" }).click();
  await page.getByRole("option", { name: volba, exact: true }).click();
}

// Testy používají různé typy dotazu (životní cyklus „Dotaz“, smazání „Chyba v aplikaci“).
// Pozn.: pravidlo „jeden nevyřešený tiket stejné kategorie“ platí jen pro tikety k entitě (modul/kurz/materiál),
// obecné dotazy stejného typu jde založit opakovaně (ověřeno 2026-12-01).
async function novyDotaz(page: Page, nazev: string, popis: string, typ = "Dotaz") {
  await page.goto("/moje-tikety");
  await page.getByRole("button", { name: "Nový dotaz" }).click();
  const dialog = page.getByRole("dialog", { name: "Nový dotaz" });
  await expect(dialog).toBeVisible();
  await tykaSe(page, "Obecný dotaz");
  await dialog.getByRole("combobox", { name: "Typ dotazu" }).click();
  await page.getByRole("option", { name: typ, exact: true }).click();
  await dialog.getByPlaceholder("Shrnutí dotazu").fill(nazev);
  await dialog.getByPlaceholder(/^Popište, s čím potřebujete pomoci/).fill(popis);
  await dialog.getByRole("button", { name: "Odeslat dotaz" }).click();
  await expect(dialog).toBeHidden({ timeout: 30_000 });
}

test("TS-USR-032 Nový dotaz – validace formuláře (User)", async ({ page }) => {
  // Given: student je v Moje tikety
  await prihlasit(page, "USER");
  await page.goto("/moje-tikety");
  await page.getByRole("button", { name: "Nový dotaz" }).click();
  const dialog = page.getByRole("dialog", { name: "Nový dotaz" });

  // When: zvolí Obecný dotaz a odešle prázdný formulář
  await tykaSe(page, "Obecný dotaz");
  await dialog.getByRole("button", { name: "Odeslat dotaz" }).click();
  // Then: formulář hlásí chybějící název a dialog zůstane
  await expect(dialog.getByText("Zadejte název dotazu.")).toBeVisible();
  // When: doplní název a odešle znovu
  await dialog.getByPlaceholder("Shrnutí dotazu").fill("E2E validace");
  await dialog.getByRole("button", { name: "Odeslat dotaz" }).click();
  // Then: hlásí chybějící popis
  await expect(dialog.getByText("Popište svůj dotaz.")).toBeVisible();

  // When: zvolí Modul kurzu bez výběru kurzu a modulu
  await tykaSe(page, "Modul kurzu");
  await dialog.getByPlaceholder("Shrnutí dotazu").fill("E2E validace");
  await dialog.getByPlaceholder(/^Popište, s čím potřebujete pomoci/).fill("Popis");
  await dialog.getByRole("button", { name: "Odeslat dotaz" }).click();
  // Then: požaduje výběr kurzu a modulu
  await expect(dialog.getByText("Vyberte kurz a modul, kterého se dotaz týká.")).toBeVisible();

  // When: rozbalí Co se odešle? u technických informací
  await dialog.getByText("Co se odešle?").click();
  // Then: zobrazí se popis technických informací
  await expect(dialog.getByRole("checkbox", { name: "Přiložit technické informace" })).toBeVisible();
  await dialog.getByRole("button", { name: "Zrušit" }).click();
  await expect(dialog).toBeHidden();
});

test("TS-USR-032 Tiket – odpověď podpory, interní poznámka, vyřešení a uzavření (User + Garantor)", async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  const nazev = unikat();
  const student = await jako(browser, "USER");

  // Given: student založí obecný dotaz
  await novyDotaz(student, nazev, "E2E: Nejde mi otevřít příručka v mobilu. Co mám zkusit?");
  // Then: tiket je mezi nevyřešenými ve stavu Nové
  await expect(student.getByText(nazev)).toBeVisible();

  // When: garant otevře Tikety, záložku Nové, a tiket převezme
  const garant = await jako(browser, "GARANTOR");
  await garant.goto("/admin/tikety");
  await garant.getByRole("tab", { name: /^Nové/ }).click();
  await otevritTiket(garant, nazev);
  await garant.getByRole("button", { name: "Převzít tiket" }).click();
  // Then: tiket je v řešení
  await expect(garant.getByRole("button", { name: "Převzít tiket" })).toHaveCount(0, { timeout: 15_000 });

  // When: napíše odpověď autorovi
  const odpoved = "E2E podpora: Zkuste prosím obnovit stránku a přihlásit se znovu.";
  const pole = garant.getByPlaceholder("Napište odpověď autorovi tiketu…");
  await pole.fill(odpoved);
  await garant.getByRole("button", { name: /^Odeslat/ }).click();
  await expect(garant.getByText(odpoved)).toBeVisible();

  // And: uloží interní poznámku (tlačítko se změní na Uložit poznámku)
  const poznamka = "E2E interní: student má starý prohlížeč.";
  await pole.fill(poznamka);
  await garant.getByRole("checkbox", { name: "Interní poznámka (autor tiketu ji neuvidí)" }).check();
  await garant.getByRole("button", { name: "Uložit poznámku" }).click();
  await expect(garant.getByText(poznamka)).toBeVisible();

  // And: označí tiket jako vyřešený
  await garant.getByRole("button", { name: "Označit jako vyřešené" }).click();
  await expect(garant.getByRole("button", { name: "Uzavřít tiket" })).toBeVisible({ timeout: 15_000 });

  // When: garant k vyřešenému tiketu ještě něco dopíše
  const doplneni = "E2E podpora: Ještě doplňuji odkaz na nápovědu.";
  await pole.fill(doplneni);
  await garant.getByRole("button", { name: /^Odeslat/ }).click();
  await expect(garant.getByText(doplneni)).toBeVisible();
  // Then: tiket zůstane vyřešený i po novém načtení (stav v UI odpovídá serveru)
  await garant.reload();
  await expect(garant.getByRole("button", { name: "Uzavřít tiket" })).toBeVisible({ timeout: 15_000 });
  await expect(garant.getByRole("button", { name: "Označit jako vyřešené" })).toHaveCount(0);

  // Then: student vidí tiket mezi vyřešenými s odpovědí podpory, ale bez interní poznámky
  await student.goto("/moje-tikety");
  await student.getByRole("tab", { name: /^Vyřešené/ }).click();
  await otevritTiket(student, nazev);
  await expect(student.getByText(odpoved)).toBeVisible();
  await expect(student.getByText(poznamka)).toHaveCount(0);

  // And: tiket s odpovědí už smazat nejde
  await expect(student.getByRole("button", { name: "Smazat tiket" })).toHaveCount(0);

  // When: student potvrdí vyřešení a uzavře tiket
  await student.getByRole("button", { name: "Potvrdit vyřešení a uzavřít" }).click();
  // Then: tiket je uzavřený a další zprávy nejdou přidat
  await expect(student.getByText("Tiket je uzavřený, další zprávy do něj už nelze přidat.")).toBeVisible({ timeout: 15_000 });
  await expect(student.getByPlaceholder("Napište nám, s čím vám můžeme pomoci...")).toBeDisabled();
  await expect(student.getByRole("button", { name: "Odeslat komentář" })).toBeDisabled();
});

test("TS-USR-032 Smazání nového tiketu autorem (User)", async ({ page }) => {
  const nazev = unikat();
  await prihlasit(page, "USER");

  // Given: student má nový tiket bez odpovědi
  await novyDotaz(page, nazev, "E2E: Dotaz ke smazání.", "Chyba v aplikaci");

  const k = karta(page, nazev);

  // When: klikne na Smazat tiket a dialog zruší
  await k.getByRole("button", { name: "Smazat tiket" }).click();
  const potvrzeni = page.getByText(/Opravdu chcete smazat tiket/);
  await expect(potvrzeni).toBeVisible();
  await expect(page.getByText(/Tato akce je nevratná/)).toBeVisible();
  await page.getByRole("button", { name: "Zrušit" }).click();
  // Then: tiket zůstane
  await expect(k).toBeVisible();

  // When: smazání potvrdí
  await k.getByRole("button", { name: "Smazat tiket" }).click();
  await page.getByRole("button", { name: /^(Smazat|Ano, smazat)$/ }).click();
  // Then: tiket zmizí z Moje tikety
  await page.goto("/moje-tikety");
  await expect(page.getByRole("button", { name: "Nový dotaz" })).toBeVisible();
  await expect(page.getByText(nazev)).toHaveCount(0);
});
