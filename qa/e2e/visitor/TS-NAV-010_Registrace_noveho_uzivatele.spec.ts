import { test, expect, type Page } from "@playwright/test";
import { BEH, odhlasitTlacitko, otevritPrihlaseni, udaje, zadatUdaje } from "../pomocne";

// Registrace nového uživatele na přihlašovací stránce Keycloak (aplikace vlastní registraci nemá).
// Účty mají prefix „e2e-“ – smaže je úklid (uklid.teardown.ts) v administraci Keycloaku.
const HESLO = "E2e-Heslo-2026!";

async function otevritRegistraci(page: Page) {
  await otevritPrihlaseni(page);
  await page.getByRole("link", { name: "Register" }).click();
  await expect(page.getByRole("heading", { name: "Register", level: 1 })).toBeVisible();
}

async function vyplnit(page: Page, u: { login: string; heslo: string; potvrzeni?: string; email: string; jmeno: string; prijmeni: string }) {
  await page.getByRole("textbox", { name: "Username" }).fill(u.login);
  await page.getByRole("textbox", { name: "Password", exact: true }).fill(u.heslo);
  await page.getByRole("textbox", { name: "Confirm password" }).fill(u.potvrzeni ?? u.heslo);
  await page.getByRole("textbox", { name: "Email" }).fill(u.email);
  await page.getByRole("textbox", { name: "First name" }).fill(u.jmeno);
  await page.getByRole("textbox", { name: "Last name" }).fill(u.prijmeni);
}

const novy = (pripona: string) => ({
  login: `e2e-${BEH}-${pripona}`.toLowerCase(),
  heslo: HESLO,
  email: `e2e-${BEH}-${pripona}@example.cz`.toLowerCase(),
  jmeno: "Nový",
  prijmeni: `Student ${pripona}`,
});

test("TS-NAV-010 Registrace nového uživatele (Návštěvník)", async ({ page }) => {
  // unikátní i při opakování v rámci jednoho běhu
  const u = novy(`reg${Date.now().toString(36)}`);

  // Given: návštěvník je na registrační stránce
  await otevritRegistraci(page);

  // When: vyplní všechna pole a odešle registraci
  await vyplnit(page, u);
  await page.getByRole("button", { name: "Register" }).click();

  // Then: vrátí se do aplikace přihlášený jako běžný uživatel (bez administrace)
  await expect(odhlasitTlacitko(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: "Můj profil" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);

  // And: profil ukazuje jméno z registrace
  await page.getByRole("link", { name: "Můj profil" }).click();
  await expect(page.getByText(`${u.jmeno} ${u.prijmeni}`).first()).toBeVisible({ timeout: 30_000 });

  // And: administrace je pro nový účet zakázaná
  await page.goto("/admin");
  await expect(page.getByText("Nemáte oprávnění")).toBeVisible();
  await page.getByRole("link", { name: "Zpět na hlavní stránku" }).click();
  await expect(page).toHaveURL(/\/$/);

  // When: odhlásí se a přihlásí znovu novými údaji
  await odhlasitTlacitko(page).click();
  await expect(page.getByRole("button", { name: "Přihlásit se" }).first()).toBeVisible({ timeout: 30_000 });
  await otevritPrihlaseni(page);
  await zadatUdaje(page, u.login, u.heslo);

  // Then: přihlášení novým účtem funguje
  await expect(odhlasitTlacitko(page)).toBeVisible({ timeout: 30_000 });
});

test("TS-NAV-010 Registrace – prázdný formulář (Návštěvník)", async ({ page }) => {
  // Given: návštěvník je na registrační stránce
  await otevritRegistraci(page);

  // When: odešle prázdný formulář
  await page.getByRole("button", { name: "Register" }).click();

  // Then: povinná pole jsou označená jako neplatná s hláškou a registrace neproběhne
  for (const pole of ["Username", "Email", "First name", "Last name"]) {
    await expect(page.getByRole("textbox", { name: pole })).toHaveAttribute("aria-invalid", "true");
  }
  await expect(page.getByRole("textbox", { name: "Password", exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Please specify username.")).toBeVisible();
  await expect(page.getByText("Please specify email.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Register", level: 1 })).toBeVisible();
});

test("TS-NAV-010 Registrace – neshodná hesla, neplatný e-mail a obsazené jméno (Návštěvník)", async ({ page }) => {
  const u = novy("chyba");
  await otevritRegistraci(page);

  // When: potvrzení hesla se neshoduje
  await vyplnit(page, { ...u, potvrzeni: HESLO + "x" });
  await page.getByRole("button", { name: "Register" }).click();
  // Then: registrace neproběhne, potvrzení hesla je neplatné
  await expect(page.getByRole("textbox", { name: "Confirm password" })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/Password confirmation doesn't match/i)).toBeVisible();

  // When: e-mail nemá platný tvar
  await vyplnit(page, { ...u, email: "neplatny-email" });
  await page.getByRole("button", { name: "Register" }).click();
  // Then: e-mail je neplatný
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/Invalid email address/i)).toBeVisible();

  // When: uživatelské jméno už existuje (účet testovacího studenta)
  await vyplnit(page, { ...u, login: udaje("USER").jmeno });
  await page.getByRole("button", { name: "Register" }).click();
  // Then: registrace je odmítnuta
  await expect(page.getByText(/Username already exists/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Register", level: 1 })).toBeVisible();

  // When: klikne na Zpět na přihlášení
  await page.getByRole("link", { name: /Back to Login/ }).click();
  // Then: vrátí se na přihlašovací formulář
  await expect(page.locator("#kc-form-login")).toBeVisible();
});
