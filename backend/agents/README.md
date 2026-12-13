# AI agenti

LangGraph agenti pro generování kurzů, obrázků, podcastů, myšlenkových map, kartiček, embeddingů a pro chat s mentorem. Agent je graf uzlů nad sdíleným `state`, spouští ho tenká service třída a volá ho router v `api/src/agents/routers.py`.

## Přehled

| Agent | Co dělá | Vstup → výstup | Volá ho |
| --- | --- | --- | --- |
| `course_generator` | Z nahraných podkladů vygeneruje moduly kurzu. | `course_id` → moduly, learn blocky, číselníky, pretesty v DB | `POST /agents/generate-course` (background task) |
| `mentor` | RAG chat nad obsahem kurzu. | otázka + `learn_block_id`/`course_id` → HTML odpověď | `POST /agents/learn-blocks-chat` |
| `embedding_generator` | Rozseká learn blocky na chunky a uloží embeddingy. | `course_id` → řádky v kolekci `course_embeddings` | `POST /agents/generate-course-embeddings` |
| `image_generator/course` | Vygeneruje cover kurzu. | `course_id` → 1280×720 WebP v SeaweedFS, nastaví se kurzu | `POST /agents/generate-course-images` (background task) |
| `image_generator/module` | Vygeneruje obrázek modulu. | `module_id` → `module-images/<id>/image.<ext>` v SeaweedFS | `POST /agents/generate-module-images` (background task) |
| `podcast_generator` | Podcast k modulu: dialog dvou hlasů (host, expert). | `module_id` → scénář (LLM) → hlas (OpenAI Realtime) → `module-podcasts/<id>/podcast.wav`, `module.podcast_path` + `podcast_transcript` | `POST /agents/generate-module-podcast` (background task) |
| `mindmap_generator` | Myšlenková mapa modulu. Není to graf, jen jedno LLM volání. | `module_id` → strom `{root, branches: [{label, children}]}` → `module.mindmap` | `POST /agents/generate-module-mindmap` (synchronně) |
| `flashcards_generator` | Kartičky otázka/odpověď k modulu. Není to graf, jen jedno LLM volání a regex filtr. | `module_id` → `{cards: [{question, answer}]}` → `module.flashcards` | `POST /agents/generate-module-flashcards` (synchronně) |
| `wiki/agent` | Zaindexuje uživatelskou dokumentaci `wiki.md` (bez sekce Technické detaily). | `api/src/**/wiki.md` → kolekce `wiki_embeddings` | `POST /agents/wiki-sync` (superadmin) |
| `wiki/mentor` | RAG chat nad wiki. | otázka → odpověď | `POST /agents/wiki-chat` (bez přihlášení) |
| `open_question_evaluator` | Vyhodnotí odpověď na otevřenou otázku. Není to graf, jen jedno LLM volání. | otázka + odpověď → `is_correct`, `feedback` | `api/src/assessments/pretest/service.py` |

Formáty `*_ai` mají vlastní agenty ve své složce: [`closed_questions_ai`](../api/src/assessments/closed_questions_ai/README.md), [`open_question_ai`](../api/src/assessments/open_question_ai/README.md), [`socratic_dialog_ai`](../api/src/assessments/socratic_dialog_ai/README.md). Generátor otázek pretestu je v [`pretest`](../api/src/assessments/pretest/README.md).

## Výběr modelu a prompty

Model i prompt se čtou z tabulky `system_setting` podle `key` přes `get_llm_config(db, key)` v `base/llm.py`. Bere se jen řádek s `is_active = true`. Když řádek chybí a nejsou zadané `default_model`/`default_prompt`, vyhodí `ValueError`.

`create_chat_llm(model)` vybere třídu podle názvu modelu:

| Model začíná | Třída | Poznámka |
| --- | --- | --- |
| `claude` | `ChatAnthropic` | `temperature` se nikdy nepředává. `max_tokens` je vždy explicitně, default 16000. Nad 16000 se zapne `streaming`. |
| cokoliv jiného | `ChatOpenAI` | `temperature` se předá, pokud je zadaná. |

Každá instance dostane `UsageCallback`, který zapisuje spotřebu tokenů (viz níže).

Kde jsou prompty:

