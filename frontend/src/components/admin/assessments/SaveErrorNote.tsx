'use client';

import { Button } from '@/components/ui';

// Chyba automatického uložení pod konfigurátorem (místo toastu)
export function SaveErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-destructive">
      <p className="min-w-0 break-words">{message}</p>
      {onRetry && (
        <Button variant="link" size="xs" onClick={onRetry} className="h-auto px-0">
          Zkusit znovu
        </Button>
      )}
    </div>
  );
}
