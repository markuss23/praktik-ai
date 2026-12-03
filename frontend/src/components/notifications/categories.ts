// Kategorie notifikací = události z backendu (NotificationEvent). Název, popis
// a povinnost posílá backend (EVENT_CATALOG v backend/api/notifications/preferences.py),
// tady je jen ikona a barva. Nová událost bez záznamu dostane obecnou ikonu.

import {
  Archive,
  BadgeCheck,
  BadgeX,
  ClipboardCheck,
  Sparkles,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import { FALLBACK_NOTIFICATION_CATEGORY } from "./NotificationCategoryIcon";
import type {
  EmailDigest,
  NotificationCategory,
  NotificationChannel,
  NotificationPreferences,
} from "./types";

const EVENT_STYLES: Record<string, Pick<NotificationCategory, "icon" | "tone">> = {
  course_generated: { icon: Sparkles, tone: "gradient-r" },
  course_generation_failed: { icon: TriangleAlert, tone: "destructive" },
  course_submitted: { icon: ClipboardCheck, tone: "warning" },
  course_approved: { icon: BadgeCheck, tone: "primary" },
  course_rejected: { icon: Undo2, tone: "destructive" },
  course_approval_revoked: { icon: BadgeX, tone: "warning" },
  course_archived: { icon: Archive, tone: "tip" },
};

// Backend posílá všechny notifikace zapnuté, dokud je uživatel nevypne.
const EVENT_DEFAULTS: Record<NotificationChannel, boolean> = { inApp: false, email: true };

export function notificationCategory(
  eventKey: string,
  label: string,
  description = "",
  mandatory = false,
): NotificationCategory {
  const style = EVENT_STYLES[eventKey] ?? FALLBACK_NOTIFICATION_CATEGORY;
  return {
    id: eventKey,
    label,
    description,
    icon: style.icon,
    tone: style.tone,
    defaults: { ...EVENT_DEFAULTS },
    locked: mandatory ? ["email"] : undefined,
  };
}

export const NOTIFICATION_CHANNEL_LABELS: Record<NotificationChannel, string> = {
  inApp: "Schránka",
  email: "E-mail",
};

export const EMAIL_DIGEST_LABELS: Record<EmailDigest, string> = {
  instant: "Hned",
  daily: "Denně",
  weekly: "Týdně",
};

export const DEFAULT_EMAIL_DIGEST: EmailDigest = "instant";

/** Výchozí nastavení složené z `defaults` jednotlivých kategorií. */
export function defaultNotificationPreferences(
  categories: NotificationCategory[],
): NotificationPreferences {
  return {
    channels: Object.fromEntries(categories.map((c) => [c.id, { ...c.defaults }])),
    emailDigest: DEFAULT_EMAIL_DIGEST,
  };
}

/**
 * Doplní uložené nastavení o kategorie, které v něm chybí (přibyly později),
 * a vynutí zamčené kanály. Výsledek má vždy záznam pro každou kategorii.
 */
export function resolveNotificationPreferences(
  categories: NotificationCategory[],
  stored?: Partial<NotificationPreferences> | null,
): NotificationPreferences {
  const channels: NotificationPreferences["channels"] = {};
  for (const c of categories) {
    const saved = stored?.channels?.[c.id];
    const merged = { ...c.defaults, ...saved };
    for (const locked of c.locked ?? []) merged[locked] = true;
    channels[c.id] = merged;
  }
  return {
    channels,
    emailDigest: stored?.emailDigest ?? DEFAULT_EMAIL_DIGEST,
  };
}
