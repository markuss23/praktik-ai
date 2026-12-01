import { test, expect } from "@playwright/test";
import { KURZ, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

test("TS-LEC-006 Statistiky mých kurzů (Lector) @prirucka", async ({ page }) => {
  // Given: lektor je přihlášen v administraci a má alespoň jeden kurz
  await prihlasit(page, "LECTOR");
  await page.goto("/admin");

  // When: v menu zvolí Statistiky
  await page.getByRole("link", { name: "Statistiky" }).click();

  // Then: zobrazí se statistiky jen jeho kurzů
  await expect(page).toHaveURL(/\/admin\/stats/);
  await expect(page.getByRole("heading", { name: "Statistiky mých kurzů", level: 1 })).toBeVisible();
  const detail = page.getByRole("heading", { name: /^Detail kurzů \(\d+\)$/ });
  await expect(detail.or(page.getByText("Zatím nemáte žádné kurzy."))).toBeVisible();
  test.skip(!(await detail.isVisible()), "Lektor nemá žádný kurz – spusťte TS-LEC-016");
  await expect(page.getByRole("heading", { name: KURZ, level: 4 }).first()).toBeVisible();
  const obdobi = page.getByRole("button", { name: "30 dní" });
  const filtr = page.getByRole("button", { name: "Všechny kurzy" });
  const souhrn = page.getByText("Filtrované kurzy");
  await snimek(page, "lector/04-statistiky.png", {
    region: [page.getByRole("heading", { name: "Statistiky mých kurzů" }), page.getByText(/Průměrná úspěšnost/i).first().locator("xpath=ancestor::*[2]"), filtr],
    annotate: [obdobi, filtr, souhrn],
  });

  // When: přepne filtr na Publikované
  await page.getByRole("button", { name: "Publikované", exact: true }).click();

  // Then: v detailu zůstanou jen publikované kurzy
  const karty = page.getByRole("button").filter({ has: page.getByRole("heading", { level: 4 }) });
  await expect(karty.filter({ hasText: "○ Nepublikováno" })).toHaveCount(0);
});
