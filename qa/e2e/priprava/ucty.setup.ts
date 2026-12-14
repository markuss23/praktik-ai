import { test as setup, expect } from "@playwright/test";
import { type Role, odhlasitTlacitko, otevritPrihlaseni, udaje, zadatUdaje } from "../pomocne";
import { kcAdminDostupny, kcExistuje, kcPrihlasit, kcZalozit } from "../keycloak";

// Účty testovacích rolí musí existovat. Na prázdné instalaci (čistá databáze i Keycloak) je založí
// v administraci Keycloaku – aplikace vlastní správu uživatelů nemá, role se přidělují jen tam.
const KC_ROLE: Record<Role, string> = { USER: "user", LECTOR: "lector", GARANTOR: "guarantor", SUPERADMIN: "superadmin" };

for (const role of Object.keys(KC_ROLE) as Role[]) {
  setup(`účet ${role} existuje a přihlásí se`, async ({ page }) => {
    const { jmeno, heslo } = udaje(role);
    expect(jmeno && heslo, `Chybí E2E_${role}_NAME / E2E_${role}_PASSWORD v .env.test`).toBeTruthy();

    await otevritPrihlaseni(page);
    await zadatUdaje(page, jmeno, heslo);
    const prihlasen = await odhlasitTlacitko(page)
      .waitFor({ timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
    if (prihlasen) return;

    expect(kcAdminDostupny(), `Účet ${jmeno} se nepřihlásí a chybí E2E_KC_ADMIN_* pro jeho založení`).toBe(true);
    await kcPrihlasit(page);
    expect(await kcExistuje(page, jmeno), `Účet ${jmeno} v Keycloaku existuje, ale heslo nesedí`).toBe(false);
    await kcZalozit(page, { login: jmeno, heslo, email: `${jmeno}@example.cz`, jmeno: role.toLowerCase(), prijmeni: "E2E", role: KC_ROLE[role] });

    await otevritPrihlaseni(page);
    await zadatUdaje(page, jmeno, heslo);
    await expect(odhlasitTlacitko(page)).toBeVisible({ timeout: 30_000 });
  });
}
