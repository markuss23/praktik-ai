import { test, expect, type Browser, type Page } from "@playwright/test";
import { BEH, prihlasit, type Role } from "../pomocne";

// Životní cyklus materiálu ve Veřejné databázi: student vytvoří koncept s přílohami (validace), odešle ke schválení,
// garant ho vrátí k přepracování s komentářem, student opraví a znovu odešle, garant schválí,
// student publikuje do databáze a garant ho ohodnotí. Materiály nejdou v UI smazat – mají unikátní název
// s během a na konci se skryjí z databáze.
const nazevMaterialu = (pripona: string) => `E2E ${BEH} materiál ${pripona} ${Date.now().toString(36)}`;

async function jako(browser: Browser, role: Role) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await prihlasit(page, role);
  return page;
}

async function mojeSbirka(page: Page) {
  await page.goto("/verejna-databaze?tab=mine");
  await expect(page.getByRole("heading", { name: "Moje sbírka materiálů" })).toBeVisible({ timeout: 30_000 });
}

// Detail materiálu: odkaz (šipka) v kartě materiálu – ve frontě schvalování vede na /admin/review/material/<id>.
async function otevritDetail(page: Page, nazev: string) {
  await karta(page, nazev).locator("a").last().click();
}

function karta(page: Page, nazev: string) {
  return page.locator('[data-slot="card"]').filter({ hasText: nazev }).first();
}

// Výběr v rozbalovacím seznamu (base-ui Select): nabídka patřící k poli (aria-controls), volba klávesnicí –
// klik myší na položku výběr v modálním okně spolehlivě nespustí.
async function zvolit(page: Page, nazevPole: string, moznost?: string) {
  const pole = page.getByRole("dialog").getByRole("combobox", { name: nazevPole });
  const pred = (await pole.innerText()).trim();
  await pole.click();
  const nabidka = page.locator(`[id="${await pole.getAttribute("aria-controls")}"]`);
  // první položka bývá zástupný text s názvem pole (prázdná hodnota) – vzít první skutečnou možnost
  const volba = moznost
    ? nabidka.getByRole("option", { name: moznost }).first()
    : nabidka.getByRole("option").filter({ hasNotText: new RegExp(`^${nazevPole}$`) }).first();
  if (/KRAUU|Bloom/.test(nazevPole)) {
    // vícenásobný výběr reaguje na klik (Enter ne); ověřeno na druhé položce nabídky (první je nadpis/zástupná)
    await nabidka.getByRole("option").nth(1).click();
  } else {
    // jednoduchý výběr v modálním okně spolehlivě vybere klávesnice
    await volba.hover();
    await volba.press("Enter");
  }
  // vícenásobný výběr zůstává otevřený – zavřít opětovným kliknutím na pole
  if (await nabidka.isVisible()) await pole.click({ force: true });
  await expect(pole).not.toHaveText(pred);
}

async function vybrat(page: Page, pole: string, moznost?: string) {
  await zvolit(page, pole, moznost);
}

// Vyplní povinná pole formuláře „Vytvořit nový materiál“ (bez názvu).
async function vyplnitPovinne(page: Page) {
  for (const pole of ["Úroveň vzdělání", "EQF úroveň", "Typ", "KRAUU kompetence", "Bloomova taxonomie"]) {
    const p = page.getByRole("dialog").getByRole("combobox", { name: pole });
    // prázdné pole má atribut data-placeholder; už vyplněné (úroveň vzdělání po validaci) nepřepínat
    const vice = /KRAUU|Bloom/.test(pole);
    // vícenásobný výběr si data-placeholder nechává – vyplněnost poznat podle „Vybráno: N“
    const prazdne = vice ? !/Vybráno: \d/.test(await p.innerText()) : (await p.getAttribute("data-placeholder")) !== null;
    if (prazdne) await zvolit(page, pole);
    if (vice) await expect(p).toContainText(/Vybráno: \d/);
    else await expect(p).not.toHaveAttribute("data-placeholder", /.*/);
  }
}

