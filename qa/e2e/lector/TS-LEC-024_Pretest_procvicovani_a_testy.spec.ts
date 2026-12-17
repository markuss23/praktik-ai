import { test, expect, type Locator, type Page } from "@playwright/test";
import { KURZ, KURZ_2, OTAZKY, type UzavrenaOtazka, editorKurzu, prihlasit, ulozitStav } from "../pomocne";

// Krok 2 životního cyklu: lektor nastaví pretest, procvičování, testy modulů a závěrečný test.
// AI vygeneruje jen pretesty; formáty procvičování a testů přidá lektor (uzavřené otázky se známou odpovědí,
// AI uzavřené a otevřené otázky, sokratovský dialog). Správné odpovědi pretestu si uloží pro studenta.

const kroky = (page: Page) => page.getByRole("navigation", { name: "Tvorba kurzu" });
const ulozeno = (page: Page) => page.getByRole("status", { name: "Změny se ukládají automaticky" });

// Druhá záložka (Procvičování / Test modulu) zůstává v DOM skrytá – pracovat jen s viditelnými prvky.
function tlacitko(page: Page, name: string | RegExp) {
  return page.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();
}
function prepinac(page: Page, name: string) {
  return page.getByRole("switch", { name, exact: true }).filter({ visible: true }).first();
}

async function otevritKrok(page: Page, nazev: string, krok: RegExp, modul?: number) {
  await editorKurzu(page, nazev, krok);
  if (!modul) return;
  const tlacitko = kroky(page).getByRole("button", { name: new RegExp(`^${modul}\\. `) });
  // název je první řádek (pod ním bývá „má podcast, má myšlenkovou mapu“)
  const radky = (await tlacitko.innerText()).replace(/^\s*\d+\.\s*/, "").split("\n").map((r) => r.trim()).filter(Boolean);
  const nazevModulu = radky[0];
  expect(nazevModulu, "Název modulu v navigaci").toBeTruthy();
  // aktivní modul je v navigaci neaktivní; po kliknutí počkat, až se editor přepne (nadpis s názvem modulu)
  const nadpis = page.getByRole("heading", { level: 2 }).filter({ hasText: nazevModulu });
  // první klik po načtení kroku občas nezabere (krok se ještě načítá) – kliknout znovu
  await expect(async () => {
    if (await tlacitko.isEnabled()) await tlacitko.click();
    await expect(nadpis).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 45_000 });
}

// Karta formátu podle názvu (Uzavřené otázky / … generované AI / Otevřené otázky generované AI / Sokratovský dialog AI).
function karta(page: Page, format: string) {
  return page.getByRole("region", { name: new RegExp(`^${format}( \\d| Nepřid| K dopl|$)`) }).filter({ visible: true }).first();
}

// Tlačítko sbalení/rozbalení karty formátu („Uzavřené otázky 2 otázky“, „Sokratovský dialog AI K doplnění“…).
function hlavickaKarty(page: Page, format: string) {
  return tlacitko(page, new RegExp(`^${format}( \\d.*| K doplnění.*| Nepřidáno)?$`));
}

async function odebratFormat(page: Page, format: string) {
  const odebrat = tlacitko(page, `Odebrat ${format}`);
  // potvrzovací okno „Odebrat formát?“ (bez role dialog) – zpráva a tlačítko Odebrat
  const zprava = page.getByText(`${format} se odebere z kurzu.`, { exact: false });
  // po autosave se karty znovu načtou a sbalí – rozbalit a kliknout znovu, dokud se okno neotevře
  await expect(async () => {
    if (!(await odebrat.isVisible())) await hlavickaKarty(page, format).click();
    await odebrat.click({ timeout: 3000 });
    await expect(zprava).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 45_000 });
  await tlacitko(page, "Odebrat").click();
  await expect(zprava).toBeHidden();
  // Then: karta je „Nepřidáno“ (rozbalená ukazuje „Přidat do …“, sbalená „Přidat — <formát>“)
  await expect(tlacitko(page, `${format} Nepřidáno`)).toBeVisible();
  const pridat = tlacitko(page, `Přidat — ${format}`);
  if (!(await pridat.isVisible())) await tlacitko(page, `${format} Nepřidáno`).click();
  await expect(pridat).toBeVisible();
}

