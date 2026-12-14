import { test, expect, type Locator, type Page } from "@playwright/test";
import { KURZ, OTAZKY, VYSLEDEK, type UzavrenaOtazka, dokoncitPrirucku, otevritKurz, otevritModul1, prihlasit, splnitPretest } from "../pomocne";

// Krok 8 životního cyklu: test modulu 1 (špatná odpověď, pak správná). Modul 2 a závěrečný test: TS-USR-031.
// Otázky zadal lektor se známou odpovědí (TS-LEC-024); pretest modulu 2 se odpovídá podle editoru lektora.

test.describe.configure({ mode: "serial" });

const odevzdat = (oblast: Page | Locator) => oblast.getByRole("button", { name: "Odevzdat" }).first();

// Zodpoví všechny otázky sady (podle textu otázky); u první otázky volitelně nejdřív špatně.
async function zodpovedetSadu(oblast: Locator, sada: UzavrenaOtazka[], prvniSpatne = false) {
  // v oblasti už můžou být výsledky jiných milníků (pretest) – čekat na nový výsledek
  const vysledky = oblast.getByText(VYSLEDEK);
  const pred = await vysledky.count();
  const hotovo = async () => (await vysledky.count()) > pred;
  const vysledek = vysledky.nth(pred);
  let spatne = prvniSpatne;
  for (let i = 0; i < sada.length * 4 && !(await hotovo()); i++) {
    await expect(odevzdat(oblast).or(vysledek).first()).toBeVisible({ timeout: 60_000 });
    if (await hotovo()) break;
    // aktuální otázka podle viditelných možností (text otázky je i v historii odpovědí)
    const index = (await Promise.all(sada.map((o) => oblast.getByRole("radio", { name: o.moznosti[0], exact: true }).isVisible()))).indexOf(true);
    expect(index, "Otázka od lektora není na obrazovce").toBeGreaterThanOrEqual(0);
    const o = sada[index];
    await oblast.getByRole("radio", { name: o.moznosti[spatne ? (o.spravna + 1) % o.moznosti.length : o.spravna], exact: true }).check();
    await odevzdat(oblast).click();
    if (spatne) {
      // Then: špatná odpověď → „Nesprávně — zkuste to znovu.“ (lektor povolil 3 pokusy)
      await expect(oblast.getByText("Nesprávně — zkuste to znovu.")).toBeVisible({ timeout: 60_000 });
      spatne = false;
      continue;
    }
    await expect(oblast.locator("button:disabled", { hasText: /^Odevzdat$/ }).or(vysledek).first()).toBeVisible({ timeout: 60_000 });
  }
  await expect(vysledek).toHaveText(/^Splněno/);
}

async function spustitTest(oblast: Locator) {
  const start = oblast.getByRole("button", { name: /^(Spustit|Projít znovu)$/ }).first();
  await expect(start.or(odevzdat(oblast)).first()).toBeVisible({ timeout: 30_000 });
  if (await start.isVisible()) await start.click();
}

test("TS-USR-020 Test modulu 1 – špatná a správná odpověď, dokončení modulu (User)", async ({ page }) => {
  test.setTimeout(5 * 60_000);

  // Given: student splnil pretest a povinné procvičování modulu 1 (TS-USR-019)
  await prihlasit(page, "USER");
  await otevritModul1(page);
  await dokoncitPrirucku(page);

  // When: klikne na Pokračovat na test
  await page.getByRole("button", { name: "Pokračovat na test" }).click();

  // Then: otevře se Test modulu s upozorněním na psané odpovědi
  const testModulu = page.getByRole("region", { name: "Test modulu" });
  await expect(testModulu.getByRole("heading", { name: "Test modulu", level: 3 })).toBeVisible();

  // When: spustí test, první otázku zodpoví nejdřív špatně, pak všechny správně
  await spustitTest(testModulu);
  await zodpovedetSadu(testModulu, OTAZKY.test1, true);

  // Then: modul je splněný – oslava „Modul 1 dokončen!“ a pokračování na další modul
  await expect(page.getByRole("heading", { name: "Modul 1 dokončen!" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Pokračovat na další modul" })).toBeVisible();
});
