import { CHANGELOG_URL } from "./constants";

// Stáhne raw markdown changelogu z projektové wiki na GitHubu.
// Cache na 1 hodinu — stačí pravidelná aktualizace, není potřeba síťový
// request při každém zobrazení.
export async function fetchChangelog(): Promise<string | null> {
  try {
    const res = await fetch(CHANGELOG_URL, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

// Datum vydani verzi, ktere ho v nadpisu na wiki nemaji (= merge PR do main).
// Nove verze staci na wiki psat s datem: "## v1.1.0 (2026-12-20)" nebo "## v1.1.0 - 20. 12. 2026".
const RELEASE_DATES: Record<string, string> = {
  "1.0.0": "2026-10-08",
  "0.7.2": "2026-09-21",
  "0.7.1": "2026-08-12",
  "0.7.0": "2026-07-22",
  "0.6.0": "2026-05-30",
};

const MONTHS_GENITIVE = [
  "ledna", "února", "března", "dubna", "května", "června",
  "července", "srpna", "září", "října", "listopadu", "prosince",
];

const pad = (n: string) => n.padStart(2, "0");

// Rozdeli nadpis verze na titulek a ISO datum; datum z nadpisu ma prednost pred RELEASE_DATES.
// title je null, kdyz nadpis datum neobsahoval (pak se vykresli puvodni children).
export function parseReleaseHeading(text: string): { title: string | null; date: string | null } {
  const iso = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  const cz = iso ? null : text.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  const found = iso ?? cz;

  if (found) {
    const date = iso
      ? `${iso[1]}-${pad(iso[2])}-${pad(iso[3])}`
      : `${cz![3]}-${pad(cz![2])}-${pad(cz![1])}`;
    const title = text
      .replace(found[0], "")
      .replace(/\(\s*\)|\[\s*\]/g, "")
      .replace(/[\s\-–—,:|/]+$/, "")
      .trim();
    return { title, date };
  }

  const version = text.trim().match(/^v?(\d+\.\d+\.\d+)$/i);
  return { title: null, date: version ? RELEASE_DATES[version[1]] ?? null : null };
}

// "2026-10-08" -> "8. října 2026" (bez Intl, aby server a klient vratily totez)
export function formatReleaseDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const month = MONTHS_GENITIVE[m - 1];
  return month ? `${d}. ${month} ${y}` : isoDate;
}
