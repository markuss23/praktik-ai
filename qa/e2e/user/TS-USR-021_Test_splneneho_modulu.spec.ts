import { test, expect } from "@playwright/test";
import { otevritModul1, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

test("TS-USR-021 Test splněného modulu (User) @prirucka", async ({ page }) => {
  // Given: student má v ukázkovém kurzu splněný modul 1
  await prihlasit(page, "USER");
  await otevritModul1(page);

  // When: otevře záložku Test
  await page.getByRole("button", { name: /^Test/ }).click();

  // Then: zobrazí se test s výsledkem a tlačítkem pro pokračování na další modul
  const testModulu = page.getByRole("region", { name: "Test modulu" });
  await expect(testModulu.getByRole("heading", { name: "Test modulu", level: 3 })).toBeVisible();
  await expect(testModulu.getByText(/^Splněno/).first()).toBeVisible({ timeout: 30_000 });
  const hotovo = page.getByRole("heading", { name: /^Modul 1 dokončen!$/ });
  await expect(hotovo).toBeVisible();
  const dalsi = page.getByRole("button", { name: /^(Pokračovat na další modul|Dokončit kurz|Zpět na kurz)$/ }).first();
  await expect(dalsi).toBeVisible();
  await snimek(page, "user/02-modul-test.png", { region: [testModulu, dalsi] });
  const modul1 = page.url();

  // When: klikne na Pokračovat na další modul
  await dalsi.click();

  // Then: otevře se další modul (nebo detail kurzu u posledního modulu)
  await expect(page).not.toHaveURL(modul1);
  await expect(page).toHaveURL(/\/modules\/\d+|\/courses\/\d+/);
});
