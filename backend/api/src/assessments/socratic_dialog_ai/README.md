# Sokratovský dialog AI (`socratic_dialog_ai`)

AI vede se studentem rozhovor o tématu, které si sama vymyslí z učebního textu. Klade jen otázky a v průběhu nedává verdikt.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Metodika

1. Lektor formát připojí ke kurzu a nastaví délku a elo.
2. AI z učebního textu vymyslí téma a první otázku. Každý student může dostat jiné téma.
3. Student odpoví, AI navazuje další otázkou. Odpověď neprozradí ani neřekne, jestli je dobře.
4. Rozhovor má `min_turns`–`max_turns` kroků (default 3–5). Krok = jedna odpověď studenta.
5. Na konci AI shrne, co student promyslel a kde váhal. Bez známky.

## Settings (`course_assessment.settings`)

| Pole | Default | Význam |
| --- | --- | --- |
| `min_turns` | 3 | Nejmenší počet kroků (1–10). Dřív AI nesmí ukončit. |
| `max_turns` | 5 | Největší počet kroků (2–10). Po něm rozhovor končí vždy. |
| `start_elo` | 1000 | Počáteční elo (500–3000). |
| `min_elo` / `max_elo` | 800 / 1200 | Rozsah, na který se elo ořízne (`min_elo` 500–3000, `max_elo` 1000–3000). |
| `max_step` | 50 | Největší posun elo za jeden krok (1–100). |
| `pass_elo` | 1100 | Hranice pro `is_passed` (500–3000). |

Validace navíc vyžaduje `min_turns <= max_turns`, `min_elo <= start_elo <= max_elo`, `min_elo < max_elo`, `pass_elo` mezi `min_elo` a `max_elo` a `pass_elo <= start_elo + max_turns * max_step` (musí jít dosáhnout).

Všechna pole mají default, takže projde i `{}`. Formát vybírá `parse_settings` podle `assessment_type_code`, ne podle tvaru `settings`.

## State (`session.state`)

```json
{
  "topic": "Proč fotosyntéza potřebuje světlo",
  "turns": [
    {"role": "assistant", "content": "Co je podle vás ...?", "delta": null},
    {"role": "student", "content": "...", "delta": 25}
  ],
  "elo": 1025,
  "summary": "",
  "last_answer": "...",
  "ai_style": ""
}
```

- `topic` a první otázku plní `initial_state`. `topic` platí pro celý rozhovor.
- `turns` je celá paměť konverzace pro AI. `submit_answer` navíc ukládá každou odpověď do `assessment_turn`, formát ji ale nečte.
- `delta` je změna elo za odpověď studenta, spočítaná z úrovně odpovědi a oříznutá na `±max_step`. Skutečná změna `elo` může být menší kvůli ořezu na `min_elo`–`max_elo`.
- `elo` je aktuální elo. Student ho nevidí, `view` vrací jen otázku.
- `summary` plní až poslední krok.
- `last_answer` je předchozí odpověď pro typing guard.
- `ai_style` je blok stylu z profilu pro prompt tazatele i shrnutí. Plní ho `start_session`, když student pošle `use_profile_style=true` a kontext je `practice`. Délku bere z osy `dens` jako mentor. `""` = bez stylu.

## Průběh

**`initial_state`**: spustí `agents/topic/`. `load_context` načte obsah aktivních learn blocků aktivního modulu (řazení `learn_id`), u `course_final` všech modulů kurzu. Jedno volání AI vrátí téma a první otázku (`TÉMA:` / `OTÁZKA:`, otázka smí být víceřádková). Žádný learn block nebo chybějící téma či otázka = `ValueError`, controller vrátí 502. `elo = start_elo`.

**`view`**: vrátí poslední otázku AI.

**`evaluate_answer`**

1. Přidá tah studenta a spustí `agents/dialog/`. Ten znovu načte učební text a zavolá AI s tématem, textem a celou historií. Do poslední zprávy přidá pokyn, jestli AI smí nebo musí skončit. AI vrátí `ÚROVEŇ:` (0–3) a `OTÁZKA:` nebo `KONEC`.
   - Nečitelná úroveň = 1 (delta 0).
   - Chybí `OTÁZKA:` i `KONEC` = otázka je zbytek textu bez řádku `ÚROVEŇ`.
   - Parser ignoruje markdown (`**`, `#`), bere `ÚROVEŇ: 2.` i `KONEC.`.
2. Úroveň se převede na deltu (`LEVEL_FACTOR`): 0 = `-max_step`, 1 = 0, 2 = `int(max_step/2)`, 3 = `+max_step`. Číslo počítá kód, protože volné číslo AI táhne ke středu škály.
3. Nové elo: `clamp(elo + delta, min_elo, max_elo)`.
4. Konec nastane při `kroky >= max_turns`, nebo při `KONEC`, `kroky >= min_turns` a `elo >= pass_elo` před odpovědí i po ní. Student pod hranicí tak dostane vždy všech `max_turns` kroků. Pak:
   - druhé volání AI napíše shrnutí do `summary` a `feedback`,
   - `score = (elo - min_elo) / (max_elo - min_elo) * 100`, bez zaokrouhlení,
   - `is_passed = elo >= pass_elo`, `is_correct = is_passed`.
5. Jinak přidá další otázku a vrátí `finished = False`, `is_correct = True`. Verdikt v průběhu není a student elo nevidí. Když AI vrátí `KONEC` a skončit se nesmí, použije se pevná otázka „Můžete svou myšlenku rozvést víc?“ (`service.py`). Stejně i při prázdné otázce.

`TYPED_ANSWER = True`: `submit_answer` odmítne příliš rychle vložený text (`typed_too_fast`, 400).

## Kontexty

`practice`, `assessment`, `course_final`.

## Prompty

| Klíč `system_setting` | Soubor | Účel |
| --- | --- | --- |
| `socratic_dialog_ai_topic` | `agents/topic/prompt.md` | Téma a první otázka. |
| `socratic_dialog_ai` | `agents/dialog/prompt.md` | Další otázka, nebo KONEC. |
| `socratic_dialog_ai_summary` | `agents/summary/prompt.md` | Shrnutí v 3–5 větách. |

Texty promptů jsou v souborech. Z DB se čte jen model (`get_llm_config`). `ai_style` se přidává k promptu tazatele i shrnutí.

## Testy

Vlastní test zatím nemá. Self-checky parserů jsou v `agents/dialog/nodes/ask.py` a `agents/topic/nodes/generate_topic.py` (`__main__`).
