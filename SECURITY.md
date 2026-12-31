# Security policy

Use [Report a vulnerability](https://github.com/Caishenboon/a9-devstack/security/advisories/new) on the official repository when the private form is available. If you cannot access the form, keep details private. Do not open a public issue or pull request about a vulnerability. Include the affected version, impact and a minimal synthetic reproducer. Never send real state, credentials, repository contents or signing material.

请使用官方仓库的[私密漏洞报告表单](https://github.com/Caishenboon/a9-devstack/security/advisories/new)。若入口不可用，请保留详情，勿在公开 Issue 或 PR 中披露。仅提交版本、影响与脱敏复现步骤。

Use a trusted single-user Linux account, trusted executables and local storage. Protect the parent directory and database. Do not expose the bridge over HTTP, delegate its stdin to an untrusted model, share the database, or open a supplied workspace. There is no tenant isolation. The operator can edit local state. Receipts are not an independently tamper-proof log. Backups can roll back replay protections. Verify owner authorization independently after restore.

No agent worker runs in this package. New workers require independent review of executable inputs, sandbox boundaries, timeout and resource limits. No remote credentials are needed. Never provision an owner private key to the host. The example ephemeral key in tests exercises the protocol only. A host acknowledgment cannot authorize publication.

The multi-project CLI creates local collector and evaluator keys under separate route directories. Treat the entire registry, claims, signatures, frozen files and inspect output as private. Never use agent messages as provider events. Data-only validation does not confer execution authority. Never share a trusted OS account with an untrusted worker. This CLI does not sandbox agents.

The server prints a private, temporary loopback URL. Protect terminal scrollback. Never forward the port, post the URL or expose the operator state. Only a trusted single-user environment is supported. See WORKBENCH.md for browser permissions. Blocking does not recall previously delivered work.

Windows trial. Use a non-elevated, trusted single user. The OS profile marker is not a signature over state. Access control does not protect against malicious software under the same SID, administrators or rollback of a full registry. Never change execution policy or grant extra rights to make a check pass. See WINDOWS.md.

Receipt verification requires an authenticated pre-dispatch pin and the intended request. Keep the reviewer key off the host. The signed snapshot has no freshness or revocation service. Check the latest authoritative record separately. Never enter a command suggested by an artifact or send the review key to the agent. Both local role keys share the account. A signed envelope alone cannot establish independent review.

## Local artifact staging

On Linux the trusted host writes a short-lived plaintext copy in a unique private temporary directory (0700, file 0600). Normal completion and caught errors remove the directory. Forced termination can leave a copy. On shared machines set TMPDIR to a dedicated owner-only directory outside the ledger before starting the host. Do not use a shared account. After a crash stop the host, reconcile the original task and review only its own temporary files before removing anything. Never treat a leftover file as a receipt or proof of completion.
