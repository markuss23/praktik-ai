import { test, expect } from "@playwright/test";
import { KURZ, KURZ_2, akceKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";

// Krok 3 životního cyklu: lektor odešle oba kurzy běhu ke schválení (hlavní projde vrácením a opravou, druhý rovnou schválením).
for (const nazev of [KURZ, KURZ_2]) {
  test(`TS-LEC-017 Odeslání kurzu ke schválení – ${nazev} (Lector)`, async ({ page }) => {
    // Given: lektor má vlastní kurz ve stavu Vygenerováno nebo Rozpracováno (vytvoří TS-LEC-016)
    await prihlasit(page, "LECTOR");
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
    await pockatNaKurzy(page);
    await expect(radekKurzu(page, nazev, /^(Vygenerováno|Rozpracováno)$/)).toBeVisible();

    // When: v akcích kurzu zvolí Odeslat ke schválení
    await akceKurzu(page, nazev, "Odeslat ke schválení");

    // Then: zobrazí se potvrzovací dialog s varováním, že kurz nepůjde upravovat
    const dialog = page.getByRole("dialog", { name: "Odeslat ke schválení" });
    await expect(dialog).toContainText("nebudete ho moci upravovat");

    // When: potvrdí Odeslat
    await dialog.getByRole("button", { name: "Odeslat", exact: true }).click();

    // Then: zobrazí se potvrzení, kurz má stav Ke schválení a v akcích už není volba Úpravy
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Kurz byl odeslán ke schválení.")).toBeVisible();
    await expect(radekKurzu(page, nazev, "Ke schválení")).toBeVisible();
    const menu = await akceKurzu(page, nazev);
    await expect(menu.getByRole("menuitem", { name: "Úpravy" })).toHaveCount(0);
    await expect(menu.getByRole("menuitem", { name: "Odeslat ke schválení" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    // And: editace je zamčená s vysvětlením
    await radekKurzu(page, nazev, "Ke schválení").getByRole("cell").first().click();
    await expect(page.getByText(/Kurz čeká na schválení/).first()).toBeVisible();
  });
}
