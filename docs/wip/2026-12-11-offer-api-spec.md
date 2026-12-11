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
two document uploads, which are custom multipart operations named `Upload Document`, built the way the
customer `Upload File` is. The Return All walk learns the offer list envelope.

## Behavior

### Offer (`Angebot`)

| Operation | HTTP | Fields |
|---|---|---|
| List offers | GET `angebot` | Filters collection: `mode` (draft, read_only, simple_order, qualified_order), `status` (pending, active, accepted_unsigned, accepted_signed, expired), `showArchived`. Pagination collection: Page, Per Page as a dropdown (10, 20, 50). Return All. |
| List offers by customer | GET `kunde/{kunde}/angebot` | Customer resource locator (the shared Kunde one), plus the same filters, pagination and Return All. |
| Get offer | GET `angebot/{offerId}` | `offerId` |
| Create offer | POST `angebot` | Required: `customerId` (shared Kunde locator), `productLine` (shared Sparte locator), `mode` (draft, read_only, simple_order). Optional Fields: `title`, `offerLabel`, `description`, `validUntil` (date-only), `externalId`. |
| Update offer | PATCH `angebot/{offerId}` | `offerId`. Optional Fields: `productLine`, `title`, `description`, `offerLabel`, `mode` (draft, read_only, simple_order), `status`, `validUntil`, `notifyCustomer`. |
| Delete offer | DELETE `angebot/{offerId}` | `offerId` |
| Publish offer | PATCH `angebot/{offerId}/publish` | `offerId`, `mode` (read_only, simple_order), required. |
| Archive offer | PATCH `angebot/{offerId}/archive` | `offerId` |
| Upload document | POST `angebot/{offerId}/dokument`, multipart | `offerId`, binary input field name, `type` (quote, terms, supplement, other), required. Optional Fields: `fileName`, `notifyCustomer`. |
| Delete document | DELETE `angebot/{offerId}/dokument/{documentId}` | `offerId`, `documentId` |

### Offer Variant (`AngebotVariante`)

| Operation | HTTP | Fields |
|---|---|---|
| List variants | GET `angebot/{offerId}/variante` | `offerId`. Pagination: Page, Per Page (10, 20, 50). Return All only if the live response uses the offer list envelope. |
| Create variant | POST `angebot/{offerId}/variante` | `offerId`. Required: `insuranceCompanyId` (Gesellschaft list), `premiumAmount` (number), `premiumInterval` (monthly, quarterly, semiannual, annual, single). Optional Fields: `name`, `variantDescription`, `externalTariffId`, `isRecommended`, `priority` (0–255), `validUntil` (date-only), `externalId`. |
| Update variant | PATCH `angebot/{offerId}/variante/{variantId}` | `offerId`, `variantId`. Optional Fields: the create fields, all optional, plus `notifyCustomer`. |
| Delete variant | DELETE `angebot/{offerId}/variante/{variantId}` | `offerId`, `variantId` |
| Publish variant | PATCH `angebot/{offerId}/variante/{variantId}/publish` | `offerId`, `variantId`; no body. |
| Assign contract | PATCH `angebot/{offerId}/variante/{variantId}/contract` | `offerId`, `variantId`, `contractId` (Ameise contract number), required. |
| Upload document | POST `angebot/{offerId}/variante/{variantId}/dokument`, multipart | as on Offer, plus `variantId`. |
| Delete document | DELETE `angebot/{offerId}/variante/{variantId}/dokument/{documentId}` | `offerId`, `variantId`, `documentId` |

### Responses

Responses come back as the connector returns them: upstream bodies, unchanged, in camelCase. A list without
Return All returns one item holding the page and its `total`/`page`/`perPage`, as the Tasks list does today. With
Return All on, one item per offer. Variant documents carry a signed `downloadUrl`; the node offers no download
operation, as it offers none for archive entries.

## Implementation decisions

- Resource values and field `name`s keep the API spelling (`Angebot`, `customerId`, `productLine`, …); labels
  and descriptions are English (CONVENTIONS rule 15).
- `premiumCurrency` is not offered: the connector accepts only `EUR`.
- `qualified_order` is not offered in any write mode; it stays in the list filter, where upstream may still
  return offers in that mode.
- Update operations send only the fields the user sets. No field can be cleared with null.
- Both uploads are added to the custom write operations that receive the Idempotency-Key field and the
  replay marker. Every declarative write gets both automatically (CONVENTIONS rule 12).
- The uploads reject a file over 10 MB before any request, as `Upload File` does. The PDF-only rule is left to
  the connector's 422.
- Return All on the offer lists walks pages by `total`. A page without a numeric `total` stops the item with an
  error that names the Vermittler restriction (ADR 0002).
- Return All on the offer lists requests 50 per page when the user set no Per Page. The connector rejects every
  value except 10, 20 and 50, and the walk's general default (100) would get a 422. A Per Page the user set wins.
- The translations under `de` get the new resources, operations and fields in the existing key shape, matching
  the coverage the other resources have.
- The README lists the two new resources and the `ameise.offer-api` prerequisite: an old Ameise connection must
  reconnect, or the calls fail with 412 `AMEISE_SCOPE_MISSING`.

## Testing decisions

Seams, agreed:

1. **The request handed to `httpRequestWithAuthentication`**, in the existing `node:test` style against the
   compiled node: one create and one update per resource (method, URL, body, Idempotency-Key header), the
   publish of an offer (mode in the body), and both multipart uploads (parts `file`, `type`, `fileName`,
   `notifyCustomer`; the 10 MB refusal sends nothing).
2. **The Return All walk** with the offer envelope: three pages walked to the end by `total`, `perPage=50` sent
   when the user set none, and the error when a page carries `total: null`.

Live check: every operation once against the local connector on mvp-connector `dev`, with an API token, on a
test customer, with `notifyCustomer` off. The mvp-connector session helps with the tenant, the
`ameise.offer-api` scope and the test data. The result goes into a new record under `docs/verification/`,
following the repo's rule on what such a record may name.

## Out of scope

- A download operation for offer documents.
- Clearing fields with null on update.
- `qualified_order` as a write mode.
- The customer-side Offer API operations and the internal client operations (out of scope upstream too).
- Trigger events for offers: upstream sends no offer webhooks (mvp-connector ADR 0512).
- The `kommunikation.{art}_private` / `_business` description change: its own small change outside this branch.
- A `_clear` field on customer update and upsert.

## Open questions

- The variant list's response envelope is unverified. Return All on it depends on the live check.
- Whether the connector forwards a page size the walk sends under another spelling (`per_page`, `pageSize`) is
  unverified for the offer lists. The list validates and forwards only its own keys, read from the source, not
  from a probe.

## ADR links

- ADR 0002 — Offer Return All stops with an error when the list carries no total.
- mvp-connector ADRs 0512–0517 — the upstream design of the offer endpoints.
