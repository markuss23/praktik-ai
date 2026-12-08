# Testy a procvičování (`assessments`)

Modul pro testy a procvičování v kurzu. Lektor připojí ke kurzu interakční formát, student ho projde v session a výsledek odemyká další části kurzu. Studijní text modulu sem nepatří.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Kde | Význam |
| --- | --- | --- |
| Formát | `assessment_type` (`models.py`), složka formátu | Druh testu, např. `closed_questions`. Katalog plní `seed.py`. |
| Konfigurace | `course_assessment` | Formát připojený ke kurzu nebo modulu v jednom kontextu. Nese `settings`, `is_enabled`, `is_required`. |
| Kontext | `AssessmentContext` (`enums.py`) | Kde je formát nasazený: `pretest`, `practice`, `assessment`, `course_final`. |
| Session | `assessment_session` | Jeden běh studenta na jedné konfiguraci. |
| `settings` | `course_assessment.settings` (JSONB) | Zadání testu. Schéma je `Settings` formátu. |
| `state` | `assessment_session.state` (JSONB) | Pozice studenta v běhu. Schéma je `State` formátu. |
| Gate | `PREREQUISITES` (`controllers.py`) | Pravidlo, které kontext musí být splněný, než jde spustit další. |
| Outcome | `AnswerOutcome` (`outcome.py`) | Co vrátí formát po vyhodnocení odpovědi. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění). Router je zapojený s `get_current_user` a `ai_budget` (`api/src/routers.py`).

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| GET | `/assessment-types` | `list_assessment_types` | `lector` | Katalog aktivních formátů s `allowed_contexts` a `default_settings`. |
| GET | `/courses/{course_id}/assessments` | `list_course_assessments` | `lector` | Připojené konfigurace kurzu včetně vypnutých a `settings` se správnými odpověďmi. |
| POST | `/courses/{course_id}/assessments` | `attach_course_assessment` | `lector` | Připojí formát ke kurzu nebo modulu s `default_settings`, vrací 201. |
| PUT | `/assessments/{course_assessment_id}` | `update_course_assessment` | `lector` | Přepíše `settings`, `is_enabled` a `is_required` konfigurace. |
| DELETE | `/assessments/{course_assessment_id}` | `detach_course_assessment` | `lector` | Odpojí konfiguraci (soft delete), vrací 204. |
| GET | `/assessments/{course_assessment_id}/pretest` | `get_pretest_content` | `lector` | Otázky pretestu (`PretestSettings`). |
| PUT | `/assessments/{course_assessment_id}/pretest` | `update_pretest_content` | `lector` | Přepíše otázky pretestu. |
| POST | `/courses/{course_id}/assessments/sessions` | `start_assessment_session` | přihlášený | Spustí session, nebo vrátí rozjetou. Vrací 201 a první otázku. |
| GET | `/courses/{course_id}/assessments/sessions` | `get_current_assessment_session` | přihlášený | Aktuální otázka rozjeté session. Žádná = 404. |
| POST | `/assessments/sessions/{session_id}/answer` | `submit_assessment_answer` | přihlášený | Vyhodnotí odpověď a vrátí další otázku nebo výsledek. |
| POST | `/assessments/sessions/{session_id}/abandon` | `abandon_assessment_session` | přihlášený | Vzdá rozjetou session, vrací 204. |
| GET | `/courses/{course_id}/assessments/history` | `get_assessment_session_history` | přihlášený | Všechny moje sessions v kurzu, nejnovější první. |
| GET | `/courses/{course_id}/assessments/progress` | `get_assessment_course_progress` | přihlášený | Hotové testy, moduly a kurz (`course_completion`). |

## Tok

Pořadí kontextů. Šipka = gate. Platí jen pro konfigurace s `is_required`, `is_enabled` a `is_active`.

```mermaid
flowchart LR
    P[pretest<br/>modul] --> PR[practice<br/>modul]
    P --> A[assessment<br/>modul]
    PR --> A
    A -->|všechny moduly| F[course_final<br/>kurz]
```

Životní cyklus session:

