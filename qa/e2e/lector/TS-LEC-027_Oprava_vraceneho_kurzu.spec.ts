import { test, expect } from "@playwright/test";
import { KURZ, akceKurzu, editorKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";

// Krok 5 životního cyklu: garant vrátil hlavní kurz k úpravám s komentářem (TS-GAR-008).
// Lektor si komentář přečte, odpoví, opraví text, označí komentář jako vyřešený a kurz znovu odešle.
const KOMENTAR = "Doplňte prosím do příručky příklad z praxe základní školy.";
const ODPOVED = "E2E: Příklad z praxe základní školy jsem doplnil na konec modulu.";
const OPRAVA = "E2E příklad z praxe ZŠ: žáci 8. třídy porovnají odpověď chatbota s učebnicí a hledají chyby.";

test("TS-LEC-027 Oprava vráceného kurzu a opětovné odeslání (Lector)", async ({ page }) => {
  test.setTimeout(5 * 60_000);

  // Given: lektor má kurz vrácený k úpravám (stav Rozpracováno) s komentářem garanta
  await prihlasit(page, "LECTOR");
  await page.goto("/admin");
  await pockatNaKurzy(page);
  await expect(radekKurzu(page, KURZ, "Rozpracováno")).toBeVisible();

  // When: otevře editor a najde modul s komentářem (tlačítko Komentáře s počtem nevyřešených)
  await editorKurzu(page, KURZ, /^1 Podklady/);
  const tlacitko = page.getByRole("button", { name: /^Komentáře ke schválení, nevyřešené: \d+/ });
  const moduly = page.getByRole("navigation", { name: "Tvorba kurzu" }).getByRole("button", { name: /^\d+\. / });
  for (let i = 0; i < (await moduly.count()) && !(await tlacitko.isVisible()); i++) {
    await moduly.nth(i).click();
    await page.waitForTimeout(1500);
  }
  await expect(tlacitko).toHaveAccessibleName("Komentáře ke schválení, nevyřešené: 1");
  if ((await tlacitko.getAttribute("aria-pressed")) !== "true") await tlacitko.click();

  // Then: panel ukazuje komentář garanta, autora a počet vyřešených 0/1
  const panel = page.getByRole("dialog", { name: /^Komentáře ke schválení/ });
  await expect(panel.getByText(KOMENTAR)).toBeVisible();
  await expect(panel.getByText("Vyřešeno v celém kurzu: 0/1")).toBeVisible();

  // When: odpoví na komentář
  await panel.getByRole("button", { name: "Odpovědět" }).click();
  await panel.getByPlaceholder("Napište odpověď...").fill(ODPOVED);
  await panel.getByRole("button", { name: /^Odeslat/ }).click();
  // Then: odpověď je v panelu pod komentářem
  await expect(panel.getByText(ODPOVED)).toBeVisible();

  // When: označí komentář jako vyřešený, pak zase jako nevyřešený a znovu jako vyřešený
  await panel.getByRole("button", { name: "Označit jako vyřešené" }).click();
  await expect(panel.getByText("Vyřešeno v celém kurzu: 1/1")).toBeVisible();
  await panel.getByRole("button", { name: "Označit jako nevyřešené" }).click();
  await expect(panel.getByText("Vyřešeno v celém kurzu: 0/1")).toBeVisible();
  await panel.getByRole("button", { name: "Označit jako vyřešené" }).click();
  // Then: počítadlo je 1/1 a panel radí znovu odeslat kurz z přehledu
  await expect(panel.getByText("Vyřešeno v celém kurzu: 1/1")).toBeVisible();
  await expect(panel.getByText(/Kurz můžete znovu odeslat ke schválení v přehledu kurzů/)).toBeVisible();

  // When: zavře panel a doplní požadovaný příklad do textu modulu
  await panel.getByRole("button", { name: "Zavřít komentáře" }).click();
  const ed = page.locator(".ProseMirror").first();
  await ed.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type(OPRAVA);
  // autosave startuje až 3 s po poslední změně
  await page.waitForTimeout(3500);
  await expect(page.getByRole("status", { name: "Změny se ukládají automaticky" })).toHaveText("Uloženo", { timeout: 30_000 });

  // And: v přehledu kurzů kurz znovu odešle ke schválení
  await page.goto("/admin");
  await pockatNaKurzy(page);
  await akceKurzu(page, KURZ, "Odeslat ke schválení");
  const dialog = page.getByRole("dialog", { name: "Odeslat ke schválení" });
  await dialog.getByRole("button", { name: "Odeslat", exact: true }).click();

  // Then: kurz je znovu ve stavu Ke schválení
  await expect(dialog).toBeHidden();
  await expect(radekKurzu(page, KURZ, "Ke schválení")).toBeVisible();
});
