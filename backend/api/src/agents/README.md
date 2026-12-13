# AI endpointy (`agents`)

HTTP vrstva, která spouští LangGraph agenty z `backend/agents`. Řeší oprávnění, stav kurzu, běh na pozadí a průběh pro polling. Samotné agenty (uzly, prompty, modely) popisuje [backend/agents/README.md](../../../agents/README.md).

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Význam |
| --- | --- |
| `router` | Endpointy s přihlášením. V `src/routers.py` má navíc dependency `ai_budget`. |
| `public_router` | Jen wiki chat. Bez přihlášení, s `optional_ai_budget`. |
| Background task | `asyncio.create_task` ve stejném procesu. Request se vrátí hned, task si otevře vlastní `SessionLocal()`. |
| Progress | Tabulka `generation_progress` (`progress.py`), sdílená mezi workery gunicornu. Klíč `course:<id>` (kurz), `course-image:<id>`, `module-image:<id>` (obrázky), `module-podcast:<id>` (podcast). |
| Heartbeat | `run_tracked` obnovuje `updated_at` běžícího tasku každou minutu (`HEARTBEAT`). |
| `STALE_AFTER` | 3 minuty. Řádek `running` bez aktualizace déle než tohle se bere jako mrtvý. |
| `ai_budget` | Připisuje tokeny uživateli a hlídá denní limit role `user` (`dependencies.py`), viz [Pravidla](#pravidla). |
| `optional_ai_budget` | Varianta pro wiki chat. Přihlášenému hlídá denní limit, anonymnímu počet dotazů podle HMAC IP adresy. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění). Podnadpis uvádí agenta a způsob běhu.

### Generování kurzu (`course_generator`, background task)

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| POST | `/agents/generate-course` | `generate_course` | `lector` | Spustí generování kurzu na pozadí a vrátí `title`. |
| GET | `/agents/course-progress/{course_id}` | `get_course_generation_progress` | `lector` | Průběh generování kurzu (5 kroků). Bez záznamu `pending`. |
| GET | `/agents/active-course-generations` | `list_active_course_generations` | `lector` | `course_id` běžících generování, která uživatel smí vidět. |

### Obrázky (`image_generator/course`, `image_generator/module`, background task)

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| POST | `/agents/generate-course-images` | `generate_course_images` | `lector` | Spustí generování coveru kurzu a vrátí aktuální průběh. |
| GET | `/agents/course-image-progress/{course_id}` | `get_course_image_generation_progress` | `lector` | Průběh coveru kurzu, po dokončení i `result`. |
| POST | `/agents/generate-module-images` | `generate_module_images` | `lector` | Spustí generování obrázku modulu a vrátí aktuální průběh. |
| GET | `/agents/module-image-progress/{module_id}` | `get_module_image_generation_progress` | `lector` | Průběh obrázku modulu, po dokončení i `result`. |
| GET | `/agents/active-image-generations` | `list_active_image_generations` | `lector` | Běžící generování obrázků (`kind`, `entity_id`), která uživatel smí vidět. |

### Podcast modulu (`podcast_generator`, background task)

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| POST | `/agents/generate-module-podcast` | `generate_module_podcast` | `lector` | Spustí generování podcastu modulu a vrátí aktuální průběh. |
| GET | `/agents/module-podcast-progress/{module_id}` | `get_module_podcast_generation_progress` | `lector` | Průběh podcastu, po dokončení i `result` (`lines_count`, `file_path`). |

### Myšlenková mapa, kartičky a embeddingy (`mindmap_generator`, `flashcards_generator`, `embedding_generator`, synchronně)

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| POST | `/agents/generate-module-mindmap` | `generate_module_mindmap` | `lector` | Vygeneruje a uloží myšlenkovou mapu modulu. Vrací strom i `mindmap_mermaid`. |
| POST | `/agents/generate-module-flashcards` | `generate_module_flashcards` | `lector` | Vygeneruje a uloží kartičky otázka/odpověď k modulu. Vrací `flashcards`. |
| POST | `/agents/generate-course-embeddings` | `generate_course_embeddings` | `lector` | Vygeneruje embeddingy learn bloků schváleného kurzu. |