| Klíč | Prompt | Default v kódu |
| --- | --- | --- |
| `course_summarizer`, `course_planner`, `course_module_enricher`, `open_question_evaluator` | `system_setting.prompt` | ne |
| `mentor_router`, `mentor_reranker`, `mentor_answer` | soubory `mentor/*.md`, sloupec `prompt` je prázdný a nečte se | ne (model musí být v DB) |
| `image_generator_prompt`, `module_image_generator_prompt` | `system_setting.prompt`, ale v seedu nejsou | `claude-sonnet-5` + `render_system_prompt(...)` |
| `image_generator_model` | jen sloupec `model` (OpenAI image model) | `gpt-image-2` |
| `module_podcast_script` | soubor `podcast_generator/prompt.md`, z DB se čte jen model | ne (model musí být v DB) |
| `module_podcast_tts_model` | jen sloupec `model` (OpenAI Realtime model, např. `gpt-realtime-2.1-mini`) | ne (model musí být v DB) |
| `module_mindmap` | soubor `mindmap_generator/prompt.md`, z DB se čte jen model | ne (model musí být v DB) |
| `module_flashcards` | soubor `flashcards_generator/prompt.md`, z DB se čte jen model. Do existující DB ho vloží migrace `0042_module_flashcards.sql`. | ne (model musí být v DB) |
| `wiki_mentor_answer` | `system_setting.prompt`, v seedu není | `gpt-4o-mini` + `DEFAULT_PROMPT` |

Výchozí hodnoty jsou v `SYSTEM_SETTINGS` v `api/seed.py`. `seed_db()` je vloží jen do prázdné tabulky. Změny v seedu se do existující DB propíšou skriptem:

```bash
cd backend
python -m scripts.update_system_settings                 # všechny klíče
python -m scripts.update_system_settings course_planner  # jen vybrané
```

Skript přepíše `name`, `model`, `prompt`, `description`. Nastavení jde měnit jen tímto skriptem nebo migrací. Superadmin je přes `GET /superadmin/settings` jen čte.

Embeddingy jsou napevno `text-embedding-3-large` (`vector_store.py`, `wiki/vector_store.py`). Převod souborů v `base/loaders/base.py` volá napevno `gpt-4o-transcribe` (audio/video) a `gpt-4o` (popis obrázků v MarkItDown).

## Mentor (RAG)

```mermaid
flowchart TD
    A[load_learn_block_data<br/>learn block, kurz, AI styl, historie max 6] --> B{route_query}
    B -- bez historie: needs_retrieval=true bez LLM --> C
    B -- LLM mentor_router: needs_retrieval=true --> C[query_vector_store<br/>course_embeddings, distance ≤ 0.75]
    B -- needs_retrieval=false --> E
    C --> D[rerank_documents<br/>LLM mentor_reranker, top 5]
    D --> E[generate_answer<br/>LLM mentor_answer]
    E --> F((END))
```

- **load_learn_block_data**: historie se nemíchá. `scope=module` bere logy jen z daného learn blocku, `scope=course` jen course chat. `use_history=false` historii vypne.
- **route_query**: structured output `RouteDecision`. Přepíše navazující otázku („a proč?“) na samostatnou do `search_query`. Při chybě LLM se hledá s původní zprávou.
- **query_vector_store**: `scope=module` filtruje `course_id` + `module_id`, `k=10`. `scope=course` jen `course_id`, `k=20`. Chunky nad `MAX_DISTANCE = 0.75` se zahodí.
- **rerank_documents**: při ≤ 5 chuncích se přeskočí. LLM vrátí čísla oddělená čárkou. Při chybě se vezme prvních 5.
- **generate_answer**: kontext = chunky. Když nejsou, použije se text learn blocku (max 4000 znaků). Když není ani ten a router řekl „stačí historie“, odpovídá z konverzace. Jinak vrátí pevnou omluvu bez volání LLM. Délka odpovědi podle AI stylu: `dens.low` 250, `dens.med` 500, `dens.high` 1000 znaků, default 500.

Router po odpovědi uloží dotaz a odpověď do `mentor_interaction_log`. Chat jde jen v aktivním kurzu se stavem `approved` nebo `archived` a vyžaduje zápis (vlastník a superadmin ne).

## Course generator

```mermaid
flowchart TD
    A[load_data_db<br/>kurz + cesty k souborům] --> B[load_data<br/>SeaweedFS → text]
    B --> C[summarize_content<br/>LLM course_summarizer, max_tokens 32000]
    C --> D[plan_content<br/>LLM course_planner, max_tokens 64000<br/>→ CourseGenerated]
    D --> E[enrich_modules<br/>paralelně: course_module_enricher + pretest]
    E --> F[save_to_db]
    F --> G((END))
```

