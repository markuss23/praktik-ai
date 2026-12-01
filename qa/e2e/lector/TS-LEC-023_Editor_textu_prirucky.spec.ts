import { test, expect, type Locator, type Page } from "@playwright/test";
import { E2E_TEXT, KURZ, KURZ_2, editorKurzu, prihlasit } from "../pomocne";

// Krok 2 životního cyklu: lektor upravuje text příručky modulu v editoru (celá lišta formátování, obrázky, odkazy).
// Úpravy se ukládají automaticky; po načtení stránky musí zůstat. Student je ověřuje v příručce (TS-USR-017).

const ulozeno = (page: Page) => page.getByRole("status", { name: "Změny se ukládají automaticky" });

function editor(page: Page) {
  return page.locator(".ProseMirror").first();
}

// Editor načítá obsah modulu asynchronně – počkat, až má vygenerovaný text (nadpis sekce).
async function nacistEditor(page: Page) {
  const ed = editor(page);
  await expect(ed.locator("h2").first()).toBeVisible({ timeout: 30_000 });
  return ed;
}

// Nový prázdný odstavec na konci textu (formát z předchozího řádku se vypne).
async function novyRadek(page: Page, ed: Locator) {
  // Ctrl+End nespolehlivě skončí uvnitř posledního bloku (citace, seznam) – přidat prázdný odstavec
  // na konec dokumentu přes editor TipTap (instance je na DOM prvku editoru) a kurzor dát do něj
  await ed.evaluate((el) => {
    const editor = (el as any).editor;
    editor.chain().insertContentAt(editor.state.doc.content.size, "<p></p>").focus("end").run();
  });
  await urovenNadpisu(page, "Odstavec");
}

async function urovenNadpisu(page: Page, uroven: "Odstavec" | "Nadpis 1" | "Nadpis 2" | "Nadpis 3") {
  const vyber = page.getByRole("combobox", { name: "Úroveň nadpisu" });
  if ((await vyber.innerText()).replace("▼", "").trim() === uroven) return;
  await vyber.click();
  await page.getByRole("option", { name: uroven, exact: true }).click();
  await expect(vyber).toContainText(uroven);
}

async function nastroj(page: Page, nazev: string | RegExp) {
  await page.getByRole("button", { name: nazev }).click();
}

test.describe.configure({ mode: "serial" });