### Chaty a wiki (`mentor`, `wiki/mentor`, `wiki/agent`, synchronně)

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| POST | `/agents/learn-blocks-chat` | `learn_blocks_chat` | přihlášený | Chat s AI mentorem nad kurzem. Zapíše řádek do `mentor_interaction_log`. |
| POST | `/agents/wiki-chat` | `wiki_chat` | kdokoli | Chat nad projektovou wiki. |
| POST | `/agents/wiki-sync` | `wiki_sync` | `superadmin` | Ručně stáhne a znovu zaindexuje wiki. |

`/agents/active-course-generations` a `/agents/active-image-generations` slouží frontendu k obnovení pollingu po refreshi. Superadmin vidí všechna běžící generování, ostatní jen u svých kurzů. Generování smazaného kurzu nebo modulu (i modulu ve smazaném kurzu) se nevypíše, task ale doběhne.

## Tok

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant R as routers.py
    participant DB as generation_progress
    participant T as background task
    FE->>R: POST /agents/generate-course
    R->>DB: try_start (atomický upsert)
    alt už běží
        R-->>FE: GenerateCourseResponse {title}
    else
        R->>T: asyncio.create_task
        R-->>FE: GenerateCourseResponse {title}
        T->>DB: set_progress krok 1–5 (z uzlů agenta)
        T->>DB: mark_completed / mark_failed
        T->>T: e-mail course_generated / course_generation_failed
    end
    loop polling
        FE->>R: GET /agents/course-progress/{id}
        R->>DB: get_progress
    end
