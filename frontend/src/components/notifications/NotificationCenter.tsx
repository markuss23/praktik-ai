"use client";

import { useState } from "react";
import { useToast } from "@/components/ui";
import { NotificationInbox } from "./NotificationInbox";
import { NotificationSettingsModal } from "./NotificationSettingsModal";
import { useNotifications } from "./useNotifications";

export interface NotificationCenterProps {
  title?: string;
  // Výška seznamu v px, nad kterou se roluje uvnitř karty.
  maxListHeight?: number;
  className?: string;
}

// Napojená schránka + modal nastavení pro profil přihlášeného uživatele.
// Backend notifikace zatím jen posílá e-mailem, nastavení má proto jen sloupec
// E-mail a vypnutá událost se neobjeví ani ve schránce.
export function NotificationCenter({
  title,
  maxListHeight,
  className,
}: NotificationCenterProps) {
  const toast = useToast();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const inbox = useNotifications();
  const { settings } = inbox;

  return (
    <>
      <NotificationInbox
        notifications={inbox.notifications}
        categories={inbox.categories}
        loading={inbox.loading}
        error={inbox.error}
        title={title}
        maxListHeight={maxListHeight}
        hasMore={inbox.hasMore}
        loadingMore={inbox.loadingMore}
        onLoadMore={async () => {
          try {
            await inbox.loadMore();
          } catch (err) {
            toast.error(err, "Starší notifikace se nepodařilo načíst.");
          }
        }}
        onMarkRead={inbox.markRead}
        onMarkUnread={inbox.markUnread}
        onOpenSettings={
          settings && settings.categories.length > 0
            ? () => setSettingsOpen(true)
            : undefined
        }
        onRetry={inbox.refetch}
        className={className}
      />

      {settings && (
        <NotificationSettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          categories={settings.categories}
          preferences={settings.preferences}
          channels={["email"]}
          description="Vyberte, o čem vám máme poslat e-mail. Vypnuté notifikace se neobjeví ani ve schránce."
          onSave={async (next) => {
            await inbox.savePreferences(next);
            toast.success("Nastavení notifikací bylo uloženo.");
          }}
        />
      )}
    </>
  );
}