- Běží jako `asyncio` task s vlastní DB session. Průběh je v tabulce `generation_progress` (klíč `course:<id>`) (`api/src/agents/progress.py`), 5 kroků, frontend ho polluje přes `GET /agents/course-progress/{course_id}`. `plan_content` i `enrich_modules` hlásí krok 4.
- Spustit jde jen kurz ve stavu `draft` nebo `failed`. Při chybě se kurz přepne na `failed`.
- `load_data` převádí soubory přes `file_to_text`. Soubor, který selže, se přeskočí. Selžou-li všechny, generování spadne.
- `plan_content` vrací pro každý modul `title`, `perex`, `content` (HTML). Jiný počet modulů než `modules_count_ai_generated` je jen warning.
- `enrich_modules` určí kódy NP, KRAUU a Bloom a vygeneruje pretest (`api/src/assessments/pretest/generator.py`).
- `save_to_db` založí `Module`, jeden `LearnBlock`, vazby na číselníky a povinný `CourseAssessment` typu `pretest`. Neznámý NP kód → fallback `NP-01`. Žádné platné KRAUU/Bloom → převezmou se z kurzu. Kurz dostane `status="generated"` a `summary`.

## Spotřeba a limity

- Každé volání LLM z `create_chat_llm` zapíše řádek do `ai_usage` (`user_id`, `endpoint`, `model`, `input_tokens`, `output_tokens`). Dělá to `UsageCallback` v `base/usage.py`. Volání mimo LangChain (hlas podcastu) zapisují přes `record_usage`.
- Komu se tokeny připíšou, určuje `ContextVar` `usage_context`. Nastavuje ho dependency `ai_budget` v `api/dependencies.py`. Background tasky z `asyncio.create_task` ho zdědí.
- `ai_budget` je na routerech `agents` a `assessments` (`api/src/routers.py`). Veřejný `wiki-chat` ho nemá, zapisují s `user_id = NULL`.
- Limit: env `AI_DAILY_TOKEN_LIMIT` (`settings.ai_daily_token_limit`), default `0` = vypnuto, jen se sbírá.
- Limit platí jen pro roli `user` a jen pro jiné metody než `GET`. Sčítá `input + output` za posledních 24 h (klouzavé okno). Při překročení vrátí 429 „Vyčerpali jste denní limit AI.“

## Jak přidat agenta

1. Založ složku `agents/<nazev>/` se `state.py` (`TypedDict`), `nodes/`, `graph.py` (`create_graph()`) a `service.py`.
2. LLM vytvářej jen přes `get_llm_config(db, "<klic>")` a `create_chat_llm(cfg.model)`. Jinak se tokeny nezapočítají.
3. Přidej klíč do `SYSTEM_SETTINGS` v `api/seed.py` a do existujících DB ho dostaň přes `python -m scripts.update_system_settings <klic>`. Nebo dej v kódu `default_model`/`default_prompt`.
4. Přidej endpoint do `api/src/agents/routers.py`. Router `agents` má `ai_budget` automaticky.
5. Dlouhý běh dej do background tasku s vlastní `SessionLocal()` a průběhem jako u kurzu nebo obrázků.
6. Agent pro hodnoticí formát patří do `api/src/assessments/<format>/agents/`, ne sem.

## Soubory

