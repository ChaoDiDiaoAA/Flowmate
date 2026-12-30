# PLAN — Flowmate 四端正式前端实施清单

> 任务 ID 为 FM-113 验收交接，业务规格沿用第二节逐项链接的 Issue，独立实施计划沿用各自 PLAN。基线为 `b5eedaa` 及初验时的本地工作区。清单已确认，研发阶段已完成。初验基线和原始断言保留供对照。
> [DEVELOP.md](../../../architecture/DEVELOP.md#surface-tasks) · [任务图](../../../architecture/issue-dag.html) · [verify-flowmate](../../../../.agents/skills/verify-flowmate/SKILL.md) · [FM-113 验收报告](results.md)

[桌面端](#desktop) · [B 端](#business) · [C 端](#personal) · [移动端](#mobile) · [附加路由](#routes) · [跨端交付](#cross)

## 1. 实施目标与边界

**交付复核。** 参见[逐页差异](../../issue-FM-109/visual-parity/windows-20261229/U02/FM-109-TC-01/results.md)及[原型与移动实测](../../issue-FM-112/release-verification/windows-20261229/U02/FM-112-TC-01/results.md)。各节中的原始检查项保留编制时状态，完成情况以每项实测为准。 本轮结束设计调整，保留原型未实点的记录。下表按[正式产品初验](initial/pages.csv)统计。实施前用同一组样本复现，避免把有功能的空态误判为占位。

| 终端 | 主入口 | 初验发现 | 首批可现场演示的用户操作 |
|---|---:|---|---|
| 桌面端 | 14 | 13 页布局有差异，OA 入口受限 | 选择原件，查历史版本，从财务入口核对同一申请。 |
| B 端 | 14 | 12 页占位，2 页部分可见 | 选批次，按票项核金额，向经办人指派补件。 |
| C 端 | 10 | 5 页占位，5 页部分可见 | 由本人待办查看原票，补件后查回原回执。 |
| 移动端 | 15 | 8 页占位，7 页部分可见 | 触控打开原件，返回保留进度，断网重连只查原操作。 |

25 个主入口占位，加上单列的 `/b/team`，共 26 条 Web 占位路由。39 个 Web 主入口加 3 条附加路由，共 42 条。桌面端 14 个入口另验。

- 视觉布局、导航与控件以[静态站](https://flowmate.yycai.top/)及[本地静态资源](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/)为第一依据。优先复用可直接使用的样式、图标和布局。打包文件用于定位原交互，禁止将静态演示运行时、假回执和模拟身份接入正式客户端。
- 按[四端方案](../../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md)与[架构](../../../architecture/ARCHITECTURE_AND_PLAN.md)补齐业务、权限和异常路径。四端无登录设置，保留服务端鉴权、桌面受限桥和原有角色边界。
- 每个页面核对组件拆分、构建与类型检查、接口契约、可调试的错误反馈、性能及基础测试。共用控件与数据访问，保留各端的入口、键盘和触控差异。
- 不继续调色或追逐像素百分比。本清单不改任务图、发布 Issue 或恢复自动开发。初验拟定的 FM-114～118 尚无对应本地规格，不能替代下列已发布任务。

## 2. 任务依赖与交付顺序

GitHub 核对日为 2026-12-28。#232 已关闭。#233～#235 已关闭但仍须核对正式页面。#236 已认领并留有未提交改动，优先保留现场。#237～#254 均为 Open。下表 U 编号仅用于清单索引，各 PLAN 内部单元编号保持不变。

| 单元 / PR | 唯一规格与独立计划 | Wave | 前置 | 文件所有权与主路径 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|
| U01 · 已关复核 | [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233) · [FM-091](../../../issue/FM-091-接入桌面工作台快捷指令与非登录设置.md) · [PLAN](../../../plans/v2.2/FM-091-PLAN.md) | W13 | FM-090 | W13-D · `apps/desktop/renderer/src/app.tsx` | FM-091-AC-01、02 | R61 |
| U02 · 已关复核 | [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234) · [FM-092](../../../issue/FM-092-在桌面恢复会话分支历史依据与活动记录.md) · [PLAN](../../../plans/v2.2/FM-092-PLAN.md) | W13 | FM-091 | W13-D · `apps/desktop/renderer/src/session-directory.tsx` | FM-092-AC-01、02 | R62 |
| U03 · 已关复核 | [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235) · [FM-093](../../../issue/FM-093-在桌面恢复原位置的持续事项和设备许可.md) · [PLAN](../../../plans/v2.2/FM-093-PLAN.md) | W13 | FM-091 | W13-D · `apps/desktop/renderer/src/personal-agent.tsx` | FM-093-AC-01、02 | R63 |
| U04 · 暂停 | [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236) · [FM-094](../../../issue/FM-094-串联桌面发票原件历史与财务审批核验.md) · [PLAN](../../../plans/v2.2/FM-094-PLAN.md) | W13 | FM-091 | W13-D · `apps/desktop/renderer/src/invoice-page.tsx` | FM-094-AC-01、02 | R64 |
| U05 · 待实施 | [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237) · [FM-095](../../../issue/FM-095-核对桌面研究计划与授权记忆的来源.md) · [PLAN](../../../plans/v2.2/FM-095-PLAN.md) | W13 | FM-091 | W13-D · `apps/desktop/renderer/src/research.tsx` | FM-095-AC-01、02 | R65 |
| U06 · 待实施 | [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) · [FM-096](../../../issue/FM-096-接入桌面配置与评测并验收十四个入口.md) · [PLAN](../../../plans/v2.2/FM-096-PLAN.md) | W13 | FM-091、FM-092、FM-093、FM-094、FM-095 | W13-G20 · `apps/desktop/renderer/src/model-manager.tsx` | FM-096-AC-01、02 | R67 |
| U07 · 待实施 | [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239) · [FM-097](../../../issue/FM-097-接通企业工作台资料台账和批次指派.md) · [PLAN](../../../plans/v2.2/FM-097-PLAN.md) | W14 | FM-090 | W14-B · `apps/web/src/routes/b/ledger/` | FM-097-AC-01、02 | R61 |
| U08 · 待实施 | [#240](https://github.com/ChaoDiDiaoAA/Flowmate/issues/240) · [FM-098](../../../issue/FM-098-接通财务核验异常处置与企业工作区.md) · [PLAN](../../../plans/v2.2/FM-098-PLAN.md) | W14 | FM-097 | W14-B · `apps/web/src/routes/b/oa/` | FM-098-AC-01、02 | R63 |
| U09 · 待实施 | [#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241) · [FM-099](../../../issue/FM-099-交付企业模型评测资源与个人偏好入口.md) · [PLAN](../../../plans/v2.2/FM-099-PLAN.md) | W14 | FM-098 | W14-B · `apps/web/src/routes/b/configuration/` | FM-099-AC-01、02 | R66 |
| U10 · 待实施 | [#242](https://github.com/ChaoDiDiaoAA/Flowmate/issues/242) · [FM-100](../../../issue/FM-100-让经办人从待办核对原票补料并领取结果.md) · [PLAN](../../../plans/v2.2/FM-100-PLAN.md) | W14 | FM-090 | W14-P · `apps/web/src/routes/c/work/` | FM-100-AC-01、02 | R62 |
| U11 · 待实施 | [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243) · [FM-101](../../../issue/FM-101-接通个人送审修订会话研究与记忆.md) · [PLAN](../../../plans/v2.2/FM-101-PLAN.md) | W14 | FM-100 | W14-P · `apps/web/src/routes/c/oa/` | FM-101-AC-01、02 | R64 |
| U12 · 待实施 | [#244](https://github.com/ChaoDiDiaoAA/Flowmate/issues/244) · [FM-102](../../../issue/FM-102-接入移动菜单待办票据与单页原件复核.md) · [PLAN](../../../plans/v2.2/FM-102-PLAN.md) | W14 | FM-101 | W14-P · `apps/web/src/routes/mobile/intake/` | FM-102-AC-01、02 | R65 |
| U13 · 待实施 | [#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245) · [FM-103](../../../issue/FM-103-完成手机本人审批与弱网回执恢复.md) · [PLAN](../../../plans/v2.2/FM-103-PLAN.md) | W14 | FM-102 | W14-P · `apps/web/src/routes/mobile/oa/` | FM-103-AC-01、02 | R66 |
| U14 · 待实施 | [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) · [FM-104](../../../issue/FM-104-接入移动助手偏好并验收全部 Web 路由.md) · [PLAN](../../../plans/v2.2/FM-104-PLAN.md) | W14 | FM-099、FM-103 | W14-G21 · `apps/web/src/routes/mobile/workspace/` | FM-104-AC-01、02 | R68 |

```mermaid
flowchart TD
  G19["G19 · #232"] --> D["桌面 #233 已关闭"]
  D --> DT["#234、#235 已关闭，#236、#237 待交付"]
  DT --> G20["G20 · #238"]
  G19 --> B["B 端 #239 → #240 → #241"]
  G19 --> P["C 端 #242 → #243"]
  P --> M["移动端 #244 → #245"]
  B --> G21["G21 · #246"]
  M --> G21
  G20 --> W["W15 跨端 → W16 体验 → W17 回归"]
  G21 --> W
```

- 阻断步骤。先核对 #236 现有改动和各 PLAN 允许范围。已关闭的三项若缺正式页面，按原 AC 核对证据，超出原范围的差异独立补规格，不塞进 #236。
- 并行工作流。桌面、B 端、个人端三条泳道可按现有前置并行。C 端与移动端共用个人泳道，先 C 后移动。同泳道串行，单一工作目录，不建额外 worktree。
- 共享可变状态。导航注册、布局、主题、服务契约、构建目录和跨端驱动由协调员串行处理。#246 在 #241、#245 后统一接线。跨端验收等待 #238、#246。
- 最小安全拆分。先用真实路由完成一条完整业务路径，再按同端复用组件。第三节的复用项按静态资源名定位，不扩大任何 Issue 的文件边界。

## 3. 可验证实施单元（每个 U/PR 复制一份）

每个入口标注“已对照”表示已在正式产品核对浅、深主题。路由后的状态为初验发现。当前差异见[53 页实测](../../issue-FM-109/visual-parity/windows-20261229/U02/FM-109-TC-01/results.md)。分支与未验证项按各节结果及[关键路径](routes-recheck.csv)查阅。

<a id="desktop"></a>

**桌面端 · Electron，14 个入口**

### U01 — 接入桌面工作台快捷指令与非登录设置

[#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233) · [FM-091](../../../issue/FM-091-接入桌面工作台快捷指令与非登录设置.md) · [PLAN](../../../plans/v2.2/FM-091-PLAN.md) · [PR #272](https://github.com/ChaoDiDiaoAA/Flowmate/pull/272) 已合并 · [实测](../../issue-FM-091/desktop-shell/windows-20261228/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-090，核对前置合并和实机证据。
- AC · FM-091-AC-01、FM-091-AC-02。
- Files · `apps/desktop/renderer/src/app.tsx`、`apps/desktop/renderer/src/settings-workbench.tsx`、`apps/desktop/renderer/src/panel-layout.tsx`、`apps/desktop/renderer/src/styles.css`、`tests/desktop/desktop-shell.integration.test.ts`、`apps/desktop/renderer/src/main.tsx`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · DT-01 新建对话<br>`Electron · 新建对话` · 初验 布局有差异 | [Welcome-BKT3PTGP.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Welcome-BKT3PTGP.js)、`.welcome`、`.navitem` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-46) | 从侧栏点新建对话，选择目录、名称和原件。取消后不增加会话，确认只创建一次，首页展示晨报和原件依据。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-navigation.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · window.flowmate.getState()、readWorkspace() 读取当前状态。createSession 按已选归属创建。openDesktop(view,mode,revision,current) 拒绝旧代次，未连接时仅留恢复和设置。
- [ ] Observable result · 真实 Electron 冷启后直接进入本机工作台。Ctrl+K 开启快捷指令，进入设置、诊断、返回。取消新对话后核对原会话和焦点。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-shell.integration.test.ts ./tests/desktop/desktop-navigation.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-091/desktop-shell/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-091-AC-02。服务断线时禁用不可执行入口，恢复连接后旧选择不自动生效。检查无障碍树和菜单无登录、退出业务账号或账号切换。
- [ ] Commit/PR · 回查原合并记录及证据，差异另列。

</details>

### U02 — 在桌面恢复会话分支历史依据与活动记录

[#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234) · [FM-092](../../../issue/FM-092-在桌面恢复会话分支历史依据与活动记录.md) · [PLAN](../../../plans/v2.2/FM-092-PLAN.md) · [PR #274](https://github.com/ChaoDiDiaoAA/Flowmate/pull/274) 已合并 · [实测](../../issue-FM-092/desktop-sessions/windows-20261228/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-091，核对前置合并和实机证据。
- AC · FM-092-AC-01、FM-092-AC-02。
- Files · `apps/desktop/renderer/src/session-directory.tsx`、`apps/desktop/renderer/src/session-history.tsx`、`apps/desktop/renderer/src/session-details.tsx`、`apps/desktop/renderer/src/session-compaction.tsx`、`apps/desktop/renderer/src/activity.tsx`、`apps/desktop/renderer/src/folders/`、`apps/desktop/renderer/src/input-commands.tsx`、`tests/desktop/desktop-sessions.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · DT-08 工作区<br>`Electron · 会话` · 初验 布局有差异 | [View-UHHLIXQR.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-UHHLIXQR.js)、`.cabinet`、`.cabrow` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-219) | 左侧目录、中间会话和右侧依据联动。切空目录、归档和恢复时保留会话身份，撤权后清除旧内容。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · window.flowmate.listSessions、querySessionHistory、branchSession、forkSession、listActivity 使用原 sessionId 和记录定位。回看返回旧消息与工具证据，创建分支只能带获准上下文。
- [ ] Observable result · 打开 S98 写草稿，进入活动记录再返回。以第 2 条消息创建分支，原会话、审批与来源不变。核对新会话只创建一次。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-sessions.integration.test.ts ./tests/workspace/session-navigation.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-092/desktop-sessions/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-092-AC-02。整理模型失效、撤销某来源和同名目录重建逐项复验。历史可回看已授权部分，工具调用和额外推理计数均为零。
- [ ] Commit/PR · 回查原合并记录及证据，差异另列。

</details>

### U03 — 在桌面恢复原位置的持续事项和设备许可

[#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235) · [FM-093](../../../issue/FM-093-在桌面恢复原位置的持续事项和设备许可.md) · [PLAN](../../../plans/v2.2/FM-093-PLAN.md) · [PR #275](https://github.com/ChaoDiDiaoAA/Flowmate/pull/275) 已合并 · [实测](../../issue-FM-093/desktop-agent/windows-20261228/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-091，核对前置合并和实机证据。
- AC · FM-093-AC-01、FM-093-AC-02。
- Files · `apps/desktop/renderer/src/personal-agent.tsx`、`apps/desktop/renderer/src/personal-configuration.tsx`、`apps/desktop/renderer/src/personal-desktop-actions.tsx`、`apps/desktop/renderer/src/personal-browser-actions.tsx`、`apps/desktop/renderer/src/pa-recovery/`、`apps/desktop/renderer/src/pa-resource-transfer/`、`apps/desktop/renderer/src/pa-delivery/`、`apps/desktop/renderer/src/cloud-queue.tsx`、`apps/desktop/renderer/src/subagents.tsx`、`tests/desktop/desktop-agent.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · DT-02 Personal Agent<br>`Electron · Personal Agent` · 初验 布局有差异 | [View-JX2VB3GG.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-JX2VB3GG.js)、`.pa-switch`、`.pa-box` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-68) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-69) | 区分本机与自托管，展示运行位置与恢复中心。中断后先停稳，核对剩余额度，再由用户继续原事项。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/attempt-recovery.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · invoiceWorks.get、timeline、continueWork、queryOperation 与 personalTasks.stop 以 workId、itemId、expectedAttemptId 及宿主绑定为准。设备许可仅限原目标和本次操作。
- [ ] Observable result · 在本机与自托管准备同号事项。核对批次 07 停稳后仍余 10/16 次模型调用。从已确认的 2/4 分块续传，回执查回不重复交付。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-agent.integration.test.ts ./tests/finance/attempt-recovery.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-093/desktop-agent/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-093-AC-02。断连、换卷、目标重绑、资源版本变化和过期许可各测一次。未重新授权或旧执行未停稳时不恢复，子任务不得突破原预算。
- [ ] Commit/PR · 回查原合并记录及证据，差异另列。

</details>

### U04 — 串联桌面发票原件历史与财务审批核验

[#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236) · [FM-094](../../../issue/FM-094-串联桌面发票原件历史与财务审批核验.md) · [PLAN](../../../plans/v2.2/FM-094-PLAN.md) · [PR #276](https://github.com/ChaoDiDiaoAA/Flowmate/pull/276) 已合并 · [实测](../../issue-FM-094/desktop-invoices/windows-20261228-202603/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-091，核对前置合并和实机证据。
- AC · FM-094-AC-01、FM-094-AC-02。
- Files · `apps/desktop/renderer/src/invoice-page.tsx`、`apps/desktop/renderer/src/workspace.tsx`、`apps/desktop/renderer/src/processing-history.tsx`、`apps/desktop/renderer/src/invoice-ledger/`、`apps/desktop/renderer/src/oa/`、`apps/desktop/renderer/src/desktop-navigation/approval-entry.tsx`、`tests/desktop/desktop-invoices.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · DT-03 OA 审批<br>`Electron · 快捷指令 → OA 审批（禁用）` · 初验 入口受限 | [oa/style.css](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/style.css)、[oa/ui.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/ui.js)、`.oa-row` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-110) | 财务角色从常驻入口和快捷指令进入 OA。打开 FM-232 查回 DT-832，取消不写入，未授权时显示原因。 |
| 已对照 · DT-04 发票<br>`Electron · 发票` · 初验 布局有差异 | [invoice/widgets.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/widgets.js)、`.iv-launch` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-164) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-165) | 从批次金额下钻两张票。切换筛选后已接受项只计一次，候选版本与原件版本分别显示。 |
| 已对照 · DT-05 原件工作台<br>`Electron · 工作区` · 初验 布局有差异 | [invoice/desk.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/desk.js)、`.iv-paper`、`.iv-form` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-199) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-200) | 原件工作台独立于会话目录。切换 A/B 票、翻页、定位字段，迟到的旧响应不覆盖新票。 |
| 已对照 · DT-06 处理历史<br>`Electron · 处理历史` · 初验 布局有差异 | [View-3GGVM7DJ.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-3GGVM7DJ.js)、`.detail-scope` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-202) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-203) | 同一票项分别打开结果版本与操作流水。选择旧版本只读回看，返回后保留筛选。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/finance-view.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · chooseAndImportInvoices、readDocumentPage、queryJobCandidate、queryInvoiceCandidateOperation 按文档版本读取。approvalQuery 仅以受限 path、scope、revision、key 核验。返回 202 为排队。
- [ ] Observable result · 选择 A-001，核对原件 v1 与已接受候选 v2。查 FM-232 只命中 DT-832，金额 38400 分。取消核验后没有新操作。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-invoices.integration.test.ts ./tests/oa/finance-view.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-094/desktop-invoices/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-094-AC-02。A/B 快速切换、文件缺失和服务代次变化时旧原件与意见不得回显。重复核验合并，禁止调用送审和停写命令。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

### U05 — 核对桌面研究计划与授权记忆的来源

[#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237) · [FM-095](../../../issue/FM-095-核对桌面研究计划与授权记忆的来源.md) · [PLAN](../../../plans/v2.2/FM-095-PLAN.md) · [PR #279](https://github.com/ChaoDiDiaoAA/Flowmate/pull/279) 已合并 · [实测](../../issue-FM-095/desktop-research/windows-20261228-2201/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-091，核对前置合并和实机证据。
- AC · FM-095-AC-01、FM-095-AC-02。
- Files · `apps/desktop/renderer/src/research.tsx`、`apps/desktop/renderer/src/memory.tsx`、`apps/desktop/renderer/src/openviking-management.tsx`、`apps/desktop/renderer/src/openviking-operation-form.tsx`、`apps/desktop/renderer/src/openviking-workbench-results.tsx`、`apps/desktop/renderer/src/work-memory/`、`tests/desktop/desktop-research.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · DT-07 深度研究<br>`Electron · 深度研究` · 初验 布局有差异 | [View-JT3E4UX3.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-JT3E4UX3.js)、`.rs-quote`、`.rs-link` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-205) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-206) | 按编号区分待规划、已中断和已完成。恢复同一研究，从报告引文回到对应来源页。 |
| 已对照 · DT-14 长期记忆<br>`Electron · OpenViking` · 初验 布局有差异 | [View-OF6ADPCW.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-OF6ADPCW.js)、`.act-line` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-318) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-319) | 先显示当前目录偏好、来源和召回状态。暂停后新回答不召回，普通用户不进入管理员连接管理。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/research/research-reports.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · createResearchTask、queryResearchPlan、listResearchSources、listResearchReports 按 researchId 和版本定位。memory.search、updatePolicy 绑定原工作区及会话或事项，检索异常保留可读历史。
- [ ] Observable result · 确认计划 v2，处理到 2/3 后停止再恢复。进入报告复查来源，在同名目录下确认一次偏好，暂停后新回答不再召回。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-research.integration.test.ts ./tests/research/research-reports.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-095/desktop-research/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-095-AC-02。来源撤权或 OpenViking 离线时移除正文，不切到其他后端。遗忘后原会话存在，检索和后续模型输入不含该偏好。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

### U06 — 接入桌面配置与评测并验收十四个入口

[#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) · [FM-096](../../../issue/FM-096-接入桌面配置与评测并验收十四个入口.md) · [PLAN](../../../plans/v2.2/FM-096-PLAN.md) · [PR #282](https://github.com/ChaoDiDiaoAA/Flowmate/pull/282) 已合并 · [实测](../../issue-FM-096/desktop-delivery/windows-20261229-0032/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-091、FM-092、FM-093、FM-094、FM-095，核对前置合并和实机证据。
- AC · FM-096-AC-01、FM-096-AC-02。
- Files · `apps/desktop/renderer/src/model-manager.tsx`、`apps/desktop/renderer/src/evaluation.tsx`、`apps/desktop/renderer/src/evaluation-loop.tsx`、`apps/desktop/renderer/src/evaluation-models.tsx`、`apps/desktop/renderer/src/prompt.tsx`、`apps/desktop/renderer/src/prompt-optimizer.tsx`、`apps/desktop/renderer/src/skills.tsx`、`apps/desktop/renderer/src/extensions.tsx`、`apps/desktop/renderer/src/app.tsx`、`tests/desktop/desktop.e2e.test.ts`、`tests/desktop/desktop-delivery.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · DT-09 模型<br>`Electron · 模型` · 初验 布局有差异 | [View-5VGXEI2R.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-5VGXEI2R.js)、`.provider-box` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-256) | 区分普通、执行和评分用途。展开连接设置、测试并取消，超时不覆盖旧配置。 |
| 已对照 · DT-10 评测<br>`Electron · 评测` · 初验 布局有差异 | [View-B4BBAMLS.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-B4BBAMLS.js)、`.score-caption` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-266) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-267) | 从结果概览进入用例、证据和评分。取消试验后不再执行，旧报告仍可查。 |
| 已对照 · DT-11 提示词<br>`Electron · 提示词` · 初验 布局有差异 | [View-YVJI2HNN.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-YVJI2HNN.js)、`.feature-field` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-283) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-284) | 从指令版本进入对比，编辑缺件说明、预览、取消。过期保存须提示冲突并保留草稿。 |
| 已对照 · DT-12 技能<br>`Electron · 技能` · 初验 布局有差异 | `.feature-row`、`.feature-field`、[View-D2GTKYEY.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-D2GTKYEY.js) | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-294) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-295) | 按技能名称和启停状态筛选。查看契约及试用范围，取消停用不改变列表。 |
| 已对照 · DT-13 扩展<br>`Electron · 扩展` · 初验 布局有差异 | [View-NKVSDEEH.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-NKVSDEEH.js)、`.feature-link` | [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-303) / [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-304) | 从扩展命令进入命令清单。依赖缺失时解释原因，释放实例另行确认且仅作用于选中会话。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-large-records.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · listModelCatalog、callProvider、saveSettings 按用途生效。previewEvaluation、startEvaluation、cancelEvaluation、exportEvaluation 分别核对试验号。调用 queryRunResources、listResources、disposeSessionExtensions 不改变旧运行绑定。
- [ ] Observable result · 真实 Electron 依次操作 14 个入口、双主题和快捷返回。用合成模型探测、试评、预览版本与技能、释放指定扩展，确认历史运行未改变。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-delivery.integration.test.ts ./tests/desktop/evaluation-large-records.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-096/desktop-delivery/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-096-AC-02。断开供应商、取消试验、提交旧版和释放使用中实例。保留已完成样本，未评分不填零。桌面启动、记录、事项、原件与研究复验后才通过 G20。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

<a id="business"></a>

**B 端 · 团队财务，14 个入口**

### U07 — 接通企业工作台资料台账和批次指派

[#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239) · [FM-097](../../../issue/FM-097-接通企业工作台资料台账和批次指派.md) · [PLAN](../../../plans/v2.2/FM-097-PLAN.md) · [PR #280](https://github.com/ChaoDiDiaoAA/Flowmate/pull/280) 已合并 · [实测](../../issue-FM-097/business-ledger/windows-20261228-2223/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-090，核对前置合并和实机证据。
- AC · FM-097-AC-01、FM-097-AC-02。
- Files · `apps/web/src/routes/b/ledger/`、`apps/web/src/components/b/intake/`、`apps/web/src/ledger/`、`apps/web/src/materials/`、`apps/web/src/works/`、`apps/web/src/disposition/`、`apps/web/src/batch-controls/`、`tests/web/business-ledger.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · B-01 工作台<br>`/b/home` · 初验 占位页 | [View-BP3CVT3U.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-BP3CVT3U.js)、`.business199` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-46) | 展示团队汇总、批次金额及待办队列。票面总额与可交付额分列，选择批次后列表按批次更新。 |
| 已对照 · B-02 资料库<br>`/b/library` · 初验 占位页 | [View-VUHTRYGT.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-VUHTRYGT.js)、`.feature-field` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-64) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-65) | 登记资料，查看文件、解析状态和原件版本。返回保持原事项，重命名和删除按正式权限判断。 |
| 已对照 · B-03 发票台账<br>`/b/invoices` · 初验 占位页 | [invoice/widgets.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/widgets.js)、[invoice/desk.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/desk.js) | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-69) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-70) | 按状态、销售方和票号查账。核对候选、逐票处置和金额，切换条件清除旧游标。 |
| 已对照 · B-04 批量事项<br>`/b/work` · 初验 占位页 | [View-JX2VB3GG.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-JX2VB3GG.js)、`.pa-box` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-95) | 创建批次并指派具体票项。进度按票更新，撤权后经办端不再显示受限材料。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/ledger-amounts.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。GET /api/v1/ledger?currency=CNY 支持 workId、q、cursor。POST /api/v1/works 传 personalAgentId、expectedAgentRevision、goal、documents。PATCH /api/v1/works/{id}/items/{item}/todos/{todo} 传 assigneeId。POST W/invoices/{id}/reviews 另验 reviewer。
- [ ] Observable result · 在 Chrome 创建批次 07。按新版情景核对 A-001 已接受 11300 分，B-002 待补。由汇总钻取、切筛选、指派再返回，已接受金额只计算一次。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/business-ledger.integration.test.ts ./tests/finance/ledger-amounts.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-097/business-ledger/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-097-AC-02。重选同一票、旧版本决定和越权指派均不得新增写入。切组织后旧游标不可用。仅有 finance 时不能获得 reviewer 权限。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

