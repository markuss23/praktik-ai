# Moduly (`modules`)

Modul je kapitola kurzu. Nese název, perex, vazby na číselníky a jeden learn blok s výukovým textem.

Kurz, jeho stavy a editovatelnost popisuje [`courses`](../courses/README.md). Learn blok řeší [`activities`](../activities/README.md), testy modulu [`assessments`](../assessments/README.md).

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Význam |
| --- | --- |
| `title` | Název modulu, 1–200 znaků. Unikátní mezi aktivními moduly kurzu (index `uq_module_course_title_active`). |
| `perex` | Krátký popis, max. 255 znaků, default `""`. |
| Neurovědní principy | M2M `ModuleNeuroPrinciple`. Aspoň jeden, jen aktivní principy. |
| KRAUU kompetence | M2M `ModuleKrauuCompetence`. Aspoň jedna. Jen kompetence (řádek s `parent_id`), oblasti ne. |
| Bloomovy úrovně | M2M `ModuleBloomLevel`. Aspoň jedna, jen aktivní. |
| `learn_blocks` | Aktivní learn bloky modulu (relace filtruje `is_active`). V praxi max. jeden. |
| Podcast | `podcast_path` (WAV v SeaweedFS) a `podcast_transcript` (`[{speaker, text}]`). Generuje ho AI na vyžádání lektora, viz [`agents`](../agents/README.md). `null` = modul podcast nemá. |
| Obrázek | `image_path` (soubor v SeaweedFS). AI generování obrázků modulů bylo odstraněné, sloupec drží jen dříve vygenerované obrázky. `null` = modul obrázek nemá. |
| Myšlenková mapa | `mindmap` (JSONB strom `{root, branches: [{label, children}]}`) a odvozené `mindmap_mermaid` (text pro mermaid `mindmap`, skládá `to_mermaid` při odpovědi). Generuje ji AI na vyžádání lektora, viz [`agents`](../agents/README.md). Přes API ji nejde upravit, jen přegenerovat. `null` = modul ji nemá. |
| Kartičky | `flashcards` (JSONB `{cards: [{question, answer}]}`). Generuje je AI na vyžádání lektora, viz [`agents`](../agents/README.md). Přes API je nejde upravit, jen přegenerovat. `null` = modul je nemá. |
| `is_active` | Soft delete. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění).

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| GET | `/modules` | `list_modules` | přihlášený | Seznam modulů, filtry `course_id`, `text_search`, `include_inactive`. |
| POST | `/modules` | `create_module` | `lector` | Vytvoří modul s vazbami na číselníky. |
| GET | `/modules/{module_id}` | `get_module` | přihlášený | Detail modulu včetně learn bloku. |
| PUT | `/modules/{module_id}` | `update_module` | `lector` | Přepíše `title`, `perex` a vazby. |
| DELETE | `/modules/{module_id}` | `delete_module` | `lector` | Soft delete s kaskádou, vrací 204. |
| GET | `/modules/{module_id}/podcast` | `get_module_podcast` | přihlášený | Podcast jako WAV příloha. |
| GET | `/modules/{module_id}/image` | `get_module_image` | přihlášený | Obrázek modulu inline. |

## Oprávnění

Všechny endpointy vyžadují přihlášení. Zápisy vyžadují roli aspoň `lector` (`require_role`).

| Akce | `user` | `lector` (vlastník kurzu) | `guarantor` (cizí kurz) | `superadmin` |
| --- | --- | --- | --- | --- |
| Seznam modulů | jen viditelné kurzy, jen aktivní | vše, i neaktivní (`include_inactive`) | vše | vše |
| Detail modulu | jen viditelný kurz, jen aktivní | ano, i smazaný (ne ve smazaném kurzu) | ano, i smazaný (ne ve smazaném kurzu) | ano, i smazaný (ne ve smazaném kurzu) |
| Stáhnout podcast, obrázek | jen viditelný kurz, jen aktivní | ano | ano | ano |
| Vytvořit modul | ne | ano, v editovatelném stavu | ne | ano, v editovatelném stavu |
| Upravit modul | ne | ano, v editovatelném stavu | ne | ano, v editovatelném stavu |
| Smazat modul | ne | ano, v editovatelném stavu | ne | ano, v editovatelném stavu |

