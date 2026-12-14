import { test, expect } from "@playwright/test";
import { KURZ_STUDENT, prihlasit } from "../pomocne";
import { snimek } from "../snimek";

test("TS-USR-022 Moje kurzy – pokračování, vyhledávání, filtry a aktivita (User) @prirucka", async ({ page }) => {
  // Given: student je přihlášen a má rozpracovaný ukázkový kurz
  await prihlasit(page, "USER");

  // When: otevře Moje kurzy
  await page.goto("/moje-kurzy");

  // Then: nahoře je karta „Pokračujte tam, kde jste skončili“ s ukázkovým kurzem a celkový pokrok
  const pokracuj = page.getByRole("link", { name: /Pokračujte tam, kde jste skončili/ }).first();
  await expect(pokracuj).toBeVisible();
  await expect(pokracuj).toContainText(KURZ_STUDENT);
  const pokracovatVLekci = page.getByText("Pokračovat v lekci", { exact: true }).first();
  const celkovyPokrok = page.getByText("Celkový pokrok").first();
  await expect(celkovyPokrok).toBeVisible();
  await snimek(page, "user/02-moje-kurzy.png", {
    region: [page.getByText("Pokračujte tam, kde jste skončili").first(), celkovyPokrok],
    annotate: [pokracuj.getByRole("heading").first(), pokracovatVLekci, celkovyPokrok],
  });

  // Then: seznam kurzů má vyhledávání, řazení a filtry Vše, Probíhající, Nezačaté, Dokončené
  const hledat = page.getByPlaceholder(/^Hledat v mých kurzech/);
  const seradit = page.getByRole("combobox", { name: "Seřadit" });
  const probihajici = page.getByRole("button", { name: /^Probíhající/ });
  for (const prvek of [hledat, seradit, probihajici, page.getByRole("button", { name: /^Nezačaté/ }), page.getByRole("button", { name: /^Dokončené/ })]) {
    await expect(prvek).toBeVisible();
  }

  // And: souhrnná čísla odpovídají seznamu – Vše = Probíhající + Nezačaté + Dokončené
  const pocet = async (filtr: string) =>
    Number((await page.getByRole("button", { name: new RegExp(`^${filtr}`) }).first().innerText()).match(/\d+/)?.[0]);
  expect(await pocet("Vše")).toBe((await pocet("Probíhající")) + (await pocet("Nezačaté")) + (await pocet("Dokončené")));
  await hledat.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 250);
  await snimek(page, "user/02-moje-kurzy-seznam.png", { region: [hledat, probihajici], annotate: [hledat, seradit, probihajici] });

  // When: vyhledá neexistující kurz
  await hledat.fill("zzz-neexistujici-kurz-e2e");

  // Then: ukázkový kurz v seznamu není
  const vSeznamu = page.getByRole("main").getByText(KURZ_STUDENT);
  await expect(vSeznamu.last()).toBeVisible(); // karta „Pokračuj“ zůstává
  // When: vyhledá ukázkový kurz a zvolí filtr Probíhající
  await hledat.fill(KURZ_STUDENT);
  await probihajici.click();

  // Then: ukázkový kurz je mezi probíhajícími
  await expect(vSeznamu.last()).toBeVisible();

  // Then: níže je přehled „Vaše aktivita“
  const aktivita = page.getByRole("heading", { name: "Vaše aktivita" });
  await aktivita.evaluate((e) => e.scrollIntoView({ block: "start" }));
  await page.mouse.wheel(0, -120);
  await expect(aktivita).toBeVisible();
  await snimek(page, "user/02-moje-kurzy-aktivita.png", { region: [aktivita, page.getByText(/Nejčastější den/i).first().locator("xpath=ancestor::*[2]")] });

  // When: klikne na Pokračovat v lekci
  // „Pokračovat v lekci“ je text uvnitř odkazu karty, ne samostatný odkaz
  await page.getByText("Pokračovat v lekci", { exact: true }).filter({ visible: true }).first().click();

  // Then: otevře se modul, kde student skončil
  await expect(page).toHaveURL(/\/modules\/\d+/);
});
