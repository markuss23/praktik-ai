// Notifikace na profilu přes generovaný AuthenticationApi. Backend je zatím
// posílá jen e-mailem, proto:
// - schránka = historie odeslaných e-mailů (GET /auth/profile/notifications/history),
// - nastavení = e-mail zapnutý/vypnutý po událostech (GET/PUT /auth/profile/notifications).
// Přečtení backend neukládá, drží ho prohlížeč (localStorage podle sub), mazání backend nemá.

import type { EmailLogItem, NotificationEvent, NotificationPreferenceItem } from "@/api";
import { authApi } from "@/lib/api-client";
import { readApiErrorDetail } from "@/lib/api-error";
import { getStoredTokens, parseJwt } from "@/lib/keycloak";
import { DEFAULT_EMAIL_DIGEST, notificationCategory } from "./categories";
import type {
  AppNotification,
  NotificationCategory,
  NotificationPreferences,
} from "./types";

export const NOTIFICATION_PAGE_SIZE = 20;

export interface NotificationPage {
  notifications: AppNotification[];
  // Kategorie událostí na stránce (název z backendu), aby schránka znala i ty mimo nastavení.
  categories: NotificationCategory[];
  total: number;
}

export interface NotificationSettings {
  // Jen události, které se týkají role uživatele, v pořadí z backendu.
  categories: NotificationCategory[];
  preferences: NotificationPreferences;
}

async function call<T>(request: () => Promise<T>, fallback: string): Promise<T> {
  try {
    return await request();
  } catch (err) {
    throw new Error((await readApiErrorDetail(err)) ?? fallback);
  }
}

// --- Schránka ---

// Stránka schránky, od nejnovější notifikace.
export async function listNotifications(
  offset = 0,
  limit = NOTIFICATION_PAGE_SIZE,
): Promise<NotificationPage> {
  const page = await call(
    () => authApi.getEmailHistory({ limit, offset }),
    "Notifikace se nepodařilo načíst.",
  );
  const categories = new Map<string, NotificationCategory>();
  for (const log of page.items) {
    if (!categories.has(log.eventKey)) {
      categories.set(log.eventKey, notificationCategory(log.eventKey, log.label));
    }
  }
  return {
    notifications: page.items.map(toNotification),
    categories: [...categories.values()],
    total: page.total,
  };
}

function toNotification(log: EmailLogItem): AppNotification {
  return {
    id: String(log.logId),
    category: log.eventKey,
    title: log.subject,
    body: emailBodyToText(log.body),
    createdAt: log.createdAt,
    read: false,
    href: notificationHref(log.eventKey, log.courseId),
  };
}

// Stejné cíle jako odkaz v e-mailu (build_url v backend/api/notifications/course_status.py).
function notificationHref(eventKey: string, courseId: number | null): string | undefined {
  if (eventKey === "course_archived") return "/moje-kurzy";
  if (courseId == null) return undefined;
  if (eventKey === "course_submitted") return `/admin/review/${courseId}`;
  return `/admin?view=course-content&courseId=${courseId}`;
}

// Pozdrav a patička patří do e-mailu, ve schránce jsou navíc.
// Patičky odpovídají _FOOTER_* v backend/api/notifications/templates.py.
const EMAIL_GREETING = /^\s*Dobrý den,\s*/;
const EMAIL_FOOTERS = [
  "Tyto notifikace můžete vypnout v nastavení profilu.",
  "Tento e-mail vyžaduje vaši akci, proto ho nelze vypnout.",
];

function emailBodyToText(body: string | null): string | undefined {
  if (!body) return undefined;
  let text = body.replace(EMAIL_GREETING, "");
  for (const footer of EMAIL_FOOTERS) text = text.replace(footer, "");
  text = text.replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  return text.charAt(0).toLocaleUpperCase("cs") + text.slice(1);
}

// --- Přečtení (jen v prohlížeči) ---

const READ_KEY_PREFIX = "praktik-ai-notifications-read:";
// Strop, ať klíč neroste donekonečna; vypadnou nejstarší (nejmenší log_id).
const MAX_STORED_READ = 500;

function readStorageKey(): string | null {
  const tokens = getStoredTokens();
  const sub = tokens ? parseJwt(tokens.accessToken)?.sub : null;
  return sub ? `${READ_KEY_PREFIX}${sub}` : null;
}

export function loadReadIds(): Set<string> {
  const key = readStorageKey();
  if (!key) return new Set();
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [],
    );
  } catch {
    return new Set();
  }
}

export function saveReadIds(ids: Set<string>): void {
  const key = readStorageKey();
  if (!key) return;
  const newest = [...ids].sort((a, b) => Number(b) - Number(a)).slice(0, MAX_STORED_READ);
  try {
    localStorage.setItem(key, JSON.stringify(newest));
  } catch {
    // privátní okno nebo plné úložiště, přečtení vydrží jen do obnovení stránky
  }
}

// --- Nastavení ---

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const items = await call(
    () => authApi.getNotificationPreferences(),
    "Nastavení notifikací se nepodařilo načíst.",
  );
  return toSettings(items);
}

// Posílá jen nezamčené události, povinné by backend stejně ignoroval.
export async function saveNotificationPreferences(
  categories: NotificationCategory[],
  preferences: NotificationPreferences,
): Promise<NotificationSettings> {
  const items = categories
    .filter((c) => !c.locked?.includes("email"))
    .map((c) => ({
      eventKey: c.id as NotificationEvent,
      enabled: !!preferences.channels[c.id]?.email,
    }));
  const saved = await call(
    () => authApi.updateNotificationPreferences({ notificationPreferencesUpdate: { items } }),
    "Nastavení se nepodařilo uložit.",
  );
  return toSettings(saved);
}

function toSettings(items: NotificationPreferenceItem[]): NotificationSettings {
  return {
    categories: items.map((i) =>
      notificationCategory(i.eventKey, i.label, i.description, i.mandatory),
    ),
    preferences: {
      channels: Object.fromEntries(
        items.map((i) => [i.eventKey, { inApp: false, email: i.enabled }]),
      ),
      emailDigest: DEFAULT_EMAIL_DIGEST,
    },
  };
}
