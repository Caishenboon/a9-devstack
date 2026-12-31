# A9 DevStack · verification and limits

## Repeat the checks

Use Node 24 on a single-user Linux x64 account. Authenticate the ZIP externally before extraction. Run from its root. For browser checks use Playwright Core 1.62.1, set CHROME_BIN to a trusted Chromium executable and keep SHOTS unset unless explicitly capturing to a new external directory.

    node doctor.mjs
    node ci.mjs
    node driver-test.mjs
    node safety-test.mjs
    node http-test.mjs
    node control-test.mjs
    node agent-test.mjs
    node browser-test.cjs en
    node browser-test.cjs zh

Core CI covers seven non-browser scenarios under policy v2. Its eighth scenario is a separately invoked browser lane by default. Both language runs use the actual example entry point, real local HTTP, six initial tasks and two themes. Checks include download, reconciliation, form errors, planning, hold, restart and persisted settings. This review used Chromium 143.0.7499.0. The hosted Chrome build can differ. Both lanes pin the same Playwright Core package. Consult the Actions run for the exact source commit to verify hosted results.

The driver suite covers replay and invalid input. Safety tests cover late PIN refusal, rejection, failed download and exact-turn recovery, lookup-only reconciliation, external signature gates, input bounds, contention, symbolic links, unknown state, interruption and parallel claims. The process-exit drill simulates an interrupted transaction, not physical power loss.

To compare policies use node compat.mjs /verified/rc7 against the original verified distribution referenced by [gate-v1.json](docs/gate-v1.json). The older operator is for isolated testing only. Keep the [earlier comparison inputs](docs/acceptance.json) and [index scenarios](docs/index-drill.json) distinct. An independent reviewer must protect the checks outside author control before sign-off.

## Fixture provenance

The simulated service cites a real, isolated, no-remote fixture commit 6ab0a679a0ff76e6a98b1b3c2261949a9681d96c. Its only tracked file layers.json contains the exact following ASCII line followed by LF.

    {"v":1,"layers":[["build","lint"],["test"]]}

SHA-256 ac99e793960abd158edb2dd0204e60e822b504487b129773bf8ff5e73a12b363. The sample does not verify Git ancestry. Run node example.mjs or node example.mjs zh only in a new dedicated directory. One simulated run exercises the full driver, one intentionally loses the admission response and the remaining records use local CLI events. The six rows are not remote work.

中文复核范围：示例真实写入账本，服务回执为本地模拟，引用的提交来自无远端小型示例仓。图中「仓库复核」仍为未验证。历史实测与当前演练分开。独立复核人应先冻结材料再验收。

## Transport evidence

Two previously supervised host-to-agent runs recovered 142 and 132 bytes respectively. Provider admission and exact turn completion were observed by the parent. Independent byte checks used 87,390 samples and ten reachable state pairs for the first task and a frozen dependency-layer rule for the second. Both stopped at WAIT_OWNER, release=false. These are historical operator reports on earlier bridge versions. They were neither rerun nor cryptographically re-attested by this version. Raw private transcripts, keys, IDs and repository data are excluded.

| Component | Available | Excluded |
|---|---|---|
| Operator + desktop | Local routes, plans, hold, one claim, verified receipts, export | Browser dispatch, continuous polling, recall, release |
| Authorized host | Adapter contract in CONTROL.md | No bundled provider action or authenticated connector |
| WebCodex 0.4.6 | Earlier read-only discovery. Manifest projection in agent.mjs | Native job writes, historical session access, live version inference |
| [Noodle v0.1.5](https://github.com/poteto/noodle/releases/tag/v0.1.5) | Read-only unverified projection in upstreams.mjs | Scheduling and merge disabled. [Upstream fix](https://github.com/poteto/noodle/commit/b03265715d17d34dcd780bd691424f67c0cd28cf) not assumed in that release |
| [AgentRinse](https://github.com/vincentkoc/agentrinse) | Audit schema counts only | No scan, deletion or reclaimed-byte claim |
| [LayerFS](https://github.com/Ephemeral-AI-Lab/layerfs) v2.0.1 | Explicit unavailable state | Mount, recovery, billing and repositories untested |
| GitHub | Optional workflow and upstream reference links | No branch, check, repository or publication authority |

## Release vetoes

Windows preflight uses the actual system parser and profile check when run there. An elevated runner can prove only explicit refusal. Full positive and negative tests need an approved isolated standard-user Windows profile. See WINDOWS.md. Require independently pinned review and retest, license and attribution approval, a monitored private reporting channel, verified source-to-archive provenance, a clean authorized repository and explicit human release authorization. The distribution contains no publishing workflow.

中文复核要点：默认命令覆盖七项，缺浏览器时第八项明确跳过。设置 DESKTOP=1 和浏览器路径后可复核完整八项，跨策略演练另需旧包。外部测试密钥只验证签名机制。两次历史真实派单与本轮本地验证分开记录。所有外围工具均没有默认写权限。原生 Windows 全流程和真实生产接管未验证。

## Rebuild

In a clean directory outside the source tree run python3 /verified/source/archive.py. The public script checks each allowlisted digest, refuses the private overlay, and writes one new ZIP with stable ordering, timestamps and modes. Use the same Python and zlib build for byte comparison. Across compressors compare the internal SHA256SUMS and full file set. Verify the input independently before running any script.

## Desktop checks

The same desktop layout is checked at 1440×900 and 2560×1080 in both languages and themes. The checks cover horizontal overflow, header and row visibility, the three columns, scrolling and access to handoff actions. Set BOUNDARY_SHOTS to an existing private directory to capture those views.

The browser lane inspects rendered font families through Chromium, compares digit widths, blocks the local Chinese font and checks recovery after reload. It also disconnects the local API, checks that task creation is disabled, reconnects and checks keyboard focus. Images are real browser captures using simulated provider receipts. The snapshot clock is UTC and only records local reads. It says nothing about upstream availability. The desktop cannot authorize publication. Match the archive digest and source commit to the release manifest for the exact build identity.