```mermaid
stateDiagram-v2
    [*] --> in_progress: start_session (initial_state)
    in_progress --> in_progress: submit_answer, finished = False
    in_progress --> passed: finished, is_passed
    in_progress --> failed: finished, not is_passed
    in_progress --> abandoned: student vzdá / lektor změní nebo odpojí konfiguraci
    passed --> [*]
    failed --> [*]
    abandoned --> [*]
```

`start_session` (`controllers.py`) kontroluje v tomto pořadí:

1. Konfigurace podle `course_id` / `context` / `module_id` / `assessment_type_code` (`find_course_assessment`). Žádná = 404, víc než jedna = 400.
2. Zápis v kurzu (`check_enrollment`), jinak 403.
3. Rozjetá session existuje → vrátí ji. Nic dalšího se nekontroluje.
4. Kurz je aktivní, publikovaný a schválený (`assert_course_open_for_students`), jinak 400.
5. `is_enabled`, jinak 403.
6. Gate (`assert_prerequisites_passed`), jinak 403.
7. `parse_settings` (neplatné `settings` = 422), `fmt.initial_state` a uložení nové session. S `use_profile_style=true` se do `state.ai_style` doplní AI styl z profilu (jen formáty s tímto polem, jen `practice`).

Dva souběžné starty: druhý narazí na unikátní index, udělá rollback a vrátí session, která vyhrála.

`submit_answer` nejdřív načte session (`_get_own_session`): cizí nebo neexistující = 404, bez zápisu = 403, jiný stav než `in_progress` = 409. Pak zavolá `fmt.evaluate_answer` a uloží nový `state`. Při `finished` zapíše `score`, `is_passed`, `status` a `finished_at`. Při `is_passed` zkusí dokončit kurz (`mark_course_completed`).

## Oprávnění

| Akce | user | lector | guarantor | superadmin |
| --- | --- | --- | --- | --- |
| Katalog formátů | ne | ano | ano | ano |
| Seznam konfigurací kurzu, čtení otázek pretestu (`validate_ownership`) | ne | jen vlastní kurz | ano | ano |
| Připojit, upravit, odpojit konfiguraci, upravit pretest (`validate_owner_or_superadmin`) | ne | jen vlastní kurz | jen vlastní kurz | ano |
| Spustit session, odpovídat, vzdát, historie, progress | se zápisem v kurzu | se zápisem v kurzu | se zápisem v kurzu | se zápisem v kurzu |

- Cizí vlastnictví = 403. Role pod `lector` na lektorském endpointu = 403 (`require_role`).
- Session vidí a mění jen její student. Superadmin zápis v kurzu potřebuje taky (`check_enrollment` bez `bypass_for_owner`).

## Pravidla

