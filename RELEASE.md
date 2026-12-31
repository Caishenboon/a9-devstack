# A9 DevStack 1.0.0

[简体中文](RELEASE.zh-CN.md) · Gyan Chen · First A9 open-source product · [First RFE reference implementation](RFE.md)

Local fonts and UTC snapshots now travel with the desktop. After a save loses its response, reconcile before trying again.

An agent can finish a job even when its reply never arrives. A9 DevStack records a claim before the host submits, blocks another claim in the same ledger, and keeps the original request visible for reconciliation. When the file arrives, review the frozen bytes independently.

## Try it

Run `node example.mjs`, then `sh START.sh ../a9-devstack-demo`. Open the printed URL. Look at QA-107, then open Reconcile for OPS-105. The same six local tasks appear in the [screenshots](README.md). No runtime npm packages or API key required.

## What changed

- Rejected checks return REJECTED. Recovery after interrupted download uses only the recorded turn and terminal metadata. A lost admission requires a trusted lookup.
- Language preferences use the same protected CLI as other writes. Registry migration holds the writer lock throughout the check. Unverified state stops rollback.
- PIN generation is limited to READY. Oversized input stops at 16,385 bytes. Policy v2 keeps historical pins intact and uses a separate ledger for new work.

**Supported scope** covers Linux x64, Node 24 and one trusted operator. Windows ACLs remain experimental. No hosted model, production adapter, automatic approval or deployment is included.

Review [evidence](EVIDENCE.md), [upgrade instructions](RFE.md) and [security](SECURITY.md). Verify A9-DevStack-1.0.0.zip against the v1.0.0 release manifest and SHA-256.