### U08 — 接通财务核验异常处置与企业工作区

[#240](https://github.com/ChaoDiDiaoAA/Flowmate/issues/240) · [FM-098](../../../issue/FM-098-接通财务核验异常处置与企业工作区.md) · [PLAN](../../../plans/v2.2/FM-098-PLAN.md) · [PR #284](https://github.com/ChaoDiDiaoAA/Flowmate/pull/284) 已合并 · [实测](../../issue-FM-098/business-reconcile/windows-20261229/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-097，核对前置合并和实机证据。
- AC · FM-098-AC-01、FM-098-AC-02。
- Files · `apps/web/src/routes/b/oa/`、`apps/web/src/routes/b/workspace/`、`apps/web/src/components/b/finance/`、`apps/web/src/approval-status/`、`apps/web/src/attempts/`、`apps/web/src/delegation/`、`apps/web/src/timeline/`、`tests/web/business-reconcile.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · B-05 OA 审批<br>`/b/oa` · 初验 部分界面可见 | [oa/style.css](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/style.css)、`.oa-content`、`.oa-row` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-128) | 按平台筛选团队审批。核验原单，显示双人复核进度。停写仅对独立授权角色开放。 |
| 已对照 · B-06 深度研究<br>`/b/research` · 初验 占位页 | [View-JT3E4UX3.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-JT3E4UX3.js)、`.rs-line` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-182) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-183) | 从计划到进度、报告和来源逐层返回，撤销材料权限后不保留原文预览。 |
| 已对照 · B-07 工作区<br>`/b/workspace` · 初验 部分界面可见 | [View-UHHLIXQR.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-UHHLIXQR.js)、`.cabinet`、`.record-name` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-195) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-196) | 选择私人目录并打开会话。切换同名目录不串历史，返回保留原消息与证据定位。 |
| 已对照 · B-08 运行透视<br>`/b/runs` · 初验 占位页 | [View-34LJBJ3J.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-34LJBJ3J.js)、[Controls-AQKLSPEH.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Controls-AQKLSPEH.js) | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-226) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-227) | 时间线展开子任务、工具和请求追踪。从结果回到原会话，禁止重放历史调用。 |
| 已对照 · B-14 长期记忆<br>`/b/memory` · 初验 占位页 | [View-OF6ADPCW.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-OF6ADPCW.js)、`.act-line` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-294) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-295) | 检索当前范围记忆并核对来源，暂停和遗忘分开确认，撤权后不能继续查看。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/finance-view.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。GET O/claims?provider=feishu 返回 items、next。POST O/claims/{id}/reconcile 传 revision，202 仅核验排队。POST O/exceptions/{claimId}/resolve 传 revision、evidenceId。PATCH O/connections/{id} 传 read、send、scope、revision，需 admin。GET /api/v1/runs/{id}/timeline 只读。
- [ ] Observable result · 从 FM-231 追到 S98。对 FM-235 的同一份最新匹配证据由两个隔离财务主体确认，先 HOLD 后 PENDING。具备独立权限时演练停写并继续查原单。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/business-reconcile.integration.test.ts ./tests/oa/finance-view.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-098/business-reconcile/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-098-AC-02。同一人二次确认、过期证据、越权连接和来源撤权分别拒绝。普通财务不见管理操作。回到工作区仍保持原会话和记忆范围。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

### U09 — 交付企业模型评测资源与个人偏好入口

[#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241) · [FM-099](../../../issue/FM-099-交付企业模型评测资源与个人偏好入口.md) · [PLAN](../../../plans/v2.2/FM-099-PLAN.md) · [PR #285](https://github.com/ChaoDiDiaoAA/Flowmate/pull/285) 已合并 · [实测](../../issue-FM-099/business-resources/windows-20261229/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-098，核对前置合并和实机证据。
- AC · FM-099-AC-01、FM-099-AC-02。
- Files · `apps/web/src/routes/b/configuration/`、`apps/web/src/components/b/resources/`、`apps/web/src/model-settings/`、`apps/web/src/evaluation/`、`apps/web/src/evaluation-export/`、`apps/web/src/regression/`、`apps/web/src/prompts/`、`apps/web/src/extensions/`、`tests/web/business-resources.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · B-09 模型<br>`/b/models` · 初验 占位页 | [View-5VGXEI2R.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-5VGXEI2R.js)、`.provider-box` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-231) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-232) | 配置员按用途检查连接。失败保留当前生效值，非配置员不可发起写入。 |
| 已对照 · B-10 评测<br>`/b/evaluation` · 初验 占位页 | [View-B4BBAMLS.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-B4BBAMLS.js)、`.score-caption` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-242) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-243) | 查看评测概览、对比、用例复盘及审核导出。无样本给出原因，不能展示虚构成绩。 |
| 已对照 · B-11 提示词<br>`/b/prompts` · 初验 占位页 | [View-YVJI2HNN.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-YVJI2HNN.js)、`.feature-field` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-259) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-260) | 选择指令和版本，比较草稿、预览并保存。服务返回冲突时保留本次编辑。 |
| 已对照 · B-12 技能<br>`/b/skills` · 初验 占位页 | `.feature-row`、[View-D2GTKYEY.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-D2GTKYEY.js) | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-271) | 切换全部、启用、停用、需处理，核对选中项和列表。试用受作用域限制，数量来自服务。 |
| 已对照 · B-13 扩展<br>`/b/extensions` · 初验 占位页 | [View-NKVSDEEH.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-NKVSDEEH.js)、`.feature-link` | [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-279) / [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-280) | 查看扩展依赖与实例。执行命令和释放实例分开，操作失败不提前显示成功。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · 在 /api/v1 下按 configurator 执行 POST model-profiles/probe、POST prompts/{id}/preview、PATCH extensions/{id}。GET skills 依资源范围。POST evaluations 需 evaluator，POST evaluations/{id}/exports 另需 exporter。
- [ ] Observable result · 在已构建 Web 产物走完 B-01 至 B-14 和 /b/account、/b/team。验证偏好重载、配置生效和历史试验版本不变。团队页只指向授权事项管理或说明范围。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/business-resources.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-099/business-resources/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-099-AC-02。仅财务用户无法改配置或导出评测，未评分保留未知。实例仍在使用时释放失败不显示已释放。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

