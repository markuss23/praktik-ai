-- Migration: 0040 - Interakční formát socratic_dialog
-- Description: Přidá do katalogu formátů „Sokratovský dialog“ — téma a první otázku zadá lektor,
--              AI pak vede se studentem rozhovor nad výukovým obsahem (jen otázky, bez verdiktu,
--              na konci shrnutí). Používá system_setting „socratic_dialog_ai“ a
--              „socratic_dialog_ai_summary“ z migrace 0022, nové nepřidává.
--              Hodnoty odpovídají ASSESSMENT_TYPES v seed.py,
--              default_settings = SocraticDialogSettings().model_dump().
-- Requires existing tables: assessment_type
-- Idempotentní — lze spustit opakovaně (existující záznam se nepřepisuje).

INSERT INTO assessment_type (code, name, description, allowed_contexts, default_settings, is_active)
VALUES (
    'socratic_dialog',
    'Sokratovský dialog',
    'Lektor zadá téma a první otázku, AI pak vede se studentem rozhovor o 3–5 krocích nad výukovým obsahem. Jen se ptá; na konci shrne průběh.',
    '["practice", "assessment", "course_final"]'::jsonb,
    '{"min_turns": 3, "max_turns": 5, "start_elo": 1000, "min_elo": 800, "max_elo": 1200, "max_step": 50, "pass_elo": 1100, "topic": "", "first_question": ""}'::jsonb,
    true
)
ON CONFLICT (code) DO NOTHING;
