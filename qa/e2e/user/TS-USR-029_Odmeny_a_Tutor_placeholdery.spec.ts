import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Po implementaci stránek nahradit funkčními scénáři.
test("TS-USR-029 Odměny a Tutor – rozpracované stránky (User)", async ({ page }) => {
  // Given: uživatel je přihlášen
  await prihlasit(page, "USER");
  const hlavicka = page.getByRole("banner");

  // When: klikne na Odměny a poté na Tutor
  // Then: obě stránky ukážou nadpis a text „Tato stránka bude brzy implementována“
  for (const [nazev, url] of [["Odměny", /\/odmeny/], ["Tutor", /\/tutor/]] as const) {
    await hlavicka.getByRole("link", { name: nazev }).first().click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { name: nazev, level: 1 })).toBeVisible();
    await expect(page.getByText("Tato stránka bude brzy implementována")).toBeVisible();
  }
});
