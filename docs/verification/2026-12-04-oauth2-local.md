# OAuth2 run against a local connector — 2026-12-04

The Qonekto OAuth2 API credential was connected to a locally served connector and used for a read,
a write and a forced refresh, including two refreshes racing for the same credential. It closes two
gaps of the [review run](2026-09-23-oauth2-review.md): a connect against an approved client without
the superadmin bypass, and refresh on a current n8n. Like the other runs, this is a snapshot, not a
test suite: nothing re-runs it.

## What it was run against

| | |
| --- | --- |
| Node | `n8n-nodes-qonekto` `main` at `38cf835` (Release 2.3.1) |
| Connector | `mvp-connector` branch `fix/oauth-register-limit-new-clients` at `d857679d`: `dev` at `90c24757` (refresh-token reuse window) plus the change that counts only new clients against the registration rate limit. Served by `php artisan serve` on `127.0.0.1:8001` with `APP_URL=http://127.0.0.1:8001`, developer database, Passport keys generated for this run |
| Tenant | `demo` |
| Date | 2026-12-04, 09:24–09:48 UTC |
| Runner | n8n 2.40.5 (n8n-core 2.40.3) from `@n8n/node-cli` 0.49.1 (`n8n-node dev`), at `http://localhost:5678`. Connect and consent by hand in the editor; the rest through the n8n public API and webhooks |
| Credential | Base URL by expression `http://127.0.0.1:8001/api/`, tenant `demo` |
| Client | `01a2405f-803d-7712-9521-2e357157d950`, name "n8n", redirect host `localhost:5678`, registered by n8n on the first connect |

## Results

| Step | Result | Evidence |
| --- | --- | --- |
| Connect, pending client | ok | Discovery and registration succeeded; authorize showed "n8n ist noch nicht freigegeben" with the redirect `http://localhost:5678/rest/oauth2-credential/callback` and the superadmin's "Trotzdem fortfahren". Not taken |
| Connect, approved client | ok | Client approved at `/admin/oauth-clients`, then connect and consent without the pending notice. Grant 14 created 09:28:00 UTC |
| Who Am I, OAuth2 | ok | Tenant `demo`, token "n8n", type `oauth`, abilities `api-read api-full`, the client above |
| Trigger activate (webhook create), OAuth2 | ok | n8n "Added webhook" 09:37:01 UTC; connector webhook row 10 and activity log entry with causer access grant 14 |
| Forced refresh, two runs at once | ok, one refresh | Access token revoked in the connector database, then two Who Am I runs started at 09:47:11 UTC. Connector log: two 401s, **one** `POST /oauth/token`, two 200s with the new token (expiry 10:47:11 UTC). n8n's per-credential refresh lock made the second run reuse the rotated token; the connector's reuse window was not needed. Afterwards exactly two access and two refresh tokens existed for the client: the old pair revoked, the new pair valid |
| Trigger deactivate (webhook delete), refreshed token | ok | n8n "Deactivating webhook" 09:47:34 UTC; webhook row 10 gone, activity log entry with causer access grant 14 |

## Observations

- n8n resolves `localhost` to `::1`. With the connector listening on `127.0.0.1` only, the first connect
  failed with "Failed to discover OAuth2 authorization server metadata … connect ECONNREFUSED ::1:8001".
  Serving the connector on `127.0.0.1` and using that host in `APP_URL` and the Base URL fixed it.
- n8n accepts plain-HTTP OAuth URLs (`validateOAuthUrl` allows `http:` and `https:`).
- A connector without Passport keys answers authorize with "Invalid key supplied", after n8n's
  discovery and registration have succeeded.
- `php artisan serve` handles one request at a time, so even two refreshes would have been serialized
  by the server. Only one arrived, so this did not affect the result; the connector's reuse window under
  truly parallel refreshes is covered only by its own tests.
- From the n8n 2.40 source: the refresh lock falls back to an uncoordinated refresh when it cannot be
  acquired within 10 s, and n8n calls no revocation endpoint when a credential is deleted. Neither was
  exercised.
- Not exercised: a non-superadmin seeing the pending page (the connector covers it with a feature test),
  event delivery to the trigger, and n8n cloud.
