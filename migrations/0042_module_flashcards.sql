-- Migration: 0042 - Kartičky modulu
-- Description: Sada kartiček {cards: [{question, answer}]} generovaná AI z obsahu modulu.
-- Requires existing tables: module, system_setting
-- Idempotentní — lze spustit opakovaně.
--
-- Spuštění lokálně:
--   docker exec -i praktik-ai-db-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 --single-transaction' < migrations/0042_module_flashcards.sql

ALTER TABLE module ADD COLUMN IF NOT EXISTS flashcards JSONB;

-- Nastavení LLM pro generátor kartiček (seed.py ho zakládá jen do prázdné tabulky).
INSERT INTO system_setting (key, name, model, prompt, description, is_active, created_at)
SELECT 'module_flashcards',
       'Kartičky modulu',
       'claude-sonnet-5',
       '',
       'LLM, které z obsahu modulu vytvoří kartičky otázka/odpověď na opakování.',
       true,
       now()
WHERE NOT EXISTS (
    SELECT 1 FROM system_setting
    WHERE key = 'module_flashcards' AND is_active
);
