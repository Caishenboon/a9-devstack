<picture>
  <source media="(prefers-color-scheme: dark)" srcset="mark-white.svg">
  <img alt="A9 DevStack｜A9 开发工具链" src="mark-black.svg" width="260">
</picture>

[English](README.md) · [工作台](WORKBENCH.md) · [宿主接口](ADAPTER.md) · [验收证据](EVIDENCE.md) · [发行说明](RELEASE.zh-CN.md)

# 任务发出后连接断了，还能再发一次吗？

接手人打开 **A9 DevStack｜A9 开发工具链**，看到「投递待对账」。这条任务在发出前就已登记领取，同一账本会拒绝再次领取。此时要核对原目标和受理回执，避免同一份工作跑两遍。

**零 npm 运行时依赖 · Node.js 24 · 本地 SQLite · Linux x64 · 1.0.0**

离线字体随附约 7.85 MB，无需系统安装。[字体与许可](THIRD_PARTY.md)。

A9 首款开源产品，也是[可替换性优先工程（RFE）](https://github.com/Caishenboon/replaceability-first-engineering)首个参考实现。[架构与替换演练](RFE.md) · **Gyan Chen**

| 范围 | 验证结果 |
|---|---|
| Linux x64 | 已在 Node 24、SQLite 和 Chromium 验证本地工作流 |
| Windows x64 | 实验性，原生权限和完整操作流程未实机验证 |
| Agent 服务 | 示例模拟回执。早期两次隔离派单仅作历史证据。跨主机及生产接管未验证 |

![本地示例中，文件核验已通过，最后一步仍待人裁决](docs/zh-graphite.png)

示例保留任务原文。切换界面语言不会翻译 example-001 的英文目标。

## 三步体验六种任务情形

先核对压缩包外部摘要，在可信 Linux 私有目录解压，确保同级没有 a9-devstack-demo。进入解压目录执行两条命令。

```sh
node example.mjs zh
sh START.sh ../a9-devstack-demo
```

第三步，在同一台电脑打开控制台打印的完整地址。不要转发地址或映射端口。界面默认跟随浏览器语言，侧栏可切换中文与 English，主题和语言随账本保存。任务原文保持不变。

- 点开 **QA-107**，核对文件摘要、验收对象与历史。规则已通过，人工裁决仍待完成。点「导出交接」可下载工作快照。
- 切到「异常对账」，查看 **OPS-105**。示例故意丢失受理回执，系统保留待对账状态。不要重发。
- **DOC-108** 因 P0 原因被阻断，**REL-106** 等待核验，**QA-104** 模拟执行中，**example-001** 由适配器跑完依赖分批验收。

在控制台输入 q 后回车或 Ctrl+C 停止。关闭标签页不会停机。再次查看只运行第二条命令。

![浅色异常对账页显示回执丢失与人工阻断的区别](docs/zh-silver.png)

两张图均为以上示例的 Chromium 实拍。服务回执由本地模拟，SQLite 记录、文件冻结、规则核验、超时处理与交接导出均实际执行。[示例来源](EVIDENCE.md)。

## 谁能做什么

```mermaid
flowchart LR
 UI["工作台 · 计划、阻断、查看"] --> H["本机回环服务"]
 H --> CLI["操作员 CLI"]
 T["受信驱动"] -->|先登记领取| CLI
 T <-->|投递、观察、收件| A["获授权的适配器"]
 CLI <--> DB[("SQLite 登记表与目标账本")]
 CLI --> V["冻结的验收规则"]
 W["独立审查人"] -->|签名挑战| V
 DB --> R["可携带回执"]
 R -->|只提供证据| O["人在应用外裁决"]
```

更换上游前先对清在途执行。新目标单独绑定，并使用新请求编号。单一可信账本能拦截重复领取。跨主机、恢复旧备份或服务自身重复执行不在这项保证内。

## 开始自己的工作

用 `sh START.sh ../a9-devstack-state` 启动独立空账本。点「登记项目」，核对项目、服务类型与精确目标。登记只写本地映射。点「新任务」，填写唯一编号、目标与预先确认的规则。

| 规则 | 核验内容 |
|---|---|
| bytes/1 | 与事先批准的 SHA-256 摘要一致 |
| layers/1 | 最多 64 个节点的最早依赖分批 |
| witness/1 | 事先信任的独立审查人 Ed25519 签名 |

[授权宿主](ADAPTER.md)负责一次投递、按原执行 ID 观察及冻结最多 16 KiB 的 UTF-8 文本。工作台不执行制品，网页不能发单、批准、合并或部署。[CLI 合约](CONTROL.md)。

## 离线复验

S 为账本绝对路径，R 为预期请求编号，F 为原始交付文件。领取前运行第一行，把 PIN 经独立可信渠道保存。达到 WAIT_OWNER 后，用严格权限将签名回执导出到新文件。复核人使用事前 PIN 和原始文件验证。

```sh
node receipt.mjs pin "$S" "$R"
# 等待受控执行及核验完成
umask 077
node receipt.mjs export "$S" "$R" > task.receipt
node receipt.mjs verify task.receipt "$R" "$PIN" "$F"
```

签名回执只能证明历史快照。本地观察由操作员签署，只有 witness/1 强制要求外部审查人密钥。签名不证明 Git 提交属实、当前权限有效或已获发布许可。

## 安装与回退

解压即可运行。若需独立安装，先运行 `mkdir -m 700 ../operator`，再运行 `node install.mjs install ../operator/a9-devstack`。进入安装目录，用绝对路径指定外部账本。停机后从原分发包运行 `node install.mjs uninstall ../operator/a9-devstack`。文件被修改或目录存在额外内容会阻断卸载，外置账本保留。

**从 0.x 升级**时，新任务使用新目录。第 2 版策略改变了操作器摘要。历史任务用原版本接续。不要替换旧摘要，不要强制降级异常数据。见[迁移及回退](RFE.md)。

参见[安全边界](SECURITY.md)、[Windows 实验条件](WINDOWS.md)、[第三方归属](THIRD_PARTY.md)、[贡献指南](CONTRIBUTING.md)与[引用方式](CITATION.cff)。代码与文档采用 [MIT 许可证](LICENSE)。A9 商标和标志保留权利。官方发行包名为 `A9-DevStack-1.0.0.zip`。
