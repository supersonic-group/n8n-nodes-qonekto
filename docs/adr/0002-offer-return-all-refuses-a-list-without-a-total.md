# Offer Return All stops with an error when the list carries no total

The offer lists answer in the upstream Offer API shape (`{items, total, page, perPage}`). For a token with a
Vermittler restriction the connector filters each upstream page and sends `total: null`, and a page can come
back empty while a later page still holds offers in the token's scope (mvp-connector ADR 0513). So Return All on
an offer list walks the pages by `total`, and when a page carries no `total` it fails the item with an error
that names the restriction, instead of returning what it collected.

**Considered options:** stop at the first page shorter than `perPage`, as a plain paginator would (rejected: for a
restricted token it returns a list that silently misses offers, the failure a Return All user cannot see); no
Return All on offer lists (rejected: unrestricted tokens, the common case, page reliably by `total`).

**Consequences:** the Tasks list behaves differently today. For a restricted token the connector nulls its
`numberOfPages`, so Return All falls back to the first page without an error. Aligning Tasks with this rule is
a follow-up, not part of the offer work.
