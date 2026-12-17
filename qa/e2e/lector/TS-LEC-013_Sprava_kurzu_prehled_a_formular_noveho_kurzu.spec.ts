import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

test("TS-LEC-013 Správa kurzů – přehled a formulář nového kurzu (Lector)", async ({ page }) => {
  // Given: lektor je přihlášen a otevře administraci
  await prihlasit(page, "LECTOR");
  await page.goto("/admin");

  // Then: zobrazí se přehled kurzů
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();

  // When: zvolí Přidat kurz → Pomocí AI
  await page.getByRole("button", { name: "Přidat kurz" }).click();
  await page.getByText("Pomocí AI").click();

  // Then: otevře se formulář popisu kurzu
  await expect(page).toHaveURL(/view=course-ai-create/);
  await expect(page.getByPlaceholder("Výběr zrn kávy")).toBeVisible();

  // When: klikne na Zpět
  await page.getByRole("button", { name: "Zpět" }).click();

  // Then: vrátí se na přehled kurzů, nic se nevytvořilo
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
});
