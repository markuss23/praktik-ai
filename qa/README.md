# QA – e2e testy Praktik AI

Playwright testy podle scénářů TS-*. Soubor se jmenuje stejně jako scénář: `TS-<ROLE>-<číslo>_<Nazev_scenare>.spec.ts`.
Složky v `e2e/` odpovídají rolím:

| Složka | Role | Testy |
|---|---|---|
| `e2e/guarantor` | Garant | TS-GAR-* |
| `e2e/lector` | Lektor | TS-LEC-* |
| `e2e/superadmin` | Superadmin | TS-SUP-* |
| `e2e/user` | Uživatel (student) | TS-USR-* |
| `e2e/visitor` | Návštěvník (nepřihlášený) | TS-NAV-* |

Sdílené kroky (přihlášení, odhlášení, testovací kurzy) jsou v `e2e/pomocne.ts`, testovací podklady v `e2e/data/`.
Testy označené `@prirucka` navíc ukládají snímky do uživatelské příručky (`qa/manual`, jen projekt „prirucka“).

## Testovací kurzy a pořadí

Testy pracují nad stálými testovacími kurzy (`e2e/pomocne.ts`). Když kurz v potřebném stavu chybí, test se přeskočí s důvodem.
Na čisté databázi se kurzy připraví postupně (`--workers=1`, každý krok jako samostatný příkaz):

1. `E2E_KURZ="Ukázkový kurz – AI v praxi učitele"` – TS-LEC-016 (vytvoření pomocí AI, stojí kredit), TS-LEC-017 (odeslání), TS-GAR-008 (vrácení k úpravám).
   Na tomto kurzu běží TS-LEC-007 až 012 a TS-LEC-019 až 022 (mapa, podcast a obrázek generuje AI jen jednou, pokud chybí).
2. Výchozí `E2E_KURZ` („Ukázkový kurz – Základy AI“) – TS-LEC-016, TS-LEC-017, TS-GAR-011 (schválení), TS-LEC-018 (publikace),
   pak TS-USR-017 až 020 (zápis a studium).

TS-LEC-016 generuje kurz přes AI – spouštět jen při přípravě dat, ne v každém běhu (`--grep-invert TS-LEC-016`).

## Spuštění lokálně

```bash
cd qa
npm ci
npx playwright install chromium
cp .env.test.example .env.test   # doplnit účty testovacích uživatelů
npx playwright test --project=chromium
```

- Bez `E2E_BASE_URL` testy běží proti `http://localhost:3000` (musí běžet frontend, API i Keycloak).
- Jedna role: `npx playwright test e2e/lector --project=chromium`.
- Report: `npx playwright show-report`.

## Pro budoucí CI

Testy nepotřebují soubor `.env.test`, stačí proměnné prostředí (v CI jako secrets):

- `E2E_BASE_URL` – adresa nasazené aplikace,
- `E2E_<ROLE>_NAME` a `E2E_<ROLE>_PASSWORD` pro role `USER`, `LECTOR`, `GARANTOR` a `SUPERADMIN`.

Kroky v CI: `npm ci`, `npx playwright install --with-deps chromium`, `npx playwright test --project=chromium`. Report je ve složce `playwright-report/`.
