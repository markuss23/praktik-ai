import { test, expect } from "@playwright/test";
import { KURZ_KONTROLA, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

test("TS-GAR-006 Obsah ke schválení – kurzy a materiály (Garantor) @prirucka", async ({ page }) => {
  // Given: garant je přihlášen a lektorův kurz čeká na kontrolu
  await prihlasit(page, "GARANTOR");
  await page.goto("/admin");

  // When: v menu administrace zvolí Ke schválení
  const polozka = page.getByRole("link", { name: /Ke schválení/ });
  await polozka.click();

  // Then: zobrazí se záložky Kurzy a Materiály a skupina Ke kontrole (Schváleno jen když nějaký schválený kurz je)
  await expect(page).toHaveURL(/\/admin\/review/);
  const kurzy = page.getByRole("tab", { name: "Kurzy" });
  const materialy = page.getByRole("tab", { name: "Materiály" });
  await expect(kurzy).toHaveAttribute("aria-selected", "true");
  const keKontrole = page.getByRole("heading", { name: /^Ke kontrole/ });
  await expect(keKontrole).toBeVisible();

  // And: u kurzu ke kontrole je autor a tlačítko Zkontrolovat
  const karta = page.getByRole("button", { name: new RegExp(`^Ke kontrole ${KURZ_KONTROLA} `) }).first();
  await expect(karta).toContainText("Autor:");
  const zacit = karta.getByRole("button", { name: /^Zkontrolovat( opravy)?$/ });
  await snimek(page, "guarantor/01-ke-schvaleni.png", { region: [polozka, materialy, keKontrole], annotate: [polozka, kurzy, materialy, zacit] });

  // When: přepne na záložku Materiály
  await materialy.click();

  // Then: zobrazí se materiály ke schválení (nebo prázdný stav)
  await expect(materialy).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(/materiál/i).first()).toBeVisible();
  await snimek(page, "guarantor/03-materialy.png", { region: [materialy, page.getByText(/Žádné materiály ke schválení|materiál/i).last()] });
});
