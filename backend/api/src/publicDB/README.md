# Veřejná databáze materiálů (`publicDB`)

Sdílená knihovna výukových materiálů. Uživatel nahraje materiál se soubory, garant ho schválí a autor ho pak může zveřejnit, ostatní ho hodnotí, forkují a ukládají do sbírek.

Na frontendu ji používá stránka `/verejna-databaze` (záložky Veřejná databáze, Sbírky, Moje sbírka) a přehled materiálů ke schválení.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Model / tabulka | Význam |
| --- | --- | --- |
| Materiál | `PubResource` / `pub_resource` | Výukový materiál s metadaty z katalogů (EQF, typ kurzu, obor, KRAUU, Bloom…). Vlastník = `author_id`. |
| Soubor | `PubResourceFile` | Příloha materiálu. Obsah je v SeaweedFS na `resources/{resource_id}/{uuid}{přípona}`, původní název jen v `filename`. |
| Status | `PubResourceStatus` | `draft`, `pending_review`, `approved`, `rejected`. |
| Veřejný | `is_public` | Materiál je vidět ve veřejné databázi. Nezávislé na statusu, ale jde nastavit jen u `approved`. |
| Recenze | `PubResourceReview` | Verdikt garanta (`approved`, `rejected`, `needs_revision`). Mění status materiálu. |
| Komentář | `PubResourceComment` | Zpětná vazba garanta bez verdiktu. Status nemění. |
| Hodnocení | `PubResourceRating` | 1–5 hvězd + volitelný text. Jedno na uživatele a materiál. |
| Fork | `PubResourceFork` | Kopie cizího materiálu. Nový `PubResource` s `is_fork=True` + vazba `original_id → forked_id`. |
| Sbírka | `PubCollection` + `PubCollectionResource` | Uživatelova složka materiálů (na frontendu „složka“). Může být veřejná. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění). Všechny routery kromě `public_router` jsou v `api/src/routers.py` zapojené s `get_current_user`.

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| GET | `/resources` | `list_resources` | kdokoli | Seznam materiálů s filtry podle [viditelnosti](#viditelnost-materiálů). |
| POST | `/resources` | `create_resource` | `user` | Založí materiál ve stavu `draft`. |
| GET | `/collections/public` | `get_public_collections` | kdokoli | Veřejné sbírky, filtr `text_search`. |
| GET | `/resources/{resource_id}` | `get_resource` | `user` | Detail materiálu s dopočtenými počty. |
| DELETE | `/resources/{resource_id}` | `delete_resource` | `user` | Smaže materiál (`draft` natvrdo, jinak soft delete), vrací 204. |
| PUT | `/resources/{resource_id}` | `update_resource` | `user` | Úprava metadat, KRAUU a Bloom. |
| PUT | `/resources/{resource_id}/status` | `update_resource_status` | `user` | Pošle materiál k recenzi (`pending_review`). |
| PUT | `/resources/{resource_id}/public` | `update_resource_public_state` | `user` | Zveřejní nebo skryje `approved` materiál. |
| GET | `/resources/{resource_id}/comments` | `list_resource_comments` | `user` | Komentáře garantů, nejnovější první. |
| POST | `/resources/{resource_id}/comments` | `create_resource_comment` | `guarantor` | Přidá komentář k materiálu v `pending_review`. |
| DELETE | `/resources/{resource_id}/comments/{comment_id}` | `delete_resource_comment` | `guarantor` | Soft delete komentáře, vrací 204. |
| GET | `/resources/{resource_id}/files` | `list_resource_files` | `user` | Aktivní soubory materiálu. |
| POST | `/resources/{resource_id}/files` | `upload_resource_file` | `user` | Nahraje soubor (max 30 MB). |
| GET | `/resources/{resource_id}/files/{file_id}` | `download_resource_file` | `user` | Stáhne soubor jako přílohu. |
| DELETE | `/resources/{resource_id}/files/{file_id}` | `delete_resource_file` | `user` | Smaže soubor z úložiště i DB, vrací 204. |
| POST | `/resources/{resource_id}/fork` | `create_resource_fork` | `user` | Vytvoří fork cizího materiálu. |
| GET | `/reviews` | `list_reviews` | přihlášený | Seznam recenzí, filtry `verdict`, `resource_id`, `reviewer_id`, `include_inactive`. |
| GET | `/reviews/{review_id}` | `get_review` | `user` | Detail recenze. |
| DELETE | `/reviews/{review_id}` | `delete_review` | `guarantor` | Soft delete poslední recenze, materiál zpět do `pending_review`, vrací 204. |
| POST | `/reviews/{resource_id}/create` | `create_review` | `guarantor` | Recenze materiálu (cesta nese `resource_id`), vrací materiál. |
| GET | `/ratings` | `get_ratings` | `user` | Všechna hodnocení, filtry `score_min`, `score_max`, `include_inactive`. |
| GET | `/ratings/resource/{resource_id}` | `get_resource_ratings` | `user` | Aktivní hodnocení jednoho materiálu. |
| POST | `/ratings/resource/{resource_id}` | `create_rating` | `user` | Ohodnotí materiál. |
| GET | `/ratings/{rating_id}` | `get_rating` | `user` | Detail hodnocení. |
| PUT | `/ratings/{rating_id}` | `update_rating` | `user` | Změní skóre a komentář hodnocení. |
| DELETE | `/ratings/{rating_id}` | `delete_rating` | `user` | Smaže hodnocení natvrdo, vrací 204. |
| GET | `/collections` | `get_my_collections` | `user` | Moje sbírky s položkami, filtry `include_inactive`, `text_search`. |
| POST | `/collections` | `create_collection` | `user` | Založí sbírku. |
| GET | `/collections/{collection_id}` | `get_collection` | `user` | Detail sbírky s filtrovanými položkami. |
| PUT | `/collections/{collection_id}` | `update_collection` | `user` | Změní `title` a `description`. |
| DELETE | `/collections/{collection_id}` | `delete_collection` | `user` | Soft delete sbírky i položek, vrací 204. |
| PUT | `/collections/{collection_id}/public` | `update_collection_public_state` | `user` | Nastaví `is_public` sbírky. |
| POST | `/collections/{collection_id}/resources/{resource_id}` | `add_resource_to_collection` | `user` | Přidá materiál do sbírky. |
| DELETE | `/collections/{collection_id}/resources/{resource_id}` | `remove_resource_from_collection` | `user` | Odebere materiál ze sbírky (hard delete), vrací 204. |

## Tok

```mermaid
stateDiagram-v2
    [*] --> draft: create
    draft --> pending_review: autor (PUT status)
    pending_review --> approved: recenze approved
    pending_review --> rejected: recenze rejected / needs_revision
    rejected --> pending_review: autor, jen když poslední recenze = needs_revision
    approved --> pending_review: smazání poslední recenze (is_public=False)
    rejected --> pending_review: smazání poslední recenze
    approved --> approved: autor přepíná is_public
```

`rejected` s verdiktem `rejected` je konečný stav. Ven vede jen smazání recenze garantem. Z `approved` se autor do `draft` nevrátí.

- `PUT status` povoluje jen `draft → pending_review` a `rejected → pending_review`. Jiný přechod vrací 400. Hodnota `draft` v parametru vrací vždy 400.
- Autor materiál z `pending_review` sám nestáhne.
- `rejected → pending_review` bez poslední recenze `needs_revision` vrací 403.

## Oprávnění

Role mají hierarchii `user < lector < guarantor < superadmin` (`require_role` pustí roli a vyšší).

| Akce | Kdo |
| --- | --- |
| Seznam materiálů, veřejné sbírky | Kdokoli, i bez přihlášení (materiály podle [viditelnosti](#viditelnost-materiálů)) |
| Detail materiálu, soubory, stažení souboru, komentáře | Přihlášený uživatel, který materiál smí vidět (jinak 404) |
| Hodnocení, recenze (čtení) | Přihlášený uživatel |
| Vytvořit materiál, fork, hodnocení, sbírku | Přihlášený uživatel |
| Upravit / smazat materiál, nahrát / smazat soubor, poslat k recenzi, zveřejnit | Autor nebo superadmin (jinak 403) |
| Upravit / smazat hodnocení | Autor hodnocení nebo superadmin (jinak 403) |
| Upravit / smazat sbírku a její položky | Vlastník sbírky nebo superadmin (jinak 403) |
| Detail neveřejné sbírky | Vlastník nebo superadmin (jinak 403) |
| Recenze, komentář (vytvořit) | Garant nebo superadmin |
| Smazat recenzi | Její autor (garant) nebo superadmin (jinak 403) |
| Smazat komentář | Jeho autor (garant) nebo superadmin (jinak 403) |

Garant cizí materiál neupraví ani nesmaže (`validate_owner_or_superadmin`). Číst smí navíc materiály v `pending_review`, které schvaluje.

### Viditelnost materiálů

Pravidla jsou na jednom místě v `resources/visibility.py`. Platí pro seznam, detail, seznam souborů, stažení souboru, komentáře a vytvoření hodnocení.

| Kdo | Seznam `GET /resources` | Detail, soubory, stažení, komentáře |
| --- | --- | --- |
| Nepřihlášený, `user`, `lector` | Jen publikované (`is_public`) a aktivní | Totéž |
| `guarantor` | Totéž + `pending_review` (aktivní) | Totéž + `pending_review` (aktivní) |
| `superadmin` | Vše kromě cizích `draft`/`rejected`, i nepublikované a neaktivní (podle `is_published` a `include_inactive`) | Vše |
| Autor materiálu | Navíc všechny své aktivní materiály v jakémkoli stavu (i `draft`, `rejected`, nepublikované) | Svůj materiál vždy, i `draft`, `rejected` a smazaný |

- Cizí `draft` a `rejected` seznam nevrací nikomu, ani superadminovi, ani s filtrem `status`. Autor své vidí.
- Autor ve výpisu nevidí své smazané (neaktivní) materiály, ani s `include_inactive` (to platí jen pro superadmina).
- `is_published=true` zúží výpis na publikované pro všechny, takže autorovy nepublikované materiály zmizí. Pro „moje materiály“ ho frontend posílat nemá.
- Materiál, který uživatel nesmí vidět, dostane stejnou 404 jako neexistující, aby nešlo zjistit, která ID existují.
- Parametry výpisu viditelnost jen zužují, rozšířit ji nejdou. `include_inactive` má reálný vliv jen u superadmina.

## Pravidla

- Nový materiál je vždy `draft`, `is_public=False`.
- Katalogová ID (obor, cílová skupina, EQF, typ kurzu, blok, level) musí existovat a být aktivní, jinak 400. U úpravy jsou `subject_id` a `target_id` povinné, u vytvoření ne.
- Název materiálu je unikátní mezi aktivními materiály jednoho autora (409). Kontroluje se při vytvoření a forku, ne při úpravě. Název sbírky je unikátní mezi aktivními sbírkami vlastníka (409), kontroluje se jen při vytvoření. Ani jedno nehlídá DB.
- `krauu_competence_ids` a `bloom_level_ids` musí mít aspoň 1 položku (422).
- Upravit lze jen `draft` (jiný stav 400), nebo `rejected` s poslední recenzí `needs_revision` (jinak 403).
- Smazat lze jen poslední aktivní recenzi materiálu (jinak 400), protože jen ta určuje jeho stav. Smazání je soft delete (`is_active=False`), vrátí materiál do `pending_review` a nastaví `is_public=False`.
- Recenze a komentář jdou jen na materiál v `pending_review`, jinak 400.
- Zveřejnit / skrýt jde jen `approved` materiál (jinak 400). Nastavení stejné hodnoty vrátí 400.
- Fork: originál musí být veřejný (403), mít `allow_forks=True` (403) a nesmí být sám fork (400). Fork kopíruje metadata a KRAUU/Bloom, ne soubory. Název a popis zadá klient. Fork má `allow_forks=False`. U forku nejde změnit obor, cílovou skupinu, vzdělávací úroveň ani obtížnost (`FORK_LOCKED_FIELDS` v `update.py`, 400). Kontrolují se jen pole, která klient poslal.
- Smazání materiálu: nejde, když je veřejný, nebo `approved` s `allow_forks` (400). `draft` se maže natvrdo spolu s KRAUU, Bloom, soubory a záznamem forku (soubory v úložišti až po commitu DB). Pokud má draft hodnocení, recenze, komentáře, položky sbírek nebo z něj vznikl fork, vrátí 400. Ostatní stavy soft delete s kaskádou (soubory, hodnocení, recenze, komentáře, KRAUU, Bloom).
- Nahrát i smazat soubor jde jen ve stavu `draft` nebo `rejected` (400). Velikost souboru max 30 MB (413). Typ se určuje z obsahu (`filetype`). Smazání souboru maže řádek natvrdo.
- Hodnocení: jen u aktivního materiálu, který uživatel smí vidět (jinak 404), ve stavu `approved` (jinak 400). Vlastní materiál hodnotit nejde (403). Druhé hodnocení stejného materiálu = 409. Skóre 1–5 (kontrola v kódu 400 i DB constraint `ck_pub_resource_rating_score`). Unikátní index `uq_pub_resource_rating_resource_user` platí i pro neaktivní řádky. Smazání hodnocení je hard delete.
- Do sbírky jde přidat jen aktivní `approved` materiál (400). Neveřejný jen jeho autor (400). Duplicitní položka = 409.
- Položky sbírky se filtrují: ostatní vidí jen aktivní, veřejné a `approved`. Vlastník sbírky navíc vidí své vlastní neveřejné materiály.
- Úprava sbírky s `title=null` vrací 400. Přepnutí `is_public` sbírky nekontroluje stejnou hodnotu.
- Smazání sbírky je soft delete s kaskádou na položky. Odebrání položky je hard delete.
- `ratings_count`, `avg_rating`, `files_count`, `forks_count` a `forked_from_id` se dopočítávají v dotazu, nejsou v tabulce.

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `resources/routers.py` | Materiály, soubory, komentáře, fork. `public_router` = jen seznam bez přihlášení (přihlášení je volitelné přes `OptionalUser`). Stažení souboru je přímo tady. |
| `resources/visibility.py` | Kdo smí vidět materiál: `resource_visible_to` (jeden materiál), `resource_visibility_clause` (SQL podmínka pro seznam), `ensure_resource_visible` (načte nebo 404). |
| `resources/controllers/create.py` | Vytvoření materiálu, upload souboru, fork. |
| `resources/controllers/read.py` | Seznam s filtry a detail s dopočtenými počty. |
| `resources/controllers/update.py` | Úprava, přechod statusu, zveřejnění. |
| `resources/controllers/delete.py` | Smazání materiálu (hard/soft) a souboru. |
| `resources/controllers/comment.py` | Komentáře garanta. |
| `reviews/` | Recenze, mění status materiálu. |
| `rating/` | Hodnocení 1–5. |
| `collections/` | Sbírky. `public_router` = veřejné sbírky bez přihlášení. Pravidla viditelnosti položek v `controllers/read.py`. |
| `*/schemas.py` | Pydantic schémata. `*_display_name` se plní z ORM vztahů v `model_validator`. |

Modely jsou v `api/models.py` (`PubResource*`, `PubCollection*`), routery se registrují v `api/src/routers.py`.

## Pozor na

- `GET /resources` nemá filtr podle autora. „Moje sbírka“ na frontendu stáhne vše viditelné a filtruje podle `author_id` na klientovi.
- `approved` materiál s `allow_forks` nikdo nesmaže, ani superadmin (kontrola je před kontrolou vlastnictví). `allow_forks` po schválení nejde změnit, úprava jde jen v `draft` a `rejected`.
- Čtení hodnocení a recenzí nekontroluje viditelnost materiálu. `include_inactive` u `/ratings` a `/reviews` funguje pro každého přihlášeného.
- Garant může recenzovat a komentovat i vlastní materiál. Kontrola autora chybí.
- `add_resource_to_collection` vrací položky sbírky bez filtru viditelnosti.
- Backend testy modul nemá. Stránku pokrývají jen E2E testy v `qa/e2e` (`TS-NAV-006`, `TS-USR-026`).
