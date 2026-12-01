# Uzavřené otázky (`closed_questions`)

Interakční formát s pevnou sadou uzavřených otázek. Otázky napíše lektor do `settings`. Vyhodnocení je bez AI.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

Formát slouží i jako základ pro [`closed_questions_ai`](../closed_questions_ai/README.md), který mu předává vlastní otázky.

## Metodika

1. Lektor napíše otázky a nastaví `max_attempts` a `pass_threshold` (`update_course_assessment`). Každá otázka má 2–6 možností a jednu správnou.
2. Student dostává otázky jednu po druhé, bez správné odpovědi.
3. Na každou otázku má `max_attempts` pokusů. Při špatné odpovědi a zbývajících pokusech dostane stejnou otázku znovu.
4. Otázka je zvládnutá, když ji student trefí v rámci pokusů. Po vyčerpání pokusů se jde dál a otázka se nepočítá.
5. Na konci se spočítá podíl zvládnutých otázek.

## Settings (`course_assessment.settings`)

| Pole | Default | Význam |
| --- | --- | --- |
| `questions` | `[]` | Seznam otázek, viz níže. Prázdný seznam projde validací, ale start session vrátí 422. |
| `max_attempts` | 3 | Počet pokusů na jednu otázku (≥ 1). |
| `pass_threshold` | 0.75 | Podíl zvládnutých otázek pro `is_passed` (0–1). |

Jedna otázka (`ClosedQuestionItem`):

```json
{"question": "Kolik je 2 + 2?", "options": ["3", "4", "5"], "correct_index": 1}
```

- `question` nesmí být prázdný. `options` má 2–6 položek.
- `correct_index` musí ukazovat do `options`, jinak validace selže (422).
- `extra="forbid"`. Neznámé pole = 422.
- Celá ukázka je v `example.json`.

## State (`session.state`)

```json
{"current": 0, "attempts_used": 0, "correct_count": 0}
```

- `current` je index aktuální otázky v `settings.questions`.
- `attempts_used` jsou pokusy spotřebované na aktuální otázku. Při přechodu na další otázku se nuluje.
- `correct_count` je počet zvládnutých otázek.

Otázky se do state nekopírují. Čtou se ze `settings`.

## Průběh

**`initial_state`**: když `questions` chybí, vrátí 422 „Test zatím nemá žádné otázky.“ Jinak prázdný state.

**`view`**: vrátí `question` a `options` aktuální otázky, bez `correct_index`.

**`evaluate_answer`**

- Odpověď je **text možnosti**, ne index. Porovnává se `answer.strip() == options[correct_index]`.
- Špatně a zbývají pokusy: `is_correct = False`, `finished = False`, stejná otázka.
- Jinak se jde na další otázku. Po poslední otázce:
  - `score = correct_count / počet otázek * 100` (zaokrouhleno na 1 desetinné místo)
  - `is_passed = podíl >= pass_threshold`
  - `finished = True`

`feedback` je vždy `None`.

`TYPED_ANSWER` formát nemá (= `False`). Odpověď je výběr možnosti, typing guard se nekontroluje.

## Kontexty

`practice`, `assessment`, `course_final`.

## Testy

Backend testy nemá. E2E pokrytí: `qa/e2e/lector/TS-LEC-024_Pretest_procvicovani_a_testy.spec.ts` (lektor zadá otázky), `qa/e2e/user/TS-USR-019_Procvicovani_v_modulu.spec.ts` a `qa/e2e/user/TS-USR-020_Test_modulu.spec.ts` (student).

## Pozor na

- Ořezává se jen odpověď, ne text možnosti. Možnost s mezerou na začátku nebo konci nejde trefit.
- Opakující se texty možností schéma nezakazuje (na rozdíl od `pretest`). Porovnání podle textu je pak nejednoznačné.
