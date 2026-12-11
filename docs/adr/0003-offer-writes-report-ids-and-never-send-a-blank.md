# Offer writes report the IDs they acted on, and never send a blank field

The connector answers most offer and variant writes (update, delete, publish, archive, assign contract,
document delete) with 204 and no body. Those operations return one item with `success: true` and the IDs
from the request path, so the next node has something to work with. Every offer write also drops an
Optional Field that was added but left blank before the request: an empty date goes out as `null` and
Laravel turns `''` into `null`, and the connector forwards a PATCH's `null` upstream, where it clears
the value. The node therefore cannot clear an offer field. That was a deliberate scope cut, and a
`false` still counts as a value.

**Considered options:** pass the empty 204 through (rejected: the item carries nothing, and a workflow
cannot tell which offer it acted on); offer a Clear Fields list that sends `null` (rejected for now:
nobody asked for it, and an accidental blank would silently erase data upstream).

**Consequences:** changing the 204 output later changes what saved workflows read. A user who needs to
clear a field has to use the HTTP Request node.
