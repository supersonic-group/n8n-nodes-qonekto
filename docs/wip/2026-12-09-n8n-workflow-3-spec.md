# Spec: n8n-workflow 3.5.2 and node-cli 1.5.4

Ephemeral. /finish deletes this file.

## Problem

The node was built and tested against n8n-workflow 2.41.0. n8n 3.x is out (Docker only, no npm
package); its current release, 3.5.5, ships n8n-workflow 3.5.2 and `@n8n/node-cli` 1.5.4. The node
must be shown to still work there, and on n8n 2.x, where most users still are.

The earlier bump commit on `chore/bump-node-cli` says "1.5.4", but the caret range resolved to node-cli
1.6.0, which is the npm `beta` tag, and that tree installs n8n-workflow 3.6.0, also `beta`. The
lockfile therefore holds a pre-release toolchain nobody chose.

There are 53 open Dependabot alerts on `main` and 41 `npm audit` findings on the bump branch. The ask
assumed most come from the n8n-workflow tree. Most do not: they come from node-cli's own dependency
tree and from release-it.

## Solution

1. On `chore/bump-node-cli`: one `fix:` commit that locks node-cli at exactly 1.5.4 (the npm `latest`
   tag, the version n8n 3.5.5 ships) and regenerates the lockfile from scratch, so that branch can
   merge on its own without a beta toolchain. An in-place refresh is not enough: it keeps the
   auto-installed peer at 3.6.0 and adds six nested 3.5.2 copies. Done means `npm ls n8n-workflow`
   shows exactly one version, 3.5.2.
2. Rebase `chore/n8n-workflow-3` onto it (both are unpushed). There, add n8n-workflow 3.5.2, pinned
   exactly, to `devDependencies`.
3. Keep `peerDependencies` at `"n8n-workflow": "*"` and `n8nNodesApiVersion` at 1.
4. Remove the env-var prefix from the `dev` script and rewrite the "Local dev" section of CLAUDE.md
   for the Docker-based `n8n-node dev`.
5. Run the gates, the live run on n8n 3.5.5 through `npm run dev`, and smoke runs from the packed
   tarball on n8n 2.50.8 and 3.5.5, and record the result in `docs/verification/`.

No node source changes are expected. If one turns out to be needed, it is a design-invalidating
finding: stop and report.

## Behavior

The published package behaves exactly as before on every n8n that loads it. What changes is the
toolchain the repository builds, lints and tests with, and the n8n that `npm run dev` starts (a
Docker container instead of an npm-installed n8n).

## Implementation decisions

- **Version set: 3.5.2 + 1.5.4, not the beta 3.6.0 + 1.6.0.** Both carry the npm `latest` tag and
  match a released n8n (3.5.5) that the live run can pin.
- **n8n-workflow is declared in `devDependencies`, exact 3.5.2.** Without it, npm installs the peer
  at whatever node-cli's tree resolves; that is how beta 3.6.0 slipped in. This deviates from n8n's
  starter template, which declares only the peer. Side effect: `npm audit --omit=dev` drops from 3 to
  0 findings because npm then classifies n8n-workflow and its tree (zod, `@n8n/expression-runtime`)
  as dev. That is a reclassification, not a fix, and the report must say so. It is arguably the
  truthful classification: the package ships no dependencies, and at runtime n8n-workflow comes from
  the user's n8n.
- **Peer range stays `"*"`.** The `valid-peer-dependencies` rule of
  `@n8n/eslint-plugin-community-nodes` requires exactly `"*"`; the n8n verification scanner runs the
  same rule, so `">=2.41 <4"` would fail lint and verification. Trade-off: the range cannot tell users
  that OAuth2 refresh needs n8n 2.35.0 or later (ADR 0001); that stays in the documentation.
- **`n8nNodesApiVersion` stays 1.** n8n 3.x reports `'3.0'` and accepts any package at or below it;
  a missing or lower value is compatible. Raising it would make n8n 2.x refuse the package.
- **Why no code change is expected.** Diffing n8n-workflow's public interfaces between n8n 2.41.0 and
  3.5.5 showed only widened or added members on the surfaces the node uses: the
  `httpRequestWithAuthentication` options union, `ICredentialType.test` accepting a function, and the
  HTTP method union gaining `SEARCH`. Declarative routing, pagination, `IAuthenticateGeneric` and
  `extends: ['oAuth2Api']` types did not change. The APIs that 3.x removed or changed (`getBinaryPath` now async, a `copyBinaryFile` overload,
  `getPairedItem`, the `button` property type, the description `color`) are unused here; a
  `tsc --noEmit` of the node source against 3.5.2 passes. n8n-workflow 3.x is still CommonJS-loadable. Not covered by that diff, so covered by
  the live run instead: the runtime behavior of OAuth2 (dynamic client registration, refresh) and of
  `NodeApiError` / `NodeOperationError`.
- **`dev` script.** node-cli 1.5.4 runs n8n with `docker run`, passing only its own `-e` flags; the
  env vars prefixed to the script reach the `docker run` process and never the container. Checked in
  node-cli's dev command source; the live run confirms it by reading the container's environment
  before the prefix is removed.
