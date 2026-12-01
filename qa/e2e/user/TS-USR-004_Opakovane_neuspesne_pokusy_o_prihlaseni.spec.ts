import { test, expect } from "@playwright/test";
import { BEH, chybovaHlaska, odhlasitTlacitko, otevritPrihlaseni, zadatUdaje } from "../pomocne";
import { kcAdminDostupny, kcPrihlasit, kcZalozit } from "../keycloak";

// Opakované neúspěšné pokusy o přihlášení. Na dočasném účtu „e2e-…“ (smaže ho úklid), aby případná blokace
// nezamkla testovacího studenta. Scénář čeká dočasné zablokování účtu po překročení limitu (Keycloak Brute Force).
test("TS-USR-004 Opakované neúspěšné pokusy o přihlášení (User)", async ({ page, browser }) => {
  // Známá chyba BUG-015: realm nemá zapnutou Brute Force Detection – účet se nezablokuje. Po opravě řádek smazat.
  test.fail();
  test.skip(!kcAdminDostupny(), "Chybí E2E_KC_ADMIN_* pro založení dočasného účtu");
  test.setTimeout(3 * 60_000);
  const login = `e2e-${BEH}-pokusy${Date.now().toString(36)}`.toLowerCase();
  const heslo = "E2e-Heslo-2026!";

  // Given: uživatel má platný účet s rolí user
  await kcPrihlasit(page);
  await kcZalozit(page, { login, heslo, email: `${login}@example.cz`, jmeno: "Pokusy", prijmeni: "E2E", role: "user" });
  const ctx = await browser.newContext();
  const app = await ctx.newPage();

  // When: šestkrát zadá platné jméno a špatné heslo
  await otevritPrihlaseni(app);
  for (let i = 1; i <= 6; i++) {
    await zadatUdaje(app, login, `spatne-heslo-${i}`);
    // Then: po každém pokusu je hláška o neplatných údajích a uživatel není přihlášen
    await expect(chybovaHlaska(app).first()).toBeVisible();
    await expect(odhlasitTlacitko(app)).toHaveCount(0);
  }

  // When: hned potom zadá správné heslo
  await zadatUdaje(app, login, heslo);

  // Then: účet je dočasně zablokovaný – přihlášení neprojde a systém o tom informuje
  await expect(chybovaHlaska(app).first()).toBeVisible({ timeout: 15_000 });
  await expect(odhlasitTlacitko(app)).toHaveCount(0);
  await ctx.close();
});