test("TS-LEC-023 Editor textu – formátování písma, nadpisy, zarovnání, seznamy a citace (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);

  // Given: lektor je v editoru obsahu hlavního kurzu na modulu 1
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ, /^1 Podklady/);
  const ed = await nacistEditor(page);

  // When: na konec textu přidá nadpis úrovně 2
  await novyRadek(page, ed);
  await urovenNadpisu(page, "Nadpis 2");
  await page.keyboard.type(E2E_TEXT.nadpis);
  // Then: v textu je nadpis h2
  await expect(ed.locator("h2", { hasText: E2E_TEXT.nadpis })).toBeVisible();

  // When: napíše tučný text tlačítkem a kurzívu klávesovou zkratkou
  await novyRadek(page, ed);
  await nastroj(page, "Tučné (Ctrl+B)");
  await page.keyboard.type(E2E_TEXT.tucne);
  await nastroj(page, "Tučné (Ctrl+B)");
  await page.keyboard.type(" a ");
  await page.keyboard.press("Control+I");
  await page.keyboard.type(E2E_TEXT.kurziva);
  await page.keyboard.press("Control+I");
  // Then: tučný text je v <strong>, kurzíva v <em>, text mezi nimi bez formátu
  await expect(ed.locator("strong", { hasText: E2E_TEXT.tucne })).toBeVisible();
  await expect(ed.locator("em", { hasText: E2E_TEXT.kurziva })).toBeVisible();
  await expect(ed.locator("strong", { hasText: E2E_TEXT.kurziva })).toHaveCount(0);

  // When: napíše podtržený (Ctrl+U) a přeškrtnutý text (tlačítko)
  await novyRadek(page, ed);
  await page.keyboard.press("Control+U");
  await page.keyboard.type(E2E_TEXT.podtrzene);
  await page.keyboard.press("Control+U");
  await page.keyboard.type(" ");
  await nastroj(page, "Přeškrtnuté");
  await page.keyboard.type(E2E_TEXT.preskrtnute);
  await nastroj(page, "Přeškrtnuté");
  // Then: podtržení a přeškrtnutí jsou v textu
  await expect(ed.locator("u", { hasText: E2E_TEXT.podtrzene })).toBeVisible();
  await expect(ed.locator("s", { hasText: E2E_TEXT.preskrtnute })).toBeVisible();

  // When: přidá odstavec zarovnaný na střed a odstavec vpravo
  await novyRadek(page, ed);
  await nastroj(page, "Zarovnat na střed");
  await page.keyboard.type(E2E_TEXT.stred);
  await novyRadek(page, ed);
  await nastroj(page, "Zarovnat vpravo");
  await page.keyboard.type(E2E_TEXT.vpravo);
  // Then: odstavce mají zarovnání; další řádek po Zarovnat vlevo je zase vlevo
  await expect(ed.locator("p", { hasText: E2E_TEXT.stred })).toHaveCSS("text-align", "center");
  await expect(ed.locator("p", { hasText: E2E_TEXT.vpravo })).toHaveCSS("text-align", "right");
  await novyRadek(page, ed);
  await nastroj(page, "Zarovnat vlevo");
  await page.keyboard.type("E2E zpět vlevo");
  await expect(ed.locator("p", { hasText: "E2E zpět vlevo" })).not.toHaveCSS("text-align", /center|right/);

  // When: vytvoří odrážkový a číslovaný seznam (dvojí Enter seznam ukončí)
  await novyRadek(page, ed);
  await nastroj(page, "Odrážkový seznam");
  await page.keyboard.type(E2E_TEXT.odrazky[0]);
  await page.keyboard.press("Enter");
  await page.keyboard.type(E2E_TEXT.odrazky[1]);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await nastroj(page, "Číslovaný seznam");
  await page.keyboard.type(E2E_TEXT.cisla[0]);
  await page.keyboard.press("Enter");
  await page.keyboard.type(E2E_TEXT.cisla[1]);
  // Then: položky jsou v <ul> a <ol>
  for (const t of E2E_TEXT.odrazky) await expect(ed.locator("ul li", { hasText: t })).toBeVisible();
  for (const t of E2E_TEXT.cisla) await expect(ed.locator("ol li", { hasText: t })).toBeVisible();

  // When: přidá citaci
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await nastroj(page, "Citace");
  await page.keyboard.type(E2E_TEXT.citace);
  // Then: citace je v <blockquote>
  await expect(ed.locator("blockquote", { hasText: E2E_TEXT.citace })).toBeVisible();

  // And: změny se automaticky uloží
  // autosave startuje až po prodlevě – nejdřív ji nechat uplynout
  await page.waitForTimeout(3500);
  await expect(ulozeno(page)).toHaveText("Uloženo", { timeout: 30_000 });
});

test("TS-LEC-023 Editor textu – odkaz, zalomení listu, zpět a vpřed (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ, /^1 Podklady/);
  const ed = await nacistEditor(page);

  // When: otevře Vložit odkaz bez URL
  await novyRadek(page, ed);
  await nastroj(page, "Vložit odkaz");
  const dialog = page.getByRole("dialog", { name: "Vložit odkaz" });
  // Then: Vložit je neaktivní, dokud není vyplněná URL
  await expect(dialog.getByRole("button", { name: "Vložit" })).toBeDisabled();

  // When: vyplní URL a zobrazený text a vloží odkaz
  await dialog.getByPlaceholder("https://example.com").fill(E2E_TEXT.url);
  await dialog.getByPlaceholder("Zobrazený text (volitelné)").fill(E2E_TEXT.odkaz);
  await dialog.getByRole("button", { name: "Vložit" }).click();
  // Then: v textu je odkaz s textem a adresou
  await expect(dialog).toBeHidden();
  await expect(ed.locator(`a[href="${E2E_TEXT.url}"]`, { hasText: E2E_TEXT.odkaz })).toBeVisible();

  // When: vloží odkaz bez zobrazeného textu
  await novyRadek(page, ed);
  await nastroj(page, "Vložit odkaz");
  await dialog.getByPlaceholder("https://example.com").fill("https://example.com/bez-textu");
  await dialog.getByRole("button", { name: "Vložit" }).click();
  // Then: jako text se použije URL
  await expect(ed.locator('a[href="https://example.com/bez-textu"]', { hasText: "https://example.com/bez-textu" })).toBeVisible();

  // When: otevře dialog odkazu a zruší ho
  await novyRadek(page, ed);
  await nastroj(page, "Vložit odkaz");
  await dialog.getByPlaceholder("https://example.com").fill("https://example.com/zruseno");
  await dialog.getByRole("button", { name: "Zrušit" }).click();
  // Then: odkaz se nevloží
  await expect(ed.locator('a[href="https://example.com/zruseno"]')).toHaveCount(0);

  // When: vloží zalomení listu
  const zlomy = await ed.locator("hr.page-break").count();
  await nastroj(page, /^Zalomit list/);
  // Then: v textu přibude zalomení (nová stránka příručky pro studenta)
  await expect(ed.locator("hr.page-break")).toHaveCount(zlomy + 1);

  // When: napíše text, vrátí ho tlačítkem Zpět a obnoví tlačítkem Vpřed
  await novyRadek(page, ed);
  await page.keyboard.type("E2E text ke zrušení");
  await expect(ed).toContainText("E2E text ke zrušení");
  for (let i = 0; i < 5 && (await ed.textContent())!.includes("E2E text ke zrušení"); i++) await nastroj(page, "Zpět (Ctrl+Z)");
  // Then: text zmizí a Vpřed ho vrátí
  await expect(ed).not.toContainText("E2E text ke zrušení");
  await expect(page.getByRole("button", { name: "Vpřed (Ctrl+Y)" })).toBeEnabled();
  for (let i = 0; i < 5 && !(await ed.textContent())!.includes("E2E text ke zrušení"); i++) await nastroj(page, "Vpřed (Ctrl+Y)");
  await expect(ed).toContainText("E2E text ke zrušení");
  // autosave startuje až po prodlevě – nejdřív ji nechat uplynout
  await page.waitForTimeout(3500);
  await expect(ulozeno(page)).toHaveText("Uloženo", { timeout: 30_000 });
});

