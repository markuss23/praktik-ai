import { test, type Page } from "@playwright/test";
// jen typ – při běhu se nenačítá, qa/manual není součástí repozitáře testů
import type { SnimekVolby } from "../manual/scripts/snimek";

// Snímek do uživatelské příručky (qa/manual). Ukládá se jen v projektu „prirucka“
// (npm run prirucka), při běžném testování nedělá nic a qa/manual nepotřebuje.
export async function snimek(page: Page, file: string, volby?: SnimekVolby) {
  if (test.info().project.name !== "prirucka") return;
  const { ulozitSnimek } = await import("../manual/scripts/snimek");
  await ulozitSnimek(page, file, volby);
}
