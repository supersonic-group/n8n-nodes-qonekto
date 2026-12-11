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
- Slice 1: done at d23971d
- Checkpoint 1: BASE 0ee1649, reviewed HEAD d23971d (next interval BASE d23971d)
- Checkpoint 1 findings: fixed 6 (broker wording, cap in hint, readPage doc, CONVENTIONS rule 11, preSend+walk test, Return All cost in hint), rejected 2 (preSend order: n8n-core 2.50.7 RoutingNode.makeRequest runs preSend before pagination, live check to confirm on 3.x; wrong advice on the customer list: that list always carries a numeric total), deferred 1 (README offer block, Slice 5). Fix commit f1b26ca.
- Slice 2: done at a1cab6a
- Slice 3: done at 0116ec4
- Slice 4: done at a580d01
- Checkpoint 2: BASE f1b26ca, reviewed HEAD a580d01 (next interval BASE a580d01)
- Checkpoint 2 findings: fixed 5 (premium amount default, raised by both axes; update Mode/Status sent-as-shown note; 255 limit only on create; priority integer; Publish preSend), rejected 2 (raw IDs in URLs: every operation of the node interpolates them the same way; upload code shared with Upload File: extracting it touches the tested Upload File path for no behavior change), deferred 2 (blank values cannot clear a field: README in Slice 5; empty Update: recorded by the live check). Fix commit 52bd16f.
- Slice 6: done at 6e39acf (variant Return All added at 2898ae8 after the live envelope matched)
- Slice 5: done at 0ec804b (README; no translation entries: the de files cover only the authentication field, no resource)
- Final review: BASE 247fa4a, reviewed HEAD 0ec804b
- Final review findings: fixed 7 (customer-list cap is tenant-wide: hint, error advice, README, spec; README names List Offers as the one that errors; ledger committed with the translation finding in the spec; record answers the 204 open question; offer page without page number falls back to the requested page, with a test; page-size comment), rejected 4 (own-keys vs in: no effect on parsed JSON; variant error wording: the variant list never carries a null total; raw IDs in URLs: as at checkpoint 2; multi-page variant walk: disclosed as not run in the record), deferred 1 (pre-existing: an unreadable later page ends Return All silently for every envelope; changing it touches Tasks and Claims, follow-up).