test("TS-LEC-023 Editor textu – vložení obrázku a nepovolené soubory (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ, /^1 Podklady/);
  const ed = await nacistEditor(page);
  const obrazky = await ed.locator(".node-image").count();
  const dialog = page.getByRole("dialog", { name: "Vložit obrázek" });
  const vstup = dialog.locator('input[type="file"]');

  // When: otevře Vložit obrázek
  await novyRadek(page, ed);
  await nastroj(page, "Vložit obrázek");
  // Then: bez nahraného obrázku je Vložit neaktivní; vstup přijímá jen JPG, PNG, WebP a GIF
  await expect(dialog.getByRole("button", { name: "Vložit" })).toBeDisabled();
  await expect(vstup).toHaveAttribute("accept", "image/jpeg,image/png,image/webp,image/gif");

  // When: nahraje SVG (nabídka ho uvádí, výběr souborů ho ale nepovoluje)
  await vstup.setInputFiles({ name: "obrazek.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>') });
  // Then: SVG se odmítne s chybou a nejde vložit
  await expect(dialog.getByRole("button", { name: "Nahrávání…" })).toBeHidden({ timeout: 30_000 });
  await expect(dialog.getByRole("button", { name: "Vložit" })).toBeDisabled();

  // When: nahraje platný PNG a zruší dialog
  await vstup.setInputFiles("e2e/data/obrazek.png");
  await expect(dialog.getByRole("button", { name: "Vložit" })).toBeEnabled({ timeout: 30_000 });
  await dialog.getByRole("button", { name: "Zrušit" }).click();
  // Then: obrázek se nevloží
  await expect(ed.locator(".node-image")).toHaveCount(obrazky);

  // When: nahraje platný PNG a vloží ho, pak stejně GIF
  for (const soubor of ["e2e/data/obrazek.png", "e2e/data/obrazek.gif"]) {
    await novyRadek(page, ed);
    await nastroj(page, "Vložit obrázek");
    await vstup.setInputFiles(soubor);
    await expect(dialog.getByRole("button", { name: "Vložit" })).toBeEnabled({ timeout: 30_000 });
    await dialog.getByRole("button", { name: "Vložit" }).click();
    await expect(dialog).toBeHidden();
  }
  // Then: v textu přibudou dva obrázky s nahranou adresou
  await expect(ed.locator(".node-image")).toHaveCount(obrazky + 2);
  // autosave startuje až po prodlevě – nejdřív ji nechat uplynout
  await page.waitForTimeout(3500);
  await expect(ulozeno(page)).toHaveText("Uloženo", { timeout: 30_000 });
});

test("TS-LEC-023 Editor textu – obrázek větší než 10 MB (Lector)", async ({ page }) => {
  // Známá chyba BUG-003 (qa/bugs/nalezene-chyby.md): nahrávání zůstane viset na „Nahrávání…“ bez chyby,
  // požadavek se do API nedostane. Po opravě test „neočekávaně projde“ – pak řádek test.fail() smazat.
  test.fail();
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ, /^1 Podklady/);
  await novyRadek(page, editor(page));
  await nastroj(page, "Vložit obrázek");
  const dialog = page.getByRole("dialog", { name: "Vložit obrázek" });

  // When: nahraje soubor větší než 10 MB
  await dialog.locator('input[type="file"]').setInputFiles({ name: "velky.png", mimeType: "image/png", buffer: Buffer.alloc(11 * 1024 * 1024, 1) });

  // Then: nahrávání skončí chybou a obrázek nejde vložit
  await expect(dialog.getByRole("button", { name: "Nahrávání…" })).toBeHidden({ timeout: 30_000 });
  await expect(dialog.getByRole("button", { name: "Vložit" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Zrušit" }).click();
});

test("TS-LEC-023 Editor textu – změna těsně před obnovením stránky (Lector)", async ({ page }) => {
  // Známá chyba BUG-005: autosave startuje 3 s po změně a stránka nemá ochranu beforeunload –
  // obnovení/zavření stránky do 3 s změnu bez upozornění zahodí. Po opravě test „neočekávaně projde“.
  test.fail();
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ, /^1 Podklady/);
  const ed = await nacistEditor(page);
  const text = `E2E rychlá změna ${Date.now().toString(36)}`;

  // When: napíše text a hned (do 3 s) obnoví stránku
  await novyRadek(page, ed);
  await page.keyboard.type(text);
  let varovani = false;
  page.once("dialog", async (d) => {
    varovani = d.type() === "beforeunload";
    await d.dismiss();
  });
  await page.reload();

  // Then: aplikace buď varuje před odchodem, nebo změnu stihne uložit
  const ed2 = await nacistEditor(page);
  expect(varovani || (await ed2.textContent())!.includes(text)).toBe(true);
});

test("TS-LEC-023 Editor textu – úpravy zůstanou po novém načtení (Lector)", async ({ page }) => {
  // Given: předchozí testy upravily text modulu 1
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ, /^1 Podklady/);
  const ed = await nacistEditor(page);

  // Then: po novém otevření editoru je v textu všechno formátování, odkazy, zalomení i obrázky
  await expect(ed.locator("h2", { hasText: E2E_TEXT.nadpis })).toBeVisible({ timeout: 30_000 });
  await expect(ed.locator("strong", { hasText: E2E_TEXT.tucne })).toBeVisible();
  await expect(ed.locator("em", { hasText: E2E_TEXT.kurziva })).toBeVisible();
  await expect(ed.locator("u", { hasText: E2E_TEXT.podtrzene })).toBeVisible();
  await expect(ed.locator("s", { hasText: E2E_TEXT.preskrtnute })).toBeVisible();
  await expect(ed.locator("p", { hasText: E2E_TEXT.stred })).toHaveCSS("text-align", "center");
  await expect(ed.locator("p", { hasText: E2E_TEXT.vpravo })).toHaveCSS("text-align", "right");
  for (const t of E2E_TEXT.odrazky) await expect(ed.locator("ul li", { hasText: t })).toBeVisible();
  for (const t of E2E_TEXT.cisla) await expect(ed.locator("ol li", { hasText: t })).toBeVisible();
  await expect(ed.locator("blockquote", { hasText: E2E_TEXT.citace })).toBeVisible();
  await expect(ed.locator(`a[href="${E2E_TEXT.url}"]`)).toBeVisible();
  await expect(ed.locator("hr.page-break").first()).toBeAttached();
  // obrázek se musí skutečně načíst (ne rozbitá adresa)
  await expect(ed.locator("img").first()).toBeAttached();
  await expect.poll(() => ed.locator("img").first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
});

test("TS-LEC-023 Přidání nového modulu v editoru (Lector)", async ({ page }) => {
  // Given: lektor je v editoru druhého kurzu (hlavní kurz si zachová 2 moduly pro studenta)
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ_2, /^1 Podklady/);
  const kroky = page.getByRole("navigation", { name: "Tvorba kurzu" });

  // When: klikne na Přidat modul a dialog zruší
  await kroky.getByRole("button", { name: "Přidat modul" }).click();
  const dialog = page.getByRole("dialog", { name: "Přidat nový modul" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Zrušit" }).click();
  // Then: modul nepřibude
  await expect(kroky.getByRole("button", { name: /^1 Podklady 1 modul/ })).toBeVisible();

  // When: přidá modul s názvem
  await kroky.getByRole("button", { name: "Přidat modul" }).click();
  await dialog.getByPlaceholder("Název modulu").fill("E2E ručně přidaný modul");
  await dialog.getByRole("button", { name: "Přidat" }).click();

  // Then: modul je v seznamu modulů jako druhý
  await expect(kroky.getByRole("button", { name: "2. E2E ručně přidaný modul" })).toBeVisible({ timeout: 30_000 });
});