// Přidá formát; pokud už je přidaný (opakovaný běh nad stejným kurzem), nejdřív ho odebere.
async function pridatFormat(page: Page, format: string) {
  const pridat = tlacitko(page, `Přidat — ${format}`);
  await expect(pridat.or(hlavickaKarty(page, format)).first()).toBeVisible();
  if (!(await pridat.isVisible())) await odebratFormat(page, format);
  await pridat.click();
  await expect(prepinac(page, `Zapnuté — ${format}`)).toBeVisible();
}

async function nastavitPrepinac(page: Page, nazev: string, zapnuto: boolean) {
  const sw = prepinac(page, nazev);
  if ((await sw.isChecked()) !== zapnuto) await sw.click();
  await expect(sw).toBeChecked({ checked: zapnuto });
}

// Vyplní uzavřené otázky v kartě „Uzavřené otázky“ (karta má po přidání jednu prázdnou otázku se 3 možnostmi).
async function vyplnitUzavrene(page: Page, otazky: UzavrenaOtazka[], pokusy: number, skore: number) {
  const k = karta(page, "Uzavřené otázky");
  for (let i = 0; i < otazky.length; i++) {
    if (i > 0) await k.getByRole("button", { name: "Přidat otázku" }).click();
    const o = otazky[i];
    await k.getByPlaceholder("Zadejte otázku...").nth(i).fill(o.otazka);
    const skupina = k.getByRole("radiogroup", { name: `Otázka ${i + 1} — správná odpověď` });
    while ((await skupina.getByPlaceholder("Možnost odpovědi...").count()) > o.moznosti.length) {
      const n = await skupina.getByPlaceholder("Možnost odpovědi...").count();
      await skupina.getByRole("button", { name: `Odebrat možnost ${n}` }).click();
    }
    while ((await skupina.getByPlaceholder("Možnost odpovědi...").count()) < o.moznosti.length) {
      await k.getByRole("button", { name: "Přidat možnost" }).nth(i).click();
    }
    for (let m = 0; m < o.moznosti.length; m++) await skupina.getByPlaceholder("Možnost odpovědi...").nth(m).fill(o.moznosti[m]);
    await skupina.getByRole("radio", { name: `Správná odpověď: možnost ${o.spravna + 1}` }).check();
  }
  await k.getByRole("spinbutton", { name: "Pokusů na otázku" }).fill(String(pokusy));
  await k.getByRole("spinbutton", { name: "Potřebné skóre" }).fill(String(skore));
}

// Autosave startuje až 3 s po poslední změně – do té doby indikátor ukazuje staré „Uloženo“.
async function pockatNaUlozeni(page: Page) {
  await page.waitForTimeout(3500);
  await expect(ulozeno(page)).toHaveText("Uloženo", { timeout: 30_000 });
}

test.describe.configure({ mode: "serial" });

