import { test, expect } from "@playwright/test";
import { KURZ_STUDENT, otevritKurz, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

// Garant není v ukázkovém kurzu zapsán – vidí stejný detail jako nezapsaný student. Nezapisuje se.
test("TS-GAR-012 Detail kurzu nezapsaného uživatele (Garantor) @prirucka", async ({ page }) => {
  // Given: přihlášený uživatel, který není zapsán v ukázkovém kurzu
  await prihlasit(page, "GARANTOR");

  // When: otevře detail kurzu
  await otevritKurz(page);
  await page.evaluate(() => window.scrollTo(0, 0));

  // Then: zobrazí se tlačítko Zapsat se do kurzu a moduly jsou zamčené
  const zapsat = page.getByRole("button", { name: "Zapsat se do kurzu" });
  await expect(zapsat).toBeVisible();
  await expect(page.getByText("Zapište se").first()).toBeVisible();
  // výřez bez hlavičky – jinak by byl vidět účet garanta
  await snimek(page, "user/02-detail-kurzu-zapis.png", {
    region: [page.getByRole("main").getByRole("link", { name: "Home" }).first(), page.getByRole("heading", { name: KURZ_STUDENT, level: 1 }), zapsat, page.getByText(/^Úvod do umělé inteligence pro budoucí/).first()],
    annotate: [zapsat],
  });
});
