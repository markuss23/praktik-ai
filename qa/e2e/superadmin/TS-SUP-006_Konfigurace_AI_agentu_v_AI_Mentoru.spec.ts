import { test, expect } from "@playwright/test";
import { prihlasit } from "../pomocne";

// Jen čtení – konfigurace se neukládá.
test("TS-SUP-006 Konfigurace AI agentů v AI Mentoru (Superadmin)", async ({ page }) => {
  // Given: superadmin je přihlášen v administraci
  await prihlasit(page, "SUPERADMIN");
  await page.goto("/admin");

  // When: v menu zvolí AI Mentor
  await page.getByRole("link", { name: "AI Mentor" }).click();

  // Then: zobrazí se seznam konfigurací AI agentů
  await expect(page).toHaveURL(/\/admin\/ai-mentor/);
  await expect(page.getByRole("heading", { name: "AI Mentor", level: 1 })).toBeVisible();
  const sekce = page.getByRole("button", { name: /config$/ });
  await expect(sekce.first()).toBeVisible();
  expect(await sekce.count()).toBeGreaterThan(1);

  // And: první konfigurace je rozbalená s poli Název, AI model a Prompt
  await expect(page.getByText("AI model", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Prompt", { exact: true }).first()).toBeVisible();
});