<a id="personal"></a>

**C 端 · 经办人，10 个入口**

### U10 — 让经办人从待办核对原票补料并领取结果

[#242](https://github.com/ChaoDiDiaoAA/Flowmate/issues/242) · [FM-100](../../../issue/FM-100-让经办人从待办核对原票补料并领取结果.md) · [PLAN](../../../plans/v2.2/FM-100-PLAN.md) · [PR #281](https://github.com/ChaoDiDiaoAA/Flowmate/pull/281) 已合并 · [实测](../../issue-FM-100/personal-handoff/windows-20261228-2231/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-090，核对前置合并和实机证据。
- AC · FM-100-AC-01、FM-100-AC-02。
- Files · `apps/web/src/routes/c/work/`、`apps/web/src/components/c/handoff/`、`apps/web/src/inbox/`、`apps/web/src/supplement/`、`apps/web/src/evidence/`、`apps/web/src/invoice-check/`、`apps/web/src/results/`、`tests/web/personal-handoff.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · C-01 我的待办<br>`/c/todos` · 初验 部分界面可见 | [Start-OKMRJWUD.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Start-OKMRJWUD.js)、`.focus199` | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-38) | 待办重点卡直达本人被指派的原件与补料。用有数据、无待办两组身份验证。 |
| 已对照 · C-02 我的事项<br>`/c/matters` · 初验 部分界面可见 | [View-JX2VB3GG.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-JX2VB3GG.js)、`.pa-hero`、`.pa-box` | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-56) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-57) | 事项页独立显示进度、票项状态与回执，切换筛选后可回到原事项。 |
| 已对照 · C-04 票据复核<br>`/c/review` · 初验 占位页 | [invoice/desk.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/desk.js)、[Review-O5SB4XCW.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Review-O5SB4XCW.js) | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-124) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-125) | 核对原件页、三项金额和候选差异。确认只在授权票项生效，切票后清理上一票意见。 |
| 已对照 · C-05 补充材料<br>`/c/supplement` · 初验 部分界面可见 | [View-BAL7TDX7.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-BAL7TDX7.js)、`.feature-field` | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-147) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-148) | 从待办直达缺件说明和材料预览。取消保留草稿，丢失回执后用原键查回，不重复提交。 |
| 已对照 · C-09 处理结果<br>`/c/result` · 初验 占位页 | [View-CODCLCVR.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-CODCLCVR.js)、[Review-O5SB4XCW.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Review-O5SB4XCW.js) | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-205) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-206) | 按交付版本领取结果并查看补件回执。链接失效后不能下载旧附件。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/work-handoff.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · GET /api/v1/me/todos 与 /api/v1/me/works。POST /api/v1/works/{workId}/items/{itemId}/todos/{todoId}/supplements 传 text、materials 和待办版本。GET /api/v1/me/results/{id}/content?candidateId={candidateId} 再验领取权。
- [ ] Observable result · 从 B-002 待办查看原件，补充材料，提交后模拟响应丢失。按原键查回 v2，列表待复核。A-001 已交付结果仍可独立领取。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/personal-handoff.integration.test.ts ./tests/web/work-handoff.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-100/personal-handoff/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-100-AC-02。转交后旧链接、历史摘要和下载均不可读，未授予复核权时禁止提交接受决定。提交失败保留可编辑内容。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

### U11 — 接通个人送审修订会话研究与记忆

[#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243) · [FM-101](../../../issue/FM-101-接通个人送审修订会话研究与记忆.md) · [PLAN](../../../plans/v2.2/FM-101-PLAN.md) · [PR #286](https://github.com/ChaoDiDiaoAA/Flowmate/pull/286) 已合并 · [实测](../../issue-FM-101/personal-claims/windows-20261229/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-100，核对前置合并和实机证据。
- AC · FM-101-AC-01、FM-101-AC-02。
- Files · `apps/web/src/routes/c/oa/`、`apps/web/src/routes/c/workspace/`、`apps/web/src/components/c/applicant/`、`apps/web/src/research-plan/`、`apps/web/src/research-reports/`、`apps/web/src/history/`、`apps/web/src/memory-policy/`、`apps/web/src/work-memory/`、`tests/web/personal-claims.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · C-03 OA 审批<br>`/c/oa` · 初验 部分界面可见 | [oa/style.css](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/style.css)、`.oa-rows`、`.oa-box` | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-60) | 仅看本人申请。修订 FM-240 后保留 v1 历史，查原单不重发，不出现代批按钮。 |
| 已对照 · C-06 工作区<br>`/c/workspace` · 初验 部分界面可见 | [View-UHHLIXQR.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-UHHLIXQR.js)、`.cabrow` | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-157) | 月末复核和空目录分开。归档一条会话，切主题再恢复，核对编号和列表数量。 |
| 已对照 · C-07 深度研究<br>`/c/research` · 初验 占位页 | [View-JT3E4UX3.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-JT3E4UX3.js)、`.rs-quote` | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-187) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-188) | 按权限只读查看本人研究计划、进度、报告和来源。无权时不可继续执行。 |
| 已对照 · C-08 运行记录<br>`/c/history` · 初验 占位页 | [View-34LJBJ3J.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-34LJBJ3J.js)、[Controls-AQKLSPEH.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Controls-AQKLSPEH.js) | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-200) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-201) | 查看本人处理步骤、失败原因和证据，查看历史不触发重试。 |
| 已对照 · C-10 长期记忆<br>`/c/memory` · 初验 占位页 | [View-OF6ADPCW.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-OF6ADPCW.js)、`.act-line` | [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-208) / [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-209) | 查看绑定文件夹和已确认偏好。检索、暂停和遗忘只影响本人当前范围。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/applicant-view.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。POST O/drafts 输入 workId、itemId、dispositionRequestId、provider、purpose，201 返回 claimId、sessionId、revision、amountMinor。POST O/claims/{id}/revise 传 expectedRevision、expectedSeq、reason。GET /api/v1/me/folders/{id}/memory-policy 仅按本人读取。
- [ ] Observable result · 核对 FM-240 被驳回后，空说明拒绝、201 字可保存、1001 字拒绝。查看 v2 后回读 v1 与 S102。逐一访问 C-01 至 C-10 和 /c/account，核对研究历史只读。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/personal-claims.integration.test.ts ./tests/oa/applicant-view.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-101/personal-claims/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-101-AC-02。并发修订时旧版本收到 412，保留输入。无权限来源不能新建，普通成员不得查看意见原文或团队单。失效后清除搜索结果。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

