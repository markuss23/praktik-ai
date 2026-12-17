'use client';

import { useMemo, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { Module } from '@/api';
import { Button } from '@/components/ui';
import { FlashcardList } from '@/components/module/Flashcards';
import { FlashcardsDialog } from '@/components/module/FlashcardsDialog';
import { MindMap } from '@/components/module/MindMap';
import { MindMapViewDialog } from '@/components/module/MindMapDialog';
import { PodcastPlayer } from '@/components/module/PodcastPlayer';
import { PodcastTranscriptList } from '@/components/module/PodcastTranscript';
import { flashcardsOf, hasMindmap, hasPodcast, parsePodcastTranscript } from '@/lib/module-materials';
import { czechPlural } from '@/lib/utils';

// AI materialy modulu pri schvalovani (podcast, mapa, karticky), jen ke cteni
export function ReviewModuleMaterials({ module }: { module: Module }) {
  const [mapOpen, setMapOpen] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(false);
  const lines = useMemo(() => parsePodcastTranscript(module.podcastTranscript), [module.podcastTranscript]);
  const mindmap = hasMindmap(module) ? module.mindmap ?? null : null;
  const cards = useMemo(() => flashcardsOf(module), [module]);

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">
        Studenti najdou podcast, mapu a kartičky v panelu modulu vedle AI tutora. Na pojem z mapy se můžou tutora rovnou zeptat, kartičky si otáčejí jednu po druhé.
      </p>

      {hasPodcast(module) && (
        <section className="flex flex-col gap-3">
          <h3 className="text-base font-semibold text-foreground">Podcast</h3>
          <PodcastPlayer variant="full" moduleId={module.moduleId} moduleTitle={module.title} transcript={lines} />
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="border-b border-border px-4 py-2.5 text-sm font-semibold text-foreground">Přepis</div>
            <PodcastTranscriptList lines={lines} className="max-h-80 overflow-y-auto px-4 py-3" />
          </div>
        </section>
      )}

      {mindmap && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Myšlenková mapa</h3>
            <Button variant="outline" size="sm" onClick={() => setMapOpen(true)}>
              <Maximize2 data-icon="inline-start" />
              Zobrazit větší
            </Button>
          </div>
          <div className="rounded-xl border border-border p-3">
            <MindMap map={mindmap} />
          </div>
          <MindMapViewDialog open={mapOpen} onOpenChange={setMapOpen} map={mindmap} moduleTitle={module.title} />
        </section>
      )}

      {cards.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">
              Kartičky na opakování
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {cards.length} {czechPlural(cards.length, 'kartička', 'kartičky', 'kartiček')}
              </span>
            </h3>
            <Button variant="outline" size="sm" onClick={() => setCardsOpen(true)}>
              <Maximize2 data-icon="inline-start" />
              Vyzkoušet jako student
            </Button>
          </div>
          <FlashcardList cards={cards} />
          <FlashcardsDialog open={cardsOpen} onOpenChange={setCardsOpen} cards={cards} moduleTitle={module.title} />
        </section>
      )}
    </div>
  );
}
