import { test, expect, type Page } from "@playwright/test";
import { KURZ_STUDENT, kartaKurzu, prihlasit } from "../pomocne";

type Modul = { module_id: number; is_active: boolean };

// Otevře detail kurzu a vrátí aktivní moduly z odpovědi API (+ adresu API pro přímé dotazy).
async function detailKurzu(page: Page, otevrit: () => Promise<unknown>) {
  const odpoved = page.waitForResponse(
    // jen API, ne RSC požadavek Next.js na stejnou cestu
    (r) => /\/api\/v\d+\/courses\/\d+\/?$/.test(new URL(r.url()).pathname),
  );
  await otevrit();
  const r = await odpoved;
  const moduly: Modul[] = ((await r.json()).modules ?? []).filter((m: Modul) => m.is_active);
  return { moduly, api: r.url().replace(/\/courses\/\d+\/?$/, "") };
}

// Zamčený modul: místo obsahu hláška a cesta zpět, žádná Příručka.
async function modulZamceny(page: Page, id: number, hlaska: RegExp, tlacitko: string) {
  await page.goto(`/modules/${id}`);
  await expect(page.getByText("Modul je zamčený"), `modul ${id} má být zamčený`).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(hlaska)).toBeVisible();
  // odkaz je vykreslený jako tlačítko (Button kolem Linku)
  await expect(page.getByRole("button", { name: tlacitko })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Příručka/ })).toHaveCount(0);
}

// Kurz, do kterého student není zapsán (detail nabízí „Zapsat se do kurzu“).
async function nezapsanyKurz(page: Page) {
  await page.goto("/courses");
  await expect(page.locator('a[href^="/courses/"]').first()).toBeVisible();
  const odkazy = await page.locator('a[href^="/courses/"]').evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute("href")!))]);
  for (const href of odkazy) {
    const kurz = await detailKurzu(page, () => page.goto(href));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if ((await page.getByRole("button", { name: "Zapsat se do kurzu" }).isVisible()) && kurz.moduly.length) return kurz;
  }
  return null;
}

test("TS-USR-014 Přístup k zamčeným modulům podle ID (User)", async ({ page }) => {
  // Given: student je zapsán v ukázkovém kurzu „Ukázkový kurz – Základy AI“
  await prihlasit(page, "USER");
  await page.goto("/courses");
  const { moduly } = await detailKurzu(page, () => kartaKurzu(page, KURZ_STUDENT).click());
  await expect(page.getByRole("heading", { name: KURZ_STUDENT, level: 1 })).toBeVisible();

  // zamčený modul ukazuje „Splňte modul N“, kde N je pořadí předchozího modulu = index zamčeného modulu v seznamu
  const zamcene = (await page.getByText(/^Splňte modul \d+$/).allInnerTexts()).map((t) => Number(t.match(/\d+/)![0]));

  // When: otevře zamčené moduly přímo podle ID
  // Then: místo obsahu se ukáže „Modul je zamčený“ s odkazem zpět na kurz
  for (const n of zamcene) await modulZamceny(page, moduly[n].module_id, new RegExp(`Nejdřív splňte modul ${n}`), "Zpět na kurz");

  // When: otevře podle ID modul kurzu, do kterého není zapsán
  const cizi = await nezapsanyKurz(page);
  test.skip(!cizi && zamcene.length === 0, "Není zamčený modul ani kurz bez zápisu");
  // Then: modul je zamčený a nabízí zápis do kurzu
  if (cizi) await modulZamceny(page, cizi.moduly[0].module_id, /se otevřou po zápisu do kurzu/, "Přejít k zápisu do kurzu");
});

test("TS-USR-014 API nevydá modul kurzu bez zápisu (User)", async ({ page }) => {
  // Známá chyba BUG-002: zámek je jen ve frontendu, API vydá obsah modulu i nezapsanému studentovi.
  // Po opravě test „neočekávaně projde“ – pak řádek test.fail() smazat.
  test.fail();
  await prihlasit(page, "USER");
  const cizi = await nezapsanyKurz(page);
  test.skip(!cizi, "Není kurz, do kterého by student nebyl zapsán");

  const stav = await page.evaluate(
    async ([url, klic]) => (await fetch(url, { headers: { Authorization: `Bearer ${localStorage.getItem(klic)}` } })).status,
    [`${cizi!.api}/modules/${cizi!.moduly[0].module_id}`, "kc_access_token"] as const,
  );
  expect(stav, "obsah modulu kurzu bez zápisu nemá API vydat").toBe(403);
});
