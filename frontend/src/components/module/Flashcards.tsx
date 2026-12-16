'use client';

import { useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import type { Flashcard } from '@/api';
import { Button, Progress, ProgressLabel } from '@/components/ui';
import { cn } from '@/lib/utils';

interface FlashcardDeckProps {
  cards: Flashcard[];
  className?: string;
}

// Student: jedna karticka, otoceni klikem / mezernikem / Enter, listovani tlacitky a sipkami.
// Postup se nikam neuklada.
export function FlashcardDeck({ cards, className }: FlashcardDeckProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const total = cards.length;
  const current = Math.min(index, Math.max(total - 1, 0));
  const card = cards[current];
  if (!card) return null;

  const isLast = current === total - 1;

  const go = (next: number) => {
    if (next < 0 || next >= total) return;
    setIndex(next);
    setFlipped(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(current - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(current + 1);
    }
  };

  return (
    <div className={cn('flex flex-col gap-4', className)} onKeyDown={onKeyDown}>
      <Progress value={current + 1} max={total} aria-valuetext={`Kartička ${current + 1} z ${total}`}>
        <ProgressLabel className="text-xs font-normal text-muted-foreground">
          Kartička <span className="tabular-nums">{current + 1} / {total}</span>
        </ProgressLabel>
        <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">Šipkami listujete, mezerníkem otočíte</span>
      </Progress>

      <Button
        variant="plain"
        className="block h-auto w-full rounded-xl p-0 text-left whitespace-normal perspective-[1400px] active:not-aria-[haspopup]:translate-y-0"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        tooltip={false}
      >
        <span
          // key podle karticky: nova se objevi rovnou otazkou nahoru, bez zpetneho otaceni;
          // na Buttonu by remount ztratil fokus a sipky by prestaly fungovat
          key={current}
          className={cn(
            'grid w-full transform-3d transition-transform duration-500 ease-out motion-reduce:transition-none',
            flipped && 'rotate-y-180',
          )}
        >
          <FlashcardFace label="Otázka" text={card.question} hint="Klikněte pro zobrazení odpovědi" hidden={flipped} />
          <FlashcardFace label="Odpověď" text={card.answer} hint="Klikněte pro návrat k otázce" hidden={!flipped} back />
        </span>
      </Button>
      <p className="sr-only" aria-live="polite">{flipped ? `Odpověď: ${card.answer}` : ''}</p>

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" onClick={() => go(current - 1)} disabled={current === 0}>
          <ChevronLeft data-icon="inline-start" />
          Předchozí
        </Button>
        {isLast ? (
          <Button variant="outline" onClick={() => go(0)} disabled={total < 2}>
            <RotateCcw data-icon="inline-start" />
            Znovu od začátku
          </Button>
        ) : (
          <Button variant="outline" onClick={() => go(current + 1)}>
            Další
            <ChevronRight data-icon="inline-end" />
          </Button>
        )}
      </div>
    </div>
  );
}

interface FlashcardFaceProps {
  label: string;
  text: string;
  hint: string;
  hidden: boolean;
  back?: boolean;
}

// Obe strany lezi ve stejne bunce gridu, karticka ma tak vysku delsi z nich
function FlashcardFace({ label, text, hint, hidden, back = false }: FlashcardFaceProps) {
  return (
    <span
      aria-hidden={hidden}
      className={cn(
        'flex min-h-56 flex-col gap-3 rounded-xl border p-5 backface-hidden [grid-area:1/1] sm:min-h-64 sm:p-6',
        back ? 'rotate-y-180 bg-muted' : 'bg-card',
        'border-border transition-colors group-hover/button:border-foreground/20',
      )}
    >
      <span className={cn('text-xs font-semibold uppercase tracking-wide', back ? 'text-primary' : 'text-muted-foreground')}>
        {label}
      </span>
      <span className="flex flex-1 items-center justify-center text-center text-lg leading-snug font-semibold text-foreground sm:text-xl">
        {text}
      </span>
      <span className="text-center text-xs text-muted-foreground">{hint}</span>
    </span>
  );
}

// Admin a garant: vsechny karticky naraz, otazka i odpoved
export function FlashcardList({ cards, className }: FlashcardDeckProps) {
  return (
    <ol className={cn('flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border', className)}>
      {cards.map((card, i) => (
        <li key={i} className="flex gap-3 px-4 py-3">
          <span className="mt-0.5 w-6 shrink-0 text-right text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}.</span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm font-semibold text-foreground break-words">{card.question}</p>
            <p className="text-sm text-muted-foreground break-words">{card.answer}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
