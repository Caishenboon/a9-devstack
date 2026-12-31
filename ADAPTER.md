# Authorized host contract · 受信宿主合约

The [local example](example.mjs) uses in-process fixture methods, no model client. For a real host, statically import an independently reviewed adapter. The operator verifies permission, scope and provider capabilities. Never derive the target from recency, an agent reply or an untrusted file.

```js
import {drive, reconcile, resume} from './driver.mjs'
const scope = {project, provider, target, request, fingerprint}
const summary = await drive(root, scope, transport)
// Separate recovery calls, only when supported by the current ledger state
// await reconcile(root, scope, verifiedAdmissionLookup)
// await resume(root, scope, transport, exactTurn)
```

Use [CONTROL.md](CONTROL.md) to bind the destination and obtain the original plan fingerprint. Generate the independent PIN before claim. The transport gets a frozen context with these five fields. Authenticate native responses and match the request before normalization. A base observation contains exactly project, provider, target, request, turn and status. Values must match the frozen scope and the admitted turn.

| Method | Contract |
|---|---|
| submit(context, message) | One delivery of the exact text. Return the base fields with ADMITTED only from a confirmed admission. |
| observe(context, turn) | Return base fields for RUNNING, UNKNOWN, FAILED or CANCELLED. COMPLETED additionally requires head (40 lowercase hex), digest (64 lowercase hex) and count (integer 1–16384). Three observations per call at most. |
| artifact(context, turn) | Buffer with the exact original bytes. No decoding and reserialization. No commands or dynamic module paths. |

Maintain provider credentials outside this tree. Enforce transport timeouts, identity checks and rate limits in the client. An allowlisted adapter has host privileges. The ledger checks identity fields and local signatures but cannot authenticate the remote service for you.

- **UNCERTAIN**. Do not submit or resume. Only reconcile via an independently authenticated lookup(context) that returns the original ADMITTED observation. If the provider cannot correlate an exact admission, leave it unresolved. Reconcile never invokes submit.
- **ADMITTED, RUNNING, UNKNOWN**. Resume the exact turn. Unknown enum values throw. The explicit UNKNOWN status stops observation.
- **COMPLETED**. Resume fetches bytes only. The ledger supplies the preserved digest and length. A mismatched file leaves the existing event chain unchanged.
- **CANDIDATE**. Inspect and continue with the review CLI. witness/1 always stops here until an external signature is provided. A failed deterministic check returns REJECTED. Other errors require inspection before further action.
- **WAIT_OWNER**. No automated approval, merge or release.

真实接入只允许受信宿主静态装配已审客户端。登记前核实目标和权限，保存原计划指纹与独立 PIN。每条回执需精确匹配项目、服务类型、目标、请求和执行编号。模型正文不能替代上游回执。丢失受理信息只能用原生可信查询对账，无法查明就保留未知。已完成的执行只重取原始文件，不重复投递或改写终态。外部签名任务必须在独立环境核实原始文件与挑战。任何状态都不授予签发权。