test("TS-LEC-024 Pretest – kontrola otázek, klíčové body a uložení odpovědí (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await prihlasit(page, "LECTOR");
  const pretesty: Record<number, { uzavrene: string[]; otevrena: string; vzor: string }> = {};

  for (const modul of [1, 2]) {
    // Given: lektor je v kroku Pretest u modulu
    await otevritKrok(page, KURZ, /^2 Pretest/, modul);
    await expect(page.getByRole("heading", { name: "Pretest", level: 3 })).toBeVisible();

    // Then: AI vygenerovala 2 uzavřené otázky s označenou správnou odpovědí a otevřenou otázku se vzorovou odpovědí
    const uzavrene: string[] = [];
    for (const n of [1, 2]) {
      const skupina = page.getByRole("radiogroup", { name: `Uzavřená otázka ${n} — správná odpověď` });
      await expect(skupina.getByRole("radio", { checked: true })).toHaveCount(1);
      const index = await skupina.getByRole("radio").evaluateAll((r) => r.findIndex((x) => (x as HTMLInputElement).checked || x.getAttribute("aria-checked") === "true"));
      uzavrene.push(await skupina.getByPlaceholder("Možnost odpovědi...").nth(index).inputValue());
    }
    const otevrena = await page.getByRole("textbox", { name: "Otevřená otázka" }).inputValue();
    const vzor = await page.getByRole("textbox", { name: "Vzorová odpověď" }).inputValue();
    expect(otevrena.length).toBeGreaterThan(10);
    expect(vzor.length).toBeGreaterThan(10);
    await expect(page.getByRole("button", { name: /^Odebrat klíčový bod / }).first()).toBeVisible();
    pretesty[modul] = { uzavrene, otevrena, vzor };
  }
  ulozitStav({ pretesty });

  // When: u modulu 2 přidá klíčový bod (tlačítko Přidat je bez textu neaktivní)
  const pole = page.getByRole("textbox", { name: "Klíčové body dobré odpovědi" });
  await expect(page.getByRole("button", { name: "Přidat", exact: true })).toBeDisabled();
  await pole.fill("E2E klíčový bod");
  await page.getByRole("button", { name: "Přidat", exact: true }).click();
  // Then: bod je v seznamu a uloží se
  await expect(page.getByRole("button", { name: "Odebrat klíčový bod E2E klíčový bod" })).toBeVisible();
  await pockatNaUlozeni(page);

  // When: bod odebere
  await page.getByRole("button", { name: "Odebrat klíčový bod E2E klíčový bod" }).click();
  // Then: bod zmizí a změna se uloží
  await expect(page.getByRole("button", { name: "Odebrat klíčový bod E2E klíčový bod" })).toHaveCount(0);
  await pockatNaUlozeni(page);
});

test("TS-LEC-024 Procvičování a test modulu 1 – všechny formáty (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await prihlasit(page, "LECTOR");

  // Given: lektor je v kroku Testy, modul 1, záložka Procvičování
  await otevritKrok(page, KURZ, /^3 Testy/, 1);
  await expect(page.getByRole("tab", { name: "Procvičování" })).toHaveAttribute("aria-selected", "true");

  // When: přidá povinné uzavřené otázky se známými odpověďmi (2 pokusy, potřebné skóre 50 %)
  await pridatFormat(page, "Uzavřené otázky");
  await nastavitPrepinac(page, "Povinné — Uzavřené otázky", true);
  await vyplnitUzavrene(page, OTAZKY.procvicovani1, 2, 50);

  // And: přidá nepovinné AI uzavřené otázky (3), AI otevřené otázky a sokratovský dialog (1–2 kola)
  await pridatFormat(page, "Uzavřené otázky generované AI");
  await nastavitPrepinac(page, "Povinné — Uzavřené otázky generované AI", false);
  await page.getByRole("spinbutton", { name: "Počet otázek (AI)" }).fill("3");
  await pridatFormat(page, "Otevřené otázky generované AI");
  await nastavitPrepinac(page, "Povinné — Otevřené otázky generované AI", false);
  await pridatFormat(page, "Sokratovský dialog AI");
  await nastavitPrepinac(page, "Povinné — Sokratovský dialog AI", false);
  await page.getByRole("spinbutton", { name: "Nejméně kol" }).fill("1");
  await page.getByRole("spinbutton", { name: "Nejvíce kol" }).fill("2");
  await page.getByRole("spinbutton", { name: "Elo ke splnění" }).fill("1200");
  // Then: s elo ke splnění 1200 nejde dialog za 2 kola splnit – karta je „K doplnění“ s vysvětlením
  await expect(page.getByRole("button", { name: /^Sokratovský dialog AI K doplnění/ })).toBeVisible();
  await expect(page.getByText(/Největší počet kol musí být aspoň \d+, jinak dialog nejde splnit/)).toBeVisible();
  // When: nastaví elo ke splnění na počáteční elo
  const start = await page.getByRole("spinbutton", { name: "Počáteční elo" }).inputValue();
  await page.getByRole("spinbutton", { name: "Elo ke splnění" }).fill(start);
  // Then: dialog je splnitelný
  await expect(page.getByRole("button", { name: /^Sokratovský dialog AI K doplnění/ })).toHaveCount(0);

  // Then: karty ukazují počet otázek a změny se uloží
  await expect(page.getByRole("button", { name: /^Uzavřené otázky 2 otázky/ })).toBeVisible();
  await pockatNaUlozeni(page);

  // When: na záložce Test modulu přidá povinné uzavřené otázky (3 pokusy, 100 %)
  await page.getByRole("tab", { name: "Test modulu" }).click();
  await pridatFormat(page, "Uzavřené otázky");
  await nastavitPrepinac(page, "Povinné — Uzavřené otázky", true);
  await vyplnitUzavrene(page, OTAZKY.test1, 3, 100);
  // Then: test modulu se uloží
  await pockatNaUlozeni(page);
});

