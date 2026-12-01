import { test, expect } from "@playwright/test";
import { snimek } from "../snimek";

// Úplně čistý prohlížeč – bez značky „uvítací okno už viděno“ z playwright.config.ts.
test.use({ storageState: { cookies: [], origins: [] } });

test("TS-NAV-001 Uvítací okno při první návštěvě (Návštěvník) @prirucka", async ({ page }) => {
  // Given: nepřihlášený návštěvník otevře aplikaci poprvé
  await page.goto("/");

  // Then: zobrazí se uvítací okno s rozcestníkem Kurzy, Moje kurzy a Veřejná databáze
  const okno = page.getByRole("dialog", { name: /Provedu vás po Praktik-AI/ });
  await expect(okno).toBeVisible();
  const kurzy = okno.getByRole("link", { name: /^Kurzy/ });
  const mojeKurzy = okno.getByRole("link", { name: /^Moje kurzy/ });
  const databaze = okno.getByRole("link", { name: /^Veřejná databáze/ });
  const jdeme = okno.getByRole("button", { name: "Jdeme na to" });
  for (const prvek of [kurzy, mojeKurzy, databaze, jdeme]) await expect(prvek).toBeVisible();
  await snimek(page, "onboarding/00-uvitaci-okno.png", { region: okno, annotate: [kurzy, mojeKurzy, databaze, jdeme] });

  // When: klikne na Jdeme na to
  await jdeme.click();

  // Then: okno se zavře a po obnovení stránky se už nezobrazí
  await expect(okno).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(okno).toHaveCount(0);

  // When: otevře adresu /?onboarding
  await page.goto("/?onboarding");

  // Then: uvítací okno se zobrazí znovu
  await expect(okno).toBeVisible();
});
