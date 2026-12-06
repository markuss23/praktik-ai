# Přiřazování (`matching`)

Interakční formát, ve kterém student přiřazuje pojmy k definicím. Páry napíše lektor do `settings`. Vyhodnocení je bez AI.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

Logika průběhu je stejná jako u [`closed_questions`](../closed_questions/README.md). Liší se jen tím, odkud se berou otázka a možnosti.

## Metodika

1. Lektor zadá páry pojem–definice a nastaví `max_attempts` a `pass_threshold` (`update_course_assessment`).
2. Student dostává pojmy jeden po druhém, v pořadí od lektora.
3. U každého pojmu vidí všechny definice. Pořadí definic se zamíchá při startu session a do konce session se nemění.
4. Na každý pojem má `max_attempts` pokusů. Při špatné odpovědi a zbývajících pokusech dostane stejný pojem znovu.
5. Na konci se spočítá podíl správně přiřazených pojmů.

## Settings (`course_assessment.settings`)

| Pole | Default | Význam |
| --- | --- | --- |
| `pairs` | `[]` | Seznam párů, viz níže. Prázdný seznam projde validací, ale start session vrátí 422. |
| `max_attempts` | 1 | Počet pokusů na jeden pojem (≥ 1). |
| `pass_threshold` | 0.75 | Podíl správně přiřazených pojmů pro `is_passed` (0–1). |

Jeden pár (`MatchingPair`):

```json
{"term": "Fotosyntéza", "definition": "Přeměna světelné energie na chemickou v rostlinách"}
```

- `term` ani `definition` nesmí být prázdné.
- Párů musí být 0 (rozpracovaný test) nebo aspoň 2.
- Pojmy se nesmí opakovat. Definice se nesmí opakovat. Porovnává se po ořezání mezer.
- `extra="forbid"`. Neznámé pole = 422.

## State (`session.state`)

```json
{"current": 0, "attempts_used": 0, "correct_count": 0, "order": [2, 0, 1]}
```

- `current` je index aktuálního páru v `settings.pairs`.
- `attempts_used` jsou pokusy spotřebované na aktuální pojem. Při přechodu na další pojem se nuluje.
- `correct_count` je počet správně přiřazených pojmů.
- `order` je zamíchané pořadí indexů `pairs`. Určuje pořadí definic v `options`.

## Průběh

**`initial_state`**: když `pairs` chybí, vrátí 422 „Test zatím nemá žádné páry.“ Jinak state s náhodným `order`.

**`view`**: `question` = `term` aktuálního páru, `options` = všechny definice v pořadí `order`.

**`evaluate_answer`**

- Odpověď je **text definice**, ne index. Porovnává se po ořezání mezer na obou stranách.
- Špatně a zbývají pokusy: `is_correct = False`, `finished = False`, stejný pojem.
- Jinak se jde na další pojem. Po posledním pojmu:
  - `score = correct_count / počet párů * 100` (zaokrouhleno na 1 desetinné místo)
  - `is_passed = podíl >= pass_threshold`
  - `finished = True`

`feedback` je vždy `None`. `TYPED_ANSWER` formát nemá.

## Kontexty

`practice`, `assessment`, `course_final`. Katalog plní `seed.py` a migrace `0041_assessment_type_matching.sql`.

## Testy

`test_matching.py`: celý průběh, opakovaný pokus a neplatné settings.

## Pozor na

- Jedna definice se dá vybrat u víc pojmů. Formát nehlídá, že každou definici student použije jen jednou.
