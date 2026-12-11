# Offer and Offer Variant operations against a local connector — 2026-12-11

All 18 operations of the two new resources were run through n8n against a locally served connector
that proxies the Offer API of the Ameise integration system. Like the other runs, this is a snapshot,
not a test suite: nothing re-runs it.

## What it was run against

| | |
| --- | --- |
| Node | `n8n-nodes-qonekto` `feature/offer-api` at `2898ae8`, node version 20260925, loaded by `npm run dev` |
| n8n | Docker image `docker.n8n.io/n8nio/n8n:3.5.5`, arm64, OrbStack |
| Connector | `mvp-connector` with the Offer API endpoints (not yet on review), served locally with `php artisan serve`, its Offer API and uploads hosts pointed at the integration system; a developer tenant whose Ameise connection holds `ameise.offer-api` |
| Data | one test customer of the integration system with no deliverable contact data, and one of its contracts; 6 older offers of that customer, all expired |
| Tokens | one `api-full` token, and one `api-full` token restricted to that customer's Vermittler |
| Runner | one workflow per case (Manual Trigger, a Code node for the PDF where needed, Qonekto), imported and run with `n8n execute` inside the container |

Every write used `notifyCustomer` off. Publishing used `read_only`.

## Gates

| Gate | Result |
| --- | --- |
| `npm run build` | ok |
| `npm run lint` | 0 errors, the same 11 warnings as on `main` |
| `npm test` | 78 tests, 78 pass |

## Results

| Operation | Case | Result |
| --- | --- | --- |
| Create Offer | customer as a numeric locator value (the search's shape), Sparte from the list, `draft`, title, label, valid until, external ID, a blank description | ok; read back with the title, label, external ID and `validUntil` as picked, description null |
| Create Offer | five more drafts with an ID-mode customer | ok, five IDs |
| Get Offer | the first offer | ok, with `variants` |
| Update Offer | new title, blank label, `notifyCustomer` false | `success: true` and the offer ID; title changed, label kept (the blank was not sent) |
| Update Offer | no optional field | `success: true`; nothing changed |
| Create Offer Variant | insurer `- Allgemein -`, premium, interval, and each optional field alone (name, priority, recommended, valid until) | ok each time |
| Create Offer Variant | a life insurer on a liability offer | 422 from the Offer API, `o.company_not_available_for_offer` — upstream data, the request was right |
| List Offer Variants | Per Page 10 | the Offer API list shape (`items`, `total`, `page`, `perPage`) |
| List Offer Variants | Return All, with and without Per Page | 5 of 5 variants (one page) |
| Update Offer Variant | premium, name, blank description, `notifyCustomer` false | `success: true` with both IDs; premium and name changed, description not sent |
| Delete Offer Variant | | `success: true` with both IDs; the variant is gone from the list |
| Upload Offer Document | one-page PDF, type `terms`, a File Name | ok, document ID; stored under the File Name without its extension |
| Upload Offer Variant Document | the same PDF, type `quote`, no File Name | ok, document ID; stored under the binary's name without its extension |
| Get Offer | after both uploads | both documents listed under the variant, each with a `downloadUrl`; the offer-level document is listed there too |
| Delete Offer Document, Delete Offer Variant Document | | `success: true` with the IDs; no document left on the offer |
| Publish Offer Variant | while the offer was a draft | 409 from the Offer API, `o.variant_not_ready_to_publish` |
| Publish Offer | `read_only` | `success: true`; the offer is `read_only` / `active` |
| Publish Offer Variant | a variant that existed before the offer publish | 409, `o.offer_variant_already_published`: the offer publish publishes its variants |
| Publish Offer Variant | a variant created after the offer publish | `success: true` |
| Assign Offer Contract | a contract of the same customer, variant not accepted | 409, `o.variant_not_accepted`, the expected refusal; a customer accepts only in the customer portal, which this run had no login for |
| Archive Offer | | `success: true`; `archivedAt` set |
| Delete Offer | | `success: true`; Get Offer then answers 404 |
| Create Offer | twice with the same Idempotency Key | the same offer ID both times, the second marked `_idempotency_replayed` |
| List Offers By Customer | Per Page 10 | `total` 11, 10 items |
| List Offers By Customer | Return All, Per Page 10 and no Per Page | 11 items, 11 distinct IDs, both ways |
| List Offers | Return All, Per Page 10 and no Per Page | 11 items, 11 distinct IDs, both ways (the tenant's whole list) |
| List Offers, restricted token | Per Page 10 | `total` and `filteredOutCount` null, 10 items |
| List Offers, restricted token | Return All | the node's error: "Return All cannot list every offer: the API token is restricted to some brokers (Vermittler), and the list then carries no total" (ADR 0002) |
| List Offers | filter status `expired`, Return All | 6 items, all expired |
| List Offers | filter Show Archived, Return All | 12 items, the archived one included |
| List Offers By Customer | filter mode `read_only`, Return All | 1 item, the published offer |

Return All without a Per Page proves the page-size default: the connector answers every page size but
10, 20 and 50 with a 422, and the walk's general default is 100.

## Observations

- **API error text.** For a 4xx the node shows n8n's generic message ("Your request is invalid…",
  "Request failed with status code 422") without the Offer API's `errorCode` and `detail`, which the
  connector passes through in the body. All declarative operations of the node behave this way; it is
  not specific to offers. The codes above came from the connector's log.
- **Not run:** a Return All over several variant pages (it needs 11 variants on one offer; the
  page reader is the one the offer lists proved); Assign Offer Contract to an accepted variant; OAuth2;
  n8n 2.x; the `npm pack` tarball.
- **204 without the node's own output:** not observable; every operation the API answers with 204
  carries the postReceive that returns `success` and the IDs, so n8n's bare handling of an empty body
  never ran.
- **Customer list cap:** the connector counts the tenant's offers, not the customer's, toward the
  250-offer cap. This tenant held 12, so the cap was never reached.
- The test offers, the published one included, stay on the test customer in the integration system.
