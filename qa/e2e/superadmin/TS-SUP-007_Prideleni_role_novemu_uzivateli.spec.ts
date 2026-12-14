import { test, expect } from "@playwright/test";
import { BEH, odhlasitTlacitko, otevritPrihlaseni, zadatUdaje } from "../pomocne";
import { kcAdminDostupny, kcPridelitRoli, kcPrihlasit, kcZalozit } from "../keycloak";

// Role se přidělují jen v administraci Keycloaku (aplikace správu uživatelů nemá). Frontend čte roli z tokenu,
// backend z Keycloak Admin API s 5min cache – test proto ověřuje UI po novém přihlášení.
// Účet má prefix „e2e-“ – smaže ho úklid.
test("TS-SUP-007 Přidělení role novému uživateli (Superadmin)", async ({ page, browser }) => {
  test.skip(!kcAdminDostupny(), "Chybí E2E_KC_ADMIN_* (administrace Keycloaku)");
  test.setTimeout(3 * 60_000);
  const login = `e2e-${BEH}-role${Date.now().toString(36)}`.toLowerCase();
  const heslo = "E2e-Heslo-2026!";

  // Given: správce v administraci Keycloaku založí uživatele s rolí lector
  await kcPrihlasit(page);
  await kcZalozit(page, { login, heslo, email: `${login}@example.cz`, jmeno: "Nový", prijmeni: "Lektor", role: "lector" });

  // When: uživatel se přihlásí do aplikace
  const ctx = await browser.newContext();
  const app = await ctx.newPage();
  await otevritPrihlaseni(app);
  await zadatUdaje(app, login, heslo);
  await expect(odhlasitTlacitko(app)).toBeVisible({ timeout: 30_000 });

  // Then: v hlavičce má Admin a v administraci přehled kurzů bez položky Ke schválení
  await app.getByRole("link", { name: "Admin", exact: true }).click();
  await expect(app.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible({ timeout: 30_000 });
  await expect(app.getByRole("link", { name: "Kurzy", exact: true })).toBeVisible();
  await expect(app.getByRole("link", { name: /^Ke schválení/ })).toHaveCount(0);
  await ctx.close();

  // When: správce přidá roli guarantor a uživatel se přihlásí znovu
  await kcPridelitRoli(page, "guarantor");
  const ctx2 = await browser.newContext();
  const app2 = await ctx2.newPage();
  await otevritPrihlaseni(app2);
  await zadatUdaje(app2, login, heslo);
  await expect(odhlasitTlacitko(app2)).toBeVisible({ timeout: 30_000 });

  // Then: v administraci přibude Ke schválení
  await app2.goto("/admin");
  await expect(app2.getByRole("link", { name: /^Ke schválení/ })).toBeVisible({ timeout: 30_000 });
  await ctx2.close();
});
