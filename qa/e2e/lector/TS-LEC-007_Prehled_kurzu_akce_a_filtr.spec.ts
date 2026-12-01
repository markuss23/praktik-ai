import { test, expect } from "@playwright/test";
import { KURZ_KONTROLA, KURZ_UPRAVY, akceKurzu, pockatNaKurzy, prihlasit, radekKurzu } from "../pomocne";
import { snimek } from "../snimek";

test("TS-LEC-007 Přehled kurzů – akce podle stavu a filtr Pouze moje kurzy (Lector) @prirucka", async ({ page }) => {
  // Given: lektor je přihlášen v administraci a má kurzy v různých stavech
  await prihlasit(page, "LECTOR");
  await page.goto("/admin?view=courses");
  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
  await pockatNaKurzy(page);
  const vsechny = await page.locator("tbody tr").count();

  // When: zaškrtne Pouze moje kurzy
  const jenMoje = page.getByRole("checkbox", { name: "Pouze moje kurzy" });
  await jenMoje.check();

  // Then: zůstanou jen lektorovy kurzy
  await expect(radekKurzu(page, KURZ_UPRAVY)).toBeVisible();
  expect(await page.locator("tbody tr").count()).toBeLessThanOrEqual(vsechny);

  // And: kurz vrácený k úpravám má v nabídce akcí Náhled, Úpravy, Odeslat ke schválení a Smazat
  await expect(radekKurzu(page, KURZ_UPRAVY, "Rozpracováno")).toBeVisible();
  const akceUpravy = await akceKurzu(page, KURZ_UPRAVY);
  await expect(akceUpravy.getByRole("menuitem")).toHaveText(["Náhled", "Úpravy", "Odeslat ke schválení", "Smazat"]);
  await page.keyboard.press("Escape");

  // And: kurz čekající na schválení má jen Náhled (publikovaný kurz ověřuje TS-LEC-029)
  await expect(radekKurzu(page, KURZ_KONTROLA, "Ke schválení")).toBeVisible();
  const akceKontrola = await akceKurzu(page, KURZ_KONTROLA);
  await expect(akceKontrola.getByRole("menuitem")).toHaveText(["Náhled"]);
  const nahled = akceKontrola.getByRole("menuitem", { name: "Náhled" });

  const pridat = page.getByRole("button", { name: "Přidat kurz" });
  await snimek(page, "lector/01-prehled-kurzu.png", {
    region: [page.getByRole("heading", { name: "Přehled kurzů" }), pridat, radekKurzu(page, KURZ_KONTROLA)],
    annotate: [pridat, page.getByRole("textbox", { name: "Hledat podle názvu…" }), jenMoje, page.getByRole("columnheader", { name: "Status" }), nahled],
  });
  await page.keyboard.press("Escape");

  // When: klikne na Přidat kurz
  await pridat.click();

  // Then: nabídka obsahuje Pomocí AI
  const pomociAI = page.getByRole("menuitem", { name: "Pomocí AI" });
  await expect(pomociAI).toBeVisible();
  await snimek(page, "lector/01-pridat-kurz-menu.png", { region: page.getByRole("menu", { name: "Přidat kurz" }), annotate: [pomociAI] });

  // When: nabídku zavře
  await page.keyboard.press("Escape");

  // Then: nabídka se skryje a nic se nevytvoří
  await expect(page.getByRole("menu", { name: "Přidat kurz" })).toBeHidden();
});
