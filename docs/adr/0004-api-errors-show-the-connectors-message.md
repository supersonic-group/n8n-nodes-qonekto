# API errors show the connector's `message`; the node does not take over HTTP errors

n8n builds a failed request's error itself, before any declarative routing step of the node runs. It
keeps a generic title per status code ("Your request is invalid or could not be processed by the
service") and takes the description from the answer's `message` (or `error.message`) only; checked in the
n8n source of 2.50 and 3.5.5. Offer API refusals that the connector passed through carried `errorCode`
and `detail` but no `message`, so the node showed "Request failed with status code 409" and nothing
else. The connector now adds `message` ("errorCode: detail") to those refusals (mvp-connector ADR 0521);
its own errors already carry one. A live run on n8n 3.5.5 showed the reason in the description for a
409 and a 404.

**Considered options:** let every declarative request pass 4xx/5xx through (`ignoreHttpStatusErrors`
with the full response) and throw the node's own error from the answer (rejected: it touches every
operation and the Return All, idempotency and empty-204 paths, and helps only n8n, while the connector
change also reaches Make and other clients).

**Consequences:** the error title stays n8n's generic text for the status code; the reason is in the
description. An error body without `message` shows the generic text again, so a new connector error
shape needs that field. A body that is not valid JSON loses the reason too (see the local-dev note in
CLAUDE.md).
