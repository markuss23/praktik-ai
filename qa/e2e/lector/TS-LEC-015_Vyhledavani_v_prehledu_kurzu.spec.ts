import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

test("TS-LEC-015 Vyhledávání v přehledu kurzů (Lector)", async ({ page }) => {
  // Given: lektor je v přehledu kurzů a existuje alespoň jeden kurz
  await prihlasit(page, "LECTOR");
  await page.goto("/admin");
  const hledat = page.getByPlaceholder("Hledat podle názvu…");
  const prazdno = page.getByText(/Zatím nejsou žádné kurzy/);
  await expect(hledat.or(prazdno)).toBeVisible();
  test.skip(await prazdno.isVisible(), "Žádný kurz – filtry se nezobrazují");

  // When: hledá neexistující název
  await hledat.fill("zzz-neexistujici-kurz-e2e");

  // Then: zobrazí se prázdný výsledek filtru
  await expect(page.getByText("Žádné kurzy neodpovídají zvoleným filtrům.").first()).toBeVisible();

  // When: vyhledávání vymaže
  await hledat.fill("");

  // Then: kurzy se znovu zobrazí
  await expect(page.getByText("Žádné kurzy neodpovídají zvoleným filtrům.")).toHaveCount(0);
});
