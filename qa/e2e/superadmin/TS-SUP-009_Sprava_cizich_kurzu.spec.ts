import { test, expect } from "@playwright/test";
import { KURZ, KURZ_2, akceKurzu, editorKurzu, pockatNaKurzy, prihlasit } from "../pomocne";

// Krok 2 životního cyklu: superadmin smí upravovat a mazat rozpracované kurzy jiných lektorů.
// Samotné smazání proběhne v úklidu (uklid.teardown.ts) – tady se jen ověří nabídka.
test("TS-SUP-009 Superadmin upraví cizí kurz a vidí Smazat v každém stavu (Superadmin)", async ({ page }) => {
  // Given: superadmin je v přehledu kurzů; kurzy běhu vlastní lektor
  await prihlasit(page, "SUPERADMIN");
  await page.goto("/admin");
  await pockatNaKurzy(page);

  // Then: u obou cizích rozpracovaných kurzů je v akcích Smazat
  for (const nazev of [KURZ, KURZ_2]) {
    const menu = await akceKurzu(page, nazev);
    await expect(menu.getByRole("menuitem", { name: "Smazat", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
  }

  // When: otevře editor cizího rozpracovaného kurzu
  await editorKurzu(page, KURZ_2, /^1 Podklady/);

  // Then: editor se otevře (lektor-vlastník není potřeba) s automatickým ukládáním
  await expect(page.getByRole("heading", { name: "Tvorba obsahu kurzu", level: 1 })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("status", { name: "Změny se ukládají automaticky" })).toBeVisible();
});
