# Nápady

Návrhy na další vývoj. Zatím nic z toho není naplánované ani implementované.

## Kvalita generovaných kurzů

Doporučené pořadí: 1 → 2 (+ 3) → 4 → 5. Bod 1 je základ, na který navazují ostatní.

Pozor: efekty z výzkumu jsou podmíněné, zdroje samy upozorňují, že nefungují vždy. Studie níže jsou převzaté z rešerše, ne přečtené celé.

### 1. Měřitelné cíle modulu sladěné s testy

- Rubrika Quality Matters bere sladění jako jádro kvality kurzu. Cíle modulu mají být měřitelné (standard 2.2). Testy mají měřit právě tyto cíle (standard 3.1).
- Dnes modul nese jen kódy Bloom a KRAUU. Explicitní cíle („student umí…“) se nikde neukládají.
- Návrh:
  - Planner (`agents/course_generator/nodes/planner.py`) vygeneruje 2–4 měřitelné cíle na modul a uloží je k modulu.
  - Pretest, procvičování, test modulu i kartičky se generují k těmto cílům. Každá otázka nese odkaz na cíl.
  - Kontrola sladění: každý cíl má aspoň jednu otázku, každá otázka patří k nějakému cíli.

### 2. LLM soudce celého modulu

- Navazuje na soudce kartiček (`agents/flashcards_generator`).
- Návrh: po `enrich_modules` přidat krok recenze s rubrikou:
  - věrnost podkladům,
  - srozumitelnost,
  - sladění s cíli (bod 1),
  - přiměřenost úrovni (Bloom, cílová skupina),
  - kognitivní zátěž (délka, hustota pojmů).
- Výstup je skóre a konkrétní připomínky pro lektora, případně automatická oprava.
- Riziko: LLM má sklon hodnotit víc dimenzí najednou jako jednu (arXiv 2610.09460). Soudce je potřeba kalibrovat proti lidskému hodnocení.

### 3. Věrnost podkladům (proti halucinacím)

- Kurz vzniká z nahraných souborů. Generátor může napsat tvrzení, která v podkladech nejsou.
- Návrh: tvrzení obsahu modulu kontrolovat proti zdrojovému textu, buď v rámci soudce (bod 2), nebo zvlášť. Lektor uvidí označené pasáže „bez opory v podkladech“.

### 4. Postupy s podloženým efektem na učení

- **Aktivní vybavování:** kvízy zlepšují výsledky průměrně o ~0,5 SD oproti opakovanému čtení. Potřebují zpětnou vazbu, bez ní můžou neúspěšné pokusy škodit.
- **Rozložené opakování:** do testu modulu N přidat 2–3 otázky nebo kartičky z modulů N−1 a N−2. Studenti si opakování sami nerozkládají, musí to udělat struktura kurzu.
- **Řešené příklady:** planner dá do obsahu modulu povinně aspoň jeden rozřešený příklad před procvičováním. Pomáhá hlavně začátečníkům.
- **Prokládání (interleaving):** výsledky jsou nekonzistentní, efekt někdy mizí nebo se obrací. Zatím nedoporučeno.

### 5. Měřit na studentech, ne jen na obsahu

- Většina studií měří kvalitu otázek, ne výsledky učení.
- Data už v systému jsou: rozdíl pretest → test modulu, úspěšnost jednotlivých otázek, feedbacky.
- Návrh: report „slabé otázky a moduly“, tedy otázky příliš snadné nebo téměř nezodpověditelné a moduly s malým posunem po pretestu. Podle reportu se obsah přegeneruje.

### Zdroje

