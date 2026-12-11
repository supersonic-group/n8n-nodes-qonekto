# Offer API in the Qonekto node — spec

## Problem

mvp-connector now proxies the Ameise Offer API ("Angebote") one-to-one through the Tenant API (mvp-connector
ADRs 0512–0517). The endpoints are on mvp-connector `dev` only, not yet on review or production. The n8n node
cannot reach any of them: no resource, no operation, no upload for offer documents.

## Solution

Two new resources in the Qonekto node:

- `Angebot`, label "Offer": the offer-level operations.
- `AngebotVariante`, label "Offer Variant": the variant-level operations.

Each resource carries its own document upload and delete. All operations use declarative routing, except the
two document uploads, which are custom multipart operations built the way the customer `Upload File` is. The
Return All walk learns the offer list envelope.

## Behavior

Operation values are persisted in saved workflows. They follow the newest precedent (Claims, Customer Notes):
English Title Case, equal to the label. The older German values (`List Buchungen`) are not copied. Every value
is unique across the node, so the Idempotency-Key field, which shows by operation value alone, never appears on
a read.

### Offer (`Angebot`)

| Value | HTTP | Fields |
|---|---|---|
| `List Offers` | GET `angebot` | Filters collection: `mode` (draft, read_only, simple_order, qualified_order), `status` (pending, active, accepted_unsigned, accepted_signed, expired), `showArchived`. Pagination collection: Page, Per Page as a dropdown (10, 20, 50). Return All. |
| `List Offers By Customer` | GET `kunde/{kunde}/angebot` | `kunde_ameise_id` (the shared Kunde locator, in the URL), plus the same filters, pagination and Return All. A hint says that the connector reads at most 250 offers of the whole tenant and answers 400 `OFFER_LIST_CAP_EXCEEDED` past that, and that one page costs up to five upstream reads. |
| `Get Offer` | GET `angebot/{offerId}` | `offerId` |
| `Create Offer` | POST `angebot` | Required: `customerId` (the shared Kunde locator, renamed and routed to the body), `productLine` (the shared Sparte locator, renamed and routed to the body), `mode` (draft, read_only, simple_order; the description says that read_only and simple_order publish at once). Optional Fields: `title`, `offerLabel`, `description`, `validUntil` (date-only), `externalId`. |
| `Update Offer` | PATCH `angebot/{offerId}` | `offerId`. Optional Fields: `productLine`, `title`, `description`, `offerLabel`, `mode` (draft, read_only, simple_order), `status` (the five statuses above), `validUntil`, `notifyCustomer`. |
| `Delete Offer` | DELETE `angebot/{offerId}` | `offerId` |
| `Publish Offer` | PATCH `angebot/{offerId}/publish` | `offerId`, `mode` (read_only, simple_order), required. |
| `Archive Offer` | PATCH `angebot/{offerId}/archive` | `offerId` |
| `Upload Offer Document` | POST `angebot/{offerId}/dokument`, multipart | `offerId`, binary input field name, `type` (quote, terms, supplement, other), required. Optional Fields: `fileName`, `notifyCustomer`. |
| `Delete Offer Document` | DELETE `angebot/{offerId}/dokument/{documentId}` | `offerId`, `documentId` |

### Offer Variant (`AngebotVariante`)

| Value | HTTP | Fields |
|---|---|---|
| `List Offer Variants` | GET `angebot/{offerId}/variante` | `offerId`. Pagination: Page, Per Page (10, 20, 50). Return All only if the live response uses the offer list envelope. |
| `Create Offer Variant` | POST `angebot/{offerId}/variante` | `offerId`. Required: `insuranceCompanyId` (Gesellschaft locator, in a local Shared of the resource because create and update both use it), `premiumAmount` (number), `premiumInterval` (monthly, quarterly, semiannual, annual, single). Optional Fields: `name`, `variantDescription`, `externalTariffId`, `isRecommended`, `priority` (0–255), `validUntil` (date-only), `externalId`. |
| `Update Offer Variant` | PATCH `angebot/{offerId}/variante/{variantId}` | `offerId`, `variantId`. Optional Fields: the create fields, all optional, plus `notifyCustomer`. |
| `Delete Offer Variant` | DELETE `angebot/{offerId}/variante/{variantId}` | `offerId`, `variantId` |
| `Publish Offer Variant` | PATCH `angebot/{offerId}/variante/{variantId}/publish` | `offerId`, `variantId`; no body. |
| `Assign Offer Contract` | PATCH `angebot/{offerId}/variante/{variantId}/contract` | `offerId`, `variantId`, `contractId` (Ameise contract number), required. |
| `Upload Offer Variant Document` | POST `angebot/{offerId}/variante/{variantId}/dokument`, multipart | as on Offer, plus `variantId`. |
| `Delete Offer Variant Document` | DELETE `angebot/{offerId}/variante/{variantId}/dokument/{documentId}` | `offerId`, `variantId`, `documentId` |

### Responses

- Bodies come back as the connector returns them: upstream bodies, unchanged, in camelCase.
- A list without Return All returns one item holding the page and its `total`/`page`/`perPage`, as the Tasks
  list does today. With Return All on, one item per record.
