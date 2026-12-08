# Pretest (`pretest`)

Krátký vstupní test na začátku modulu, který odemyká practice. Struktura je pevná: 2 uzavřené otázky a pak 1 otevřená. Je to lehký concept check, ne zkouška.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Metodika

1. Otázky vygeneruje AI spolu s kurzem (generátor kurzu, uzel `enrich`). Uloží se do `course_assessment.settings` jako povinná zapnutá konfigurace (`save_to_db.py`).
2. Lektor může měnit obsah otázek (texty, možnosti, správnou odpověď, vzorovou odpověď, klíčové body) přes `get_pretest_content` / `update_pretest_content`. Strukturu 2 + 1 ani pravidla měnit nemůže. Obecné PUT a DELETE konfigurace pretest odmítnou (400).
3. Student odpoví na dvě uzavřené otázky (kliká) a jednu otevřenou (píše).
4. Na každou otázku má 3 pokusy. Po vyčerpání pokusů jde na další otázku a otázka se nepočítá.
5. Projde jen se všemi třemi otázkami správně. Jinak session končí `failed` a student může spustit novou.

## Settings (`course_assessment.settings`)

```json
{
  "closed": [
    {"question": "...", "options": ["a", "b", "c"], "correct_index": 0},
    {"question": "...", "options": ["a", "b", "c"], "correct_index": 2}
  ],
  "open": {
    "question": "...",
    "example_answer": "Vzorová odpověď",
    "keywords": ["bod 1", "bod 2", "bod 3"]
  }
}
```

| Pole | Default | Význam |
| --- | --- | --- |
| `closed` | povinné | Přesně 2 položky `ClosedQuestionItem` (`CLOSED_COUNT`). Každá 2–6 možností, `correct_index` uvnitř `options`. Možnosti se ořežou, nesmí být prázdné ani se opakovat (validátor v `ClosedQuestionItem`). |
| `open.question` | povinné | Text otevřené otázky. |
| `open.example_answer` | povinné | Vzorová odpověď pro AI hodnocení. |
| `open.keywords` | povinné | Klíčové body dobré odpovědi, aspoň 1. Nesmí se opakovat. |

- `extra="forbid"` na `PretestSettings` i `PretestOpenQuestion`. Neznámé pole = 422.
- `default_settings` je `{}`. Bez otázek od generátoru kurzu pretest neprojde `parse_settings` a start session vrátí 422. Starším kurzům doplnila ukázkové otázky migrace `0025_backfill_dummy_pretests.sql`.
- Generátor dává vždy 3 možnosti a 3 klíčové body. Lektor přes `update_pretest_content` smí 2–6 možností a libovolný počet klíčových bodů ≥ 1.

Pravidla nejsou v settings, ale jako konstanty v `service.py`:

| Konstanta | Hodnota | Význam |
| --- | --- | --- |
| `MAX_ATTEMPTS` | 3 | Pokusy na otázku. |
| `PASS_THRESHOLD` | 1.0 | Pro úspěch musí být správně 3 ze 3. |

## State (`session.state`)

```json
{"current": 0, "attempts_used": 0, "correct_count": 0, "last_answer": ""}
```

- `current` 0–1 jsou uzavřené otázky, 2 je otevřená. Otázky se čtou ze `settings`.
- `attempts_used` jsou pokusy na aktuální otázku. Při přechodu na další otázku se nuluje.
- `correct_count` je počet zvládnutých otázek.
- `last_answer` je poslední špatná odpověď na aktuální otázku. Čte ho typing guard. Při přechodu na další otázku se maže.

## Průběh

**`initial_state`**: prázdný state. Otázky už zvalidoval `parse_settings`.

**`view`**: u uzavřené otázky `question` a `options`. U otevřené jen `question` (`options = null`).

**`evaluate_answer`**

- **Uzavřená otázka**: odpověď je **index možnosti** (`"0"`, `"1"`, ...), ne text jako u `closed_questions`. Neplatný index vrátí 422 a nepočítá se jako pokus. `feedback` je `None`.
- **Otevřená otázka**: hodnotí ji sdílený `agents/open_question_evaluator.py` s vlastním, mírnějším promptem `evaluator_prompt.md`. Dostane vzorovou odpověď a klíčové body. Vrátí `is_correct` a `feedback`.
- Špatně a zbývají pokusy: stejná otázka, `finished = False`.
- Po poslední otázce `score = correct_count / 3 * 100` (zaokrouhleno na 1 desetinné místo) a `is_passed = score_ratio >= 1.0`.

## Typing guard

`TYPED_ANSWER` je funkce. Vrací `True` jen u otevřené otázky (`current == 2`). U uzavřených se kliká, takže se rychlost psaní nekontroluje.

## Kontexty

Jen `pretest`.

## Generování (`generator.py`)

- Volá ho generátor kurzu (`agents/course_generator/nodes/enrich.py`): `create_pretest_llm` jednou v hlavním vlákně (čte DB), `generate_pretest` pak paralelně pro každý modul.
- Jedno volání LLM se structured outputem `PretestGenerated`. Pevná pole vynutí poměr 2 + 1.
- `validate_generated` kontroluje to, co schéma neumí: přesně 3 možnosti, neopakující se možnosti, `correct_answer` shodný s jednou možností (po `strip`), přesně 3 klíčové body, neprázdný `example_answer`.
- Při chybě jeden opravný pokus s výpisem chyb. Když selže i ten, vyhodí `ValueError`.
- Možnosti zamíchá a správnou odpověď převede z textu na index.

## Prompty

| Klíč `system_setting` | Soubor | Účel |
| --- | --- | --- |
| `pretest` | `prompt.md` | Generování otázek. |
| `open_question_evaluator` | `evaluator_prompt.md` | Hodnocení otevřené otázky. Model se bere ze sdíleného klíče, prompt z této složky. |

## Testy

Backend testy nemá. E2E pokrytí: `qa/e2e/lector/TS-LEC-024_Pretest_procvicovani_a_testy.spec.ts` (lektor), `qa/e2e/user/TS-USR-019_Procvicovani_v_modulu.spec.ts` (student).
