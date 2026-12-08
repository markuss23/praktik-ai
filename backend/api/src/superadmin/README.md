# Superadmin (`superadmin`)

Přehled systémových nastavení AI agentů (model a prompt jen ke čtení) a přehled konverzací s AI mentorem. Celá složka je jen pro roli `superadmin`.

## Pojmy

| Pojem | Význam |
| --- | --- |
| `SystemSetting` | Řádek tabulky `system_setting`: `key`, `name`, `model`, `prompt`, `description`. Jeden řádek = konfigurace jednoho AI kroku. |
| `key` | Identifikátor, podle kterého agent nastavení čte (`get_llm_config` v `agents/base/llm.py`). Unikátní mezi aktivními (`uq_system_setting_key`). |
| `model` | Název LLM modelu, např. `claude-opus-5-5`. U `image_generator_model` OpenAI image model. |
| `prompt` | Systémový prompt. U některých klíčů se nečte. |
| `MentorInteractionLog` | Jedna otázka a odpověď AI mentora: uživatel, kurz, learn blok, `scope`, zpráva, odpověď. Zapisuje `api/src/agents/routers.py` po každém chatu. |

Které klíče existují, který agent je čte a kde je prompt doopravdy, popisuje [agents/README.md](../../../agents/README.md#výběr-modelu-a-prompty).

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru (`require_role("superadmin")`), jiná role dostane 403.

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| GET | `/superadmin/mentor-logs` | `list_mentor_interaction_logs` | `superadmin` | Mentor logy, nejnovější první, volitelný filtr `user_id`, stránkování `limit` (1–100, default 20) a `offset`. |
| GET | `/superadmin/settings` | `list_system_settings` | `superadmin` | Aktivní systémová nastavení, řazená podle `key`. |

## Oprávnění

| Akce | Kdo |
| --- | --- |
| Číst nastavení | `superadmin` |
| Číst mentor logy | `superadmin` |

## Pravidla

- Seznam nastavení vrací jen aktivní řádky, řazené podle `key`.
- Nastavení přes API měnit nejde. Mění se jen seedem, `scripts/update_system_settings.py` nebo migrací. Změna v DB se projeví hned při dalším volání agenta (čte se z DB pokaždé).
- Mentor logy jsou jen aktivní, nejnovější první, volitelný filtr `user_id`. Stránkuje se `limit`/`offset`, celkový počet se nevrací.

## Odkud se nastavení berou

| Cesta | Co dělá |
| --- | --- |
| `seed_db()` (`api/seed.py`, `SYSTEM_SETTINGS`) | Při startu aplikace. Naplní tabulku **jen když je prázdná**. |
| `python -m scripts.update_system_settings [key…]` (z `backend/`) | Přepíše existující klíče hodnotami ze seedu a doplní chybějící. |
| SQL migrace v `migrations/` | Např. `0010_system_setting_image_generator_model.sql`, `0018_pretest_prompt.sql`. |

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | Mentor logy a seznam nastavení. Router má `require_role("superadmin")`. |
| `controllers.py` | Dotazy. |
| `schemas.py` | `SystemSettingResponse`, `MentorInteractionLogItem`. |
| `../../seed.py` | `SYSTEM_SETTINGS` – výchozí modely a prompty. |
| `../../../scripts/update_system_settings.py` | Propsání seedu do existující DB. |
| `../../../agents/base/llm.py` | `get_llm_config`, výběr třídy LLM podle modelu. |

## Pozor na

- Klíče `image_generator_prompt` a `module_image_generator_prompt` v seedu chybí. Agent pro ně jede na defaultu v kódu, dokud je nedoplní migrace nebo seed.
- `model` se nevaliduje (ani v seedu). Překlep se ukáže až chybou při běhu agenta.
- U mentor klíčů (`mentor_router`, `mentor_reranker`, `mentor_answer`) se `prompt` nečte, prompty jsou v souborech `agents/mentor/*.md`. Prompt v DB je jen informativní.