```

Obrázky a podcast jdou stejně, jen s vlastním klíčem. POST vrací rovnou aktuální průběh. Výsledek je ve sloupci `result`. Kroky obrázku: 1 kontext z DB, 2 prompt (LLM), 3 image model, 4 uložení do SeaweedFS. Kroky podcastu: 1 kontext z DB, 2 scénář (LLM), 3 hlas (Realtime), 4 uložení do SeaweedFS.

## Oprávnění

| Akce | Role | Další kontrola |
| --- | --- | --- |
| Generování kurzu, obrázky, podcast, myšlenková mapa, kartičky, jejich progress | `lector` | `validate_owner_or_superadmin`. Garant k cizímu kurzu nesmí (403). |
| Seznam běžících generování | `lector` | Superadmin vše, ostatní jen kurzy s `owner_id` = uživatel. Garant tu nemá výjimku. |
| Embeddingy | `lector` | Vlastník kurzu, jinak `validate_guarantor_or_superadmin`. Garant smí i k cizímu kurzu. |
| Mentor chat | přihlášený | `check_enrollment(bypass_for_owner=True)`. Bez zápisu jen vlastník kurzu a superadmin. Garant a cizí lektor musí být zapsaní (403). |
| Wiki chat | kdokoli | – |
| Wiki sync | `superadmin` | – |

## Pravidla

- Generování kurzu jen ze stavu `draft` nebo `failed`, jinak 400. Hlídá `generate_course`.
- Při chybě generování kurzu: `mark_failed`, rollback a `course.status = failed`. Stav `generated` nastavuje agent (`save_to_db`).
- Po dokončení i selhání generování kurzu jde e-mail (`notify_course_event`, události `course_generated` / `course_generation_failed`). Chyba odeslání se jen zaloguje.
- Druhé spuštění, když generování běží, nic nespustí. Platí napříč workery (`try_start`) pro kurz, obrázky i podcast. Kurz vrátí stejnou odpověď (jen `title`), obrázek a podcast aktuální průběh.
- Cover kurzu: `assert_course_editable` před spuštěním i znovu před uložením (400). Kurz mezitím odeslaný ke schválení obrázek nepřepíše. Obrázek projde `normalize_course_image` (1280×720 WebP) a nastaví se kurzu.
- Obrázek modulu: `assert_course_editable` před spuštěním i před uložením (400). Uloží se do `module-images/<id>/image.<ext>` a opakované generování ho přepíše. Cesta jde do `module.image_path`. Servíruje ho `GET /modules/{id}/image`, vidí ho ten, kdo vidí modul.
- Podcast modulu: `assert_course_editable` před spuštěním i před uložením (400). WAV jde do `module-podcasts/<id>/podcast.wav` (přepíše se). Cesta a přepis jdou do `module.podcast_path` / `podcast_transcript`. Stažení jako `<název modulu>.wav` přes `GET /modules/{id}/podcast` (viz [`modules`](../modules/README.md)).
- Podcast, myšlenková mapa i kartičky čtou jen první learn block modulu (`next(iter(module.learn_blocks))`).
- Podcast: modul bez obsahu learn blocku se zjistí až v background tasku. Progress skončí `failed`, POST vrací normálně průběh.
- Myšlenková mapa: `assert_course_editable` (400). Modul bez obsahu learn blocku = 400. Nepoužitelný výstup AI (`ValueError`) = 502, nic se neuloží. Strom se uloží do `module.mindmap` a přepíše starý.
- Kartičky: stejné kontroly jako myšlenková mapa (400, 502). Kartičky, které neprojdou `is_bad_card`, se vyřadí. Zbylé ohodnotí LLM soudce: vadné přeformuluje, nebo vyřadí. Když nezbude žádná, je to 502. Selhání soudce generování neshodí. Sada se uloží do `module.flashcards` a přepíše starou.
- Embeddingy jen pro kurz ve stavu `approved`, jinak 400.
- Mentor chat jen v aktivním kurzu ve stavu `approved` nebo `archived`, jinak 400.
- Mentor chat: `scope=module` potřebuje `learn_block_id`, `scope=course` stačí `course_id`. Chybějící ID = 400. Learn block z jiného kurzu = 400.
- Wiki chat: `message` má 1–2000 znaků, jinak 422.
- `ai_budget` nastaví `usage_context` (komu se připíšou tokeny). Limit `settings.ai_daily_token_limit` za posledních 24 h platí jen pro roli `user` a ne pro `GET`. `0` = vypnuto. Překročení = 429.
- `optional_ai_budget` u anonymního volání počítá řádky `ai_usage` se stejným `ip_hash` a endpointem za `settings.wiki.anon_window_hours`. Limit `settings.wiki.anon_question_limit` (default 3, `0` = vypnuto). Překročení = 429.
- Chybějící kurz, modul nebo learn block = 404 (`get_or_404`). Bez tokenu = 401. Nízká role nebo cizí kurz = 403.
- Chyby: background task chytá všechno a zapíše text chyby do progressu (`status = failed`, `error`). Synchronní endpointy výjimky nechytají. Chyba `httpx` skončí v globálním handleru jako 502 (404 u chybějícího souboru), ostatní jako 500 „Nečekávaná chyba serveru“.

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | Všechny endpointy, background tasky `_run_course_generation`, `_run_image_generation`, `_run_podcast_generation`, uložení obrázků. |
| `progress.py` | DB tracker generování kurzu, obrázků a podcastu, heartbeat (`run_tracked`). `set_progress` volají uzly v `agents/course_generator/nodes/`, `agents/image_generator/nodes/` a `agents/podcast_generator/nodes.py`. |
| `schemas.py` | Request/response modely. |
| `typing_guard.py` | `typed_too_fast`: kontrola rychlosti psaní odpovědí v testech. S agenty nesouvisí, používá ho `assessments/controllers.py`. |

## Pozor na

- Background task žije v procesu. Když worker spadne, řádek zůstane `running` až 3 minuty a kurz zůstane ve stavu, ze kterého generování začalo (`draft` nebo `failed`). Pak jde spustit znovu.
- Wiki chat je veřejný. Přihlášenému se tokeny připíšou a platí mu denní limit jako u `ai_budget`. Anonymní volání se zapíše s `user_id = NULL` a `ip_hash`. Denní limit tokenů se na něj nevztahuje, jen limit počtu dotazů na `ip_hash` v okně `wiki.anon_window_hours`.
- Podcast se po úpravě obsahu modulu sám nepřegeneruje. Hlas se do `ai_usage` zapíše jedním řádkem za celý podcast, jen když se povedou všechny repliky. Spálené tokeny nepovedeného běhu se nezapíšou. `/agents/active-*-generations` podcast nevrací.
- Embeddingy a wiki sync běží v requestu. U velkého kurzu může request trvat dlouho.
