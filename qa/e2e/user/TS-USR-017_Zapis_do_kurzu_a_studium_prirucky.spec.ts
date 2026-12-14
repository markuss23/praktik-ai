import { test, expect } from "@playwright/test";
import { KURZ, dokoncitPrirucku, prihlasit } from "../pomocne";

test("TS-USR-017 Zápis do kurzu a studium příručky modulu (User)", async ({ page }) => {
  // Given: student je přihlášen a kurz je publikovaný (publikuje TS-LEC-018)
  await prihlasit(page, "USER");
  await page.goto("/courses");
  const karta = page.getByRole("link", { name: new RegExp(KURZ) }).first();
  // karty se načítají až po nadpisu – počkat na první kartu kurzu
  await expect(page.locator('a[href^="/courses/"]').first()).toBeVisible();
  test.skip(!(await karta.isVisible()), `Kurz „${KURZ}“ není publikovaný – spusťte TS-LEC-018`);

  // When: otevře detail kurzu a zapíše se
  await karta.click();
  await expect(page.getByRole("heading", { name: KURZ, level: 1 })).toBeVisible();
  const zapsat = page.getByRole("button", { name: "Zapsat se do kurzu" });
  if (await zapsat.isVisible()) {
    await zapsat.click();
  } else {
    test.info().annotations.push({ type: "info", description: "Student už byl do kurzu zapsán" });
  }

  // Then: modul, který student právě studuje, je označen „Aktuálně studujete“ a lze ho otevřít
  // (u nového zápisu modul 1; pokud student modul 1 už splnil, další modul – zámky se tak dají ověřit opakovaně)
  const modul = page.getByRole("link", { name: /^Modul \d+ Aktuálně studujete/ });
  await expect(modul).toBeVisible();
  await modul.click();

  // And: v modulu je otevřená Příručka, Procvičování a Test jsou zamčené
  await expect(page).toHaveURL(/\/modules\/\d+/);
  await expect(page.getByRole("button", { name: /^Příručka/ })).toBeEnabled();
  await expect(page.getByRole("button", { name: /^Procvičování/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /^Test/ })).toBeDisabled();

  // When: dočte příručku a klikne na Dokončit příručku
  await dokoncitPrirucku(page);

  // Then: odemkne se a otevře Procvičování
  await expect(page.getByRole("button", { name: /^Procvičování/ })).toBeEnabled();
  await expect(page.getByRole("heading", { name: "Procvičování", level: 3 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Test/ })).toBeDisabled();
});
