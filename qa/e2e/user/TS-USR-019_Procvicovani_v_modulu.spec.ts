import { test, expect, type Locator, type Page } from "@playwright/test";
import { OTAZKY, VYSLEDEK, type UzavrenaOtazka, dokoncitPrirucku, napsatOdpoved, odpovediPretestu, otevritModul1, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

// Krok 8 životního cyklu: student prochází procvičování modulu 1 nastavené lektorem (TS-LEC-024):
// pretest (2 uzavřené + otevřená, hodnotí AI), povinné uzavřené otázky se známou odpovědí (2 pokusy, 50 %),
// nepovinné AI uzavřené a otevřené otázky a sokratovský dialog.

test.describe.configure({ mode: "serial" });

const odevzdat = (oblast: Page | Locator) => oblast.getByRole("button", { name: "Odevzdat" }).first();

async function otevritProcvicovani(page: Page) {
  await prihlasit(page, "USER");
  await otevritModul1(page);
  await dokoncitPrirucku(page);
}

// Rozbalí formát v „Další procvičování“ a spustí ho (Spustit / Projít znovu / Začít rozhovor / Nový rozhovor).
async function spustitFormat(page: Page, format: string) {
  const hlavicka = page.getByRole("button", { name: new RegExp(`^${format} (Povinné|Nepovinné)`) });
  if ((await hlavicka.getAttribute("aria-expanded")) !== "true") await hlavicka.click();
  const start = page.getByRole("button", { name: /^(Spustit|Projít znovu|Začít rozhovor|Nový rozhovor)$/ }).filter({ visible: true }).first();
  // rozpracovaný pokus pokračuje rovnou otázkou (bez tlačítka spuštění)
  const rozbehnuty = odevzdat(page).or(page.getByPlaceholder(/^Napište (svou )?odpověď/)).filter({ visible: true }).first();
  await expect(start.or(rozbehnuty).first()).toBeVisible({ timeout: 30_000 });
  if (await start.isVisible()) await start.click();
}

// Odpoví na uzavřenou otázku: najde ji podle textu v sadě a zvolí správnou nebo (spatne=true) jinou možnost.
async function odpovedetUzavrenou(page: Page, sada: UzavrenaOtazka[], spatne = false) {
  await expect(odevzdat(page)).toBeVisible({ timeout: 60_000 });
  // aktuální otázka podle viditelných možností (text otázky je i v historii odpovědí)
  const viditelna = (await Promise.all(sada.map((o) => page.getByRole("radio", { name: o.moznosti[0], exact: true }).isVisible()))).indexOf(true);
  expect(viditelna, "Otázka od lektora není na obrazovce").toBeGreaterThanOrEqual(0);
  const o = sada[viditelna];
  const index = spatne ? (o.spravna + 1) % o.moznosti.length : o.spravna;
  const volba = page.getByRole("radio", { name: o.moznosti[index], exact: true });
  // Then: Odevzdat je neaktivní, dokud není vybraná odpověď
  await expect(odevzdat(page)).toBeDisabled();
  await volba.check();
  await expect(volba).toBeChecked();
  await odevzdat(page).click();
  return o;
}

test("TS-USR-019 Procvičování – pretest se špatnou a správnou odpovědí (User)", async ({ page }) => {
  test.setTimeout(10 * 60_000);

  // Given: student dočetl příručku modulu 1
  await otevritProcvicovani(page);
  const pretest = page.getByRole("region", { name: "Pretest" });
  const naTest = page.getByRole("button", { name: "Pokračovat na test" });
  const { uzavrene, vzor } = odpovediPretestu(1);

  // Then: pretest se spustí sám; další procvičování a test jsou zamčené, dokud pretest není splněný
  await expect(odevzdat(pretest)).toBeVisible({ timeout: 3 * 60_000 });
  await expect(naTest).toBeDisabled();
  await expect(page.getByText("Nejdřív splňte pretest.").first()).toBeVisible();

  const vysledek = pretest.getByText(VYSLEDEK);
  let spatnaZkousena = false;
  for (let i = 0; i < 12 && !(await vysledek.isVisible()); i++) {
    await expect(odevzdat(pretest).or(vysledek).first()).toBeVisible({ timeout: 3 * 60_000 });
    if (await vysledek.isVisible()) break;
    const otevrena = pretest.getByPlaceholder("Napište svou odpověď...");
    if (await otevrena.isVisible()) {
      // When: zkusí do otevřené odpovědi vložit text ze schránky
      await otevrena.focus();
      await otevrena.evaluate((el) => {
        const dt = new DataTransfer();
        dt.setData("text/plain", "vložený text");
        el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      });
      // Then: vkládání je blokované s vysvětlením
      await expect(otevrena).toHaveValue("");
      await expect(page.getByText(/Kopírování a vkládání je vypnuté/).first()).toBeVisible();
      // When: napíše vzorovou odpověď lektora lidským tempem
      await napsatOdpoved(page, vzor);
    } else {
      const spravna = (await Promise.all(uzavrene.map((o) => pretest.getByRole("radio", { name: o, exact: true }).isVisible()))).indexOf(true);
      expect(spravna, "Správná odpověď pretestu z editoru lektora není mezi možnostmi").toBeGreaterThanOrEqual(0);
      if (!spatnaZkousena) {
        // When: u první uzavřené otázky nejdřív zvolí špatnou odpověď
        await pretest.getByRole("radio").filter({ hasNotText: uzavrene[spravna] }).and(pretest.getByRole("radio", { checked: false })).first().check().catch(async () => {
          const vsechny = pretest.getByRole("radio");
          for (let r = 0; r < (await vsechny.count()); r++) {
            if ((await vsechny.nth(r).getAttribute("aria-label")) !== uzavrene[spravna] && !(await vsechny.nth(r).textContent())?.includes(uzavrene[spravna])) {
              await vsechny.nth(r).check();
              break;
            }
          }
        });
        await odevzdat(pretest).click();
        // Then: zobrazí se „Nesprávně — zkuste to znovu.“ a otázka zůstane
        await expect(pretest.getByText("Nesprávně — zkuste to znovu.")).toBeVisible({ timeout: 60_000 });
        spatnaZkousena = true;
      }
      // When: zvolí správnou odpověď
      await pretest.getByRole("radio", { name: uzavrene[spravna], exact: true }).check();
    }
    await expect(odevzdat(pretest)).toBeEnabled();
    await odevzdat(pretest).click();
    await expect(pretest.locator("button:disabled", { hasText: /^Odevzdat$/ }).or(vysledek).first()).toBeVisible({ timeout: 3 * 60_000 });
  }

  // Then: pretest je splněný (AI uznala vzorovou odpověď) a odemkne se další procvičování
  await expect(vysledek).toHaveText(/^Splněno/, { timeout: 3 * 60_000 });
  await expect(page.getByText("Nejdřív splňte pretest.")).toHaveCount(0);
  // test je pořád zamčený – nejdřív povinné uzavřené otázky
  await expect(naTest).toBeDisabled();
  await expect(page.getByText("Test se odemkne po splnění povinných částí procvičování.")).toBeVisible();
});

test("TS-USR-019 Procvičování – povinné uzavřené otázky a vyčerpané pokusy (User)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await otevritProcvicovani(page);

  // When: spustí povinné Uzavřené otázky
  await spustitFormat(page, "Uzavřené otázky");

  // And: první otázku zodpoví správně, druhou dvakrát špatně (lektor povolil 2 pokusy)
  const prvni = await odpovedetUzavrenou(page, OTAZKY.procvicovani1);
  const druha = OTAZKY.procvicovani1.find((o) => o !== prvni)!;
  await expect(page.getByText(druha.otazka).first()).toBeVisible({ timeout: 60_000 });
  await odpovedetUzavrenou(page, [druha], true);
  // Then: po prvním špatném pokusu může zkusit znovu
  await expect(page.getByText("Nesprávně — zkuste to znovu.")).toBeVisible({ timeout: 60_000 });
  await odpovedetUzavrenou(page, [druha], true);

  // Then: pokusy došly, výsledek je 1 z 2 = 50 % → splněno (práh lektora 50 %)
  const vysledek = page.getByText(VYSLEDEK).last();
  await expect(vysledek).toBeVisible({ timeout: 60_000 });
  await expect(vysledek).toHaveText(/^Splněno/);
  await expect(page.getByText(/Vaše odpověď:/).first()).toBeVisible();

  // And: povinná část je splněná – test modulu se odemkne
  await expect(page.getByRole("button", { name: /^Uzavřené otázky Povinné.*splněno/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pokračovat na test" })).toBeEnabled();
  await snimek(page, "user/02-modul-procvicovani.png", { annotate: [page.getByRole("button", { name: "Pokračovat na test" })] });
});

test("TS-USR-019 Procvičování – uzavřené otázky generované AI (User)", async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await otevritProcvicovani(page);

  // When: spustí nepovinné Uzavřené otázky generované AI
  await spustitFormat(page, "Uzavřené otázky generované AI");

  // Then: AI připraví otázky (hláška o přípravě), pak se zobrazí první otázka
  await expect(page.getByText(/Připravuji otázky/).or(odevzdat(page)).first()).toBeVisible({ timeout: 60_000 });
  await expect(odevzdat(page)).toBeVisible({ timeout: 5 * 60_000 });

  // When: odpovídá na všechny otázky (správnou odpověď AI otázek nezná – volí první možnost)
  const vysledek = page.getByText(VYSLEDEK).last();
  for (let i = 0; i < 20 && !(await vysledek.isVisible()); i++) {
    if (!(await odevzdat(page).isEnabled().catch(() => false)) && !(await page.getByRole("radio").first().isVisible())) {
      await expect(page.getByRole("radio").first().or(vysledek).first()).toBeVisible({ timeout: 60_000 });
      continue;
    }
    await page.getByRole("radio").first().check();
    await odevzdat(page).click();
    await expect(page.locator("button:disabled", { hasText: /^Odevzdat$/ }).or(vysledek).first()).toBeVisible({ timeout: 60_000 });
  }

  // Then: zobrazí se vyhodnocení; při nesplnění lze otázky projít znovu
  await expect(vysledek).toBeVisible();
  if ((await vysledek.innerText()).startsWith("Nesplněno")) await expect(page.getByRole("button", { name: /^(Projít znovu|Zkusit znovu)$/ }).first()).toBeVisible();
});

test("TS-USR-019 Procvičování – otevřené otázky generované AI (User)", async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await otevritProcvicovani(page);

  // When: spustí nepovinné Otevřené otázky generované AI
  await spustitFormat(page, "Otevřené otázky generované AI");

  // Then: AI vygeneruje otázku s polem pro psanou odpověď; Odevzdat je bez textu neaktivní
  const pole = page.getByPlaceholder("Napište svou odpověď...").first();
  await expect(pole).toBeVisible({ timeout: 5 * 60_000 });
  await expect(odevzdat(page)).toBeDisabled();

  // When: zkusí odpověď vložit ze schránky
  await pole.focus();
  await pole.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "vložená odpověď");
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  // Then: vložení je zablokované s vysvětlením
  await expect(pole).toHaveValue("");
  await expect(page.getByText(/Kopírování a vkládání je vypnuté/).first()).toBeVisible();

  // When: napíše odpověď vlastními slovy a odevzdá ji
  await napsatOdpoved(
    page,
    "Strojové učení znamená, že se model učí z dat, ne z pravidel. Když jsou data zkreslená nebo neúplná, model chyby převezme, proto výstupy ověřuji.",
  );
  await expect(odevzdat(page)).toBeEnabled();
  await odevzdat(page).click();

  // Then: AI odpověď vyhodnotí – zobrazí se zpětná vazba nebo další otázka a nakonec výsledek
  await expect(page.getByText(/Vaše odpověď:/).first().or(page.getByText(VYSLEDEK).last())).toBeVisible({ timeout: 4 * 60_000 });
  await expect(page.getByText(/Nepodařilo se vyhodnotit odpověď|AI teď neodpověděla/)).toHaveCount(0);
});