<a id="mobile"></a>

**移动端 · 触屏与弱网，15 个入口**

### U12 — 接入移动菜单待办票据与单页原件复核

[#244](https://github.com/ChaoDiDiaoAA/Flowmate/issues/244) · [FM-102](../../../issue/FM-102-接入移动菜单待办票据与单页原件复核.md) · [PLAN](../../../plans/v2.2/FM-102-PLAN.md) · [PR #287](https://github.com/ChaoDiDiaoAA/Flowmate/pull/287) 已合并 · [实测](../../issue-FM-102/mobile-intake/windows-20261229/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-101，核对前置合并和实机证据。
- AC · FM-102-AC-01、FM-102-AC-02。
- Files · `apps/web/src/routes/mobile/intake/`、`apps/web/src/routes/mobile/navigation/`、`apps/web/src/components/c/touch/`、`apps/web/src/item-progress/`、`tests/web/mobile-intake.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · M-01 待办<br>`/mobile/todos` · 初验 部分界面可见 | [Start-5RMTBKX5.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Start-5RMTBKX5.js)、`.phone199`、`.pa-entry` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-49) | 待办票卡直达补件与原件。底部导航切回后保持选中项和列表位置。 |
| 已对照 · M-02 发票台账<br>`/mobile/invoices` · 初验 占位页 | [invoice/widgets.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/widgets.js)、`.iv-launch` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-53) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-54) | 用单票卡展示金额、状态与筛选。进入票据再返回，保留筛选及滚动位置。 |
| 已对照 · M-03 资料库<br>`/mobile/library` · 初验 占位页 | [View-VUHTRYGT.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-VUHTRYGT.js)、`.feature-field` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-56) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-57) | 触控打开文件和解析版本，返回资料列表。长文件名、无权预览和失败重试均可操作。 |
| 已对照 · M-04 我的事项<br>`/mobile/matters` · 初验 部分界面可见 | `.pa-entry`、`.pa-box` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-61) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-62) | 按本人事项展示票组、进度和回执。后台恢复后不重复派发操作。 |
| 已对照 · M-06 处理<br>`/mobile/process` · 初验 部分界面可见 | [invoice/desk.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/desk.js)、`.iv-form` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-129) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-130) | 单页完成选票、核对金额和预览。软键盘开启时仍能取消或确认，防止重复提交。 |
| 已对照 · M-07 原件<br>`/mobile/original` · 初验 占位页 | [invoice/desk.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/desk.js)、`.iv-paper` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-160) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-161) | 逐页查看原件并定位字段。返回时保持票号、页码和未提交内容。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/work-handoff.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。GET /api/v1/me/works/{id}、GET /api/v1/documents/{id}/pages/{page}。POST W/invoices 传单个 file 或 originalId，201 返回 invoiceId、documentVersion、state。上传不等于处置。
- [ ] Observable result · 在 Chrome 设备模拟 390×844、360×800 打开全部功能。选待办再选 PDF、PNG、JPEG，核对单文件 10 MiB 上限。切票返回列表，保留筛选和位置。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/mobile-intake.integration.test.ts ./tests/web/work-handoff.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-102/mobile-intake/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-102-AC-02。取消文件选择不创建草稿。空文件或错误格式 415，超限 413。无权对象不可预览，不调用仅 finance 可查的进度接口。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

### U13 — 完成手机本人审批与弱网回执恢复

[#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245) · [FM-103](../../../issue/FM-103-完成手机本人审批与弱网回执恢复.md) · [PLAN](../../../plans/v2.2/FM-103-PLAN.md) · [PR #288](https://github.com/ChaoDiDiaoAA/Flowmate/pull/288) 已合并 · [实测](../../issue-FM-103/mobile-approval/windows-20261229/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-102，核对前置合并和实机证据。
- AC · FM-103-AC-01、FM-103-AC-02。
- Files · `apps/web/src/routes/mobile/oa/`、`apps/web/src/routes/mobile/receipts/`、`apps/web/src/components/c/mobile-approval/`、`tests/web/mobile-approval.integration.test.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · M-05 OA 审批<br>`/mobile/oa` · 初验 部分界面可见 | [oa/style.css](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/style.css)、`.oa-row`、`.oar-modal` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-65) | 查回 FM-232 后重开仍显示 DT-832。另测 FM-240 修订后断网重连，仅查询原操作。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/applicant-view.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。POST O/drafts/{id}/preview 传 expectedRevision，200 返回 confirmation、expiresAt、amountMinor。POST O/drafts/{id}/confirm 另传有效 confirmation，202 返回 operationId、state=QUEUED。GET O/operations/by-key?key={key} 仅查本人。
- [ ] Observable result · 在 Chrome 设备模拟中从 FM-240 v1 修订。确认后立即断网，重连后只查询，查回 FS-840-v2，关闭后列表为 S102 v2、S98 v1。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/mobile-approval.integration.test.ts ./tests/oa/applicant-view.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-103/mobile-approval/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-103-AC-02。确认已过期则重读预览。双击与切后台不新增第二条发送意图。旧版只读，软键盘不遮挡操作按钮。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

