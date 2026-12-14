import { test, expect } from "@playwright/test";
import { odhlasitTlacitko, prihlasit } from "../pomocne";

// Volba se ukládá do localStorage prohlížeče zvlášť pro každý účet; test běží v čistém kontextu, úklid není potřeba.
test("TS-USR-030 Světlý a tmavý režim v profilu (User)", async ({ page }) => {
  const html = page.locator("html");

  // Given: student je přihlášen a otevře profil
  await prihlasit(page, "USER");
  await page.goto("/profil");
  const tmavy = page.getByRole("switch", { name: "Tmavý režim" });

  // Then: výchozí je světlý režim
  await expect(tmavy).not.toBeChecked();
  await expect(html).not.toHaveClass(/\bdark\b/);

  // When: zvolí Tmavý
  await tmavy.click();

  // Then: aplikace se přepne do tmavého režimu a volba platí i po obnovení a na jiných stránkách
  await expect(tmavy).toBeChecked();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(tmavy).toBeChecked();
  await page.goto("/kurzy");
  await expect(html).toHaveClass(/\bdark\b/);

  // When: odhlásí se
  await odhlasitTlacitko(page).click();
  await expect(page.getByRole("button", { name: "Přihlásit se" }).first()).toBeVisible();

  // Then: bez přihlášení je světlý režim
  await expect(html).not.toHaveClass(/\bdark\b/);

  // When: ve stejném prohlížeči se přihlásí jiný uživatel
  await prihlasit(page, "LECTOR");

  // Then: má vlastní (výchozí světlý) režim
  await expect(html).not.toHaveClass(/\bdark\b/);

  // When: student se přihlásí znovu
  await odhlasitTlacitko(page).click();
  await prihlasit(page, "USER");

  // Then: má zase svůj tmavý režim
  await expect(html).toHaveClass(/\bdark\b/);

  // When: vypne tmavý režim
  await page.goto("/profil");
  await tmavy.click();

  // Then: tmavý režim zmizí
  await expect(html).not.toHaveClass(/\bdark\b/);
  await expect(tmavy).not.toBeChecked();
});
