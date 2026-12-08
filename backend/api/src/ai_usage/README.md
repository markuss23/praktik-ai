# Spotřeba AI (`ai_usage`)

Přehled spotřeby AI tokenů a ceny z tabulky `ai_usage`. Modul jen čte a sčítá. Zápis dělají agenti přes `agents/base/usage.py`. Denní limit hlídá `ai_budget` v [`auth`](../auth/README.md).

## Pojmy

| Pojem | Význam |
| --- | --- |
| `AiUsage` | Jeden řádek = jedno LLM volání (`model`, `input_tokens`, `output_tokens`, `cost`, `created_at`). |
| `user_id` | Komu se volání připíše. `NULL` u volání mimo request uživatele (anonymní wiki chat, scheduler). |
| `agent` | Klíč `system_setting`, se kterým vzniklo LLM (např. `course_module_enricher`). Může být `NULL`. |
| `endpoint` | Cesta requestu (`request.url.path`) z `usage_context`. Souhrn v ní nahradí číselná ID za `{id}`. |
| `ip_hash` | HMAC IP adresy u anonymních volání. Souhrn ho nevrací. |
| `cost` | Cena v USD spočítaná při zápisu podle `AiModelPrice` (`compute_cost`). `NULL` = model není v ceníku. |
| `AiModelPrice` | Ceník v USD za 1M tokenů (`input_price`, `output_price`, volitelně `cache_read_price`). `model` musí přesně odpovídat `system_setting.model`. |
| `unpriced_calls` | Počet volání s `cost = NULL`. |
| `currency` | Vždy `USD` (`CURRENCY` v `agents/base/pricing.py`). |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru.

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| GET | `/ai-usage/me` | `get_my_ai_usage` | přihlášený | Souhrn spotřeby přihlášeného uživatele. |
| GET | `/ai-usage/admin` | `get_ai_usage_admin` | `superadmin` | Souhrn spotřeby jednoho uživatele (`user_id`), nebo celé platformy. |

Oba endpointy berou volitelné `date_from` a `date_to`.

## Oprávnění

| Akce | `user`, `lector`, `guarantor` | `superadmin` |
| --- | --- | --- |
| Vlastní spotřeba | ano | ano |
| Spotřeba jiného uživatele nebo celé platformy | ne (403) | ano |

`admin_router` má `require_role("superadmin")` na celém routeru.

## Pravidla

- Souhrn seskupuje podle `agent` + šablona `endpoint` + `model`. Řadí sestupně podle součtu tokenů.
- `date_from` je včetně (`>=`), `date_to` je vyjma (`<`).
- `/admin` bez `user_id` sčítá celou platformu včetně volání s `user_id = NULL`.
- `cost` v položce i v součtu sčítá jen oceněná volání. Když žádné není, je `NULL`, ne 0.
- Cena se ukládá při zápisu, změna ceníku historii nepřepíše.
- Při výpočtu ceny se cache tokeny účtují cenou `cache_read_price`, jen když ji model v ceníku má.
- `record_usage` nezapisuje volání s nulovými tokeny.
- Ceník (`AiModelPrice`) plní jen `api/seed.py`. API pro jeho úpravu neexistuje.

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | `router` (`/me`) a `admin_router` (`/admin`, jen superadmin). |
| `controllers.py` | `get_ai_usage_summary`: agregace, náhrada ID v `endpoint`, součty. |
| `schemas.py` | `AiUsageSummary`, `AiUsageTotals`, `AiUsageItem`. |
| `../../models.py` | `AiUsage`, `AiModelPrice`. |
| `../../../agents/base/usage.py` | `UsageCallback`, `record_usage`, `usage_context`: zápis řádků. |
| `../../../agents/base/pricing.py` | `compute_cost`, `CURRENCY`. |
| `../../dependencies.py` | `ai_budget`, `optional_ai_budget`: nastaví `usage_context` a hlídají limity. |

## Pozor na

- Nahradí se každé `/` následované číslicemi (`/\d+`), i když segment pokračuje dál: `/123abc` se změní na `/{id}abc`. Segment, který číslem nezačíná (`abc123`), zůstane beze změny.
- Volání mimo request (scheduler, background bez zděděného `usage_context`) má `user_id` i `endpoint` `NULL`. V `/me` se nikomu nezobrazí.