### U14 — 接入移动助手偏好并验收全部 Web 路由

[#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) · [FM-104](../../../issue/FM-104-接入移动助手偏好并验收全部 Web 路由.md) · [PLAN](../../../plans/v2.2/FM-104-PLAN.md) · [PR #289](https://github.com/ChaoDiDiaoAA/Flowmate/pull/289) 已合并 · [实测](../../issue-FM-104/web-integration/windows-20261229-104/results.md)。

<details>
<summary>查看依赖、验收编号和文件范围</summary>

- Depends on · FM-099、FM-103，核对前置合并和实机证据。
- AC · FM-104-AC-01、FM-104-AC-02。
- Files · `apps/web/src/routes/mobile/workspace/`、`apps/web/src/skills/`、`apps/web/src/account/`、`apps/web/src/assistant/`、`apps/web/src/navigation/entries.ts`、`apps/web/src/layout/`、`apps/web/src/folders/`、`apps/web/src/session-directory/`、`apps/web/src/sessions/`、`apps/web/src/preferences/`、`apps/web/src/folder-removal/`、`apps/web-api/src/oa/history.ts`、`tests/web/web-navigation.integration.test.ts`、`apps/web-api/src/access/visible.ts`、`apps/web-api/src/entry.ts`。具体归属和操作类型见原 PLAN 的 F 表。

</details>

| 正式入口与初验 | 静态复用位置 | Figma | 页面操作与通过条件 |
|---|---|---|---|
| 已对照 · M-08 工作区<br>`/mobile/workspace` · 初验 部分界面可见 | [View-UHHLIXQR.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-UHHLIXQR.js)、`.cabrow` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-164) | 目录选中会话后进入助手。返回恢复原目录与位置，撤权后不展示已缓存消息。 |
| 已对照 · M-09 深度研究<br>`/mobile/research` · 初验 占位页 | [View-JT3E4UX3.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-JT3E4UX3.js)、`.rs-link` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-195) | 用触控查看任务进度和授权来源。区分待规划、中断、已完成，回到同一研究。 |
| 已对照 · M-10 运行透视<br>`/mobile/runs` · 初验 占位页 | [View-34LJBJ3J.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-34LJBJ3J.js)、[Controls-AQKLSPEH.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/Controls-AQKLSPEH.js) | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-208) | 展开运行时间线与步骤明细。切后台恢复后回到原运行，不重复调用。 |
| 已对照 · M-11 结果<br>`/mobile/result` · 初验 占位页 | [View-CODCLCVR.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-CODCLCVR.js)、`.mobilemain` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-213) | 查看交付版本、补件记录和领取状态。未交付时隐藏下载操作。 |
| 已对照 · M-12 长期记忆<br>`/mobile/memory` · 初验 占位页 | [View-OF6ADPCW.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-OF6ADPCW.js)、`.act-line` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-216) | 检查当前目录和记忆授权。暂停召回后换会话，确认原始范围未扩大。 |
| 已对照 · M-13 技能<br>`/mobile/skills` · 初验 占位页 | [View-D2GTKYEY.js](../../../Flowmate-Cloudflare-Pages-v2.2.8/assets/View-D2GTKYEY.js)、`.contract` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-231) | 按状态查找技能并查看契约。区分没有匹配与加载失败，触控取消后保留筛选。 |
| 已对照 · M-14 助手<br>`/mobile/assistant` · 初验 部分界面可见 | `.assistant-pane`、`.memorychat`、`.msg` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-240) | 从工作区进入助手，展示消息、原件引用与输入栏。未选会话提示选择，重连不重复发送。 |
| 已对照 · M-15 我的<br>`/mobile/account` · 初验 部分界面可见 | `.mobilemain`、`.commands`、`底部导航` | [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) / [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-243) | 展示个人偏好、主题和授权范围。切换主题并重载，保持本人设置，不提供登录设置。 |

