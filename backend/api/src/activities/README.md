# Aktivity (`activities`)

Složka zatím obsahuje jen learn blok, tedy výukový text modulu. Tady se learn blok vytváří, upravuje a maže.

Čtení learn bloku vlastní endpoint nemá. Vrací se v detailu a seznamu modulů (`Module.learn_blocks`), viz [`modules`](../modules/README.md). Stavy kurzu viz [`courses`](../courses/README.md).

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Význam |
| --- | --- |
| `LearnBlock` | Výukový text modulu. Pole `title` (1–200 znaků) a `content` (text bez limitu). |
| `learn_id` | Primární klíč learn bloku. |
| `is_active` | Soft delete. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění).

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| POST | `/activities/learn-blocks` | `create_learn_block` | `lector` | Založí learn blok k modulu (`module_id` v těle). |
| PUT | `/activities/learn-blocks/{learn_id}` | `update_learn_block` | `lector` | Přepíše `title` a `content`. |
| DELETE | `/activities/learn-blocks/{learn_id}` | `delete_learn_block` | `lector` | Soft delete learn bloku, vrací 204. |

## Oprávnění

Celý router vyžaduje roli aspoň `lector`. Nižší role dostane 403 (`require_role`). Pak platí `validate_owner_or_superadmin` nad vlastníkem kurzu. Cizí kurz = 403, i pro garanta. Kontrola vlastníka běží před kontrolou editovatelnosti.

| Akce | `user` | `lector` (vlastník kurzu) | `guarantor` (cizí kurz) | `superadmin` |
| --- | --- | --- | --- | --- |
| Vytvořit | ne | ano, v editovatelném stavu | ne | ano, v editovatelném stavu |
| Upravit | ne | ano, v editovatelném stavu | ne | ano, v editovatelném stavu |
| Smazat | ne | ano, v editovatelném stavu | ne | ano, v editovatelném stavu |

## Pravidla

- Modul má nejvýše jeden aktivní learn blok. Hlídá to controller (400) i DB (`uq_learnblock_module_active`).
- Modul musí být aktivní, jinak 404. Úprava a smazání neaktivního learn bloku = 404.
- `title` má 1–200 znaků, jinak 422 (Pydantic). DB má navíc unikátní index `uq_learnblock_module_title_active`.
- Všechny zápisy jen v editovatelném stavu kurzu (`draft`, `generated`, `edited`; `assert_course_editable`), jinak 400.
- Při vytvoření je `content` nepovinný (default `""`). Při úpravě jsou `title` i `content` povinné a oba se přepíšou.
- Smazání je soft delete. Kaskádově deaktivuje záznamy mentora (`MentorInteractionLog`) s tímto `learn_id`, i ty se `scope=course`. Pak jde modulu založit nový learn blok.
- AI generátor kurzu zakládá learn blok ke každému modulu sám, s názvem modulu (`agents/course_generator/nodes/save_to_db.py`).
- `content` čtou AI formáty testů, mentor, embeddingy, generátor obrázků modulu, generátor podcastu (`agents/podcast_generator/nodes.py`) a myšlenková mapa modulu (`api/src/agents/routers.py`).

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | Endpointy pod `/activities/learn-blocks`. |
| `controllers.py` | Vytvoření, úprava, soft delete. |
| `schemas.py` | `LearnBlockCreate`, `LearnBlockUpdate`, `LearnBlock`. |
| `../../models.py` | `LearnBlock`. |