- Student má na jedné konfiguraci nejvýš jednu rozjetou session (`in_progress` nebo `awaiting_review`). Hlídá to `find_active_session` i unikátní index `uq_assessment_session_user_in_progress`.
- Po `passed` nebo `failed` může student spustit novou session. Počet opakování není omezený.
- Gate u modulového kontextu hledá povinné konfigurace ve stejném modulu. U `course_final` (`module_id = NULL`) napříč celým kurzem, ale jen v kontextu `assessment`.
- Splněno = existuje session ve stavu `passed`. Stačí jedna, i starší.
- Bez povinných konfigurací v nižším kontextu gate pustí dál.
- Gate se kontroluje jen při zakládání session. Rozjetou session vypnutí formátu ani zavření kurzu nezastaví.
- `score` je 0–100, `is_passed` určuje formát. Ukládá se jen při dokončení (`controllers.submit_answer`).
- Modul je hotový, když má `passed` všechny povinné zapnuté konfigurace. Kurz je hotový, když jsou hotové všechny aktivní moduly a povinný `course_final` (`course_completion` v `utils.py`).
- `enrollment.completed_at` se nastaví jen jednou. Další průchody ho nemění.
- `course_final` má vždy `module_id = NULL`, ostatní kontexty vždy modul. Hlídá to `attach_course_assessment` i check `ck_course_assessment_context_module`.
- Kontext musí být v `assessment_type.allowed_contexts`, jinak 400. Neznámý formát = 404, modul mimo kurz = 400, neexistující modul = 404 (`attach_course_assessment`).
- Na jednom modulu a kontextu je každý formát nejvýš jednou mezi aktivními konfiguracemi. Hlídají to jen indexy `uq_course_assessment_module_active` a `uq_course_assessment_final_active`. Porušení vrátí 400 z globálního `integrity_error_handler`, viz [Pozor na](#pozor-na).
- Konfigurace jde měnit jen u kurzu ve stavu draft / generated / edited (`assert_course_editable`), jinak 400.
- Odpojení je soft delete. Sessions studentů zůstávají a historie je ukazuje dál.
- Pretest nejde přes obecné PUT ani DELETE (`assert_not_pretest`, 400). Jeho otázky se mění vlastním endpointem. Ten u jiné konfigurace než pretest vrací 400 (`_get_pretest`).
- `settings` se čte živě z konfigurace. Session nemá snapshot, kopíruje si jen to, co formát dá do `state`. Proto změna `settings` (PUT konfigurace nebo pretestu) i odpojení přepne rozjeté sessions na `abandoned` (`abandon_active_sessions`). Změna jen `is_enabled`/`is_required` je nechá běžet.
- Student může rozjetou session vzdát (`abandon_assessment_session`, 204). Pak může spustit novou. Jiný než `in_progress` stav = 409.
- `ValueError` z formátu (AI vrátila nepoužitelný výstup) v `initial_state` nebo `evaluate_answer` = 502. Session se nezaloží, pokus se nezapočítá.
- Typing guard (`typed_too_fast`) běží jen u formátů s `TYPED_ANSWER`. Měří čas od `session.updated_at`, tedy od startu nebo od posledního pokusu. Moc rychlá odpověď = 400, pokus se nezapočítá.
- Formát bez implementace ve `FORMATS` = 400 (`get_format`).
- `ai_budget` na routeru: roli `user` s vyčerpaným denním AI limitem vrací každý ne-GET request 429 (`_check_daily_ai_limit`).
- `seed.py` vkládá jen chybějící kódy formátů. Změna defaultů v `Settings` se do existující DB nepropíše, je potřeba migrace.
- U `socratic_dialog_ai` a `socratic_dialog` je `is_correct` v průběhu vždy `True`. Hodnotí se až na konci.
- `awaiting_review` a `completed` zatím nic nenastavuje. Je to rezervované pro formáty s hodnocením člověkem.
- `submit_answer` ukládá každou odpověď jako řádek `assessment_turn` (role `student`, `content` = odpověď). `payload` obsahuje `question` (view otázky), `is_correct`, `feedback`, `attempts_used` a `elapsed_s` (sekundy od předchozího kroku). Čte to [competences](../competences/README.md). U `socratic_dialog_ai` a `socratic_dialog` je `is_correct` vždy `True`, viz výše.
- Před každým zápisem `settings` projde `parse_settings` (`utils.py`) proti `Settings` formátu podle `assessment_type_code`. Chyba = 422. API samo `settings` nevaliduje, jen ověří, že je to objekt.

## Formáty

| Formát | README | Kontexty (`seed.py`) | AI |
| --- | --- | --- | --- |
| `pretest` | [pretest](pretest/README.md) | `pretest` | hodnocení otevřené otázky |
| `closed_questions` | [closed_questions](closed_questions/README.md) | `practice`, `assessment`, `course_final` | ne |
| `matching` | [matching](matching/README.md) | `practice`, `assessment`, `course_final` | ne |
| `closed_questions_ai` | [closed_questions_ai](closed_questions_ai/README.md) | `practice`, `assessment`, `course_final` | generování otázek |
| `open_question_ai` | [open_question_ai](open_question_ai/README.md) | `practice`, `assessment`, `course_final` | generování i hodnocení |
| `socratic_dialog_ai` | [socratic_dialog_ai](socratic_dialog_ai/README.md) | `practice`, `assessment`, `course_final` | celý rozhovor |
| `socratic_dialog` | [socratic_dialog](socratic_dialog/README.md) | `practice`, `assessment`, `course_final` | rozhovor, téma zadá lektor |

Pretest zakládá generátor kurzu ke každému modulu, vždy jako povinný (`agents/course_generator/nodes/save_to_db.py`). Ručně založený modul pretest automaticky nedostane (`modules` ani `courses` ho nezakládají). Starším modulům ho doplnila migrace `0025_backfill_dummy_pretests.sql`.

## Jak přidat nový formát

1. Založ složku `src/assessments/<code>/`. Název = `assessment_type.code`.
2. V `schemas.py` napiš `Settings` (s `extra="forbid"`), `State` a model pro `view`.
3. V `service.py` napiš:
   - `async initial_state(db, user, course_assessment, cfg) -> State`
   - `view(cfg, state) -> model` s poli `question` a volitelně `options` a `terms` (jen `matching`)
   - `async evaluate_answer(db, course_assessment, cfg, state, answer) -> AnswerOutcome`
4. V `__init__.py` exportuj `Settings`, `State`, `initial_state`, `view`, `evaluate_answer`. Vzor je `closed_questions/__init__.py`.
5. Píše-li student volný text, přidej `TYPED_ANSWER = True` a ukládej `last_answer` do `State`.
6. Přidej řádek do `FORMATS` v `utils.py`.
7. Přidej `Settings` do `_SettingsDoc` v `schemas.py` (jen kvůli OpenAPI, pořadí je jedno).
8. Přidej formát do `ASSESSMENT_TYPES` v `seed.py` a SQL migraci do `migrations/` (vzor `0022_assessment_type_socratic_dialog_ai.sql`).
9. Používá-li formát LLM, přidej klíč do `SYSTEM_SETTINGS` v `seed.py` a do stejné migrace. Prompt patří do `.md` ve složce formátu.
10. Napiš `README.md` a `wiki.md` formátu skillem `module-docs` (vzor `closed_questions/`) a doplň řádek do tabulky výše.

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | HTTP vrstva. Lektorské endpointy mají `require_role("lector")`. |
| `wiki.md` | Netechnický popis pro wiki chat. |
| `controllers.py` | Připojení a úprava konfigurací, start session, odevzdání odpovědi, vzdání session, historie, progress. `PREREQUISITES`. |
| `utils.py` | `FORMATS`, `get_format`, `parse_settings`, hledání konfigurace a session, `abandon_active_sessions`, gate, `course_completion`. |
| `schemas.py` | Request/response modely. `AssessmentSettings` je za běhu `dict`, v OpenAPI union všech `Settings`. |
| `outcome.py` | `AnswerOutcome`, společný výstup `evaluate_answer`. |
| `ai_style.py` | `profile_ai_style`: AI styl z profilu studenta do promptu. Jen v `practice` a jen když si ho student zvolí při startu session (`use_profile_style`). |
| `<format>/` | Implementace formátu, viz tabulka Formáty. |
| `api/models.py` | `AssessmentType`, `CourseAssessment`, `AssessmentSession`, `AssessmentTurn`. |
| `api/seed.py` | Katalog formátů a modely LLM pro prompty. |

## Pozor na

- `attempts_used` v historii se čte ze `state`. U `closed_questions`, `closed_questions_ai` a `pretest` se po každé otázce nuluje, `socratic_dialog_ai` a `socratic_dialog` ho nemají, takže tam je 0.
- `attempts_used` v `assessment_turn.payload` se čte z nového `state`. Po přechodu na další otázku je tam 0, ne počet pokusů na zodpovězenou otázku. U `socratic_dialog_ai` a `socratic_dialog` je tam `null`.
- `attach_course_assessment` nechytá `IntegrityError`. Druhé připojení stejného formátu na stejný modul a kontext vrátí 400 z globálního `integrity_error_handler` (obecná hláška) místo 409.
- `attach_course_assessment` pustí i kontext `pretest`. Vznikne pretest s `settings = {}`, který nejde spustit (422) ani odpojit (400). Otázky mu jde doplnit přes `update_pretest_content`.
