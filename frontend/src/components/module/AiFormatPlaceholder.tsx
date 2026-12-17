import { Sparkles } from 'lucide-react';
import type { AssessmentFormatSettings } from '@/lib/api-client';
import { aiFormatDescription } from '@/lib/assessment-labels';

interface AiFormatPlaceholderProps {
  code: string;
  settings: AssessmentFormatSettings | null;
  /** Závěrečný test kurzu — AI vychází z obsahu celého kurzu */
  courseLevel?: boolean;
  /** Doplňující věta pod popisem */
  note?: string;
}

/**
 * Místo otázek AI formátu — ty vzniknou až ve chvíli, kdy student formát
 * spustí. Ukáže, co student dostane a podle jakých pravidel.
 */
export function AiFormatPlaceholder({ code, settings, courseLevel = false, note }: AiFormatPlaceholderProps) {
  // U socratic_dialog zadal první otázku lektor, AI navazuje až na odpověď
  const firstQuestion = code === 'socratic_dialog' ? settings?.firstQuestion?.trim() : undefined;
  return (
    <div className="flex items-start gap-3 rounded-lg border border-dashed border-gradient-r/40 bg-gradient-r/5 px-4 py-3">
      <Sparkles className="mt-0.5 size-5 shrink-0 text-gradient-r" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">
          {code === 'socratic_dialog' ? 'Rozhovor vede AI' : 'Generuje AI při spuštění'}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {aiFormatDescription(code, settings, courseLevel ? 'course' : 'module')}
        </p>
        {code === 'socratic_dialog' && (
          firstQuestion ? (
            <div className="mt-2 rounded-md border border-border bg-card px-3 py-2">
              <p className="text-xs font-medium text-muted-foreground">První otázka</p>
              <p className="mt-0.5 text-sm text-foreground break-words">{firstQuestion}</p>
            </div>
          ) : (
            <p className="mt-1 text-sm text-warning">Téma a první otázka zatím chybí, student rozhovor nespustí.</p>
          )
        )}
        {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
      </div>
    </div>
  );
}