- Vlastník = vlastník kurzu (`Module.get_owner_id` → `course.owner_id`). Kontrola je `validate_owner_or_superadmin`.
- Garant cizí moduly neupravuje, může k nim jen psát [feedback](../feedbacks/README.md).
- „Viditelný kurz“ = `course_visible_to`: aktivní publikovaný kurz, nebo aktivní kurz, kam má student aktivní zápis (neodešel, nebyl vyřazen). Smazaný kurz nevidí nikdo, ani lektor.
- Student bez `course_id` dostane jen moduly aktivních publikovaných kurzů. S `course_id` neviditelného kurzu dostane 404.

## Pravidla

- Vytvořit, upravit a smazat modul jde jen v editovatelném stavu kurzu (`assert_course_editable`). Jinak 400.
- Název musí být unikátní mezi aktivními moduly kurzu. Kontroluje to create i update (400), souběh chytí DB index a vrátí taky 400.
- Vytvoření vyžaduje aktivní kurz, jinak 404. Úprava a smazání neaktivního modulu vrací 404.
- Cizí kurz (ne vlastník, ne superadmin) vrací 403 (`validate_owner_or_superadmin`).
- ID principů, kompetencí a úrovní se validují proti číselníkům (400 s výpisem chybějících ID).
- Vazby se synchronizují: chybějící se deaktivují (`is_active = False`), znovu vybrané se reaktivují, nové se přidají.
- Úprava přepíše `title`, `perex` a všechny tři vazby. `course_id` změnit nejde.
- Seznam je řazený podle `course_id`, pak `module_id`. Žádné pole pro pořadí neexistuje.
- `text_search` hledá v `title` (`ILIKE`).
- Modul jde smazat přímo (`DELETE /modules/{id}`) nebo kaskádou se smazáním kurzu (`Course._soft_delete_cascade`). `Module.soft_delete` deaktivuje learn blok (i jeho záznamy mentora), vazby na číselníky a testy modulu (`CourseAssessment`). Sessions studentů zůstávají jako historie, feedbacky taky.
- `GET /modules/{id}/podcast` vrátí WAV jako přílohu `<název modulu>.wav` (`attachment_response`). Viditelnost stejná jako u detailu, jen smazaný modul nevrátí nikomu. Bez podcastu 404. Přepis je v detailu modulu (`podcast_transcript`), API ho nemění, přepíše ho jen nové generování.
- `GET /modules/{id}/image` vrátí obrázek inline (MIME podle přípony) s `Content-Security-Policy: sandbox`, protože model může vrátit SVG. Viditelnost stejná jako u podcastu. Bez obrázku 404.
- Detail modulu vrací learn blok celý. Kontrola viditelnosti kurzu je proto nutná i pro studenty.
- AI generátor kurzu zakládá moduly sám (`agents/course_generator/nodes/save_to_db.py`), včetně learn bloku a pretestu. Bez platných KRAUU/Bloom kódů převezme vazby kurzu.

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | Endpointy. Řeší viditelnost pro studenty (`is_staff`, `ensure_course_visible`). |
| `controllers.py` | CRUD (smazání je soft delete), stažení podcastu, validace a sync neurovědních principů. KRAUU a Bloom sync je v `catalogs/controllers.py`. |
| `schemas.py` | `ModuleCreate`, `ModuleUpdate`, `Module` (vrací i learn bloky, rozbalené číselníky, `podcast_transcript`, `mindmap`, `mindmap_mermaid` a `flashcards`). |
| `../../models.py` | `Module`, `ModuleNeuroPrinciple`, `ModuleKrauuCompetence`, `ModuleBloomLevel`. |
