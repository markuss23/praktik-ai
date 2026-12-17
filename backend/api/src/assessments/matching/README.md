# Přiřazování (`matching`)

Interakční formát, ve kterém student přiřazuje pojmy k definicím. Páry napíše lektor do `settings`. Vyhodnocení je bez AI.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

Student přiřazuje celou sadu najednou (dva sloupce, čáry kreslí frontend). Backend o čárách neví, dostane jen výsledné přiřazení.

## Metodika

1. Lektor zadá páry pojem–definice a nastaví `max_attempts` a `pass_threshold` (`update_course_assessment`).
2. Student vidí všechny pojmy (`terms`, v pořadí od lektora) a všechny definice (`options`). Pořadí definic se zamíchá při startu session a do konce session se nemění.
3. Student odešle celé přiřazení jednou odpovědí.
4. Když nemá vše správně a zbývají pokusy (`max_attempts` na celou sadu), dostane stejnou sadu znovu.
5. Hodnotí se poslední pokus: podíl správných párů.

## Settings (`course_assessment.settings`)

| Pole | Default | Význam |
| --- | --- | --- |
| `pairs` | `[]` | Seznam párů, viz níže. Prázdný seznam projde validací, ale start session vrátí 422. |
| `max_attempts` | 1 | Počet pokusů na celou sadu (≥ 1). |
| `pass_threshold` | 0.75 | Podíl správných párů pro `is_passed` (0–1). |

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
{"attempts_used": 0, "correct_count": 0, "order": [2, 0, 1]}
```

- `attempts_used` jsou pokusy spotřebované na celou sadu.
- `correct_count` je počet správných párů v posledním pokusu.
- `order` je zamíchané pořadí indexů `pairs`. Určuje pořadí definic v `options`.

## Průběh

**`initial_state`**: když `pairs` chybí, vrátí 422 „Test zatím nemá žádné páry.“ Jinak state s náhodným `order`.

**`view`**: `question` = pevná instrukce, `terms` = všechny pojmy, `options` = všechny definice v pořadí `order`. Pole `terms` mají `SessionStartResponse` a `SessionAnswerResponse`, u ostatních formátů je `null`.

**`evaluate_answer`**

- Odpověď je **JSON pole textů definic** jako string. I-tá položka patří k i-tému pojmu z `terms`:

  ```json
  "[\"Prase\", \"Medvěd\", \"Kůň\"]"
  ```

- Jiný tvar (ne JSON, ne pole, jiná délka, ne string) vrátí 422. Pokus se nezapočítá.
- Každá definice musí být v odpovědi právě jednou (po ořezání mezer), jinak 422. Neznámý text i opakovaná definice = 422, pokus se nezapočítá.
- Porovnává se po ořezání mezer na obou stranách.
- `is_correct` = všechny páry správně.
- Ne vše správně a zbývají pokusy: `finished = False`, stejná sada znovu.
- Jinak konec:
  - `score = správné páry / počet párů * 100` (zaokrouhleno na 1 desetinné místo)
  - `is_passed = podíl >= pass_threshold`
  - `finished = True`

`feedback` je vždy `None`. `TYPED_ANSWER` formát nemá.

## Kontexty

`practice`, `assessment`, `course_final`. Katalog plní `seed.py` a migrace `0041_assessment_type_matching.sql`.

## Testy

`test_matching.py`: pohled, částečné skóre, opakovaný pokus, neplatná odpověď (včetně opakované a neznámé definice) a neplatné settings.

## Pozor na

- Turn v `assessment_turn` ukládá celé přiřazení jako jeden záznam (`content` = JSON string).
