# Offer API in the Qonekto node — plan

Spec: `docs/wip/2026-12-11-offer-api-spec.md`. ADR 0002.

Gates (CI): `npm run lint` (0 errors; baseline has 11 pre-existing warnings), `npm run build`, `npm test`
(after the build; baseline 32/32).

Baseline at the branch point `b382528`: lint 0 errors / 11 warnings, build green, 32/32 tests.

Mechanism note, read from n8n-core's routing node: every preSend runs once on the merged request before the
pagination function, so the offer Return All toggle sets `perPage` 50 in a preSend, only when Return All is on
and no Per Page was set. This makes the default testable at the preSend seam instead of only live.

## Slices

**1. Offer reads.** Blocked by: nothing.
The Offer resource exists with List Offers, List Offers By Customer and Get Offer. Filters and the 10/20/50 Per
Page dropdown reach the query. Return All walks the offer envelope by `total`, drops a repeated id, stops with
the ADR 0002 error on `total: null`, and requests 50 per page when the user set none. The Tasks and Claims
envelopes and the unknown-shape fallback behave as before.

**Checkpoint 1**

**2. Offer writes.** Blocked by: 1.
Create, Update, Delete, Publish and Archive Offer. One write preSend sends the ID fields as strings and drops
blank optional values. The 204 operations return `success: true` with the path IDs. Writes get the
Idempotency-Key field and the replay marker through the existing derivation.

**3. Offer Variant resource.** Blocked by: 2.
List, Create, Update, Delete and Publish Offer Variant, and Assign Offer Contract, reusing the write preSend and
the 204 output. The insurer locator lives in the resource's own Shared.

**4. Offer documents.** Blocked by: 2, 3.
Upload Offer Document and Upload Offer Variant Document as custom multipart operations, with the file-name
rule, the 10 MB refusal and the Idempotency-Key; Delete Offer Document and Delete Offer Variant Document as
declarative deletes.

**Checkpoint 2**

**5. Docs and translations.** Blocked by: 4.
README lists both resources and the `ameise.offer-api` reconnect; the `de` translations carry the new
resources, operations and fields in the existing key shape.

**6. Live check.** Blocked by: 4.
Every operation once against the local connector on mvp-connector `dev`, per the spec's live-check list,
recorded under `docs/verification/`. The variant list's envelope decides Return All on it.

**Final review**

## Ledger
