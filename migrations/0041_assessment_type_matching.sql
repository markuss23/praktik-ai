-- Migration: 0041 - Interakční formát matching
-- Description: Přidá do katalogu formátů „Přiřazování“ — lektor zadá páry pojem–definice,
--              student ke každému pojmu vybere definici ze zamíchaného seznamu. Bez LLM.
--              Hodnoty odpovídají ASSESSMENT_TYPES v seed.py,
--              default_settings = MatchingSettings().model_dump().
-- Requires existing tables: assessment_type
-- Idempotentní — lze spustit opakovaně (existující záznam se nepřepisuje).

INSERT INTO assessment_type (code, name, description, allowed_contexts, default_settings, is_active)
VALUES (
    'matching',
    'Přiřazování',
    'Lektor zadá páry pojem–definice; student ke každému pojmu vybere definici ze zamíchaného seznamu. Skóre proti prahu úspěšnosti. Bez LLM.',
    '["practice", "assessment", "course_final"]'::jsonb,
    '{"pairs": [], "max_attempts": 1, "pass_threshold": 0.75}'::jsonb,
    true
)
ON CONFLICT (code) DO NOTHING;
