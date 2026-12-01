import { test, expect, type Page } from "@playwright/test";
import { E2E_TEXT, otevritModul1, prihlasit } from "../pomocne";

// oprava lektora po vrácení kurzu (TS-LEC-027)
const OPRAVA_ZS = /E2E příklad z praxe ZŠ/;
import { snimek } from "../snimek";

// Krok 8 životního cyklu: student je zapsán (TS-USR-012), modul 1 ještě nesplnil.
// Ověřuje příručku s úpravami lektora, zámky záložek, AI tutora (skutečný dotaz) a poznámky.

async function zeptatSeTutora(page: Page, otazka: string) {
  const pole = page.getByPlaceholder("Co máte na mysli?").filter({ visible: true }).first();
  await pole.fill(otazka);
  await page.getByRole("button", { name: "Odeslat zprávu" }).filter({ visible: true }).first().click();
  // Then: otázka je v chatu, tutor přemýšlí a odpoví (bez chybové hlášky)
  await expect(page.getByText(otazka).first()).toBeVisible();
  await expect(page.getByPlaceholder("Tutor přemýšlí..")).toBeVisible({ timeout: 15_000 }).catch(() => {});
  await expect(page.getByPlaceholder("Co máte na mysli?").filter({ visible: true }).first()).toBeVisible({ timeout: 3 * 60_000 });
  await expect(page.getByText(/nepodařilo se spojit s AI tutorem/)).toHaveCount(0);
}

test("TS-USR-018 Modul – příručka s úpravami lektora a zámky záložek (User) @prirucka", async ({ page }) => {
  // Given: student je zapsán v kurzu běhu
  await prihlasit(page, "USER");

  // When: otevře modul 1
  await otevritModul1(page);

  // Then: Příručka je otevřená, Procvičování a Test jsou zamčené, dokud student příručku nedokončí
  const prirucka = page.getByRole("button", { name: /^Příručka/ });
  const procvicovani = page.getByRole("button", { name: /^Procvičování/ });
  const testModulu = page.getByRole("button", { name: /^Test/ });
  await expect(prirucka).toBeEnabled();
  await expect(procvicovani).toBeDisabled();
  await expect(testModulu).toBeDisabled();
  await snimek(page, "user/02-modul-prirucka.png", { annotate: [prirucka, procvicovani, testModulu] });

  // And: příručka začíná první částí (Předchozí je neaktivní) a obsahuje formátování od lektora (TS-LEC-023)
  await expect(page.getByRole("button", { name: "Předchozí" })).toBeDisabled();
  const dalsi = page.getByRole("button", { name: /^Pokračovat$/ });
  const obsah = page.locator("main");
  for (let i = 0; i < 30 && !(await obsah.locator("strong", { hasText: E2E_TEXT.tucne }).isVisible()); i++) {
    if (!(await dalsi.isVisible())) break;
    await dalsi.click();
  }
  await expect(obsah.locator("strong", { hasText: E2E_TEXT.tucne })).toBeVisible();
  await expect(obsah.locator("em", { hasText: E2E_TEXT.kurziva })).toBeVisible();
  await expect(obsah.locator("u", { hasText: E2E_TEXT.podtrzene })).toBeVisible();
  await expect(obsah.locator("s", { hasText: E2E_TEXT.preskrtnute })).toBeVisible();
  await expect(obsah.locator("h2", { hasText: E2E_TEXT.nadpis })).toBeVisible();
  for (const t of E2E_TEXT.odrazky) await expect(obsah.locator("ul li", { hasText: t })).toBeVisible();
  for (const t of E2E_TEXT.cisla) await expect(obsah.locator("ol li", { hasText: t })).toBeVisible();
  await expect(obsah.locator("blockquote", { hasText: E2E_TEXT.citace })).toBeVisible();
  await expect(obsah.locator(`a[href="${E2E_TEXT.url}"]`)).toBeVisible();

  // And: zalomení listu z editoru rozdělilo text na další část; obrázek z editoru se zobrazí
  for (let i = 0; i < 30 && (await dalsi.isVisible()); i++) {
    if ((await obsah.locator("img").count()) > 0) break;
    await dalsi.click();
  }
  await expect.poll(() => obsah.locator("img").first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);

  // And: zalomení listu od lektora se zobrazí jako další list příručky
  await expect(obsah.locator("hr.page-break").or(obsah.getByText(OPRAVA_ZS)).first()).toBeAttached();

  // When: vrátí se tlačítkem Předchozí (je-li příručka víc částí)
  const predchozi = page.getByRole("button", { name: "Předchozí" });
  if (await predchozi.isEnabled()) {
    await predchozi.click();
    // Then: zobrazí se předchozí část, Pokračovat zůstává k dispozici
    await expect(dalsi).toBeVisible();
  }
});

test("TS-USR-018 Modul – AI tutor: dotaz k modulu a ke kurzu (User)", async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await prihlasit(page, "USER");
  await otevritModul1(page);

  // Then: v panelu je AI tutor s pozdravem
  await expect(page.getByText(/Jsem váš AI asistent/).first()).toBeVisible();

  // When: otevře tutora ve velkém okně
  await page.getByRole("button", { name: "Otevřít AI tutora ve velkém" }).click();
  // Then: tutor nabízí rozsah Tento modul (vybraný) / Celý kurz
  const rozsah = page.getByRole("radiogroup", { name: "Rozsah AI tutora" }).filter({ visible: true }).first();
  await expect(rozsah.getByRole("radio", { name: "Tento modul" })).toHaveAttribute("aria-checked", "true");

  // When: zeptá se tutora v rozsahu Tento modul
  // Then: tutor odpoví
  await zeptatSeTutora(page, "E2E: Vysvětli mi jednou větou, co je učení s učitelem.");

  // When: přepne na Celý kurz a zeptá se znovu
  await rozsah.getByRole("radio", { name: "Celý kurz" }).click();
  await expect(rozsah.getByRole("radio", { name: "Celý kurz" })).toHaveAttribute("aria-checked", "true");
  // Then: tutor odpoví i v rozsahu celého kurzu
  await zeptatSeTutora(page, "E2E: Jaká témata pokrývá celý kurz?");

  // When: vypne Navazovat na předchozí otázky a zeptá se
  await page.getByText("Navazovat na předchozí otázky").filter({ visible: true }).first().click();
  // Then: tutor odpoví i bez kontextu předchozích otázek
  await zeptatSeTutora(page, "E2E: Co je posilované učení?");
});

test("TS-USR-018 Modul – poznámky se uloží (User) @prirucka", async ({ page }) => {
  await prihlasit(page, "USER");
  await otevritModul1(page);
  const text = `E2E poznámka ${Date.now()}`;

  // When: otevře Poznámky a napíše poznámku
  await page.getByRole("button", { name: /oznámk/ }).first().click();
  const blok = page.getByRole("dialog", { name: "Poznámkový blok" });
  await expect(blok).toBeVisible();
  await snimek(page, "user/02-modul-poznamky.png", { region: blok });
  const pole = blok.locator('[contenteditable="true"], textarea').first();
  await pole.click();
  await page.keyboard.type(text);

  // And: zavře blok a stránku načte znovu
  await page.keyboard.press("Escape");
  await expect(blok).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Příručka/ })).toBeVisible({ timeout: 30_000 });

  // Then: po novém otevření je poznámka zachovaná
  await page.getByRole("button", { name: /oznámk/ }).first().click();
  await expect(blok.getByText(text)).toBeVisible();
  await page.keyboard.press("Escape");
});