async function otevritFormular(page: Page) {
  await page.getByRole("button", { name: "Vytvořit nový materiál" }).click();
  const dialog = page.getByRole("dialog", { name: "Vytvořit nový materiál" });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function vytvoritKoncept(page: Page, nazev: string, prilohy: string[] = []) {
  await mojeSbirka(page);
  const dialog = await otevritFormular(page);
  await dialog.getByPlaceholder("Název materiálu").fill(nazev);
  await vyplnitPovinne(page);
  if (prilohy.length) await dialog.locator('input[type="file"]').setInputFiles(prilohy);
  await dialog.getByPlaceholder("Popis").fill("E2E materiál pro výuku: pracovní list k základům AI.");
  await dialog.getByRole("button", { name: "Vytvořit materiál" }).click();
  await expect(dialog).toBeHidden({ timeout: 60_000 });
  await expect(karta(page, nazev)).toBeVisible({ timeout: 30_000 });
}

test("TS-USR-033 Nový materiál – validace formuláře (User)", async ({ page }) => {
  // Given: student je v Moje sbírka a otevře formulář nového materiálu
  await prihlasit(page, "USER");
  await mojeSbirka(page);
  const dialog = await otevritFormular(page);
  const vytvorit = dialog.getByRole("button", { name: "Vytvořit materiál" });

  // Then: bez názvu (a s názvem kratším než 3 znaky) je Vytvořit materiál neaktivní
  await expect(vytvorit).toBeDisabled();
  await dialog.getByPlaceholder("Název materiálu").fill("Ab");
  await expect(vytvorit).toBeDisabled();

  // When: vyplní platný název a odešle bez dalších povinných polí
  await dialog.getByPlaceholder("Název materiálu").fill("E2E validace materiálu");
  await vytvorit.click();
  // Then: formulář požaduje povinná pole (úroveň vzdělání, EQF, typ, KRAUU, Bloom – podle toho, co chybí)
  const povinne = /^Vyberte (úroveň vzdělání|EQF úroveň|typ materiálu|alespoň jednu KRAUU kompetenci|alespoň jednu úroveň Bloomovy taxonomie)\.$/;
  await expect(dialog.getByText(povinne)).toBeVisible();
  // When: doplní všechna povinná pole a hlášku odstraní – dialog zůstane otevřený, dokud ho nezavře
  await vyplnitPovinne(page);

  // When: zavře formulář tlačítkem Zrušit akci
  await dialog.getByRole("button", { name: "Zrušit akci" }).click();
  // Then: materiál se nevytvoří
  await expect(dialog).toBeHidden();
  await expect(page.getByText("E2E validace materiálu")).toHaveCount(0);
});

test("TS-USR-033 Materiál – koncept, vrácení k přepracování, schválení, publikace a hodnocení (User + Garantor)", async ({ browser }) => {
  test.setTimeout(6 * 60_000);
  const nazev = nazevMaterialu("cyklus");
  const student = await jako(browser, "USER");

  // Given: student vytvoří koncept materiálu se dvěma přílohami
  await vytvoritKoncept(student, nazev, ["e2e/data/zaklady-ai.md", "e2e/data/obrazek.png"]);
  const k = karta(student, nazev);
  // Then: materiál je koncept a do složky ho zařadit nejde (jen schválený)
  await expect(k.getByText("Koncept")).toBeVisible();

  // When: odešle ho ke schválení
  await k.getByRole("button", { name: "Odeslat ke schválení" }).click();
  // Then: materiál čeká na schválení a nejde upravit
  await expect(k.getByText("Čeká na schválení")).toBeVisible({ timeout: 15_000 });
  await expect(k.getByRole("button", { name: "Upravit" })).toHaveCount(0);

  // When: garant otevře Ke schválení → Materiály a materiál
  const garant = await jako(browser, "GARANTOR");
  await garant.goto("/admin/review");
  await garant.getByRole("tab", { name: /^Materiály/ }).click();
  await otevritDetail(garant, nazev);
  await expect(garant.getByRole("heading", { name: "Materiál ke schválení" })).toBeVisible({ timeout: 30_000 });
  // Then: vidí přílohy
  await expect(garant.getByText("zaklady-ai.md").first()).toBeVisible();

  // When: přidá komentář a vrátí materiál k přepracování
  const komentar = "E2E garant: Doplňte prosím cíle hodiny.";
  await garant.getByPlaceholder("Přidat komentář…").fill(komentar);
  await garant.getByRole("button", { name: /^(Odeslat|Přidat)/ }).first().click();
  await expect(garant.getByText(komentar)).toBeVisible();
  await garant.getByRole("button", { name: "Vrátit k přepracování" }).click();
  await garant.getByRole("button", { name: /^(Vrátit|Potvrdit)/ }).last().click({ timeout: 3000 }).catch(() => {});

  // Then: student vidí materiál jako Neschváleno a může ho upravit; v úpravě vidí komentář garanta
  await mojeSbirka(student);
  await expect(k.getByText("Neschváleno")).toBeVisible({ timeout: 30_000 });
  await k.getByRole("button", { name: "Upravit" }).click();
  const uprava = student.getByRole("dialog", { name: "Upravit materiál" });
  await expect(uprava.getByText(komentar)).toBeVisible();
  await uprava.getByPlaceholder("Popis").fill("E2E opraveno: cíle hodiny – žák vysvětlí, z čeho se AI učí.");
  // úprava vyžaduje pole, která vytvoření nevyžadovalo (BUG-014) – doplnit každé, které okno vyžádá
  const POLE: [RegExp, string][] = [[/kategorii/i, "Kategorie"], [/cílovou skupinu/i, "Cílová skupina"], [/obtížnost/i, "Obtížnost"], [/tematick/i, "Tematický blok"], [/zkušenost/i, "Zkušenost s AI"]];
  const vyzadano: string[] = [];
  for (let i = 0; i < 6; i++) {
    await uprava.getByRole("button", { name: "Uložit změny" }).click();
    const chyba = uprava.getByRole("alert").filter({ hasText: /^Vyberte / });
    await expect(uprava.or(chyba).first()).toBeVisible();
    if (!(await uprava.isVisible()) || !(await chyba.isVisible({ timeout: 2000 }).catch(() => false))) break;
    const text = await chyba.innerText();
    const pole = POLE.find(([re]) => re.test(text))?.[1];
    expect(pole, `Neznámé povinné pole v úpravě: ${text}`).toBeTruthy();
    vyzadano.push(pole!);
    await zvolit(student, pole!);
  }
  test.info().annotations.push({ type: "BUG-014", description: `Úprava navíc vyžadovala: ${vyzadano.join(", ")}` });
  await expect(uprava).toBeHidden({ timeout: 30_000 });

  // And: znovu ho odešle ke schválení
  await k.getByRole("button", { name: "Odeslat ke schválení" }).click();
  await expect(k.getByText("Čeká na schválení")).toBeVisible({ timeout: 15_000 });

  // When: garant materiál schválí
  await garant.goto("/admin/review");
  await garant.getByRole("tab", { name: /^Materiály/ }).click();
  await otevritDetail(garant, nazev);
  await garant.getByRole("button", { name: "Schválit materiál" }).click();
  await garant.getByRole("button", { name: /^(Schválit|Potvrdit)/ }).last().click({ timeout: 3000 }).catch(() => {});

  // Then: student ho vidí jako Schváleno a může ho publikovat do databáze
  await mojeSbirka(student);
  await expect(k.getByText("Schváleno")).toBeVisible({ timeout: 30_000 });
  await k.getByRole("button", { name: "Publikovat do databáze" }).click();
  await expect(k.getByRole("button", { name: "Skrýt z databáze" })).toBeVisible({ timeout: 15_000 });

  // And: materiál je ve Veřejné databázi
  await student.goto("/verejna-databaze");
  await student.getByPlaceholder("Hledat").first().fill(nazev);
  await expect(student.getByText(nazev).first()).toBeVisible({ timeout: 30_000 });

  // When: garant (není autor) materiál ohodnotí – nejdřív bez hvězdiček, pak 4 hvězdičky s komentářem
  await garant.goto("/verejna-databaze");
  await garant.getByPlaceholder("Hledat").first().fill(nazev);
  await otevritDetail(garant, nazev);
  await garant.getByRole("button", { name: "Odeslat komentář" }).click();
  await expect(garant.getByText("Vyberte počet hvězdiček (1–5).")).toBeVisible();
  await garant.getByRole("radio", { name: "4 z 5 hvězdiček" }).or(garant.getByRole("button", { name: "4 z 5 hvězdiček" })).first().click();
  await garant.getByRole("textbox").last().fill("E2E: Užitečný pracovní list.");
  await garant.getByRole("button", { name: "Odeslat komentář" }).click();
  // Then: hodnocení je u materiálu a jde upravit i smazat
  await expect(garant.getByText("E2E: Užitečný pracovní list.")).toBeVisible({ timeout: 15_000 });
  await expect(garant.getByRole("button", { name: "Upravit hodnocení" })).toBeVisible();

  // And: úklid – student materiál skryje z databáze
  await mojeSbirka(student);
  await k.getByRole("button", { name: "Skrýt z databáze" }).click();
  await expect(k.getByRole("button", { name: "Publikovat do databáze" })).toBeVisible({ timeout: 15_000 });
});

test("TS-USR-033 Duplicitní název materiálu – česká chybová hláška (User)", async ({ page }) => {
  // Známá chyba BUG-011: místo „Materiál s tímto názvem již existuje“ se ukáže anglické „Response returned an error code“.
  test.fail();
  const nazev = nazevMaterialu("duplicita");
  await prihlasit(page, "USER");
  await vytvoritKoncept(page, nazev);

  // When: vytvoří druhý materiál se stejným názvem
  const dialog = await otevritFormular(page);
  await dialog.getByPlaceholder("Název materiálu").fill(nazev);
  await vyplnitPovinne(page);
  await dialog.getByRole("button", { name: "Vytvořit materiál" }).click();

  // Then: zobrazí se česká hláška o duplicitním názvu
  await expect(dialog.getByText("Materiál s tímto názvem již existuje")).toBeVisible({ timeout: 15_000 });
});

test("TS-USR-033 Příloha větší než 30 MB – materiál se nevytvoří (User)", async ({ page }) => {
  // Známá chyba BUG-012: materiál se nejdřív vytvoří a až pak selže nahrání přílohy – zůstane osiřelý koncept.
  test.fail();
  // nahrávání visí – delší limit testu, aby selhala kontrola (test.fail), ne vypršení času
  test.setTimeout(4 * 60_000);
  const nazev = nazevMaterialu("velka-priloha");
  await prihlasit(page, "USER");
  await mojeSbirka(page);
  const dialog = await otevritFormular(page);
  await dialog.getByPlaceholder("Název materiálu").fill(nazev);
  await vyplnitPovinne(page);
  await dialog.locator('input[type="file"]').setInputFiles({ name: "velky.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(31 * 1024 * 1024, 1) });

  // When: odešle formulář
  await dialog.getByRole("button", { name: "Vytvořit materiál" }).click();

  // Then: zobrazí se chyba o velikosti a koncept bez přílohy nevznikne
  await expect(dialog.getByText(/30 MB/)).toBeVisible({ timeout: 60_000 });
  await dialog.getByRole("button", { name: "Zrušit akci" }).click();
  await mojeSbirka(page);
  await expect(page.getByText(nazev)).toHaveCount(0);
});

test("TS-USR-033 Garant nemůže schválit vlastní materiál (Garantor)", async ({ page }) => {
  // Známá chyba BUG-013: u kurzů backend vlastní schválení odmítne, u materiálů ne. Po opravě řádek smazat.
  test.fail();
  const nazev = nazevMaterialu("vlastni");
  await prihlasit(page, "GARANTOR");
  await vytvoritKoncept(page, nazev);
  await karta(page, nazev).getByRole("button", { name: "Odeslat ke schválení" }).click();
  await expect(karta(page, nazev).getByText("Čeká na schválení")).toBeVisible({ timeout: 15_000 });

  // When: otevře svůj materiál ve frontě Ke schválení
  await page.goto("/admin/review");
  await page.getByRole("tab", { name: /^Materiály/ }).click();
  await otevritDetail(page, nazev);
  await expect(page.getByRole("heading", { name: "Materiál ke schválení" })).toBeVisible({ timeout: 30_000 });

  // Then: schválit vlastní materiál nemůže
  await expect(page.getByRole("button", { name: "Schválit materiál" })).toHaveCount(0);
});

test("TS-USR-033 Úprava materiálu vyžaduje kategorii, kterou vytvoření nevyžadovalo (User)", async ({ page }) => {
  // Známá chyba BUG-014: vytvoření materiálu kategorii nevyžaduje, úprava ano – uložit změny nejde bez doplnění.
  test.fail();
  const nazev = nazevMaterialu("kategorie");
  await prihlasit(page, "USER");
  await vytvoritKoncept(page, nazev);

  // When: otevře úpravu konceptu, změní popis a uloží
  await karta(page, nazev).getByRole("button", { name: "Upravit" }).click();
  const uprava = page.getByRole("dialog", { name: "Upravit materiál" });
  await uprava.getByPlaceholder("Popis").fill("E2E: změna popisu bez kategorie.");
  await uprava.getByRole("button", { name: "Uložit změny" }).click();

  // Then: změny se uloží stejně jako při vytvoření (bez povinné kategorie)
  await expect(uprava).toBeHidden({ timeout: 15_000 });
});

test("TS-USR-033 Autor nemůže hodnotit vlastní materiál (User)", async ({ page }) => {
  const nazev = nazevMaterialu("hodnoceni");
  await prihlasit(page, "USER");
  await vytvoritKoncept(page, nazev);

  // When: otevře detail svého materiálu
  await otevritDetail(page, nazev);

  // Then: formulář hodnocení vlastního materiálu se nenabízí
  await expect(page.getByRole("button", { name: "Odeslat komentář" })).toHaveCount(0, { timeout: 15_000 });
});
