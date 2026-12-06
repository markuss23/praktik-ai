# Sokratovský dialog (`socratic_dialog`)

Jako [`socratic_dialog_ai`](../socratic_dialog_ai/README.md), ale téma a první otázku zadá lektor. AI pak vede rozhovor nad učebním textem modulu (u `course_final` celého kurzu), klade jen otázky a v průběhu nedává verdikt.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Settings (`course_assessment.settings`)

Všechna pole `socratic_dialog_ai` (`min_turns`, `max_turns`, elo…) se stejnými defaulty a validací, navíc:

| Pole | Default | Význam |
| --- | --- | --- |
| `topic` | `""` | Téma rozhovoru (max 200 zn.). |
| `first_question` | `""` | První otázka studentovi (max 500 zn.). |

Prázdné hodnoty validace pustí (rozpracované nastavení, `default_settings` při připojení formátu). Start session s prázdným `topic` nebo `first_question` vrátí 422.

## State a průběh

State je `SocraticDialogAIState`. `initial_state` ho založí z `topic` a `first_question` bez volání AI, `elo = start_elo`. `view` a `evaluate_answer` jsou ze `socratic_dialog_ai.service`, včetně promptů (`socratic_dialog_ai`, `socratic_dialog_ai_summary`), elo, konce rozhovoru a shrnutí.

`TYPED_ANSWER = True`.

## Kontexty

`practice`, `assessment`, `course_final`.

## Testy

Vlastní test zatím nemá.