test("TS-USR-019 Procvičování – sokratovský dialog (User)", async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await otevritProcvicovani(page);

  // When: rozbalí Sokratovský dialog a začne rozhovor
  await spustitFormat(page, "Sokratovský dialog AI");

  // Then: AI vybere téma a položí první otázku
  await expect(page.getByText(/AI · otázka 1/).first()).toBeVisible({ timeout: 5 * 60_000 });

  // When: odpovídá na otázky (Ctrl+Enter odešle) – lektor nastavil 1–2 kola
  const souhrn = page.getByText("Shrnutí rozhovoru");
  for (let kolo = 0; kolo < 4 && !(await souhrn.isVisible()); kolo++) {
    const pole = page.getByPlaceholder("Napište odpověď…").first();
    await expect(pole.or(souhrn).first()).toBeVisible({ timeout: 3 * 60_000 });
    if (await souhrn.isVisible()) break;
    await pole.click();
    await pole.pressSequentially("Model se učí z dat, proto chyby v datech převezme. Výstup AI je nutné ověřit u spolehlivého zdroje.", { delay: 60 });
    await page.keyboard.press("Control+Enter");
    await expect(page.getByPlaceholder("Počkejte na otázku…").or(souhrn).first()).toBeVisible({ timeout: 60_000 }).catch(() => {});
  }

  // Then: rozhovor skončí shrnutím s výsledkem (při nesplnění s nabídkou nového rozhovoru)
  await expect(souhrn).toBeVisible({ timeout: 3 * 60_000 });
  const vysledek = page.getByText(VYSLEDEK).last();
  await expect(vysledek).toBeVisible();
  await expect(page.getByText("Rozhovor je u konce, shrnutí najdete výše.")).toBeVisible();
  if ((await vysledek.innerText()).startsWith("Nesplněno")) await expect(page.getByRole("button", { name: "Nový rozhovor" })).toBeVisible();
});
