<picture>
  <source media="(prefers-color-scheme: dark)" srcset="mark-white.svg">
  <img alt="A9 DevStack" src="mark-black.svg" width="260">
</picture>

[简体中文](README.zh-CN.md) · [Desktop](WORKBENCH.md) · [Host API](ADAPTER.md) · [Evidence](EVIDENCE.md) · [Release notes](RELEASE.md)

# Your agent timed out. Is it safe to send the task again?

The host sent a job. The connection broke before the reply arrived. The next operator opens **A9 DevStack** and sees `UNCERTAIN`. The ledger already holds a claim, so a second claim for that request fails. The next step is to find the original receipt.

**Zero runtime npm dependencies · Node.js 24 · Local SQLite · Linux x64 · 1.0.0**

Includes 7.85 MB of offline [fonts and notices](THIRD_PARTY.md). No system font installation needed.

A9’s first open-source product and the first reference implementation of [Replaceability-first Engineering (RFE)](https://github.com/Caishenboon/replaceability-first-engineering). [Architecture drill](RFE.md) · **Gyan Chen**

| Scope | Verification |
|---|---|
| Linux x64 | Local workflow tested with Node 24, SQLite and Chromium |
| Windows x64 | Experimental. Native ACLs and the full workflow remain unverified |
| Agent providers | The example simulates receipts. Two earlier isolated dispatches are historical evidence only. Cross-host and production operation remain unverified |

![The local fixture has a frozen artifact and a rule pass. The owner decision is outstanding.](docs/en-graphite.png)

## Run six local tasks without an API key

Use a verified archive in a trusted private Linux directory. Start from the extracted root with no existing sibling a9-devstack-demo. No agent service, remote repository or npm install is needed.

```sh
node example.mjs
sh START.sh ../a9-devstack-demo
```

Open the full printed URL on this machine. Keep the token private. The browser language sets the initial interface. Switch in the sidebar. The UI remembers language and theme in this ledger. Original task text stays as entered.

- **QA-107** shows the exact file digest and a passed check. The last step still needs a human decision. Export handoff downloads a working JSON snapshot.
- Open **Reconcile** for **OPS-105**. The fixture lost its admission response. Compare its request and target before any further action.
- **DOC-108** has a priority-zero hold. **REL-106** awaits verification. **QA-104** is running in the sample. **example-001** exercises a dependency rule through the adapter.

Press q and Enter or Ctrl+C in the console to stop. Reopen with only the second command. Closing a tab leaves the host running.

![An uncertain delivery shown in Reconcile, with a separate held plan](docs/en-silver.png)

Both screenshots use this local fixture in Chromium. Provider observations are simulated. The ledger, checks, interruption and handoff are real. [Fixture provenance](EVIDENCE.md).

## Where authority lives

```mermaid
flowchart LR
 UI["Desktop · plan, hold, inspect"] --> H["Loopback host"]
 H --> CLI["Operator CLI"]
 T["Trusted driver"] -->|claim first| CLI
 T <-->|submit, observe, artifact| A["Authorized adapter"]
 CLI <--> DB[("SQLite registry and route ledgers")]
 CLI --> V["Frozen rule"]
 W["Independent reviewer"] -->|signed challenge| V
 DB --> R["Portable receipt"]
 R -->|evidence only| O["Human decision outside the app"]
```

Keep the ledger and rules when changing transports. Reconcile outstanding turns first. A new target requires a new binding and request. A single trusted ledger can prevent repeat claims. It cannot guarantee exactly-once remote execution across backups or hosts.

## Start your own ledger

Run `sh START.sh ../a9-devstack-state` outside the example. Use Register to bind a verified project, provider and exact target. A binding records your declaration. It does not contact a provider. New task freezes a unique request, a goal and one rule.

| Rule | What it checks |
|---|---|
| bytes/1 | SHA-256 against a preapproved digest |
| layers/1 | Earliest executable dependency batches for up to 64 nodes |
| witness/1 | An external Ed25519 signature from a pretrusted reviewer |

The [authorized host](ADAPTER.md) can submit once, observe an exact turn and freeze up to 16 KiB of UTF-8 text. The app never executes artifacts. The browser cannot send, approve, merge or deploy. [CLI reference](CONTROL.md).

## Independently check the returned file

S is the absolute ledger path, R the expected request and F the original artifact. Before claim, store the printed PIN separately through a trusted channel. After WAIT_OWNER, export to a fresh filename with restrictive permissions. On a trusted verifier use the prior PIN and original bytes.

```sh
node receipt.mjs pin "$S" "$R"
# After the supervised run and successful review
umask 077
node receipt.mjs export "$S" "$R" > task.receipt
node receipt.mjs verify task.receipt "$R" "$PIN" "$F"
```

A signed receipt verifies a historical snapshot. The operator signs local observations. Only witness/1 requires a separate reviewer key. No receipt proves the repository commit, current permission or publication approval.

## Install and recover

Portable extraction is enough. For optional Linux installation run `mkdir -m 700 ../operator` then `node install.mjs install ../operator/a9-devstack`. Start from that directory with an absolute sibling ledger path. Stop before removal and use `node install.mjs uninstall ../operator/a9-devstack` from the matching original archive. Extra or modified files block removal. State is retained.

**Upgrading from 0.x** requires a separate state root for new work. Policy v2 changes the operator pin. Inspect historical requests with their original code. Do not rewrite hashes or downgrade damaged data. Follow [migration and rollback](RFE.md).

Read [security](SECURITY.md), [Windows restrictions](WINDOWS.md), [third-party notices](THIRD_PARTY.md), [contributing](CONTRIBUTING.md) and [citation](CITATION.cff). Code and documentation are [MIT licensed](LICENSE). A9 trademarks and logos remain reserved. The official archive is `A9-DevStack-1.0.0.zip`.
