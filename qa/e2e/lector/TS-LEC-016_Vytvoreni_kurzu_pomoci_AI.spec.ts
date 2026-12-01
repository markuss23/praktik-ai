import { test, expect, type Page } from "@playwright/test";
import { KURZ, KURZ_2, PODKLAD, PODKLAD_2, POPIS, POPIS_2, pockatNaKurzy, prihlasit, radekKurzu, ulozitStav } from "../pomocne";

// Krok 1 životního cyklu: lektor založí kurzy běhu. AI generování trvá několik minut a stojí kredit LLM.

async function novyKurzAI(page: Page) {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Přidat kurz" }).click();
  await page.getByRole("menuitem", { name: "Pomocí AI" }).click();
  await expect(page.getByRole("heading", { name: "Nový kurz", level: 1 })).toBeVisible();
}

async function vyplnitKurz(page: Page, nazev: string, popis: string, podklady: string[], moduly: number) {
  await page.getByPlaceholder("Výběr zrn kávy").fill(nazev);
  await page.getByPlaceholder(/V této kapitole se studenti/).fill(popis);
  for (const pole of ["KRAUU kompetence", "Bloomova taxonomie"]) {
    await page.getByRole("combobox", { name: pole }).click();
    await page.getByRole("option").first().click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("combobox", { name: pole })).toContainText("Vybráno: 1");
  }
  const pocet = page.getByRole("spinbutton").first();
  while (Number(await pocet.inputValue()) > moduly) await page.getByRole("button", { name: "Snížit počet modulů" }).click();
  await expect(pocet).toHaveValue(String(moduly));
  await page.locator('input[type="file"][multiple]').setInputFiles(podklady);
  for (const p of podklady) await expect(page.getByText(p.split("/").pop()!)).toBeVisible();
}

// Po spuštění: průběh generování → editor na kroku 1 → projde kroky → Dokončit → kurz v přehledu.
async function dokoncitGenerovani(page: Page, nazev: string, moduly: number) {
  await expect(page.getByText("AI generuje váš kurz")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Krok 1 z 5")).toBeVisible({ timeout: 15 * 60_000 });
  await expect(page).toHaveURL(/view=course-content&courseId=\d+/);
  const courseId = Number(new URL(page.url()).searchParams.get("courseId"));
  const kroky = page.getByRole("navigation", { name: "Tvorba kurzu" });
  await expect(kroky.getByRole("button", { name: new RegExp(`^1 Podklady ${moduly} modul`) })).toBeVisible();
  // pořadí modulů hned po vygenerování (TS-LEC-022 ověřuje, že se úpravami nezmění)
  const nazvyModulu = (await kroky.getByRole("button", { name: /^\d+\. / }).allInnerTexts()).map((t) => t.replace(/^\s*\d+\.\s*/, "").split("\n")[0].trim());

  for (const [n, krok] of [[2, "Pretest"], [3, "Testy"], [4, "Závěrečný test"], [5, "Souhrn"]] as const) {
    await kroky.getByRole("button", { name: new RegExp(`^${n} ${krok}`) }).click();
    await expect(page.getByText(`Krok ${n} z 5`)).toBeVisible();
  }
  await expect(page.getByRole("textbox", { name: "Zadejte název kurzu" })).toHaveValue(nazev);
  await page.getByRole("button", { name: "Dokončit" }).click();

  await expect(page.getByRole("heading", { name: "Přehled kurzů" })).toBeVisible();
  await pockatNaKurzy(page);
  await expect(radekKurzu(page, nazev, /^(Vygenerováno|Rozpracováno)$/)).toBeVisible();
  return { courseId, nazvyModulu };
}

test("TS-LEC-016 Vytvoření kurzu pomocí AI (Lector)", async ({ page }) => {
  test.setTimeout(20 * 60_000);

  // Given: lektor je ve formuláři nového kurzu
  await prihlasit(page, "LECTOR");
  await novyKurzAI(page);

  // When: vyplní povinné údaje, 2 moduly, nahraje podklad, zvolí AI náhledový obrázek a klikne na Pokračovat
  await vyplnitKurz(page, KURZ, POPIS, [PODKLAD], 2);
  await page.getByRole("button", { name: "Vygenerovat AI" }).click();
  await page.getByRole("button", { name: "Pokračovat" }).click();

  // Then: spustí se generování s průběhem; po dokončení se otevře editor a kurz je v přehledu ve stavu Vygenerováno
  const { courseId, nazvyModulu } = await dokoncitGenerovani(page, KURZ, 2);
  ulozitStav({ kurzId: courseId, moduly: nazvyModulu });
});

test("TS-LEC-016 Vytvoření druhého kurzu s výchozím obrázkem a 1 modulem (Lector)", async ({ page }) => {
  test.setTimeout(20 * 60_000);

  // Given: lektor je ve formuláři nového kurzu
  await prihlasit(page, "LECTOR");
  await novyKurzAI(page);

  // When: vyplní údaje s jedním modulem, výchozím obrázkem a klikne na Pokračovat
  await vyplnitKurz(page, KURZ_2, POPIS_2, [PODKLAD_2], 1);
  await page.getByRole("button", { name: "Pokračovat" }).click();

  // Then: kurz se vygeneruje s jedním modulem
  const { courseId } = await dokoncitGenerovani(page, KURZ_2, 1);
  ulozitStav({ kurz2Id: courseId });
});
