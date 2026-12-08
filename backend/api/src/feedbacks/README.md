# Feedback garanta (`feedbacks`)

Garant při schvalování píše ke kurzu připomínky. Autor kurzu na každou jednou odpoví a označí ji jako vyřešenou.

Feedback visí na modulu, kurz se dohledá přes `module.course_id`. Stavy kurzu viz [`courses`](../courses/README.md).

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Význam |
| --- | --- |
| `CourseFeedback` | Jedna připomínka garanta. |
| `author_id` | Kdo připomínku napsal (garant nebo superadmin). |
| `module_id` | Modul, ke kterému se připomínka váže. Povinný. |
| `content_type` | Volitelné upřesnění místa, max. 20 znaků. V modelu komentář `"learn_block" \| "practice"`, API hodnotu nevaliduje. |
| `content_ref` | Volitelný identifikátor bloku nebo otázky, max. 100 znaků. |
| `feedback` | Text připomínky. Nesmí být prázdný. |
| `reply` | Odpověď autora kurzu. `None`, dokud neodpoví. |
| `is_resolved` | Autor označil za vyřešené. Default `False`. |
| Feedback sekce | Odpověď `GET /feedbacks`: základní údaje kurzu + seznam připomínek. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění).

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| GET | `/feedbacks` | `get_feedback_section` | `lector` | Feedback sekce kurzu (`course_id`), filtr `reply_filter`. Lektor jen u vlastního kurzu. |
| POST | `/feedbacks` | `create_feedback` | `guarantor` | Přidá připomínku k modulu, vrací 201. |
| PATCH | `/feedbacks/{feedback_id}/reply` | `reply_to_feedback` | `lector` | Vlastník kurzu jednou odpoví. |
| PATCH | `/feedbacks/{feedback_id}/resolve` | `resolve_feedback` | `lector` | Vlastník kurzu nastaví `is_resolved`. |
| DELETE | `/feedbacks/{feedback_id}` | `delete_feedback` | `guarantor` | Soft delete připomínky, vrací 204. |

Router je zapojený s `get_current_user`. Bez přihlášení 401, nižší role než „Kdo“ 403.

## Tok

```mermaid
stateDiagram-v2
    [*] --> otevreny: garant vytvoří
    otevreny --> zodpovezeny: autor odpoví (jednou)
    otevreny --> vyreseny: autor označí
    zodpovezeny --> vyreseny: autor označí
    otevreny --> smazany: garant smaže
    zodpovezeny --> smazany: superadmin smaže
    vyreseny --> smazany: garant (bez odpovědi) / superadmin smaže
```

- Stavy v diagramu nejsou enum. Odvozují se z `reply` a `is_resolved`.
- `is_resolved` jde přepínat oběma směry a nezávisí na `reply`.

## Oprávnění

| Akce | `user` | `lector` | `guarantor` | `superadmin` |
| --- | --- | --- | --- | --- |
| Číst feedback sekci kurzu | ne | jen vlastník kurzu | ano | ano |
| Vytvořit | ne | ne | ano, ne k vlastnímu kurzu | ano, ne k vlastnímu kurzu |
| Odpovědět | ne | jen vlastník kurzu | jen vlastník kurzu | jen vlastník kurzu |
| Označit vyřešené / nevyřešené | ne | jen vlastník kurzu | jen vlastník kurzu | jen vlastník kurzu |
| Smazat | ne | ne | vlastní, jen bez odpovědi | vždy |

## Pravidla

- Vytvořit jde jen ke kurzu ve stavu `in_review` nebo `edited`, jinak 422 (`create_feedback`).
- Při vytvoření musí být modul i kurz aktivní, jinak 404 (`get_or_404`).
- Feedback k vlastnímu kurzu (`course.owner_id == actor`) vrátí 403. Kontrola je před kontrolou stavu kurzu.
- `content_type` max. 20 a `content_ref` max. 100 znaků, delší hodnota vrátí 422.
- Čtení sekce vrátí 404, když kurz neexistuje nebo není aktivní. Lektor, který kurz nevlastní, dostane 403 (`validate_ownership`).
- Odpověď, označení a smazání vrátí 404 pro neexistující nebo smazaný feedback. Aktivitu modulu a kurzu nekontrolují.
- Prázdný (jen mezery) text připomínky nebo odpovědi vrátí 422.
- Odpověď a označení smí jen vlastník kurzu (`course.owner_id`), jinak 403.
- Odpověď jde přidat jen jednou (409). Upravit ji nejde. 409 má přednost před 422 za prázdný text.
- Odpověď a označení se nevážou na stav kurzu.
- Garant smí smazat jen vlastní feedback (403) a jen bez odpovědi (403).
- Smazání je soft delete (`is_active = False`).
- Seznam vynechá feedback ke smazanému modulu (`Module.is_active`). Je řazený podle `created_at` vzestupně. `reply_filter`: `all`, `with_reply`, `without_reply`.

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | Endpointy a role (`require_role`). |
| `controllers.py` | Čtení sekce, vytvoření, odpověď, vyřešení, smazání. Kontrola vlastníka a stavu kurzu. |
| `schemas.py` | `FeedbackSection`, `FeedbackItem` (s autorem a modulem), vstupní modely. |
| `../../models.py` | `CourseFeedback`. |

## Pozor na

- Odpovědět a označit vyřešené smí jen autor kurzu, ani superadmin ne, **záměrně**. Odpověď je reakce autora na garanta a v datech není, kdo odpověděl.
- Feedback není ticket. Obecné stížnosti ke kurzu řeší [`tickets`](../tickets/README.md) (`TicketType.course_feedback`).
