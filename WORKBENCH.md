# Desktop operations

## Run

Extract the complete archive to a new directory on a trusted, single-user Linux host. Use local storage, Node 24 (Git optional). Check the external archive digest before extraction. From the extracted directory run node doctor.mjs and then sh START.sh or node server.mjs ../a9-devstack-state. A missing state directory is created with mode 0700. The path must not be a shared directory, repository or untrusted backup. Optional side-by-side installation is documented in README.md.

Open the full startup URL in a browser on the same host. It binds only IPv4 loopback on a random port. The fragment is a temporary local access capability. Keep it private like a password. No connector key belongs in the browser. Use Ctrl+C to stop. Restart with the same state directory and the new URL. Do not tunnel or expose this service. A remote cloud session and the operator's browser may have different loopback addresses.

## Work with one ledger

1. Register an authorized route using 登记项目. The identifier must be a verified canonical recipient. A binding records an operator declaration of submit, observe and artifact capabilities. No provider is contacted. Multiple targets can belong to one project. To prevent ambiguous reuse a target cannot be rebound.
2. Choose 新任务, select an exact route, supply a globally unique request ID, bounded goal and frozen rule. Only READY is written. For a local walk-through with no connector, use a fixture binding and the rule in example.json. Use a separate registry for experiments.
3. Select a row. 优先级与阻断 sets P0–P3 and a reason. Nonempty blockers prevent new CLI claims. An empty reason clears the hold. This does not cancel an admitted delivery. A stale edit is rejected. Refresh after any conflict. Priority orders the list only.
4. The trusted operator inspects the exact request, claims it once and invokes its external adapter. Follow CONTROL.md. The browser cannot claim, send, synthesize events, ingest files, sign reviews or publish. Use 刷新账本 after any CLI operation. The UTC timestamp records a local read. It cannot establish upstream freshness. An interrupted save locks the form and preserves the input. Check the ledger before making any further change.
5. For UNCERTAIN, use 异常对账 and compare the original target and request with the provider's own receipt. Do not resend, fabricate admission or infer from the newest thread. Preserve the execution ID after admission. An UNKNOWN observation must be reconciled on the same turn. Use host-side freeze and review after real completion.
6. 导出交接 produces a private JSON record with the precise goal, route, policy, receipt history, claimed commit, frozen digest when available and triage audit. It excludes artifact bytes and private keys. It may contain private identifiers, goals and reviewer public material. Never publish it. Re-read the authoritative ledger rather than importing a downloaded JSON as trusted state. Signed records are checked against that registry before display. The export is not a standalone certificate.
7. WAIT_OWNER means the frozen rule passed. A digest match alone establishes no functional correctness. External review requires the witness contract. No page can authorize release. The original repository and deployment remain unverified.

## HTTP trust boundary

The static allowlist contains /, /ui.css, /console.js, two lockups, three local WOFF2 files and four plain-text notices. The font policy accepts only this origin. A fallback warning means the installation needs verification. Reload after restoring the authenticated package. The JSON endpoint requires a POST with the exact loopback Host, Origin, session token and content type. It admits board, handoff, theme, language, bind, plan and triage. No shell, path, connector action or arbitrary executable is accepted. Theme persists in the registry. Content security policy and no-store headers are set. Browser users with the token can see private data and alter planning metadata. Single operator only. This is not a shared multi-user service. No remote access, accounts or TLS are provided.

## Version and recovery

Follow README.md for stopped-host migration. Browser storage is needed for tab reload without the original URL. Synchronous bounded CLI calls are intended for small supervised workspaces. Refresh after any interruption. The CI browser harness uses a temporary registry, real loopback and synthetic tasks.
