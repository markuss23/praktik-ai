import { test, expect } from "@playwright/test";
import { KURZ_STUDENT, kartaKurzu } from "../pomocne";
import { snimek } from "../snimek";

test("TS-NAV-005 Přehled a detail kurzu bez přihlášení (Návštěvník) @prirucka", async ({ page }) => {
  // Given: nepřihlášený návštěvník otevře Přehled kurzů
  await page.goto("/kurzy");
  await expect(page.getByRole("heading", { name: "Kurzy", level: 1 })).toBeVisible();

  // Then: karta kurzu má název, stav „Nezapsáno“ a výzvu Zobrazit kurz
  const karta = kartaKurzu(page);
  const nazev = karta.getByRole("heading", { name: KURZ_STUDENT });
  const prubeh = karta.getByText("Nezapsáno");
  const zobrazit = karta.getByText("Zobrazit kurz");
  for (const prvek of [nazev, prubeh, zobrazit]) await expect(prvek).toBeVisible();
  await snimek(page, "navstevnik/02-katalog-kurzu.png", { region: karta, annotate: [nazev, prubeh, zobrazit] });

  // When: otevře detail kurzu
  await karta.click();

  // Then: zobrazí se název, popis a zařazení kurzu; moduly jsou zamčené („Zapište se“)
  const nadpis = page.getByRole("heading", { name: KURZ_STUDENT, level: 1 });
  await expect(nadpis).toBeVisible();
  await expect(page).toHaveURL(/\/courses\/\d+/);
  const zapisteSe = page.getByText("Zapište se").first();
  await expect(zapisteSe).toBeVisible();

  // And: nepřihlášený nevidí tlačítko pro zápis a moduly nejdou otevřít
  await expect(page.getByRole("button", { name: "Zapsat se do kurzu" })).toHaveCount(0);
  await expect(page.locator('a[href^="/modules/"]')).toHaveCount(0);
  await snimek(page, "navstevnik/02-detail-kurzu.png", {
    region: [nadpis, page.getByText(/^Úvod do umělé inteligence pro budoucí/).first(), zapisteSe],
    annotate: [nadpis, page.getByRole("main").getByRole("listitem").first(), zapisteSe],
  });
});
