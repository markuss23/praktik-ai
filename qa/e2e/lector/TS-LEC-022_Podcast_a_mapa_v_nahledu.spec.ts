import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, editorKurzu, modulVNavigaci, nacistStav, prihlasit } from "../pomocne";

// Náhled pro studenta používá stejnou kartu materiálů jako stránka modulu u studenta (ModuleMaterialsCard).
// Kurz s materiály zůstává rozpracovaný (testovací data lektora), proto se studentský pohled ověřuje přes náhled.
test("TS-LEC-022 Podcast a myšlenková mapa v náhledu pro studenta (Lector)", async ({ page }) => {
  // Given: modul 1 kurzu má podcast a myšlenkovou mapu (TS-LEC-019, 020)
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ_UPRAVY, /^1 Podklady/);
  await expect(page.getByText("Krok 1 z 5")).toBeVisible({ timeout: 30_000 });
  // modul 1 podle názvu z vygenerování (dřív se pořadí po úpravách měnilo; TS-LEC-022 to hlídá)
  await modulVNavigaci(page, 1).click();

  // When: otevře Náhled pro studenta
  await page.getByRole("button", { name: "Náhled pro studenta" }).click();

  // Then: v modulu je přehrávač podcastu s přepisem a karta myšlenkové mapy
  const prehrat = page.getByRole("button", { name: "Přehrát podcast" });
  const mapa = page.getByRole("button", { name: "Otevřít myšlenkovou mapu" });
  await expect(prehrat.or(mapa).first()).toBeVisible({ timeout: 30_000 });
  test.skip(!(await prehrat.isVisible()) || !(await mapa.isVisible()), "Modul nemá podcast i mapu – spusťte TS-LEC-019 a 020");
  await expect(page.getByRole("button", { name: "Přepis podcastu" })).toBeVisible();

  // When: otevře přepis podcastu
  await page.getByRole("button", { name: "Přepis podcastu" }).click();

  // Then: zobrazí se přepis rozhovoru v dialogu
  const prepis = page.getByRole("dialog").filter({ hasText: /Přepis/ }).first();
  await expect(prepis).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(prepis).toBeHidden();

  // When: otevře myšlenkovou mapu
  await mapa.click();

  // Then: mapa se zobrazí v dialogu s hlavním tématem
  const dialog = page.getByRole("dialog", { name: "Myšlenková mapa" });
  await expect(dialog.getByRole("group", { name: /^Myšlenková mapa: / })).toBeVisible();
  await dialog.getByRole("button", { name: "Zavřít" }).click();
  await expect(dialog).toBeHidden();
});

test("TS-LEC-022 Pořadí modulů se po úpravách nezmění (Lector)", async ({ page }) => {
  // Given: moduly mají podcast, mapu a upravený text (krok 2); původní pořadí uložil TS-LEC-016
  const puvodni: string[] = nacistStav().moduly ?? [];
  test.skip(puvodni.length < 2, "Chybí původní pořadí modulů (TS-LEC-016)");
  await prihlasit(page, "LECTOR");
  await editorKurzu(page, KURZ_UPRAVY, /^1 Podklady/);

  // Then: navigace editoru ukazuje moduly ve stejném pořadí jako po vygenerování
  const nav = page.getByRole("navigation", { name: "Tvorba kurzu" });
  const ted = (await nav.getByRole("button", { name: /^\d+\. / }).allInnerTexts()).map((t) => t.replace(/^\s*\d+\.\s*/, "").split("\n")[0].trim());
  expect(ted).toEqual(puvodni);
});
