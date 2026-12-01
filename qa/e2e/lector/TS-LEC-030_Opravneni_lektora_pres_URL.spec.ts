import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Lektor nemá přístup ke schvalování ani k nastavení AI Mentora – ani přímou adresou.
test("TS-LEC-030 Lektor nemá přístup ke schvalování přes URL (Lector)", async ({ page }) => {
  // Známá chyba BUG-009: stránka se lektorovi otevře a ukáže „Žádné kurzy ke kontrole“. Po opravě řádek smazat.
  test.fail();
  // Given: lektor je přihlášen; v menu administrace položku Ke schválení nemá
  await prihlasit(page, "LECTOR");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Ke schválení/ })).toHaveCount(0);

  // When: zadá adresu /admin/review ručně
  await page.goto("/admin/review");

  // Then: stránku nevidí – zobrazí se odepření přístupu, ne fronta kurzů a materiálů ke schválení
  await expect(page.getByText(/Nemáte oprávnění|jen garant|pouze garant/i).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Obsah ke schválení" })).toHaveCount(0);
});

test("TS-LEC-030 Lektor nemá přístup k AI Mentoru přes URL (Lector)", async ({ page }) => {
  // Známá chyba BUG-010: místo odepření přístupu obecná chyba „Nepodařilo se načíst nastavení.“ Po opravě řádek smazat.
  test.fail();
  await prihlasit(page, "LECTOR");

  // When: zadá adresu /admin/ai-mentor ručně
  await page.goto("/admin/ai-mentor");

  // Then: dostane srozumitelné odepření přístupu (ne obecnou chybu načtení)
  await expect(page.getByText(/Nemáte oprávnění|jen superadmin|pouze superadmin/i).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Nepodařilo se načíst nastavení.")).toHaveCount(0);
});
