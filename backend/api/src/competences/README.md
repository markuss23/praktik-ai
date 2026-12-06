# Kompetence (`competences`)

Diagnostika kompetencí KRAUU ze skóre dokončených testů. Student vidí svůj profil (silné a slabé oblasti, růst). Superadmin vidí agregaci přes všechny uživatele. Nic se neukládá, vše se počítá při dotazu.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Význam |
| --- | --- |
| Zdroj | Modul (nebo kurz u `course_final`), ze kterého skóre pochází. |
| Vstup | Skóre z prvního dokončeného `pretest` na konfiguraci. |
| Výstup | Skóre z posledního dokončeného `assessment` nebo `course_final` na konfiguraci. |
| `delta` / `paired_delta` | Výstup minus vstup. U statistik jen přes uživatele, kteří mají obojí. |
| `krauu_from_course` | Modul nemá vlastní KRAUU (nebo jde o `course_final`), použily se kompetence kurzu. |
| Historie | Všechny dokončené sessions dané kompetence včetně `practice` a opakovaných pokusů. `answers`, `correct`, `avg_elapsed_s` jsou z `assessment_turn` (role `student`). U sessions bez turnů jsou `null`. |
| `answer_accuracy` | Podíl správných odpovědí `correct / answers` přes sessions kompetence (0–1, 3 desetinná místa). Bez dat `null`. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění).

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| GET | `/competences/my` | `get_my_competence_profile` | `user` | Profil přihlášeného uživatele po kompetencích: vstup, výstup, delta, zdroje, historie. |
| GET | `/competences/stats` | `get_competence_stats` | `superadmin` | Po kompetencích: počty uživatelů, průměry vstupu a výstupu, párová delta, `answer_accuracy`, rozpad po zdrojích. Volitelný filtr `course_id`. |

## Oprávnění

| Akce | `user` | `lector` | `guarantor` | `superadmin` |
| --- | --- | --- | --- | --- |
| Vlastní profil (`/my`) | ano | ano | ano | ano |
| Agregace (`/stats`) | ne (403) | ne (403) | ne (403) | ano |

Router je zapojený s `get_current_user`. Bez přihlášení 401.

## Pravidla

- Počítá se jen session, která je aktivní, má `finished_at` a `score` a není `abandoned`. Kurz musí být aktivní.
- Session se mapuje na aktivní KRAUU vazby modulu. Když modul žádné nemá, nebo jde o `course_final`, použijí se KRAUU kurzu.
- Kompetence musí být aktivní (`KrauuCompetence.is_active`), jinak se session k ní nezapočítá.
- Více konfigurací na stejném zdroji se zprůměruje. Hodnota uživatele za kompetenci = průměr přes zdroje. Statistika = průměr přes uživatele.
- `practice` se do vstupu ani výstupu nepočítá. Je jen v historii.
- `users` zahrnuje i uživatele, kteří mají u kompetence jen `practice`.
- U `socratic_dialog_ai` a `socratic_dialog` je `correct = null` a session se do `answer_accuracy` nezapočítá. Formát hodnotí až na konci.
- Skóre, průměry, delta a `avg_elapsed_s` jsou zaokrouhlené na 1 desetinné místo.
- Neexistující `course_id` u `/stats` vrátí prázdný seznam, ne 404.
- Výstup obsahuje jen kompetence, ke kterým existují data, seřazené podle `code`. Úplný číselník je v [`catalogs`](../catalogs/README.md).

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | Dva GET endpointy a role (`require_role`). |
| `controllers.py` | Sběr sessions (`_collect`), mapování na KRAUU, výběr vstupu a výstupu, agregace, statistiky turnů (`_turn_stats`). |
| `schemas.py` | `MyCompetenceItem` (student) a `CompetenceStatsItem` (superadmin) se zdroji a historií. |

## Pozor na

- Aktivita modulu (`Module.is_active`) ani konfigurace (`CourseAssessment.is_active`) se nekontroluje. Session ze smazaného modulu nebo vypnuté konfigurace se dál počítá.
- Zápis do kurzu se nekontroluje. Po odepsání se skóre dál počítá.
- Lektor ani garant agregaci nevidí, ani za vlastní kurz.
