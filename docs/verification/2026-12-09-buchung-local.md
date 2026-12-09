# Booking operations against a local connector — 2026-12-09

The three Booking operations were run through n8n against a locally served connector with seeded
data. Like the other runs, this is a snapshot, not a test suite: nothing re-runs it.

## What it was run against

| | |
| --- | --- |
| Node | `n8n-nodes-qonekto` `feature/buchung`, cut from `main` at `dff3102` (version 20260925) |
| Connector | `mvp-connector` `dev` with `feature/buchungen-api` merged, `php artisan serve` on `127.0.0.1:8001`, tenant `n8n-buchungen`, api-read token |
| Runner | n8n 2.40.5 CLI (`n8n execute`) on the `n8n-node dev` data folder, one workflow with a node per case, API token credential |
| Seed | contract 900001: 30 bookings; contract 900002: 5; 2 without contract; 37 in all |

## Results

| Case | Result |
| --- | --- |
| List Bookings, Return All | 37 items, `70000000001_1` … `90000000002_V`, no duplicates (two pages walked) |
| List Bookings, page 2, per page 25 | one item, 12 records, `current_page` 2, first `70000000026_1` |
| List Bookings of Contract 900001, Return All | 30 items, first `70000000001_1`, last `12345678901_S` |
| List Bookings of Contract 900002 | total 5 |
| List Bookings, `vertrag_id` 900002 | total 5 |
| `faelligkeit_from` 2026-11-10, `faelligkeit_to` 2026-11-20 | 11 records, `70000000010_1` … `70000000020_1` |
| `auszahldatum_from` = `auszahldatum_to` 2026-12-10 | 5 records |
| Get Booking `12345678901_S` | every field as seeded, including `buchungsart` "SR-Einbehalt" and `auszahldatum` null |
| Get Booking `00000000000_X` | error item, the API's 404 |
| `faelligkeit_to` before `faelligkeit_from` | error item, the API's 422 |

Not run: the `DD.MM.YYYY` date form (the node always sends `YYYY-MM-DD`), a Vermittler-restricted
token, and OAuth2 authentication.
