import { expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// Role odpovídají proměnným v .env.test, např. E2E_USER_NAME / E2E_USER_PASSWORD.
export type Role = "USER" | "LECTOR" | "GARANTOR" | "SUPERADMIN";

// Adresa aplikace (lokál nebo dev server) – stejná jako baseURL v playwright.config.ts.
const BASE = process.env.E2E_BASE_URL ?? process.env.MANUAL_BASE_URL ?? "http://localhost:3000";
export const APP = new RegExp("^" + BASE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

export function udaje(role: Role) {
  return {
    jmeno: process.env[`E2E_${role}_NAME`] ?? "",
    heslo: process.env[`E2E_${role}_PASSWORD`] ?? "",
  };
}

// Z úvodní stránky aplikace přejde na přihlašovací stránku Keycloak.
export async function otevritPrihlaseni(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Přihlásit se" }).first().click();
  await expect(page.locator("#kc-form-login")).toBeVisible();
}

export async function zadatUdaje(page: Page, jmeno: string, heslo: string) {
  await page.locator("#username").fill(jmeno);
  await page.locator("#password").fill(heslo);
  await page.locator("#kc-login").click();
}

// Celé přihlášení platným uživatelem dané role.
export async function prihlasit(page: Page, role: Role) {
  const { jmeno, heslo } = udaje(role);
  await otevritPrihlaseni(page);
  await zadatUdaje(page, jmeno, heslo);
  // při souběžném přihlašování víc workerů Keycloak odpovídá pomaleji
  await expect(odhlasitTlacitko(page)).toBeVisible({ timeout: 30_000 });
}

export function odhlasitTlacitko(page: Page) {
  return page.getByRole("button", { name: "Odhlásit se" });
}

// Chybová hláška na přihlašovací stránce Keycloak.
export function chybovaHlaska(page: Page) {
  return page.locator(".alert-error, #input-error, .kc-feedback-text");
}

// Běh testů (nastaví playwright.config.ts). Každý běh si založí vlastní kurzy a úklid je na konci smaže.
export const BEH = process.env.E2E_BEH ?? "lokalne";
export const PREFIX_BEHU = "E2E ";
// Hlavní kurz projde celým cyklem (vrácení, oprava, schválení, publikace, studium).
export const KURZ = `${PREFIX_BEHU}${BEH} – Základy AI`;
// Druhý kurz: zůstává ke schválení, pak ho garant publikuje; student do něj není zapsán.
export const KURZ_2 = `${PREFIX_BEHU}${BEH} – AI ve výuce`;
export const PODKLAD = "e2e/data/zaklady-ai.md";
export const PODKLAD_2 = "e2e/data/ai-ve-vyuce.md";
export const POPIS =
  "Úvod do umělé inteligence pro budoucí učitele: co je AI, jak funguje strojové učení a jak AI bezpečně používat ve výuce.";
export const POPIS_2 = "Jak učitel využije AI při přípravě hodin, hodnocení a diferenciaci výuky.";

// Stav běhu sdílený mezi kroky cyklu (správné odpovědi, ID kurzů…) – soubor v qa/.beh (mimo git; test-results Playwright při každém běhu maže).
const STAV = path.join(".beh", `${BEH}.json`);
export function nacistStav(): Record<string, any> {
  return existsSync(STAV) ? JSON.parse(readFileSync(STAV, "utf8")) : {};
}
export function ulozitStav(zmena: Record<string, unknown>) {
  mkdirSync(path.dirname(STAV), { recursive: true });
  writeFileSync(STAV, JSON.stringify({ ...nacistStav(), ...zmena }, null, 2));
}

// Akce kurzu v přehledu jsou v nabídce „Akce kurzu <název>“ (Náhled, Úpravy, Odeslat ke schválení, Publikovat…).
// Otevře nabídku a vrátí ji; s položkou na ni rovnou klikne.
export async function akceKurzu(page: Page, nazev: string, polozka?: string) {
  await page.getByRole("button", { name: `Akce kurzu ${nazev}`, exact: true }).first().click();
  const menu = page.getByRole("menu", { name: `Akce kurzu ${nazev}` });
  await expect(menu).toBeVisible();
  if (polozka) await menu.getByRole("menuitem", { name: polozka, exact: true }).click();
  return menu;
}

// Řádek kurzu v přehledu kurzů administrace; nejnovější první.
// Řádky tabulky mají role="button" (kliknutím se rozbalí), proto tbody tr, ne getByRole("row").
export function radekKurzu(page: Page, nazev: string, stav?: string | RegExp) {
  const radky = page.locator("tbody tr").filter({ has: page.getByRole("cell", { name: nazev, exact: true }) });
  return (stav ? radky.filter({ has: page.getByRole("cell", { name: stav, exact: true }) }) : radky).first();
}

// Tabulka kurzů nejdřív ukazuje prázdné skeleton řádky – počkat, až má první řádek text.
export async function pockatNaKurzy(page: Page) {
  await expect(page.locator("tbody tr").first().getByRole("cell").first()).not.toBeEmpty({ timeout: 30_000 });
}

// Odpovědi na pretest modulu: lektor je přečte z editoru (TS-LEC-024) a uloží do stavu běhu – AI generuje pretest
// v každém běhu jinak. Otevřenou odpověď hodnotí AI; vzorová odpověď lektora má projít.
export function odpovediPretestu(modul: number): { uzavrene: string[]; vzor: string } {
  const p = nacistStav().pretesty?.[modul];
  if (!p) throw new Error(`Stav běhu nemá odpovědi pretestu modulu ${modul} – spusťte TS-LEC-024`);
  return p;
}

// Psaná odpověď: vkládání je blokované a příliš rychlé psaní se nezapočítá – psát po znacích lidským tempem.
export async function napsatOdpoved(page: Page, text: string) {
  const pole = page.getByPlaceholder("Napište svou odpověď...").first();
  await pole.click();
  await pole.pressSequentially(text, { delay: 150 });
}

// Výsledek milníku (pretest, test, AI otázky), např. „Splněno — 100 %“ nebo „Nesplněno — 2 z 5“.
export const VYSLEDEK = /^(Splněno|Nesplněno) — \d+( %| z \d+)$/;

// Pretest modulu 1: odpovídá na otázky jednu po druhé, dokud se neukáže výsledek. Otevřenou odpověď hodnotí AI.
export async function splnitPretest(page: Page, modul = 1) {
  const odpovedi = odpovediPretestu(modul);
  const pretest = page.getByRole("region", { name: "Pretest" });
  const odevzdat = pretest.getByRole("button", { name: "Odevzdat" });
  const vysledek = pretest.getByText(VYSLEDEK);
  for (let i = 0; i < 10 && !(await vysledek.isVisible()); i++) {
    await expect(odevzdat.or(vysledek).first()).toBeVisible({ timeout: 180_000 });
    if (await vysledek.isVisible()) break;
    if (await pretest.getByPlaceholder("Napište svou odpověď...").isVisible()) {
      await napsatOdpoved(page, odpovedi.vzor);
    } else {
      const volba = odpovedi.uzavrene.map((o) => pretest.getByRole("radio", { name: o, exact: true }));
      const viditelna = (await Promise.all(volba.map((v) => v.isVisible()))).indexOf(true);
      expect(viditelna, "Správná odpověď pretestu z editoru lektora není mezi možnostmi").toBeGreaterThanOrEqual(0);
      await volba[viditelna].check();
    }
    await expect(odevzdat).toBeEnabled();
    await odevzdat.click();
    // otázka se vyhodnotila: další otázka (Odevzdat zase neaktivní), nebo výsledek pretestu
    await expect(pretest.locator("button:disabled", { hasText: /^Odevzdat$/ }).or(vysledek).first()).toBeVisible({ timeout: 180_000 });
  }
  await expect(vysledek).toBeVisible({ timeout: 180_000 });
}

// Student otevře první modul kurzu z detailu kurzu (musí být do kurzu zapsán).
export async function otevritPrvniModul(page: Page, nazevKurzu: string) {
  await otevritKurz(page, nazevKurzu);
  await page.getByRole("listitem").locator('a[href^="/modules/"]').first().click();
  await expect(page).toHaveURL(/\/modules\/\d+/);
}

// Projde příručku až po „Dokončit příručku“ (u splněného modulu „Přejít na procvičování“); víc částí → „Pokračovat“.
// Postup příručky se neukládá – po načtení stránky je Procvičování znovu zamčené, dokud se příručka nedokončí.
export async function dokoncitPrirucku(page: Page) {
  const dokoncit = page.getByRole("button", { name: /^(Dokončit příručku|Přejít na procvičování)/ });
  const dalsi = page.getByRole("button", { name: /^Pokračovat$/ });
  await expect(dokoncit.or(dalsi).first()).toBeVisible({ timeout: 30_000 });
  for (let i = 0; i < 30 && !(await dokoncit.isVisible()); i++) await dalsi.click();
  await dokoncit.click();
  await expect(page.getByRole("heading", { name: "Procvičování", level: 3 })).toBeVisible();
}

// Role kurzů běhu v jednotlivých krocích cyklu (playwright.config.ts):
// KURZ_STUDENT – po publikaci se do něj student zapíše a projde ho (cyklus-8)
// KURZ_KONTROLA – čeká na kontrolu s komentářem garanta (cyklus-4 a 5)
// KURZ_UPRAVY – garant ho vrátí k úpravám, lektor opraví a znovu odešle (cyklus-4 a 5)
export const KURZ_STUDENT = KURZ;
export const KURZ_KONTROLA = KURZ_2;
export const KURZ_UPRAVY = KURZ;

// Proměnlivé údaje na snímcích: relativní čas a tikety s časovým razítkem z TS-USR-024.
export function promenne(page: Page) {
  return [page.getByText(/^(Právě teď|před \d+.*)$/i), page.getByText(/Dotaz k modulu \d+/)];
}

// Karta katalogu je <a><article> – odkaz nemá přístupné jméno, hledá se podle nadpisu uvnitř.
export function kartaKurzu(page: Page, nazev = KURZ_STUDENT) {
  return page.getByRole("link").filter({ has: page.getByRole("heading", { name: nazev }) }).first();
}

// Detail kurzu běhu přes ID z TS-LEC-016 – karta zapsaného kurzu v katalogu vede rovnou do modulu, ne na detail.
export async function otevritKurz(page: Page, nazev = KURZ_STUDENT) {
  const { kurzId, kurz2Id } = nacistStav();
  await page.goto(`/courses/${nazev === KURZ_2 ? kurz2Id : kurzId}`);
  await expect(page.getByRole("heading", { name: nazev, level: 1 })).toBeVisible();
}

// První modul ukázkového kurzu studenta (modul je splněný, všechny záložky jsou odemčené).
export async function otevritModul1(page: Page) {
  await otevritKurz(page, KURZ_STUDENT);
  await page.getByRole("listitem").locator('a[href^="/modules/"]').first().click();
  await expect(page.getByRole("button", { name: /^Příručka/ })).toBeVisible({ timeout: 30_000 });
}

// Editor kurzu (Přehled kurzů → Úpravy → Editovat kurz), volitelně na daném kroku průvodce.
export async function editorKurzu(page: Page, nazev: string, krok?: RegExp) {
  await page.goto("/admin?view=courses");
  await pockatNaKurzy(page);
  // přehled si pamatuje rozbalený řádek – další klik na Úpravy by ho sbalil
  const editovat = page.getByRole("button", { name: "Editovat kurz" });
  if (!(await editovat.isVisible())) await akceKurzu(page, nazev, "Úpravy");
  await editovat.click();
  const kroky = page.getByRole("navigation", { name: "Tvorba kurzu" });
  await expect(kroky).toBeVisible({ timeout: 30_000 });
  // aktuální krok je v navigaci neaktivní – klikat jen na jiný
  const tl = krok && kroky.getByRole("button", { name: krok });
  if (tl && (await tl.isEnabled())) await tl.click();
  // panel Komentáře se u vráceného kurzu otevře sám a na šířce 1280 px zakrývá záložky editoru
  const zavrit = page.getByRole("button", { name: "Zavřít komentáře" });
  if (await zavrit.isVisible().catch(() => false)) await zavrit.click();
}

// Garant otevře kontrolu kurzu ze seznamu Obsah ke schválení.
export async function kontrolaKurzu(page: Page, nazev: string) {
  await page.goto("/admin/review");
  await page.getByRole("button", { name: new RegExp(`^Ke kontrole ${nazev} `) }).first().getByRole("button", { name: /^Zkontrolovat( opravy)?$/ }).click();
  await expect(page.getByRole("heading", { name: "Souhrn kurzu", level: 2 })).toBeVisible();
}

// Uzavřené otázky se známou správnou odpovědí, které lektor zadá do procvičování a testů (TS-LEC-024)
// a student na ně odpovídá (TS-USR-019 až 021). AI generuje pretest jinak v každém běhu – ten se čte z editoru.
export type UzavrenaOtazka = { otazka: string; moznosti: string[]; spravna: number };
export const OTAZKY = {
  procvicovani1: [
    { otazka: "E2E: Z čeho se učí model strojového učení?", moznosti: ["Z dat, tedy z příkladů", "Z ručně psaných pravidel", "Z náhodně zvolených čísel"], spravna: 0 },
    { otazka: "E2E: Co se stane, když jsou trénovací data zkreslená?", moznosti: ["Model zkreslení sám opraví", "Model zkreslení převezme"], spravna: 1 },
  ],
  test1: [
    { otazka: "E2E test: Jak se nazývá učení z označených dat?", moznosti: ["Učení bez učitele", "Učení s učitelem", "Posilované učení"], spravna: 1 },
    { otazka: "E2E test: Mají dnešní AI systémy obecné porozumění světu?", moznosti: ["Ano, stejně jako člověk", "Ne, jsou to úzké AI"], spravna: 1 },
  ],
  procvicovani2: [{ otazka: "E2E: Co je velký jazykový model?", moznosti: ["Model, který předvídá další slovo textu", "Databáze ověřených faktů"], spravna: 0 }],
  test2: [{ otazka: "E2E test: Je nutné výstupy jazykového modelu ověřovat?", moznosti: ["Ne, model se nemýlí", "Ano, model může odpovídat chybně"], spravna: 1 }],
  zaverecny: [
    { otazka: "E2E závěr: Na čem závisí kvalita modelu strojového učení?", moznosti: ["Na kvalitě dat", "Na barvě rozhraní", "Na počtu uživatelů"], spravna: 0 },
    { otazka: "E2E závěr: Smí učitel slepě převzít výstup AI do výuky?", moznosti: ["Ano", "Ne, výstup musí ověřit"], spravna: 1 },
  ],
} satisfies Record<string, UzavrenaOtazka[]>;

// Texty, které lektor napíše v editoru příručky (TS-LEC-023) a student je ověřuje v příručce (TS-USR-018).
export const E2E_TEXT = {
  nadpis: "E2E nadpis sekce",
  tucne: "E2E tučný text",
  kurziva: "E2E kurzíva",
  podtrzene: "E2E podtržený text",
  preskrtnute: "E2E přeškrtnutý text",
  stred: "E2E zarovnáno na střed",
  vpravo: "E2E zarovnáno vpravo",
  odrazky: ["E2E odrážka jedna", "E2E odrážka dvě"],
  cisla: ["E2E bod jedna", "E2E bod dvě"],
  citace: "E2E citace z literatury",
  odkaz: "E2E odkaz na zdroj",
  url: "https://example.com/e2e-zdroj",
};

// Tlačítko modulu v navigaci editoru podle původního pořadí po vygenerování (TS-LEC-016 ukládá názvy).
// Výběr podle názvu, ne čísla – pořadí v navigaci hlídá TS-LEC-022 („Pořadí modulů se po úpravách nezmění“).
export function modulVNavigaci(page: Page, poradi: number) {
  const nazev: string | undefined = nacistStav().moduly?.[poradi - 1];
  const nav = page.getByRole("navigation", { name: "Tvorba kurzu" });
  if (!nazev) return nav.getByRole("button", { name: new RegExp(`^${poradi}\\. `) });
  const bezpecny = nazev.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return nav.getByRole("button", { name: new RegExp(`^\\d+\\. ${bezpecny}`) });
}