| Soubor | Obsah |
| --- | --- |
| `base/llm.py` | `get_llm_config`, `create_chat_llm` |
| `base/usage.py` | `UsageCallback`, `usage_context` |
| `base/loaders/` | `file_to_text` (MarkItDown, přepis audia), `MarkdownLoader` |
| `vector_store.py` | PGVector singleton, kolekce `course_embeddings` |
| `course_generator/` | graf generování kurzu, `input_block.py` = společný vstupní blok promptů |
| `mentor/` | RAG graf, prompty `prompt.md`, `router_prompt.md`, `reranker_prompt.md` |
| `embedding_generator/` | `load_course_data` → `generate_embeddings` |
| `podcast_generator/` | `load_context` → `write_script` → `synthesize`. Prompt scénáře v `prompt.md`. Modely z DB (`module_podcast_script`, `module_podcast_tts_model`), hlasy jsou konstanty v `nodes.py` (`marin`/`cedar`) |
| `mindmap_generator/` | `service.py` (LLM volání), `schemas.py` (strom se 3 pevnými úrovněmi + `to_mermaid`, bez DB, importují ho i schémata API), `prompt.md` |
| `flashcards_generator/` | `service.py` (LLM volání + vyřazení vadných kartiček), `schemas.py` (`Flashcards`, `is_bad_card`: regex na odkaz na zdroj, otázku ano/ne a spojenou otázku; bez DB), `prompt.md`, `test_flashcards.py` |
| `image_generator/` | společný graf `load_context` → `build_prompt` → `generate_image`; `course/` a `module/` dodají kontext a prompt; `prompt_template.py` = pevný styl |
| `wiki/agent/` | `clone_or_pull_wiki` → `load_pages` → `generate_embeddings` |
| `wiki/mentor/` | `query_vector_store` → `generate_answer` |
| `open_question_evaluator.py` | bezstavové vyhodnocení otevřené otázky |
| `../api/src/agents/` | router, schémata, tracker průběhu (`progress.py`, v DB) |

## Pozor na

- Prompty mentora jsou v `.md` souborech. `prompt` u `mentor_*` v DB se nečte, čte se jen model.
- `get_llm_config` bez defaultů spadne, když klíč v DB chybí (`course_*`, `mentor_answer`, `mentor_reranker`, `open_question_evaluator`, `module_podcast_*`, `module_mindmap`, `module_flashcards`). U `mentor_router` chybu zachytí fallback `needs_retrieval=True`.
- Generování obrázku volá OpenAI Images API přímo (`clients/openai_client.py`). Image model musí začínat `gpt-image` nebo být `chatgpt-image-latest`. Tyto tokeny se do `ai_usage` nezapisují, stejně jako embeddingy a `file_to_text` (včetně popisu obrázků přes MarkItDown s `gpt-4o`).
- Hlas podcastu jde přes Realtime API (WebSocket, balík `websockets`), ne přes Speech API: `gpt-4o-mini-tts` a `tts-1*` končí 6. 1. 2027. Každá replika = jedno spojení (hlas nejde v session měnit), PCM16 24 kHz se složí do WAV. Tokeny zapíše `record_usage` (`base/usage.py`). Realtime model je konverzační, prompt ho drží u doslovného čtení, ale přepis v `podcast_transcript` je scénář, ne to, co opravdu řekl.
- `embedding_generator` jde jen pro kurz ve stavu `approved`. Nejdřív spočítá embeddingy všech chunků (selhání OpenAI nic nezmění), pak je upsertne (ID `<learn_id>_<index>`) a až nakonec smaže chunky kurzu, které v nové sadě nejsou. Zápis do PGVectoru a mazání nejsou jedna transakce: pád mezi nimi nechá staré i nové chunky vedle sebe do dalšího běhu.
- Wiki indexace smaže celou kolekci `wiki_embeddings` a vytvoří ji znovu (ID `<file_path>:<index>`). Není to atomické: pád uprostřed nechá index částečný.

## Vylepšení

- **Kartičky: LLM soudce s rubrikou** (`flashcards_generator`). Regex (`is_bad_card`) chytí jen zjevné chyby: odkaz na zdroj, otázky ano/ne a spojené otázky. Propustí skryté odkazy („uváděných postupů“, „podle doporučení“) a postavy z příkladu bez kontextu („učitelka“). Návrh:
  - Po regexu přidat druhé LLM volání (structured output), které ohodnotí každou kartičku ano/ne podle rubriky: pravdivá vůči obsahu modulu, atomická (jeden fakt), jednoznačná, srozumitelná bez textu modulu, stručná odpověď, odpověď nejde uhodnout, klíčová myšlenka.
  - Kartičky, které neprojdou, vyřadit, nebo je nechat soudce přeformulovat.
  - Model soudce dát do `system_setting` (nový klíč, např. `module_flashcards_judge`), insert v migraci.
  - Soudce zkalibrovat: lektor ručně ohodnotí asi 50 kartiček a shoda se soudcem se změří Cohenovým kappa.
  - Zdroje rubriky: Wozniak, *20 rules of formulating knowledge* (supermemo.com/en/articles/20rules), Matuschak, *How to write good prompts* (andymatuschak.org/prompts).