test("TS-LEC-024 Modul 2 a závěrečný test; vypnutý formát (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await prihlasit(page, "LECTOR");

  // Given: lektor je v kroku Testy u modulu 2
  await otevritKrok(page, KURZ, /^3 Testy/, 2);

  // When: přidá do procvičování povinné uzavřené otázky a vypnutý formát AI otevřených otázek
  await pridatFormat(page, "Uzavřené otázky");
  await vyplnitUzavrene(page, OTAZKY.procvicovani2, 3, 100);
  await pridatFormat(page, "Otevřené otázky generované AI");
  await nastavitPrepinac(page, "Zapnuté — Otevřené otázky generované AI", false);
  await pockatNaUlozeni(page);

  // And: do testu modulu povinné uzavřené otázky
  await page.getByRole("tab", { name: "Test modulu" }).click();
  await pridatFormat(page, "Uzavřené otázky");
  await vyplnitUzavrene(page, OTAZKY.test2, 3, 100);
  await pockatNaUlozeni(page);

  // When: v kroku Závěrečný test přidá povinné uzavřené otázky
  await kroky(page).getByRole("button", { name: /^4 Závěrečný test/ }).click();
  await pridatFormat(page, "Uzavřené otázky");
  await vyplnitUzavrene(page, OTAZKY.zaverecny, 3, 100);
  await pockatNaUlozeni(page);

  // Then: navigace kroků ukazuje počty testů
  await expect(kroky(page).getByRole("button", { name: /^3 Testy [1-9]\d* test/ })).toBeVisible();
  await expect(kroky(page).getByRole("button", { name: /^4 Závěrečný test 1 test/ })).toBeVisible();
});

