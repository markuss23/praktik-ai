'use client';

import { GalleryVerticalEnd, X } from 'lucide-react';
import type { Flashcard } from '@/api';
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui';
import { FlashcardDeck } from './Flashcards';

interface FlashcardsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cards: Flashcard[];
  moduleTitle: string;
}

// Opakovani s kartickami pro studenta i v nahledu; zavreny dialog obsah odmontuje, takze zacina od prvni
export function FlashcardsDialog({ open, onOpenChange, cards, moduleTitle }: FlashcardsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="flex max-h-[92vh] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
            <GalleryVerticalEnd className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="leading-tight font-semibold">Kartičky na opakování</DialogTitle>
            <DialogDescription className="truncate text-xs">{moduleTitle}</DialogDescription>
          </div>
          <DialogClose render={<Button variant="ghost" size="icon-sm" aria-label="Zavřít" />}>
            <X />
          </DialogClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <FlashcardDeck cards={cards} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
