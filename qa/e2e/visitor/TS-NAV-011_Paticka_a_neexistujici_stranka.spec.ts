import { test, expect } from "@playwright/test";

// Patička a stránka 404 pro návštěvníka.
test("TS-NAV-011 Neexistující stránka – 404 s odkazy zpět (Návštěvník)", async ({ page }) => {
  // When: otevře neexistující adresu
  await page.goto("/tato-stranka-neexistuje-e2e");
  // Then: zobrazí se stránka 404 s rysem a odkazy Zpět na úvod a Prohlédnout kurzy
  await expect(page.getByText("Rys hledal všude, ale tuhle stránku nenašel")).toBeVisible();
  await page.getByRole("link", { name: "Prohlédnout kurzy" }).click();
  // Then: odkaz vede na přehled kurzů
  await expect(page).toHaveURL(/\/courses$/);
  await page.goto("/tato-stranka-neexistuje-e2e");
  await page.getByRole("link", { name: "Zpět na úvod" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("TS-NAV-011 Odkazy v patičce vedou na existující stránky (Návštěvník)", async ({ page }) => {
  // Známá chyba BUG-006: „Ochrana údajů“ vede na /ochrana-udaju (404). Po opravě řádek smazat.
  test.fail();
  await page.goto("/");
  const paticka = page.getByRole("contentinfo");
  const odkazy = paticka.getByRole("link").filter({ hasNotText: /@/ });
  await expect(odkazy.first()).toBeVisible();
  // vnitřní odkazy (href začíná „/“) – každý musí otevřít stránku bez 404
  const adresy = [...new Set((await odkazy.evaluateAll((a) => a.map((x) => x.getAttribute("href") ?? ""))).filter((h) => h.startsWith("/")))];
  expect(adresy.length).toBeGreaterThan(0);
  const rozbite: string[] = [];
  for (const adresa of adresy) {
    await page.goto(adresa);
    if (await page.getByText("Rys hledal všude, ale tuhle stránku nenašel").isVisible()) rozbite.push(adresa);
  }
  // Then: žádný odkaz nevede na 404 (BUG-006: „Ochrana údajů“ → /ochrana-udaju)
  expect(rozbite, "Odkazy v patičce vedoucí na 404").toEqual([]);
});
