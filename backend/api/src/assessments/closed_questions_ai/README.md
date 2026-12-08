# Uzavřené otázky AI (`closed_questions_ai`)

Interakční formát s uzavřenými otázkami, které vygeneruje AI z učebního textu při startu session. Vyhodnocení už je bez AI a deleguje se na [`closed_questions`](../closed_questions/README.md).

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Metodika

1. Lektor formát jen připojí ke kurzu a nastaví počet otázek a pravidla.
2. Při startu session AI vygeneruje `question_count` otázek z učebního textu. Každý student tak dostane jinou sadu.
3. Dál se postupuje stejně jako u `closed_questions`: pokusy na otázku, podíl zvládnutých otázek.
4. Session končí po poslední otázce.

## Settings (`course_assessment.settings`)

| Pole | Default | Význam |
| --- | --- | --- |
| `question_count` | 5 | Kolik otázek AI vygeneruje (1–20). |
| `max_attempts` | 3 | Počet pokusů na jednu otázku (≥ 1). |
| `pass_threshold` | 0.75 | Podíl zvládnutých otázek pro `is_passed` (0–1). |

## State (`session.state`)

Stejný jako u `closed_questions`, navíc pole `questions`:

```json
{
  "current": 0,
  "attempts_used": 0,
  "correct_count": 0,
  "questions": [
    {"question": "...", "options": ["...", "...", "..."], "correct_index": 2}
  ]
}
```

- `questions` plní `initial_state`. Musí mít aspoň 1 otázku (`min_length=1`).
- `current`, `attempts_used`, `correct_count` posouvá `closed_questions.evaluate_answer`.

Vygenerované otázky i se správnou odpovědí jsou jen v `session.state`. Student je nevidí, `view` vrací otázku bez `correct_index`.

State nemá pole `ai_style`. `use_profile_style` při startu session proto nemá vliv.

## Průběh

**`initial_state`**: spustí generátor (`agents/generator/`, LangGraph):

1. `load_context` načte aktivní learn blocky aktivních modulů (řazení `module_id`, `learn_id`). Při nastaveném `module_id` jen z modulu, u `course_final` ze všech modulů kurzu.
2. `generate_questions` zavolá LLM se structured outputem (`GeneratedQuestions`).
   - Vezme nejvýš `question_count` otázek.
   - Nevalidní otázky (např. `correct_index` mimo `options`, méně než 2 nebo víc než 6 možností, prázdná nebo opakující se možnost) přeskočí s varováním.
   - Možnosti zamíchá, protože LLM dává správnou odpověď často na stejnou pozici.
3. Žádný aktivní learn block nebo žádná validní otázka = `ValueError`. Controller vrátí 502 a session nezaloží.

AI může vrátit méně otázek, než je `question_count`. Skóre se pak počítá z toho, co přišlo.

**`view`** a **`evaluate_answer`**: složí `ClosedQuestionsSettings` z otázek ve state a pravidel z `cfg` a zavolají `closed_questions`. Pak vrátí `questions` zpátky do nového state. Odpověď je tedy taky **text možnosti**. `feedback` je vždy `None`.

`TYPED_ANSWER` formát nemá (= `False`). Student volí možnost, typing guard se nespouští.

## Kontexty

`practice`, `assessment`, `course_final`.

## Prompty

| Klíč `system_setting` | Soubor | Účel |
| --- | --- | --- |
| `closed_questions_ai` | `agents/generator/prompt.md` | Generování otázek. |

Text promptu je v souboru. Z DB se čte jen model, přes `get_llm_config`.

## Testy

Vlastní test zatím nemá. Self-check `_shuffled` je v `agents/generator/nodes.py` (`__main__`).
