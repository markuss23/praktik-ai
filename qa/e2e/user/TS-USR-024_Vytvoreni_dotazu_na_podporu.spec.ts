import { test, expect } from "@playwright/test";
import { KURZ, prihlasit } from "../pomocne";

test("TS-USR-024 Vytvoření dotazu na podporu – tiketu (User)", async ({ page }) => {
  // Given: uživatel je přihlášen a je zapsán v kurzu (TS-USR-017)
  await prihlasit(page, "USER");
  await page.goto("/moje-tikety");
  await expect(page.getByRole("heading", { name: "Moje tikety", level: 1 })).toBeVisible();
  const nazev = `Dotaz k modulu ${Date.now()}`;

  // When: klikne na Nový dotaz
  await page.getByRole("button", { name: "Nový dotaz" }).click();
  const dialog = page.getByRole("dialog", { name: "Nový dotaz" });

  // Then: Modul je neaktivní, dokud není vybrán kurz
  await expect(dialog.getByRole("combobox", { name: "Modul" })).toBeDisabled();

  // When: vybere kurz a modul, vyplní název a popis a odešle
  await dialog.getByRole("combobox", { name: "Kurz" }).click();
  const kurz = page.getByRole("option", { name: KURZ });
  test.skip(!(await kurz.isVisible()), `Student není zapsán v kurzu „${KURZ}“ – spusťte TS-USR-017`);
  await kurz.click();
  await expect(dialog.getByRole("combobox", { name: "Modul" })).toBeEnabled();
  await dialog.getByRole("combobox", { name: "Modul" }).click();
  // první volba je neaktivní zástupná položka „Vyberte…“
  await page.locator('[role="option"]:not([aria-disabled="true"])').filter({ visible: true }).first().click();
  await dialog.getByRole("textbox", { name: "Název" }).fill(nazev);
  await dialog.getByRole("textbox", { name: "Popis" }).fill("Nerozumím rozdílu mezi učením s učitelem a bez učitele.");
  await dialog.getByRole("button", { name: "Odeslat dotaz" }).click();

  // Then: dialog se zavře a tiket je mezi nevyřešenými
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("tab", { name: /^Nevyřešené/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(nazev)).toBeVisible();
});
