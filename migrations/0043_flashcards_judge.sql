-- Migration: 0043 - LLM soudce kartiček modulu
-- Description: Nastavení modelu pro soudce, který kartičky hodnotí podle rubriky a vadné přeformuluje nebo vyřadí.
-- Requires existing tables: system_setting
-- Idempotentní — lze spustit opakovaně.
--
-- Spuštění lokálně:
--   docker exec -i praktik-ai-db-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 --single-transaction' < migrations/0043_flashcards_judge.sql

INSERT INTO system_setting (key, name, model, prompt, description, is_active, created_at)
SELECT 'module_flashcards_judge',
       'Kartičky modulu – soudce',
       'claude-sonnet-5',
       '',
       'LLM soudce, který kartičky hodnotí podle rubriky (pravdivost, atomicita, jednoznačnost, nezávislost na kontextu, stručnost, neuhodnutelnost, důležitost) a vadné přeformuluje nebo vyřadí.',
       true,
       now()
WHERE NOT EXISTS (
    SELECT 1 FROM system_setting
    WHERE key = 'module_flashcards_judge' AND is_active
);
