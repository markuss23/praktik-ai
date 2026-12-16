import { test, expect, type Locator, type Page } from "@playwright/test";
import { KURZ, OTAZKY, VYSLEDEK, type UzavrenaOtazka, dokoncitPrirucku, otevritKurz, otevritModul1, prihlasit, splnitPretest } from "../pomocne";

// Krok 8 životního cyklu (na konci): student dokončí modul 2 a závěrečný test – kurz je dokončený.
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

test("TS-USR-031 Modul 2 – příručka, pretest, procvičování a test (User)", async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await prihlasit(page, "USER");

  // Given: modul 1 je dokončený – detail kurzu ukazuje modul 2 jako aktuální
  await otevritKurz(page, KURZ);
  await expect(page.getByText("Dokončeno").first()).toBeVisible();
  await page.getByRole("link").filter({ hasText: "Aktuálně studujete" }).first().click();
  await expect(page.getByRole("button", { name: /^Příručka/ })).toBeVisible({ timeout: 30_000 });

  // When: dočte příručku a splní pretest modulu 2
  await dokoncitPrirucku(page);
  const pretest = page.getByRole("region", { name: "Pretest" });
  await expect(pretest).toBeVisible({ timeout: 30_000 });
  await expect(pretest.getByRole("button", { name: "Odevzdat" }).or(pretest.getByText(/^Splněno/)).first()).toBeVisible({ timeout: 3 * 60_000 });
  if (!(await pretest.getByText(/^Splněno/).first().isVisible())) await splnitPretest(page, 2);
  await expect(page.getByRole("region", { name: "Pretest" }).getByText(/^Splněno/).first()).toBeVisible();

  // Then: vypnutý formát (AI otevřené otázky, TS-LEC-024) se studentovi nenabízí
  await expect(page.getByRole("button", { name: /^Otevřené otázky generované AI/ })).toHaveCount(0);

  // When: splní povinné uzavřené otázky procvičování
  const hlavicka = page.getByRole("button", { name: /^Uzavřené otázky Povinné/ });
  if ((await hlavicka.getAttribute("aria-expanded")) !== "true") await hlavicka.click();
  await spustitTest(page.locator("main"));
  await zodpovedetSadu(page.locator("main"), OTAZKY.procvicovani2);

  // And: pokračuje na test modulu a splní ho
  await page.getByRole("button", { name: "Pokračovat na test" }).click();
  const testModulu = page.getByRole("region", { name: "Test modulu" });
  await spustitTest(testModulu);
  await zodpovedetSadu(testModulu, OTAZKY.test2);

  // Then: modul 2 je dokončený; po posledním modulu se nabízí návrat na kurz / dokončení kurzu
  await expect(page.getByRole("heading", { name: "Modul 2 dokončen!" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /^(Zpět na kurz|Dokončit kurz)$/ }).first()).toBeVisible();
});

test("TS-USR-031 Závěrečný test kurzu a dokončení kurzu (User)", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await prihlasit(page, "USER");

  // Given: všechny moduly jsou dokončené – závěrečný test je odemčený
  await otevritKurz(page, KURZ);
  const zaverecny = page.getByRole("region", { name: /Závěrečný test kurzu/ }).or(page.locator("section, div").filter({ has: page.getByText("Závěrečný test kurzu") }).last());
  await expect(page.getByText("Odemkne se po dokončení všech modulů.")).toHaveCount(0);

  // When: spustí závěrečný test a zodpoví ho
  await spustitTest(zaverecny);
  await zodpovedetSadu(zaverecny, OTAZKY.zaverecny);

  // Then: kurz je dokončený
  await expect(page.getByText("Kurz dokončen").first()).toBeVisible({ timeout: 30_000 });
});
