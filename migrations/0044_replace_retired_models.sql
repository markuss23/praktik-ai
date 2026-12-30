-- Migration: 0044 - Náhrada končících OpenAI modelů
-- Description: gpt-4o a gpt-4o-mini končí 14. 1. 2027, gpt-image-2 končí 10. 2. 2027.
--              Přepne aktivní nastavení na náhrady a doplní jejich ceny. Staré ceny zůstávají.
-- Requires existing tables: system_setting, ai_model_price
-- Idempotentní — lze spustit opakovaně.
--
-- Spuštění lokálně:
--   docker exec -i praktik-ai-db-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 --single-transaction' < migrations/0044_replace_retired_models.sql

-- USD za 1M tokenů: input, output, cache_read
INSERT INTO ai_model_price (model, input_price, output_price, cache_read_price)
VALUES
  ('gpt-6-luna',             0.10, 0.50, 0.01),
  ('gpt-image-2.6-sunburst', 5,    30,   1.25)
ON CONFLICT (model) WHERE is_active DO NOTHING;

UPDATE system_setting
SET model = 'gpt-6-luna'
WHERE is_active AND model IN ('gpt-4o', 'gpt-4o-mini');

UPDATE system_setting
SET model = 'gpt-image-2.6-sunburst'
WHERE is_active AND model = 'gpt-image-2';
