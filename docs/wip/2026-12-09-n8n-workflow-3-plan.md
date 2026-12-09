# Plan: n8n-workflow 3.5.2 and node-cli 1.5.4

Ephemeral. /finish deletes this file. Spec: `2026-12-09-n8n-workflow-3-spec.md` in this folder.

Gates CI runs: `npm ci`, `npm run lint`, `npm run build`, `npm test`. The spec adds the scanner
(`@n8n/scan-community-package@latest`, `analyzePackage` over the repo and `dist/`).

Baseline on the beta tree (node-cli 1.6.0, n8n-workflow 3.6.0): build ok; lint 0 errors, 11 warnings;
32 tests, 32 pass.

**1. Stable toolchain locked.** Blocked by: nothing.
`chore/bump-node-cli` gains a fix commit that pins node-cli 1.5.4 and regenerates the lockfile from
scratch; `chore/n8n-workflow-3` is rebased onto it and declares n8n-workflow 3.5.2 as an exact dev
dependency. Acceptance: on both branches `npm ls n8n-workflow` shows one version, 3.5.2; on this
branch build, lint (0 errors), tests and the latest scanner pass; the audit before/after numbers and
the Dependabot prediction are computed and kept for the verification doc.

**Checkpoint 1**

**2. Docker dev loop works.** Blocked by: 1.
`npm run dev` with the image pinned to n8n 3.5.5 starts n8n with both nodes and both credential types
loaded. The container's environment is read once to prove the script's env prefix does not reach it;
then the prefix is removed and CLAUDE.md "Local dev" describes the Docker loop and what it lost.

**3. Live run on n8n 3.5.5.** Blocked by: 2.
API token against the local connector: Who Am I, a multi-page Return All list checked against the seed,
one create, the file upload, one API error as an error item. OAuth2 against review: connect, a call,
the same call after the access token expired. Needs the user for credentials and the connector.

**4. Tarball smoke runs on n8n 2.50.8 and 3.5.5.** Blocked by: 1.
The `npm pack` tarball installed without peer dependencies into each image: both nodes load, Who Am I,
the paginated list, one API error as an error item.

**5. Verification record.** Blocked by: 3, 4.
A new `docs/verification/` file in the house style with the runs, the scanner version, the alert counts
before and after (measured and predicted), and every remaining alert with its source and reason. No
hosts, ports, record IDs, local fixture IDs or connector SHAs.

**Final review**

## Ledger