- [Instructional Agents: QM rubrika na materiály z LLM (arXiv 2508.19611)](https://arxiv.org/pdf/2508.19611)
- [Judging the Judges: LLM vs. experti, rubrika EQuIP (arXiv 2602.13243)](https://arxiv.org/pdf/2602.13243)
- [Beyond Score Accuracy: limity vícedimenzionálního LLM hodnocení (arXiv 2610.09460)](https://arxiv.org/pdf/2610.09460)
- [Obsah z LLM vs. od experta, slepé hodnocení (arXiv 2306.01815)](https://export.arxiv.org/pdf/2306.01815)
- [AI course generation, případová studie (arXiv 2411.01369)](https://arxiv.org/pdf/2411.01369)
- [QM Higher Education Rubric, 7. vydání (IU)](https://teachingonline.iu.edu/quality-matters/qm-rubric.html)
- [Quality Matters: Higher Ed Rubric](https://qualitymatters.org/qa-resources/rubric-standards/higher-ed-rubric)
- [Retrieval practice a spacing, přehled (PMC10950551)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10950551)
- [Strategie učení, Cognitive Research (s41235-017-0087-y)](https://link.springer.com/article/10.1186/s41235-017-0087-y)
- [CMU: Spaced practice](https://www.cmu.edu/teaching/resources/instructionalstrategies/activelearningstrategies/spacedopractice/)

## Testy

### Měření pokrytí kódu

- Zatím se neměří, aby testy zůstaly jednoduché. Až testů přibude, dá se zapnout.
- Postup:
  - přidat `pytest-cov` do dev závislostí (`uv add --group dev pytest-cov`),
  - v `.github/workflows/backend_tests.yml` spouštět `uv run pytest --cov=api --cov=agents --cov-report=term-missing`.
- Čtení reportu: `Stmts` = spustitelné příkazy, `Miss` = nespuštěné, `Cover` = podíl spuštěných.
- Pozor: procento je nadsazené. Do pokrytí se počítá i import modulu (`import`, `def`, `class`). API testy naimportují celou aplikaci, takže soubor bez testů může mít 20–50 %. Smysluplný je sloupec `Missing` u testovaných souborů a vývoj v čase, ne absolutní číslo.
- Práh (CI selže pod X %) zatím nezavádět. Případně jen „ratchet“: pokrytí nesmí klesnout.

### Další testy

Hotovo: infrastruktura (`backend/tests/conftest.py`), CI (`backend_tests.yml`) a API testy modulů (`backend/tests/test_modules.py`). Zbytek podle priority:

**API testy** (`backend/tests/`, marker `integration`):

1. **Kontrola auth u všech endpointů:** projít `app.routes` a každý endpoint mimo `public_router` bez přihlášení → 401. Chytí nový endpoint, kde se zapomene auth.
2. **Kurzy (`courses`):** přechody stavů, editace jen v `draft`/`generated`/`edited` (400), cizí lektor 403, garant smí jen schvalovat.
3. **Zápisy (`enrollments`):** zápis, odchod, viditelnost kurzu po odchodu.
4. **Testy (`assessments`):** průchod session, skóre, `typed_too_fast`.
5. **AI endpointy (`agents`):** s mockem LLM. Mindmapa a kartičky: 200 uloží, bez obsahu 400, `ValueError` 502. `generate_course` jen z `draft`/`failed`. `try_start` nespustí druhý běh.
6. **AI rozpočet:** `ai_budget` 429 nad denním limitem role `user`, `optional_ai_budget` limit anonymních dotazů.

**Unit testy** (vedle kódu, bez DB):

1. `api/authorization.py`: kombinace vlastník / superadmin / garant (403 vs. projde).
2. `api/src/common/utils.py`: `assert_course_editable` pro každý `Status`.
3. Formáty testů v `api/src/assessments/*/`: `initial_state`, `view`, `evaluate_answer` (vzor `matching/test_matching.py`), formáty `*_ai` s mockem LLM.
4. `api/src/agents/typing_guard.py`: hranice rychlosti psaní.
5. `agents/mindmap_generator/schemas.py`: `to_mermaid` s nebezpečnými znaky.
6. Agenti s jedním LLM voláním (`mindmap_generator`, `flashcards_generator`, `open_question_evaluator`): prázdný výstup → `ValueError`, selhání soudce kartiček → uloží se sada po regexu.

**Potřebné fixtures:**

- `fake_llm`: patch `create_chat_llm`, `with_structured_output().ainvoke()` vrátí připravený Pydantic výstup.
- Mock klienta SeaweedFS.
- Background tasky (`asyncio.create_task`) si otevírají vlastní `SessionLocal()` mimo transakci testu. Testovat proto přímo funkci tasku (např. `_run_podcast_generation`), ne čekat na běh na pozadí.
