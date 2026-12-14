import { test, expect } from "@playwright/test";
import { KURZ_UPRAVY, kontrolaKurzu, prihlasit } from "../pomocne";

// Zápis: garant okomentuje kurz a vrátí ho lektorovi k úpravám. Kurz připraví TS-LEC-016 a TS-LEC-017 (E2E_KURZ = KURZ_UPRAVY).
const KOMENTAR = "Doplňte prosím do příručky příklad z praxe základní školy.";

test("TS-GAR-008 Komentář a vrácení kurzu k úpravám (Garantor)", async ({ page }) => {
  // Given: garant je přihlášen a kurz čeká na kontrolu
  await prihlasit(page, "GARANTOR");
  await page.goto("/admin/review");
  const karta = page.getByRole("button", { name: new RegExp(`^Ke kontrole ${KURZ_UPRAVY} `) }).first();
  await expect(page.getByRole("heading", { name: /^Ke kontrole/ })).toBeVisible();
  test.skip(!(await karta.isVisible()), `Kurz „${KURZ_UPRAVY}“ nečeká na kontrolu – spusťte TS-LEC-016 a TS-LEC-017 s E2E_KURZ`);
  await kontrolaKurzu(page, KURZ_UPRAVY);

  // When: otevře první modul a v panelu Komentáře napíše a odešle připomínku
  const kroky = page.getByRole("navigation", { name: "Kontrola kurzu" });
  await kroky.getByRole("button", { name: /^(Neotevřeno|Otevřeno) / }).nth(1).click();

  // And: má-li modul podcast nebo myšlenkovou mapu (TS-LEC-019, 020), zkontroluje je na záložce Podcast a mapa
  const materialy = page.getByRole("tab", { name: "Podcast a mapa" });
  if (await materialy.isVisible()) {
    await materialy.click();
    await expect(page.getByRole("button", { name: "Přehrát podcast" }).or(page.getByRole("group", { name: /^Myšlenková mapa: / })).first()).toBeVisible();
  } else {
    test.info().annotations.push({ type: "info", description: "Modul zatím nemá podcast ani mapu – vygeneruje TS-LEC-019 a 020" });
  }

  await page.getByRole("button", { name: "Komentáře ke schválení" }).click();
  const panel = page.getByRole("dialog", { name: /^Komentáře/ });
  const pole = panel.getByRole("textbox", { name: /^Komentář k:/ });
  await pole.fill(KOMENTAR);
  await panel.getByRole("button", { name: "Odeslat komentář" }).click();

  // Then: komentář se zobrazí v panelu a pole se vyprázdní
  await expect(panel.getByText(KOMENTAR)).toBeVisible();
  await expect(pole).toHaveValue("");
  await panel.getByRole("button", { name: "Zavřít komentáře" }).click();

  // When: v kroku Rozhodnutí klikne na Vrátit k úpravám
  await kroky.getByRole("button", { name: "Rozhodnutí" }).click();
  await page.getByRole("button", { name: "Vrátit k úpravám" }).click();

  // Then: potvrzovací dialog upozorní, že autor uvidí komentář k opravě
  const dialog = page.getByRole("dialog", { name: "Vrátit kurz k úpravám?" });
  await expect(dialog).toContainText(/Autor uvidí \d+ komentář/);

  // When: potvrdí vrácení
  await dialog.getByRole("button", { name: "Vrátit k úpravám" }).click();

  // Then: vrátí se na seznam, zobrazí se potvrzení a kurz už nečeká na kontrolu
  await expect(page).toHaveURL(/\/admin\/review$/, { timeout: 30_000 });
  await expect(page.getByText("Kurz vrácen k úpravám")).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`^Ke kontrole ${KURZ_UPRAVY} `) })).toHaveCount(0);
});