- **CLAUDE.md "Local dev"** is rewritten: n8n runs in Docker (OrbStack here), default image
  `n8nio/n8n:latest`, pin with `--n8n-image`, data in a per-image Docker volume, the project mounted
  as a custom node, a connector on the host reached as `host.docker.internal` and listening on
  `0.0.0.0`. It also states what was lost: node-cli 1.5.4 passes no caller env into the container,
  so `N8N_LOG_LEVEL=debug`, `N8N_DEFAULT_LOCALE` and the other former prefix values cannot be set
  through `npm run dev`; the data from the old `~/.n8n-node-cli/.n8n/` folder is not carried over.
  Within the file's existing size.
- **Alert counts.** "Before" is Dependabot on `main` (53 open: 3 critical, 21 high, 24 medium,
  5 low) and `npm audit` on the bump branch's original lockfile (41). "After" is `npm audit` on the
  final lockfile (measured) plus a Dependabot prediction: a script matches each open alert's
  vulnerable range against every installed version of that package in the final lockfile. Dependabot
  rescans only `main`, so the prediction is labelled as such until the merge. Every alert that stays
  is named with its package, its path into the tree, and why an n8n-workflow upgrade cannot clear it.
  Known in advance from a scratch install: `npm audit` stays at 41 findings in total; only the
  `--omit=dev` count moves (3 to 0, by reclassification). zod 3.25.76 is an exact peer of every
  n8n-workflow 3.x, so its alert stays. qs, stream-json and minimatch come in through node-cli's
  tree, uuid through both node-cli's tree and n8n-workflow, and undici through release-it.

## Testing decisions

Seams:

1. **`npm test`** (the existing `node:test` suites, against the compiled node): unchanged, all
   pass. No new tests, because no behavior changes.
2. **Gates:** `npm run build`; `npm run lint` with 0 errors, while `eslint.config.mjs` is the
   unmodified default and `n8n.strict` is true; the scanner's `analyzePackage` over the repo and
   `dist/`, using `@n8n/scan-community-package` at its `latest` version (1.6.0 today), not the
   lint plugin node-cli 1.5.4 bundles (1.5.0). The verification doc records the scanner version. A
   finding only the newer scanner reports is fixed on this branch if it is in description or
   metadata files, and stops the build if it needs node source changes.
3. **Live run on Docker n8n 3.5.5** (`npm run dev` with the image pinned). The user creates both
   credentials in the editor, so no token passes through the session; test workflows are imported and
   run with the n8n CLI inside the container.
   - Both nodes load (Qonekto and Qonekto Trigger), both credential types are offered.
   - API token against a local connector with seed data: Who Am I; one list operation with Return All
     that walks more than one page, with the item count checked against the seed and no duplicates;
     one create operation; the file upload; one expected API error surfacing as an error item.
   - OAuth2 against review (Base URL by expression, trailing slash): connect, a call, then the same
     call again after the access token has expired, with the refresh seen as success without
     reconnecting. The fresh Docker volume makes n8n register a new client (ADR 0001), which stays
     pending until support approves it. Precondition: the user approves it, or connects as superadmin
     and the doc records that the superadmin bypass was used, so the approval gate is not proven.
4. **Smoke runs from the packed tarball, on Docker n8n 2.50.8 and 3.5.5.** `npm run dev` mounts the
   project with its own `node_modules`, so the node there resolves the repository's n8n-workflow 3.5.2
   instead of the n8n host's copy, which no user gets. A real community install drops peer
   dependencies and uses n8n's copy. So each smoke run installs the `npm pack` tarball the way n8n
   installs a community package, then checks: both nodes load; API token Who Am I; the same paginated
   list; one expected API error as an error item (so `NodeApiError` crosses from the host's
   n8n-workflow). Each image has its own Docker volume, so each run needs its own owner account and
   API token credential, created by the user.

The artifact is a new `docs/verification/` file in the existing style. The repo is public: it holds
no hosts, ports, record IDs, local fixture IDs, or `mvp-connector` SHAs and branch names.

## Out of scope

- A release or version bump of the package.
- Pushing `main` or merging; the user does that.
- The seeded IDs that remain in the 2026-12-09 Booking verification doc.
- n8n cloud.

## Open questions

- Whether the local connector can complete a create on its seed tenant. The 2026-12-09 scrub notes
  record that "Create Vertrag" fails on the demo tenant because of mismatched Vermittler data; the
  build picks a create operation known to succeed locally, or records the block.
- How long the review access token lives. Earlier runs saw one hour. The refresh step waits for
  whatever the issued `expires_in` says.
- Unverified: whether `n8nio/n8n:3.5.5` serves the hot-reload endpoint node-cli expects. If not, the
  run restarts the container after each build instead.
- Unverified: whether `n8n execute` inside the container collides with the running server (for
  example on the task-broker port). If it does, the run stops the server for the CLI runs or drives
  the workflows through the editor or webhooks instead.
- How the tarball gets into the smoke-run containers: n8n's community-package install from a local
  tarball, or an `npm install` of the tarball into the container's nodes folder. Either must leave out
  peer dependencies, and the doc records which one was used.

## ADR links

- ADR 0001 (OAuth via dynamic client registration; refresh from n8n 2.35.0) — respected, not changed.
- No new ADR: the dev pin is easy to reverse, and the peer range is enforced by lint.
