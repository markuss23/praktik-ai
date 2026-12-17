"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getNotificationSettings,
  listNotifications,
  loadReadIds,
  saveNotificationPreferences,
  saveReadIds,
  type NotificationSettings,
} from "./api";
import type {
  AppNotification,
  NotificationCategory,
  NotificationPreferences,
} from "./types";

// Stav schránky a nastavení notifikací přihlášeného uživatele. Výběr událostí
// podle role dělá backend. Přečtení se ukládá jen v prohlížeči, projeví se hned.
export function useNotifications() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [historyCategories, setHistoryCategories] = useState<NotificationCategory[]>([]);
  const [total, setTotal] = useState(0);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [page, nextSettings] = await Promise.all([
        listNotifications(),
        getNotificationSettings(),
      ]);
      setItems(page.notifications);
      setHistoryCategories(page.categories);
      setTotal(page.total);
      setSettings(nextSettings);
      // localStorage až na klientovi, ne v initializeru (SSR)
      setReadIds(loadReadIds());
    } catch {
      setError("Notifikace se nepodařilo načíst.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Chybu propustí dál, ať ji volající ukáže; načtené položky zůstanou.
  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      const page = await listNotifications(items.length);
      // Nová notifikace mezi stránkami posune offset, duplicitu zahodíme podle id.
      setItems((prev) => {
        const seen = new Set(prev.map((n) => n.id));
        return [...prev, ...page.notifications.filter((n) => !seen.has(n.id))];
      });
      setHistoryCategories((prev) => mergeCategories(prev, page.categories));
      setTotal(page.total);
    } finally {
      setLoadingMore(false);
    }
  }, [items.length]);

  const notifications = useMemo(
    () => items.map((n) => ({ ...n, read: readIds.has(n.id) })),
    [items, readIds],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  // Pro schránku: kategorie z nastavení (s popisem) + události z historie,
  // které v nastavení nejsou (např. po změně role).
  const categories = useMemo(
    () => mergeCategories(settings?.categories ?? [], historyCategories),
    [settings, historyCategories],
  );

  const setRead = useCallback(
    (ids: string[], read: boolean) => {
      if (ids.length === 0) return;
      const next = new Set(readIds);
      for (const id of ids) {
        if (read) next.add(id);
        else next.delete(id);
      }
      saveReadIds(next);
      setReadIds(next);
    },
    [readIds],
  );

  const markRead = useCallback((id: string) => setRead([id], true), [setRead]);
  const markUnread = useCallback((id: string) => setRead([id], false), [setRead]);
  const markAllRead = useCallback(
    () => setRead(notifications.filter((n) => !n.read).map((n) => n.id), true),
    [notifications, setRead],
  );

  // Chybu propustí dál, ať ji modal může ukázat.
  const savePreferences = useCallback(
    async (next: NotificationPreferences) => {
      if (!settings) return;
      setSettings(await saveNotificationPreferences(settings.categories, next));
    },
    [settings],
  );

  return {
    notifications,
    categories,
    settings,
    unreadCount,
    loading,
    loadingMore,
    hasMore: items.length < total,
    error,
    markRead,
    markUnread,
    markAllRead,
    loadMore,
    savePreferences,
    refetch: () => void load(),
  };
}

function mergeCategories(
  base: NotificationCategory[],
  extra: NotificationCategory[],
): NotificationCategory[] {
  const known = new Set(base.map((c) => c.id));
  return [...base, ...extra.filter((c) => !known.has(c.id))];
}