- The operations that the connector answers with 204 and no body (update, delete, publish, archive, assign
  contract, document delete, on both resources) return one item with `success: true` and the IDs from the
  path, so a workflow can go on from it.
- Variant documents carry a signed `downloadUrl`. The node offers no download operation, as it offers none for
  archive entries.

## Implementation decisions

- Resource values and field `name`s keep the API spelling (`Angebot`, `customerId`, `productLine`, …); labels
  and descriptions are English (CONVENTIONS rule 15).
- `customerId`, `productLine`, `insuranceCompanyId` and `contractId` go out as strings. The connector
  validates each as a string, and the customer search returns the Ameise id as a number.
- A blank value in an Optional Fields collection is dropped before the request, on create and update. An empty
  date-only value would otherwise go out as `null`, and an empty string becomes `null` in Laravel; both would
  clear the field upstream, which this spec leaves out.
- The two rules above live in one preSend per write operation.
- `premiumCurrency` is not offered: the connector accepts only `EUR`.
- `qualified_order` is not offered in any write mode; it stays in the list filter, where upstream may still
  return offers in that mode.
- Both uploads are added to the custom write operations that receive the Idempotency-Key field and the
  replay marker. Every declarative write gets both automatically (CONVENTIONS rule 12).
- Uploads: the multipart file name is `fileName`, else the binary's own name; with neither, the node stops the
  item with an error before any request. An unset `fileName` part is left out. `notifyCustomer` goes out as
  `true` or `false`. A file over 10 MB is refused before any request, as `Upload File` does. The PDF-only rule
  is left to the connector's 422.
- Return All recognizes the offer envelope as an `items` array with own keys `total` and `perPage`, checked
  after the two existing envelopes. The last page is `ceil(total / perPage)`. Only `total === null` stops the
  item, with an error that names the Vermittler restriction (ADR 0002). Any other unknown shape keeps today's
  single-page fallback, so the Claims and Tasks behavior does not change.
- The walk drops a record whose `id` it already returned, because upstream `total` can change between two
  pages (mvp-connector ADR 0513).
- The offer Return All toggles (both offer lists, and the variant list if it gets one) send `perPage` 50 when
  on. A Per Page that the user set overrides it, and the walk then adds none of its defaults. The connector
  rejects every page size except 10, 20 and 50, and the walk's general default is 100.
- The translations under `de` get the new resources, operations and fields in the existing key shape, matching
  the coverage the other resources have. (Build finding: the `de` files translate only the authentication
  field and no resource, so the matching coverage is no entry.)
- The README lists the two new resources and the `ameise.offer-api` prerequisite: an old Ameise connection must
  reconnect, or the calls fail with 412 `AMEISE_SCOPE_MISSING`.

## Testing decisions

The repo has no `n8n-core`, so no test executes declarative routing. Seams, agreed:

1. **The write preSend**, called directly as the existing preSend tests do: a numeric customer locator value
   goes out as a string, a blank optional value is dropped, a set value is kept. For both resources.
2. **The upload custom operations**, through `httpRequestWithAuthentication`: URL, method, multipart parts
   (`file` with its file name, `type`, `fileName`, `notifyCustomer`), the Idempotency-Key header; a file over
   10 MB and a nameless binary send nothing.
3. **The Return All walk**, called directly with a faked routing request: three offer pages walked to the end by
   `total`, a repeated id returned once, the error on `total: null`, and a `{items}` body without `total`
   still falling back to a single page.

The rest is proven by the live check, not by description-shape tests: method, URL and body of each declarative
operation, the `perPage` 50 default, and the 204 output.

Live check, against the local connector on mvp-connector `dev`, with an API token; the mvp-connector session
helps with the tenant, the `ameise.offer-api` scope and the test data:

- every operation once, on a test customer, with `notifyCustomer` off;
- at least 11 offers on that customer, so Return All with Per Page 10 and with no Per Page spans pages, on the
  global and the customer list;
- one Return All with a Vermittler-restricted token, to see the `total: null` error;
- one Update Offer with no optional field, to record what an empty PATCH does.

The result goes into a new record under `docs/verification/`, following the repo's rule on what such a record
may name.

## Out of scope

- A download operation for offer documents.
- Clearing fields with null on update.
- `qualified_order` as a write mode.
- The customer-side Offer API operations and the internal client operations (out of scope upstream too).
- Trigger events for offers: upstream sends no offer webhooks (mvp-connector ADR 0512).
- The `kommunikation.{art}_private` / `_business` description change: its own small change outside this branch.
- A `_clear` field on customer update and upsert.
- The Tasks list for a restricted token, which Return All silently ends after page 1 (follow-up, see ADR 0002).

## Open questions

- The variant list's response envelope is unverified. Return All on it depends on the live check.
- What n8n shows for a 204 without a postReceive is unread; the postReceive above makes it irrelevant, but the
  live check records the result.

## ADR links

- ADR 0002 — Offer Return All stops with an error when the list carries no total.
- mvp-connector ADRs 0512–0517 — the upstream design of the offer endpoints.
