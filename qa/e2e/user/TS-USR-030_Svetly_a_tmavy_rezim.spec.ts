import { test, expect } from "@playwright/test";
import { odhlasitTlacitko, prihlasit } from "../pomocne";

// Volba se ukládá do localStorage prohlížeče zvlášť pro každý účet; test běží v čistém kontextu, úklid není potřeba.
test("TS-USR-030 Světlý a tmavý režim v profilu (User)", async ({ page }) => {
  const html = page.locator("html");

  // Given: student je přihlášen a otevře profil
  await prihlasit(page, "USER");
  await page.goto("/profil");
  const vzhled = page.getByRole("group", { name: "Vzhled" });
  const svetly = vzhled.getByRole("button", { name: "Světlý" });
  const tmavy = vzhled.getByRole("button", { name: "Tmavý" });

  // Then: výchozí je světlý režim
  await expect(svetly).toHaveAttribute("aria-pressed", "true");
  await expect(html).not.toHaveClass(/\bdark\b/);

  // When: zvolí Tmavý
  await tmavy.click();

  // Then: aplikace se přepne do tmavého režimu a volba platí i po obnovení a na jiných stránkách
  await expect(tmavy).toHaveAttribute("aria-pressed", "true");
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(tmavy).toHaveAttribute("aria-pressed", "true");
  await page.goto("/courses");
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

  // When: přepne zpět na Světlý
  await page.goto("/profil");
  await svetly.click();

  // Then: tmavý režim zmizí
  await expect(html).not.toHaveClass(/\bdark\b/);
  await expect(svetly).toHaveAttribute("aria-pressed", "true");
});
