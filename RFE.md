# Replaceability-first Engineering · 可替换性优先工程

A9 DevStack is the first reference implementation of [RFE v0.1.0](https://github.com/Caishenboon/replaceability-first-engineering/tree/v0.1.0). See the [drill protocol](https://github.com/Caishenboon/replaceability-first-engineering/blob/v0.1.0/SPEC.md).

| Decision | What remains under operator control |
|---|---|
| Own | Requests, policy pins, claim state, frozen bytes and the external decision boundary |
| Reuse | Native clients, Node SQLite, Ed25519 and existing OS access control |
| Orchestrate | A small adapter passes one claim, exact observations and original artifacts |
| Evaluate | Check the same task before and after a switch. Veto unknown mandatory conditions. |

```mermaid
stateDiagram-v2
 READY --> UNCERTAIN: claim before sending
 UNCERTAIN --> ADMITTED: confirmed admission or trusted lookup
 ADMITTED --> RUNNING
 ADMITTED --> COMPLETED
 RUNNING --> UNKNOWN
 UNKNOWN --> RUNNING: same turn
 RUNNING --> COMPLETED
 COMPLETED --> COMPLETED: failed download, retry bytes only
 COMPLETED --> CANDIDATE: matching digest and count
 CANDIDATE --> REJECTED: failed rule
 CANDIDATE --> WAIT_OWNER: verified rule
```

The chart highlights recovery. FAILED and CANCELLED are also terminal observations. A human release decision is outside this state machine.

## Changing operators

1. Stop all writers. Reconcile open turns and preserve a protected backup at a known revision. Keep the original code and canonical path. Never run a restored copy concurrently.
2. The 0.1.0-rc.7 operator and 1.0.0 policy v2 have different source pins. The bounded reader, language transaction and filesystem guard change the implementation. Old requests remain inspectable with a visible pin mismatch. Any ledger containing prior requests refuses new mutations under v2. Use the original authenticated package for those tasks. Do not copy keys or rewrite old fingerprints.
3. Start v2 in a **new** private sibling path. Do not issue a second request for an unresolved old assignment. Keep v2 writes with v2 during rollback. To return to the prior operator, stop v2 and reopen the original directory using its matching code. Neither ledger can detect duplicate claims in another ledger.
4. Registry layout changes are separate. Use node upgrade.mjs status "$S" to inspect. Only with all writers stopped and matching pins may up add the covering index or down remove it. Neither command changes policy. An interrupted transaction rolls back. A missing route, mismatched key, damaged record or unknown pin blocks migration in both directions. Restore the matching verified component before retrying. Never force a downgrade or overwrite later events with an old backup.

## Exit budget

[Predeclared vetoes](docs/gate-v1.json) include zero lost confirmed events, duplicate claims, provider calls or unauthorized releases. The timed comparison has a 30-second budget. The original request is read from both hosts. Its hold and uncertain claim must survive the return to the old host. A separate v2 ledger receives a new hold before simulated process death during down. The exact v2 handoff must survive. This compares host versions on isolated local stores. It does not demonstrate a live provider migration, physical power loss or multi-host safety. The test author retained write access. Require independent freezing and rerun before making any acceptance claim.

## 中文接管步骤

本项目保留任务身份、证据与权限边界，复用上游客户端、操作系统权限和 Node 内置能力。换服务前先停止领取，核对原执行。新目标使用独立绑定。

从 0.x 切换时先停机，保留原包、规范路径和受保护的完整备份。新策略可读旧任务，明确标记版本不符，并拒绝对含旧任务的账本写入。旧任务只能回原版本继续。新任务必须使用新目录。回退时停止新版，保留新版已确认记录，用原版打开旧目录。两个账本之间没有全局防重能力。

索引升降级与策略切换分开处理。仅在同策略、全部记录和密钥完整、写入已停止时操作。缺失、未知或损坏应先恢复原组件并核对历史。不得改写原摘要或以旧备份覆盖新记录。演练限时 30 秒，不允许丢失已确认事件、重复领取、对外调用或未授权发布。
