import { expect, type Page } from "@playwright/test";

// Administrace Keycloaku (UI) – zakládání a mazání testovacích uživatelů. Aplikace vlastní správu uživatelů nemá,
// role se přidělují jen v Keycloaku. Údaje admina: E2E_KC_ADMIN_NAME / E2E_KC_ADMIN_PASSWORD (.env.test).
export const KC_URL = (process.env.E2E_KC_URL ?? "http://localhost:8080").replace(/\/$/, "");
export const KC_REALM = process.env.E2E_KC_REALM ?? "praktikai-dev";
export const kcAdminDostupny = () => !!process.env.E2E_KC_ADMIN_NAME && !!process.env.E2E_KC_ADMIN_PASSWORD;

const uzivatele = () => `${KC_URL}/admin/master/console/#/${KC_REALM}/users`;

export async function kcPrihlasit(page: Page) {
  await page.goto(uzivatele());
  const jmeno = page.locator("#username");
  await expect(jmeno.or(page.getByRole("heading", { name: "Users", level: 1, exact: true })).first()).toBeVisible({ timeout: 30_000 });
  if (await jmeno.isVisible()) {
    await jmeno.fill(process.env.E2E_KC_ADMIN_NAME!);
    await page.locator("#password").fill(process.env.E2E_KC_ADMIN_PASSWORD!);
    await page.locator("#kc-login").click();
  }
  await expect(page.getByRole("heading", { name: "Users", level: 1, exact: true })).toBeVisible({ timeout: 30_000 });
}

// Vyhledá uživatele v seznamu; vrátí odkaz na jeho detail (nebo prázdný lokátor).
async function najit(page: Page, login: string) {
  await page.goto(uzivatele());
  await expect(page.getByRole("heading", { name: "Users", level: 1, exact: true })).toBeVisible({ timeout: 30_000 });
  const hledat = page.getByPlaceholder("Search user");
  // pozdní načtení seznamu občas vymaže zadaný text – hledat znovu, dokud se neobjeví Reset
  await expect(async () => {
    await hledat.fill(login);
    await hledat.press("Enter");
    await expect(page.getByRole("button", { name: "Reset" })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  // výsledek: tabulka, nebo „No search results“
  await expect(page.getByRole("grid", { name: "Users" }).or(page.getByRole("heading", { name: "No search results" })).first()).toBeVisible();
  return page.getByRole("grid", { name: "Users" }).getByRole("link", { name: login, exact: true });
}

export async function kcExistuje(page: Page, login: string) {
  return (await (await najit(page, login)).count()) > 0;
}

// Založí uživatele s heslem (ne dočasným) a realm rolí. Předpokládá přihlášení přes kcPrihlasit.
export async function kcZalozit(page: Page, u: { login: string; heslo: string; email: string; jmeno: string; prijmeni: string; role?: string }) {
  await page.goto(`${uzivatele()}/add-user`);
  await page.locator("#username").fill(u.login);
  await page.locator("#email").fill(u.email);
  await page.locator("#firstName").fill(u.jmeno);
  await page.locator("#lastName").fill(u.prijmeni);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("The user has been created").first()).toBeVisible();

  await page.getByRole("tab", { name: "Credentials" }).click();
  await page.getByRole("button", { name: "Set password" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("#password").fill(u.heslo);
  await dialog.locator("#passwordConfirmation").fill(u.heslo);
  await dialog.getByRole("checkbox", { name: "Temporary" }).setChecked(false, { force: true });
  await dialog.getByRole("button", { name: "Save" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("The password has been set successfully.").first()).toBeVisible();

  if (u.role && u.role !== "user") await kcPridelitRoli(page, u.role);
}

export async function kcPridelitRoli(page: Page, role: string) {
  await page.getByRole("tab", { name: "Role mapping" }).click();
  await page.getByRole("button", { name: "Assign role" }).first().click();
  // Keycloak 26: nabídka „Realm roles“ / „Client roles“
  const realmRole = page.getByRole("menuitem", { name: "Realm roles" });
  if (await realmRole.isVisible().catch(() => false)) await realmRole.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder(/Search/).fill(role);
  await dialog.getByPlaceholder(/Search/).press("Enter");
  await dialog.getByRole("row").filter({ has: page.getByRole("gridcell", { name: role, exact: true }) }).getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Assign" }).click();
  await expect(page.getByText("User role mapping successfully updated").first()).toBeVisible();
}

export async function kcSmazat(page: Page, login: string) {
  const odkaz = await najit(page, login);
  if (!(await odkaz.count())) return false;
  await page.getByRole("row").filter({ has: page.getByRole("link", { name: login, exact: true }) }).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Delete user" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("The user has been deleted").first()).toBeVisible();
  return true;
}

// Seznam loginů začínajících prefixem (úklid po spadlých bězích).
export async function kcNajitPrefix(page: Page, prefix: string) {
  await najit(page, prefix);
  const odkazy = page.getByRole("grid", { name: "Users" }).getByRole("link");
  return (await odkazy.allInnerTexts()).filter((t) => t.startsWith(prefix));
}