<details>
<summary>查看接口、实施步骤与测试命令</summary>

- [ ] Baseline · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。记录原行为、角色和入口。
- [ ] Build · W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。resolveEntry(surface,roles,route) 只决定布局。GET O/claims 和 O/claims/{id}/events 在受信访问上下文中复验组织、成员、本人范围。GET /api/v1/me/results 和会话路径按原用户过滤。
- [ ] Observable result · 用一个 Vite 构建核对 39 个主入口和 3 个合并路由，支持深链、刷新和返回。M-08 打开 M-14 再回原会话，C 窄屏不跳无效地址。
- [ ] Unit · `bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。同时覆盖成功与拒绝路径。
- [ ] Live · 按第四节实测，证据写入 `docs/verification/issue-FM-104/web-integration/` 下的独立运行目录。
- [ ] Perf · 按原 PLAN 第三节的样本与失败阈值测量。统一指标见第四节。
- [ ] Regression · FM-104-AC-02。同一主体兼具 finance 与 applicant 时，C、手机的列表、详情、事件、数量及原件均不得泄露 S10235。回退缓存不恢复失权资料。G21 要求所有已确认入口有实际内容。
- [ ] Commit/PR · 获准后记录提交、PR、合并状态和本地验证。不执行远程 CI。

</details>

<a id="routes"></a>

**三个附加 Web 路由**

| 路由 | 承接 | 实机检查 |
|---|---|---|
| `/b/team` | #241 → #246 | 去掉占位，按授权进入事项管理或解释可见范围。不新增组织管理能力。 |
| `/b/account` | #241 → #246 | 偏好随账号隔离，重载后保留，不提供登录管理。 |
| `/c/account` | #243 → #246 | 切主题、精简回答后返回，历史消息与记忆授权不变。 |

## 4. Inner Loop 实机举证

按各自独立 PLAN 执行 launch → doctor → drive → evidence → cleanup。每项分别记录工程结果、正式产品操作和 Figma 播放状态。

| AC | 命令或真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|
| FM-091-AC-01、02 | DT-01 正常操作后，分别注入拒绝或迟到响应 | 真实 Electron 冷启后直接进入本机工作台。Ctrl+K 开启快捷指令，进入设置、诊断、返回。取消新对话后核对原会话和焦点。 | `docs/verification/issue-FM-091/desktop-shell/` | 原任务已关，逐页复验待办 |
| FM-092-AC-01、02 | DT-08 正常操作后，分别注入拒绝或迟到响应 | 打开 S98 写草稿，进入活动记录再返回。以第 2 条消息创建分支，原会话、审批与来源不变。核对新会话只创建一次。 | `docs/verification/issue-FM-092/desktop-sessions/` | 原任务已关，逐页复验待办 |
| FM-093-AC-01、02 | DT-02 正常操作后，分别注入拒绝或迟到响应 | 在本机与自托管准备同号事项。核对批次 07 停稳后仍余 10/16 次模型调用。从已确认的 2/4 分块续传，回执查回不重复交付。 | `docs/verification/issue-FM-093/desktop-agent/` | 原任务已关，逐页复验待办 |
| FM-094-AC-01、02 | DT-03、DT-04、DT-05、DT-06 正常操作后，分别注入拒绝或迟到响应 | 选择 A-001，核对原件 v1 与已接受候选 v2。查 FM-232 只命中 DT-832，金额 38400 分。取消核验后没有新操作。 | `docs/verification/issue-FM-094/desktop-invoices/` | 待验 |
| FM-095-AC-01、02 | DT-07、DT-14 正常操作后，分别注入拒绝或迟到响应 | 确认计划 v2，处理到 2/3 后停止再恢复。进入报告复查来源，在同名目录下确认一次偏好，暂停后新回答不再召回。 | `docs/verification/issue-FM-095/desktop-research/` | 待验 |
| FM-096-AC-01、02 | DT-09、DT-10、DT-11、DT-12、DT-13 正常操作后，分别注入拒绝或迟到响应 | 真实 Electron 依次操作 14 个入口、双主题和快捷返回。用合成模型探测、试评、预览版本与技能、释放指定扩展，确认历史运行未改变。 | `docs/verification/issue-FM-096/desktop-delivery/` | 待验 |
| FM-097-AC-01、02 | B-01、B-02、B-03、B-04 正常操作后，分别注入拒绝或迟到响应 | 在 Chrome 创建批次 07。按新版情景核对 A-001 已接受 11300 分，B-002 待补。由汇总钻取、切筛选、指派再返回，已接受金额只计算一次。 | `docs/verification/issue-FM-097/business-ledger/` | 待验 |
| FM-098-AC-01、02 | B-05、B-06、B-07、B-08、B-14 正常操作后，分别注入拒绝或迟到响应 | 从 FM-231 追到 S98。对 FM-235 的同一份最新匹配证据由两个隔离财务主体确认，先 HOLD 后 PENDING。具备独立权限时演练停写并继续查原单。 | `docs/verification/issue-FM-098/business-reconcile/` | 待验 |
| FM-099-AC-01、02 | B-09、B-10、B-11、B-12、B-13 正常操作后，分别注入拒绝或迟到响应 | 在已构建 Web 产物走完 B-01 至 B-14 和 /b/account、/b/team。验证偏好重载、配置生效和历史试验版本不变。团队页只指向授权事项管理或说明范围。 | `docs/verification/issue-FM-099/business-resources/` | 待验 |
| FM-100-AC-01、02 | C-01、C-02、C-04、C-05、C-09 正常操作后，分别注入拒绝或迟到响应 | 从 B-002 待办查看原件，补充材料，提交后模拟响应丢失。按原键查回 v2，列表待复核。A-001 已交付结果仍可独立领取。 | `docs/verification/issue-FM-100/personal-handoff/` | 待验 |
| FM-101-AC-01、02 | C-03、C-06、C-07、C-08、C-10 正常操作后，分别注入拒绝或迟到响应 | 核对 FM-240 被驳回后，空说明拒绝、201 字可保存、1001 字拒绝。查看 v2 后回读 v1 与 S102。逐一访问 C-01 至 C-10 和 /c/account，核对研究历史只读。 | `docs/verification/issue-FM-101/personal-claims/` | 待验 |
| FM-102-AC-01、02 | M-01、M-02、M-03、M-04、M-06、M-07 正常操作后，分别注入拒绝或迟到响应 | 在 Chrome 设备模拟 390×844、360×800 打开全部功能。选待办再选 PDF、PNG、JPEG，核对单文件 10 MiB 上限。切票返回列表，保留筛选和位置。 | `docs/verification/issue-FM-102/mobile-intake/` | 待验 |
| FM-103-AC-01、02 | M-05 正常操作后，分别注入拒绝或迟到响应 | 在 Chrome 设备模拟中从 FM-240 v1 修订。确认后立即断网，重连后只查询，查回 FS-840-v2，关闭后列表为 S102 v2、S98 v1。 | `docs/verification/issue-FM-103/mobile-approval/` | 待验 |
| FM-104-AC-01、02 | M-08、M-09、M-10、M-11、M-12、M-13、M-14、M-15 正常操作后，分别注入拒绝或迟到响应 | 用一个 Vite 构建核对 39 个主入口和 3 个合并路由，支持深链、刷新和返回。M-08 打开 M-14 再回原会话，C 窄屏不跳无效地址。 | `docs/verification/issue-FM-104/web-integration/` | 待验 |

- 隔离环境与 fixture。使用隔离数据根、测试账户和受控服务。区分合成样例与真实业务。历史批次总计 33900 分、可交付 22600 分。新版场景 A-001 已接受 11300 分、B-002 待补，两个场景分别装载。
- 页面必须在正式路由或 Electron 窗口内完成操作。记录入口、角色、数据版本、触发动作、可见结果和副作用次数。覆盖可用、加载、空、无匹配、无权限、校验失败、服务失败、重试与成功。记录取消、返回、刷新、键盘焦点及并发旧响应。
- 基础验收。沿用本机默认 Bun 和对应 PLAN 的工程命令。桌面端记录冷启动、切票及内存。Web 以 100 和 1000 条样本冷暖各测 20 次，记录中位数与 P95。LCP ≤ 2.5 秒，INP ≤ 200 毫秒，CLS ≤ 0.1。原始样本与回归风险按 #252 复查。
- 失败尝试与清理。保留失败证据，只释放本次占用的端口、测试数据与进程，清点残留。不得在日志里记录凭据、真实发票或审批人资料。
- 未验证项。Figma 网页实点、正式产品新实现及实体手机保留各自状态。首屏外 164 个控件的几何结果不能替代实点。

<a id="cross"></a>

## 5. Outer Loop 与交付

以两端出口 G20、G21 的真实证据作为 W15 输入。每波按 Source Wave、Live Pass、Triage 核对 Feature Map。

| Wave / 任务 | 前置 | 验收条件 |
|---|---|---|
| W15 · [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247) · [FM-105](../../../plans/v2.2/FM-105-PLAN.md) | FM-096、FM-104 | S98 输入一次，流中断后在同一授权范围重开，核对消息序号、引用版本和工具次数。S102 中写入另一草稿，切回后各自保留。 |
| W15 · [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248) · [FM-106](../../../plans/v2.2/FM-106-PLAN.md) | FM-096、FM-104 | 历史情景核对合计 33900 分、可交付 22600 分。新情景核对 A-001 可交付 11300 分，B-002 待补。C 补料后手机和 B 端读到新版，已接受项不重跑。 |
| W15 · [#249](https://github.com/ChaoDiDiaoAA/Flowmate/issues/249) · [FM-107](../../../plans/v2.2/FM-107-PLAN.md) | FM-096、FM-104 | S98 与 S102 同为 128600 分。只修订 FM-240 到 v2，验证 FS-840-v2 及原票项、事项、会话同步。FM-231 v1 不变，旧实例只读，核验 DT-832 不重发。 |
| W15 · [#250](https://github.com/ChaoDiDiaoAA/Flowmate/issues/250) · [FM-108](../../../plans/v2.2/FM-108-PLAN.md) | FM-105、FM-106、FM-107 | 原事项消耗 6/16 次后断开。重启先 OFF，核原卷、查回结果、显式选择，再继续，剩余 10 次。按 105～107 复核三条交接各自的副作用计数。 |
| W16 · [#251](https://github.com/ChaoDiDiaoAA/Flowmate/issues/251) · [FM-109](../../../plans/v2.2/FM-109-PLAN.md) | FM-108 | 对照 1440×930 与 390×844，复测 1920×1080、1440×920、1280×800、1090×920、768×1024、360×800、320×568、723/724、1199/1200 和 OA 365/480/550 宽。检查浅深与长意见。 |
| W16 · [#252](https://github.com/ChaoDiDiaoAA/Flowmate/issues/252) · [FM-110](../../../plans/v2.2/FM-110-PLAN.md) | FM-108 | 正式构建使用同设备及网络，对 100 与 1000 条合成记录重复冷暖实验。Web 目标 LCP≤2.5 秒、INP≤200 毫秒、CLS≤0.1。桌面另报首窗、切票与内存。 |
| W16 · [#253](https://github.com/ChaoDiDiaoAA/Flowmate/issues/253) · [FM-111](../../../plans/v2.2/FM-111-PLAN.md) | FM-109、FM-110 | 键盘打开核验再取消，焦点回原按钮。手机软键盘开启时可见确认控件，热区至少 44×44 CSS px。切后台恢复后列表仍指向 FM-240 v2。 |
| W17 · [#254](https://github.com/ChaoDiDiaoAA/Flowmate/issues/254) · [FM-112](../../../plans/v2.2/FM-112-PLAN.md) | FM-111 | 从干净隔离环境串行走通直接启动、会话、两票交接、审批修订和 Agent 恢复。核对 53 个主入口、42 条路由、26 条原占位差异和九种状态。每项可回查版本及证据。 |

- Doc Drift / Harness Gap · 修正失效用例、导航和证据指向后重跑。不得以路由返回成功、存在 DOM 或 Figma 已连线代替业务断言。
- Product Gap · 新发现的产品缺口另列 Issue，写明复现路径和业务影响。已关闭任务与缺口按来源关联，不提前重开或发布。
- [x] 同步 DEVELOP、原 Issue 与 DAG 状态，检查依赖、合并和回归证据。
- [x] 按项目授权完成审核与合并。远程 CI 不执行，记录为未运行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解或回滚 | 验证 |
|---|---|---|
| 破坏既有改动 | #236 与共享入口重叠 | 保留原工作区，只回退对应任务差异 | 对照操作前差异和原用例 |
| 演示数据进入产品 | 断网仍展示假回执或代批操作 | 停止交付，恢复正式服务接线 | 断网仅查原操作，不新增发送 |
| 旧身份或版本泄漏 | 切账号、撤权或切票后旧回复返回 | 清理失效视图，保留原始业务对象 | 两身份、两票交叉操作 |
| 页面迁移破坏深链 | 直达、刷新或返回失效 | 回退对应路由接线，保留已有 URL | 复跑 42 条路由和 14 个桌面入口 |

## 7. 执行授权与停止条件

- [x] 原 W13～W17 的规格和独立计划按已确认任务图引用。
- [x] 本清单经用户确认并明确授权编码。
- [x] 对应 Issue 的前置依赖、文件范围、实机数据和验证环境已核实。
- 执行授权。初版仅授权编制清单。后续 Goal 已授权研发至 W17、自动合并和关单。四端按静态基准还原，停止追调色差。实体手机上线前补测。
- 停止条件。范围、权限或契约冲突时暂停对应单元，记录实际阻断。四端各实点一个原型关键分支，未全量播放。按用户授权，网页实点不阻塞编码。
- 完成条件。每页在正式产品中给出可回放证据，跨端业务数据和权限一致，未验证项逐条披露。交付清单不代表页面已经实现。
