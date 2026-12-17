'use client';

import { useState, useEffect } from 'react';
import { listSystemSettings, type SystemSettingResponse } from '@/lib/api-client';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { AiMentorSkeleton, Alert, AlertDescription, AlertTitle, Badge, Button } from '@/components/ui';
import { BTN_KEEP_BOX, cn } from '@/lib/utils';

const dateFormat = new Intl.DateTimeFormat('cs-CZ', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

// Backend nastavení jen vypisuje, změny jdou přes seed a `make update-settings`
export function AiMentorView() {
  const [settings, setSettings] = useState<SystemSettingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCard, setExpandedCard] = useState<number | null>(null);

  useEffect(() => {
    listSystemSettings()
      .then(data => {
        setSettings(data);
        if (data.length > 0) {
          setExpandedCard(data[0].settingId);
        }
      })
      .catch(err => {
        console.error('Failed to load settings:', err);
        setError('Nepodařilo se načíst nastavení.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <AiMentorSkeleton />;
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <p className="text-destructive">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex-1 lg:overflow-y-auto p-6 lg:p-8 bg-muted min-h-full">
      <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-6">AI Mentor</h1>

      <Alert variant="info" className="mb-6">
        <Info />
        <AlertTitle>Nastavení jsou jen ke čtení</AlertTitle>
        <AlertDescription>
          Modely a prompty AI agentů se upravují v kódu (seed) a do databáze je přenese příkaz{' '}
          <code className="font-mono text-xs">make update-settings</code>.
        </AlertDescription>
      </Alert>

      <div className="space-y-6">
        {settings.map(setting => {
          const isExpanded = expandedCard === setting.settingId;
          const contentId = `setting-${setting.settingId}`;

          return (
            <div
              key={setting.settingId}
              className="bg-card rounded-xl border border-border"
            >
              <Button
                variant="plain"
                type="button"
                onClick={() => setExpandedCard(isExpanded ? null : setting.settingId)}
                aria-expanded={isExpanded}
                aria-controls={contentId}
                className={cn(BTN_KEEP_BOX, "w-full flex items-center justify-between gap-3 p-6 text-left whitespace-normal hover:bg-muted/50 transition-colors rounded-xl")}
              >
                <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="min-w-0 break-words text-base font-bold text-foreground">{setting.name}</h2>
                  <Badge variant="meta" className="font-mono">{setting.key}</Badge>
                </span>
                {isExpanded ? <ChevronUp size={18} className="shrink-0 text-muted-foreground" /> : <ChevronDown size={18} className="shrink-0 text-muted-foreground" />}
              </Button>

              {isExpanded && (
                <div id={contentId} className="px-6 pb-6 pt-4 border-t border-border">
                  {setting.description && (
                    <p className="text-sm text-muted-foreground mb-4">{setting.description}</p>
                  )}

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <dt className="text-sm font-semibold text-foreground mb-1.5">AI model</dt>
                      <dd className="rounded-lg border border-border bg-muted/50 px-3 py-2 font-mono text-sm text-foreground break-all">
                        {setting.model}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm font-semibold text-foreground mb-1.5">Naposledy změněno</dt>
                      <dd className="px-3 py-2 text-sm text-muted-foreground">
                        {dateFormat.format(new Date(setting.updatedAt))}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <p className="text-sm font-semibold text-foreground mb-1.5">Prompt</p>
                    <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-muted/50 px-3 py-2 font-sans text-sm text-foreground">
                      {setting.prompt}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {settings.length === 0 && (
          <div className="bg-card rounded-xl border border-border p-8 text-center">
            <p className="text-muted-foreground text-sm">Žádná nastavení k zobrazení.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default AiMentorView;
