import { defineConfig, devices, type Project } from "@playwright/test";

// Přihlašovací údaje testovacích uživatelů (soubor není v gitu); bez souboru se použijí proměnné prostředí (CI).
try {
  process.loadEnvFile(".env.test");
} catch {
  // bez souboru se použijí proměnné prostředí
}

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

// Identifikátor běhu: každý běh si založí vlastní kurzy „E2E <běh> – …“ a na konci je uklidí.
// Nastaví se jednou v hlavním procesu, workery ho zdědí.
process.env.E2E_BEH ??= new Date().toISOString().slice(0, 16).replace(/\D/g, "");

// Životní cyklus kurzu: každý krok je projekt, který čeká na předchozí. Když krok selže, další se přeskočí.
// Uvnitř kroku běží soubory po jednom v abecedním pořadí (sdílejí stejný kurz).
const KROKY: [string, RegExp][] = [
  ["cyklus-1-vytvoreni", /TS-LEC-016_/],
  ["cyklus-2-obsah", /TS-(LEC-(008|009|011|019|020|021|022|023|024|025|026)|SUP-009)_/],
  ["cyklus-3-odeslani", /TS-LEC-(012|017)_/],
  ["cyklus-4-kontrola", /TS-GAR-(006|007|008|010)_/],
  ["cyklus-5-oprava", /TS-LEC-(007|027)_/],
  ["cyklus-6-schvaleni", /TS-GAR-011_/],
  ["cyklus-7-publikace", /TS-(LEC-018|GAR-009)_/],
  ["cyklus-8-student", /TS-(USR-(008|009|01\d|02[0-4]|03[12])|NAV-00[45]|GAR-012|LEC-(006|028))_/],
  ["cyklus-9-sprava", /TS-(SUP-008|LEC-029|GAR-013)_/],
];

const desktop = { ...devices["Desktop Chrome"] };

const cyklus: Project[] = KROKY.map(([name, testMatch], i) => ({
  name,
  testMatch,
  workers: 1,
  fullyParallel: false,
  dependencies: [i === 0 ? "priprava" : KROKY[i - 1][0]],
  use: desktop,
}));

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  // víc souběžných přihlášení Keycloak lokálně nezvládá včas
  // shortcut: the Docker stack cannot keep up with parallel workers (frontend crashes), so CI uses 1 worker; remove once the cause is known.
  workers: process.env.CI ? 1 : 4,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    // Uvítací okno (onboarding) při první návštěvě překryje stránku – označit jako viděné.
    storageState: {
      cookies: [],
      origins: [{ origin: new URL(baseURL).origin, localStorage: [{ name: "praktikai:onboarding:welcome", value: "done" }] }],
    },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Ověří účty všech rolí (na prázdné instalaci je založí v administraci Keycloaku); po všech testech spustí úklid.
    { name: "priprava", testMatch: /priprava\/.*\.setup\.ts/, teardown: "uklid", use: desktop },
    { name: "uklid", testMatch: /uklid\/.*\.teardown\.ts/, workers: 1, use: desktop },
    ...cyklus,
    // Testy nezávislé na kurzu běhu – paralelně vedle cyklu.
    {
      name: "chromium",
      testMatch: /\.spec\.ts$/,
      testIgnore: KROKY.map(([, re]) => re),
      dependencies: ["priprava"],
      use: desktop,
    },
  ],
});