test("TS-LEC-024 Validace otázek a odebrání formátu (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await prihlasit(page, "LECTOR");

  // Given: lektor je v kroku Testy druhého kurzu (validace se netýká hlavního kurzu studenta)
  await otevritKrok(page, KURZ_2, /^3 Testy/, 1);
  const k = karta(page, "Uzavřené otázky");
  await pridatFormat(page, "Uzavřené otázky");

  // When: nechá otázku bez zadání, s prázdnou a opakovanou možností
  await k.getByPlaceholder("Zadejte otázku...").first().fill("");
  const skupina = k.getByRole("radiogroup", { name: "Otázka 1 — správná odpověď" });
  await skupina.getByPlaceholder("Možnost odpovědi...").nth(0).fill("Stejná možnost");
  await skupina.getByPlaceholder("Možnost odpovědi...").nth(1).fill("Stejná možnost");
  await skupina.getByPlaceholder("Možnost odpovědi...").nth(2).fill("");

  // And: přidá sokratovský dialog s nejmenším počtem kol větším než největší a AI otázky s počtem 21
  await pridatFormat(page, "Sokratovský dialog AI");
  await page.getByRole("spinbutton", { name: "Nejméně kol" }).fill("5");
  await page.getByRole("spinbutton", { name: "Nejvíce kol" }).fill("3");
  await pridatFormat(page, "Uzavřené otázky generované AI");
  await page.getByRole("spinbutton", { name: "Počet otázek (AI)" }).fill("21");

  // Then: invalid parts are not saved – the status is neither „Uloženo“ nor stuck on „Ukládám…“ (BUG-017)
  await expect(ulozeno(page)).not.toHaveText(/Uloženo|Ukládám/, { timeout: 15_000 });

  // When: v kroku Závěrečný test klikne na Dokončit
  await kroky(page).getByRole("button", { name: /^4 Závěrečný test/ }).click();
  await page.getByRole("button", { name: "Dokončit" }).click();

  // Then: zobrazí se seznam chyb (položky jsou odkazy na místo chyby)
  const chyba = (zprava: RegExp) => page.getByRole("button", { name: zprava }).filter({ visible: true }).first();
  await expect(page.getByText("Opravte následující chyby:")).toBeVisible();
  for (const zprava of [
    /Uzavřené otázky — Otázka 1: chybí zadání$/,
    /Uzavřené otázky — Otázka 1: vyplňte všechny možnosti$/,
    /Uzavřené otázky generované AI — Počet otázek musí být 1–20$/,
    /Sokratovský dialog AI — Nejmenší počet kol nesmí být větší než největší$/,
  ]) {
    await expect(chyba(zprava)).toBeVisible();
  }

  // When: klikne na chybu otázky – vrátí se na místo chyby (modul 1, krok Testy)
  await chyba(/Otázka 1: chybí zadání$/).click();
  await expect(karta(page, "Uzavřené otázky")).toBeVisible();

  // And: doplní zadání a třetí možnost (dvě zůstanou stejné)
  await k.getByPlaceholder("Zadejte otázku...").first().fill("E2E otázka s opakovanou možností");
  await skupina.getByPlaceholder("Možnost odpovědi...").nth(2).fill("Jiná možnost");

  // When: u druhé otázky odebírá možnosti
  await k.getByRole("button", { name: "Přidat otázku" }).click();
  await k.getByPlaceholder("Zadejte otázku...").nth(1).fill("E2E otázka s hranicemi možností");
  const skupina2 = k.getByRole("radiogroup", { name: "Otázka 2 — správná odpověď" });
  await skupina2.getByRole("button", { name: "Odebrat možnost 3" }).click();
  // Then: při 2 možnostech už nejde odebírat (minimum 2)
  await expect(skupina2.getByPlaceholder("Možnost odpovědi...")).toHaveCount(2);
  await expect(skupina2.getByRole("button", { name: /^Odebrat možnost/ })).toHaveCount(0);

  // When: přidává možnosti
  const pridatMoznost = k.getByRole("button", { name: "Přidat možnost" }).nth(1);
  for (let i = 0; i < 4; i++) await pridatMoznost.click();
  // Then: při 6 možnostech už nejde přidávat (maximum 6)
  await expect(skupina2.getByPlaceholder("Možnost odpovědi...")).toHaveCount(6);
  await expect(pridatMoznost.or(k.getByRole("button", { name: "Přidat možnost" }).nth(1))).toBeHidden().catch(async () => {
    await expect(pridatMoznost).toBeDisabled();
  });
  for (let m = 0; m < 6; m++) await skupina2.getByPlaceholder("Možnost odpovědi...").nth(m).fill(`Možnost ${m + 1}`);

  // And: znovu klikne na Dokončit v kroku Závěrečný test
  await kroky(page).getByRole("button", { name: /^4 Závěrečný test/ }).click();
  await page.getByRole("button", { name: "Dokončit" }).click();

  // Then: chyby se aktualizují – opakované možnosti; opravená zadání a platná otázka 2 už v seznamu nejsou
  await expect(chyba(/Otázka 1: možnosti se opakují$/)).toBeVisible();
  await expect(chyba(/Otázka 1: chybí zadání$/)).toHaveCount(0);
  await expect(chyba(/Otázka 2:/)).toHaveCount(0);

  // When: vrátí se k modulu 1 a odebere neplatné formáty (s potvrzením)
  await otevritKrok(page, KURZ_2, /^3 Testy/, 1);
  // Then: po každém odebrání je formát zase nepřidaný (ověřuje odebratFormat)
  for (const format of ["Sokratovský dialog AI", "Uzavřené otázky generované AI", "Uzavřené otázky"]) await odebratFormat(page, format);
  await pockatNaUlozeni(page);
});
