# n8n-nodes-qonekto

Community n8n node for the Qonekto Tenant API.

## Where the API contract lives

There is no OpenAPI spec in this repo. The authoritative contract is the API source at
`~/Sites/Icehouse/Custom/mvp-connector`:

- `routes/api/tenant/billable.php` — routes, HTTP verbs and the token-scope gates
- `app/Http/Controllers/Tenant/Api/*Ctrl.php` — request validation and the documented
  response shapes (Scribe `#[Endpoint]` / `#[DocResponse]` attributes)
- `app/Http/Resources/Tenant/*Resource.php` — the shape the endpoint actually returns
- `docs/adr/` — why an endpoint is the way it is

Read those before adding or changing an operation. A vendored spec snapshot used to live in
`src/`; it drifted out of date and was removed in favour of reading the source directly
(see git history for the generator that consumed it).

Route model binding resolves by `ameise_id`, not the primary key, so path parameters take Ameise
IDs. The rule lives in `app/Models/Tenant/Importable.php`. Mind the path: `app/Models/Tenant.php`
also defines `getRouteKeyName()` and returns `'slug'`, so grepping the symbol alone lands on both
and the wrong one looks plausible.

## What is known to work

`docs/verification/` holds the live coverage runs: which operations were executed against a real
API, at which commit of this repo and of `mvp-connector`, and which were blocked or skipped.
Check the newest one before assuming an operation has ever succeeded — several fail upstream
regardless of what the node sends. The repo is public: record what ran and what happened, never hosts,
ports, local record or client IDs, or `mvp-connector` commit SHAs and branch names.

## Authentication

Both nodes pick `qonektoApi` or `qonektoOAuth2Api` through their `authentication` parameter. The
declarative routing matches it against each credential's `displayOptions`; the shared request helper
evaluates the same parameter itself. Keep both in step when adding a credential or a value.

The OAuth2 credential relies on n8n's dynamic client registration (ADR 0001); n8n ≥ 2.35.0 is needed
for refresh. Testing it against review (`https://review.qonekto.de`, OAuth is not on production yet):
set Base URL by expression, with the trailing slash. A superadmin passes a pending client's
"noch nicht freigegeben" gate, so connecting as one does not prove approval works.

## Translations

The files under `*/translations/de/` are in the key shape n8n's editor reads — nested
`nodeView.<param>.displayName` and `nodeView.<param>.options.<value>.displayName`, never dotted keys
or `.name` — but n8n (checked 2.37.10 through 2.41.0) renders none of them: it registers a community
node's translation under the short node name and looks it up under the full type, and reads credential
translations only from `n8n-nodes-base`. Still true on n8n `master` as of 2026-09-23, which also ships no
locale but `en` for the editor or any built-in node. Keep them in that shape anyway; an unrendered label is
not evidence of a wrong key. Option values containing dots (the Base URL) cannot be keyed at all.

## Local dev

`npm run dev` (`n8n-node dev`) runs n8n in Docker (OrbStack here) at `http://localhost:5678`, image
`docker.n8n.io/n8nio/n8n:latest` unless pinned: `npm run dev -- --n8n-image docker.n8n.io/n8nio/n8n:<version>`. n8n 3.x
exists only as that image. Data sits in one Docker volume per image, so each image needs its own owner
and credentials; `~/.n8n-node-cli/.n8n/` is no longer read. Nodes are typed `CUSTOM.qonekto`. The CLI
passes no env into the container, so `N8N_LOG_LEVEL`, `N8N_DEFAULT_LOCALE` and the like cannot be set.
The project is mounted with its `node_modules`, so the node resolves the repo's `n8n-workflow`, not
n8n's: check what users get with the `npm pack` tarball. A connector on the host is
reached as `host.docker.internal`; a Valet `.test` host resolves to the container's own
loopback there, so OAuth2 against a local connector does not work from this n8n. `n8n execute` beside
the running server needs its own task-broker port:
`docker exec -e N8N_RUNNERS_BROKER_PORT=5690 <container> n8n execute …`; with `--rawOutput` the JSON is
followed by runner log lines on stdout. The CLI cannot add `extra_hosts`, so serve the connector with
`php artisan serve`, not Valet's https host. Turn `display_errors` off for it (an extra ini through
`PHP_INI_SCAN_DIR`): a PHP deprecation printed as HTML before the JSON makes every error body unparsable,
and n8n then shows only its generic status text. A credential can be made without the editor and without the
token passing through your output: `n8n export:credentials --decrypted` and `import:credentials` inside the
container; a file `docker cp` puts there keeps its host owner, so `chown node` it as root first. The editor
UI is English-only.

## Writing descriptions

`nodes/Qonekto/descriptions/CONVENTIONS.md` is the reference — field property order, routing
shapes, the `Shared` module, naming and casing. Follow it; `npm run lint` enforces part of it
but not all.

## Tests

`npm test` runs `node:test` suites in `test/` against the compiled node, so build first (CI does).
They call the node the way n8n does and assert on the request handed to `httpRequestWithAuthentication`.
Beware `eslint --fix`: an n8n rule title-cases the `name` of any `{ name, value }` literal it takes for an
option, which once turned the multipart field `typ` into `Typ`. Keep non-option objects off that shape.

## n8n verification

n8n verifies a published version by running `npx @n8n/scan-community-package n8n-nodes-qonekto`: it
lints the GitHub source the npm provenance points at, plus the tarball's `dist/`. `npm run lint` runs the
same rule set only while `eslint.config.mjs` is the unmodified default and `package.json` has
`n8n.strict: true`. A hand-copied config once disabled the ordering rules and dropped the
`@n8n/community-nodes` plugin, so lint was green while the scanner failed. The rule set can also differ
by version: the pinned node-cli bundles its own plugin (1.5.4 ships plugin 1.5.0), while the scanner's
`latest` may be newer. Before a release, build and run the latest scanner on the checkout itself:
`npx @n8n/scan-community-package@latest <absolute repo path>` (local mode, seen in 1.6.0) lints the
source and the files `npm pack` would publish, skipping the provenance and attested-source checks.
Anything outside `n8n-workflow`, `crypto` and a few others is a forbidden import, including Node
built-ins such as `url` and `stream`, even as type-only imports.
