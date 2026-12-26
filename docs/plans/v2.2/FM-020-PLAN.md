# PLAN — 逐票调度并让缺件票不阻塞其他票据

> 任务 ID: FM-020 | 任务规格：[FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [GitHub #55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)（唯一 Issue） | 实施计划：[PLAN.md](./FM-020-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #143](https://github.com/ChaoDiDiaoAA/Flowmate/pull/143) · 12f134c<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L426) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane B · 持续事项负责人 · 随 W3 汇合（FM-022） · 验证排位 15 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留逐票调度的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 19、15。同轮隔离验证为 16。

- 目标：FM-020-AC-01 · 逐票进度和真实阻塞原因。一个待办、一张独立候选，失败条目不阻塞另一票。
- 不做：不实现人员指派界面、改写已完成的业务事实。
- 当前实现证据：[`packages/core/src/personal-agent/coordination.ts`](../../../packages/core/src/personal-agent/coordination.ts#L17) 的 `InvoiceWorkCoordinator`（L17）。同时检查[关联引用 apps/personal-agent.ts:7](../../../apps/personal-agent.ts#L7)。 演示展示两张票的独立进度。主仓已有逐票协调器，需要将真实阻塞与候选事实接到各端。
- 已确定方案：用固定票组、每票上下文、预算和尝试 ID 驱动原协调器。A 缺件生成可追踪的待办，B 继续处理。通知只触发查询已提交状态。
- 受理与结果：`readProgress(workId:Id, itemId:Id) → {item:Item, attemptId:Id~, reason:Text~}`。拟议端口，非已实现声明。InvoiceWorkCoordinator 只根据提交后的条目事实唤醒。上下文绑定资料版本、尝试、预算与检查点。拒绝把旧尝试的调用结果记在新条目。
- 边界：预算不足、已有在途调用或待办未满足时只暂停受影响条目，禁止复制相邻票的工具回执。重启不得重做已经完成的识别。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“一张缺销方信息的 A 与可独立完成的 B、旧尝试事件”复核 readProgress 能否满足原规格。逐条提交阶段事实后再唤醒协调器。按原执行归属恢复，不替其他条目写检查点。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-020 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-020-AC-01 | [原文 L29](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L29) | 逐票进度和真实阻塞原因。一个待办、一张独立候选，失败条目不阻塞另一票。 | U01、U02、U03 | TC-01、TC-17 |
| FM-020-AC-02 | [原文 L29](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L29) | 一个缺件对应一个待办，B 不消费 A 的反馈 | U01 | TC-02、TC-15 |
| FM-020-AC-03 | [原文 L31](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L31) | B 独立进入复核，重启不重复生成候选 | U02 | TC-03、TC-16 |
| FM-020-AC-04 | [原文 L73](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L73) | 仅目标行变化，阻塞原因和实际待办一致 | U03 | TC-04 |
| FM-020-AC-05 | [原文 L76](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L76) | 仅耗尽 A 的条目预算，重放 B 的完成事件。A 不继续，B 不新增候选，协调器仍能查到原待办。 | U03 | TC-05 |
| FM-020-AC-06 | [原文 L75](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L75) | 一个待办、一张独立候选，失败条目不阻塞另一票。 逐条提交阶段事实后再唤醒协调器。按原执行归属恢复，不替其他条目写检查点。 | U03 | TC-06 |
| FM-020-AC-07 | [原文 L60](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L60) | 在原业务约束内测量100 票每页 8 条的刷新量、单票调度与等待时间，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-020-AC-08 | [原文 L32](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L32) | A 等待补件时 B 仍产生唯一候选，重启后恢复原检查点，不能重复执行保存。 | U01、U03 | TC-08、TC-13 |
| FM-020-AC-09 | [原文 L63](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L63) | A 缺件时 B 独立推进，旧尝试事件不能覆盖 | U03 | TC-09、TC-10 |
| FM-020-AC-10 | [原文 L47](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L47) | 逐票进度。待补只阻塞当前票。预算与调用状态按原尝试读取 | U01、U03 | TC-11、TC-12 |
| FM-020-AC-11 | [原文 L17](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L17) | S85 · A 补件后核对 SUP 回执。B 等待人工决定。 | U03 | TC-14 |

**前端交接 · 桌面、B 端、手机 · 逐票进度**

- 组件化。拟用 `WorkItemPage(items:Item[], selected:Id, pickItem)`。事项页保存每票状态和筛选，退出释放订阅。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/web/src/item-progress/、apps/desktop/renderer/src/item-progress/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-020.01。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。100 票每页 8 张，采集单票更新重绘数与筛选 p95。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/item-progress.integration.test.ts` 中断言A 缺件时 B 独立推进，旧尝试事件不能覆盖。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md#L45)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-020.01 逐票进度 | `GET /api/v1/works/{workId}/items/{itemId}/progress` | 财务 · — | `-` | `200 item:Item attemptId:Id~ reason:Text~` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [FM-019 计划](./FM-019-PLAN.md) | 带创建回执的固定票组 | 重复创建只返回原 Work，历史材料集合不扩大。 | `docs/verification/issue-FM-019/contracts/` |
| [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) · [FM-015 计划](./FM-015-PLAN.md) | 有证据的单票候选 | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。 | `docs/verification/issue-FM-015/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 隔离阶段输入 | [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) | W3 | FM-019、FM-015 | F03、F04、F07 | 01、02、07、08、10 | 1 |
| U02 · 逐票推进 | [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) | W3 | U01 | F02、F01、F07 | 01、03、07 | 2 |
| U03 · 投影票组进度 | [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) | W3 | U02 | F05、F06、F07 | 01、04、05、06、07、08、09、10、11 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 19、15"]:::gate
  U01["U01 隔离阶段输入"]:::a
  G --> U01
  U02["U02 逐票推进"]:::a
  U01 --> U02
  U03["U03 投影票组进度"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验隔离阶段输入，缺 一个缺件对应一个待办，B 不消费 A 的反馈 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27。独立票组、待办和尝试。禁止替代人工接受。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：隔离阶段输入 → 逐票推进 → 投影票组进度。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/personal-agent.ts`](../../../apps/personal-agent.ts#L49) | `createPersonalAgentRuntime` · U02 |
| F02 | 核对后修改 | [`packages/core/src/personal-agent/coordination.ts`](../../../packages/core/src/personal-agent/coordination.ts#L45) | `InvoiceWorkCoordinator` · U02 |
| F03 | 核对后修改 | [`packages/core/src/personal-agent/phase-context.ts`](../../../packages/core/src/personal-agent/phase-context.ts#L28) | `InvoiceWorkPhaseContextService` · U01 |
| F04 | 核对后修改 | [`packages/core/src/personal-agent/invoice-todos.ts`](../../../packages/core/src/personal-agent/invoice-todos.ts#L14) | `invoiceCandidateTodos` · U01 |
| F05 | 拟新增目录 | `apps/web/src/item-progress/` | `WorkItemPage` · U03 |
| F06 | 拟新增目录 | `apps/desktop/renderer/src/item-progress/` | `WorkItemPage` · U03 |
| F07 | 拟新增文件 | `tests/finance/item-progress.integration.test.ts` | `FM-020 行为用例` · U01、U02、U03 |

4 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 隔离阶段输入

- Depends on: 核对 FM-019、FM-015 和本章准入，留存 B 的原始退出码。
- AC: FM-020-AC-01、FM-020-AC-02、FM-020-AC-07、FM-020-AC-08、FM-020-AC-10。
- Files: F03、F04、F07 · `packages/core/src/personal-agent/phase-context.ts`、`packages/core/src/personal-agent/invoice-todos.ts`、`tests/finance/item-progress.integration.test.ts`。核对 `InvoiceWorkPhaseContextService`、`invoiceCandidateTodos` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察隔离阶段输入。演示展示两张票的独立进度。主仓已有逐票协调器，需要将真实阻塞与候选事实接到各端。
- [x] Build：按 Work、Item 和原尝试构造上下文，对缺件生成独立待办。核对 `readProgress` 的现有与拟议字段，先加失败断言。
- [x] Observable result：一个缺件对应一个待办，B 不消费 A 的反馈。
- [x] Unit：FM-020-TC-02，按 T 使用 `tests/finance/item-progress.integration.test.ts`。一个缺件对应一个待办，B 不消费 A 的反馈。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-020-TC-15。从「隔离阶段输入」触发一次并观察「一个缺件对应一个待办，B 不消费 A 的反馈」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测100 票每页 8 条的刷新量、单票调度与等待时间。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，预算不足、已有在途调用或待办未满足时只暂停受影响条目，禁止复制相邻票的工具回执。重启不得重做已经完成的识别。 检查 U01/after。
- [x] Commit/PR：FM-020-U01「隔离阶段输入」关联 FM-020，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 逐票推进

- Depends on: FM-020-U01 的 一个缺件对应一个待办，B 不消费 A 的反馈。
- AC: FM-020-AC-01、FM-020-AC-03、FM-020-AC-07。
- Files: F02、F01、F07 · `packages/core/src/personal-agent/coordination.ts`、`apps/personal-agent.ts`、`tests/finance/item-progress.integration.test.ts`。核对 `InvoiceWorkCoordinator`、`createPersonalAgentRuntime` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察逐票推进。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：提交阶段事实后才唤醒协调器，先核对预算、在途调用和已有候选。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：B 独立进入复核，重启不重复生成候选。
- [x] Unit：FM-020-TC-03，按 T 使用 `tests/finance/item-progress.integration.test.ts`。B 独立进入复核，重启不重复生成候选。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-020-TC-16。从「逐票推进」触发一次并观察「B 独立进入复核，重启不重复生成候选」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测100 票每页 8 条的刷新量、单票调度与等待时间。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，逐条提交阶段事实后再唤醒协调器。按原执行归属恢复，不替其他条目写检查点。 检查 U02/after。
- [x] Commit/PR：FM-020-U02「逐票推进」关联 FM-020，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 投影票组进度

- Depends on: FM-020-U02 的 B 独立进入复核，重启不重复生成候选。
- AC: FM-020-AC-01、FM-020-AC-04、FM-020-AC-05、FM-020-AC-06、FM-020-AC-07、FM-020-AC-08、FM-020-AC-09、FM-020-AC-10、FM-020-AC-11。
- Files: F05、F06、F07 · `apps/web/src/item-progress/`、`apps/desktop/renderer/src/item-progress/`、`tests/finance/item-progress.integration.test.ts`。按 `WorkItemPage` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察投影票组进度。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按原条目与版本更新可见页，拒绝旧尝试回包。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：仅目标行变化，阻塞原因和实际待办一致。
- [x] Unit：FM-020-TC-04，按 T 使用 `tests/finance/item-progress.integration.test.ts`。仅目标行变化，阻塞原因和实际待办一致。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-020-TC-06。在隔离运行时启动两票，阻塞 A 的税号输入，让 B 完成。重启原宿主后核对每票尝试、待办、工具与候选数，A 保持待补，B 仅保存一次。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测100 票每页 8 条的刷新量、单票调度与等待时间。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，仅耗尽 A 的条目预算，重放 B 的完成事件。A 不继续，B 不新增候选，协调器仍能查到原待办。 检查 U03/after。
- [x] Commit/PR：FM-020-U03「投影票组进度」关联 FM-020，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/invoice-work-coordination.integration.test.ts`。核对 [`tests/core/application/invoice-work-coordination.integration.test.ts`](../../../tests/core/application/invoice-work-coordination.integration.test.ts#L385) 的 `a saved candidate with an unavailable required field creates an original field and source bound supplement Todo`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/item-progress.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/item-progress.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在隔离运行时启动两票，阻塞 A 的税号输入，让 B 完成。重启原宿主后核对每票尝试、待办、工具与候选数，A 保持待补，B 仅保存一次。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察100 票每页 8 条的刷新量、单票调度与等待时间。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/invoice-work-coordination.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：一张缺销方信息的 A 与可独立完成的 B、旧尝试事件。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-020/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-020/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-020-TC-01 | FM-020-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「a saved candidate with an unavailable required field creates an original field and source bound supplement Todo」与当前入口，记录输入与原始结果 | 现象可归到 InvoiceWorkCoordinator 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-020-TC-01/` | 隔离验证，见记录 |
| FM-020-TC-02 | FM-020-AC-02 | U01 | Unit · T | 按 Work、Item 和原尝试构造上下文，对缺件生成独立待办 | 一个缺件对应一个待办，B 不消费 A 的反馈 | 核对隔离阶段输入前后的输入、输出和对象数量 | `U01/FM-020-TC-02/` | 隔离验证，见记录 |
| FM-020-TC-03 | FM-020-AC-03 | U02 | Integration · T | 提交阶段事实后才唤醒协调器，先核对预算、在途调用和已有候选 | B 独立进入复核，重启不重复生成候选 | 核对逐票推进前后的输入、输出和对象数量 | `U02/FM-020-TC-03/` | 隔离验证，见记录 |
| FM-020-TC-04 | FM-020-AC-04 | U03 | Integration · T | 按原条目与版本更新可见页，拒绝旧尝试回包 | 仅目标行变化，阻塞原因和实际待办一致 | 核对投影票组进度前后的输入、输出和对象数量 | `U03/FM-020-TC-04/` | 隔离验证，见记录 |
| FM-020-TC-05 | FM-020-AC-05 | U03 | Regression · T | 仅耗尽 A 的条目预算，重放 B 的完成事件。A 不继续，B 不新增候选，协调器仍能查到原待办。 | 预算不足、已有在途调用或待办未满足时只暂停受影响条目，禁止复制相邻票的工具回执。重启不得重做已经完成的识别。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-020-TC-05/` | 隔离验证，见记录 |
| FM-020-TC-06 | FM-020-AC-06 | U03 | Live · L | 在隔离运行时启动两票，阻塞 A 的税号输入，让 B 完成。重启原宿主后核对每票尝试、待办、工具与候选数，A 保持待补，B 仅保存一次。 | 一个待办、一张独立候选，失败条目不阻塞另一票。 | 仅耗尽 A 的条目预算，重放 B 的完成事件。A 不继续，B 不新增候选，协调器仍能查到原待办。 | `U03/FM-020-TC-06/` | 隔离验证，见记录 |
| FM-020-TC-07 | FM-020-AC-07 | U03 | Performance · P | 100 票每页 8 条的刷新量、单票调度与等待时间。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-020-TC-07/` | 隔离验证，见记录 |
| FM-020-TC-08 | FM-020-AC-08 | U01 | Contract · T | 核对 readProgress(workId:Id, itemId:Id) → {item:Item, attemptId:Id~, reason:Text~} 的输入类型与响应分支。A 等待补件时 B 仍产生唯一候选，重启后恢复原检查点，不能重复执行保存。 | 逐条提交阶段事实后再唤醒协调器。按原执行归属恢复，不替其他条目写检查点。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-020-TC-08/` | 隔离验证，见记录 |
| FM-020-TC-09 | FM-020-AC-09 | U03 | UI · T | 逐票进度：pickItem，另触发取消或失权 | A 缺件时 B 独立推进，旧尝试事件不能覆盖 | 事项页保存每票状态和筛选，退出释放订阅 | `U03/FM-020-TC-09/` | 隔离验证，见记录 |
| FM-020-TC-10 | FM-020-AC-09 | U03 | Live · L | 用真实终端复核 WorkItemPage，记录对照变体、焦点、回退和重连 | FM-020.01。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-020-TC-10/` | 隔离验证，见记录 |
| FM-020-TC-11 | FM-020-AC-10 | U01 | Contract · T | FM-020.01 GET /api/v1/works/{workId}/items/{itemId}/progress。按原规格样例发送，角色为财务，按登录或只读条件 | 200 item:Item attemptId:Id~ reason:Text~。待补只阻塞当前票。预算与调用状态按原尝试读取 | 读取不新增业务记录 | `U01/FM-020-TC-11/` | 隔离验证，见记录 |
| FM-020-TC-12 | FM-020-AC-10 | U03 | Integration · L | FM-020.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-020-TC-12/` | 隔离验证，见记录 |
| FM-020-TC-13 | FM-020-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.timeline 走 flowmate:invoice-work-timeline，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 逐票调度 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-020-TC-13/` | 隔离验证，见记录 |
| FM-020-TC-14 | FM-020-AC-11 | U03 | E2E · L | S85 Agent · W07 · 缺件按票处理。第一张发票缺少附件，其余发票能否继续处理？ | A 补件后核对 SUP 回执。B 等待人工决定。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-020-TC-14/` | 隔离验证，见记录 |
| FM-020-TC-15 | FM-020-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「隔离阶段输入」的输入，保留原调用与目标身份 | 一个缺件对应一个待办，B 不消费 A 的反馈 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-020-TC-15/` | 隔离验证，见记录 |
| FM-020-TC-16 | FM-020-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「逐票推进」的输入，保留原调用与目标身份 | B 独立进入复核，重启不重复生成候选 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-020-TC-16/` | 隔离验证，见记录 |
| FM-020-TC-17 | FM-020-AC-01 | U03 | Regression · R | 从基线入口重新驱动：用固定票组、每票上下文、预算和尝试 ID 驱动原协调器。A 缺件生成可追踪的待办，B 继续处理。通知只触发查询已提交状态。 | 一个待办、一张独立候选，失败条目不阻塞另一票。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-020-TC-17/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-020-AC-01 | B · TC-01、R · TC-17 | 逐票进度和真实阻塞原因。一个待办、一张独立候选，失败条目不阻塞另一票。 | `U01/FM-020-TC-01/` | 隔离验证，见记录 |
| FM-020-AC-02 | T · TC-02、L · TC-15 | 一个缺件对应一个待办，B 不消费 A 的反馈 | `U01/FM-020-TC-02/` | 隔离验证，见记录 |
| FM-020-AC-03 | T · TC-03、L · TC-16 | B 独立进入复核，重启不重复生成候选 | `U02/FM-020-TC-03/` | 隔离验证，见记录 |
| FM-020-AC-04 | T · TC-04 | 仅目标行变化，阻塞原因和实际待办一致 | `U03/FM-020-TC-04/` | 隔离验证，见记录 |
| FM-020-AC-05 | T · TC-05 | 仅耗尽 A 的条目预算，重放 B 的完成事件。A 不继续，B 不新增候选，协调器仍能查到原待办。 | `U03/FM-020-TC-05/` | 隔离验证，见记录 |
| FM-020-AC-06 | L · TC-06 | 一个待办、一张独立候选，失败条目不阻塞另一票。 逐条提交阶段事实后再唤醒协调器。按原执行归属恢复，不替其他条目写检查点。 | `U03/FM-020-TC-06/` | 隔离验证，见记录 |
| FM-020-AC-07 | P · TC-07 | 在原业务约束内测量100 票每页 8 条的刷新量、单票调度与等待时间，对比同场景基线。 | `U03/FM-020-TC-07/` | 隔离验证，见记录 |
| FM-020-AC-08 | T · TC-08、T · TC-13 | A 等待补件时 B 仍产生唯一候选，重启后恢复原检查点，不能重复执行保存。 | `U01/FM-020-TC-08/` | 隔离验证，见记录 |
| FM-020-AC-09 | T · TC-09、L · TC-10 | A 缺件时 B 独立推进，旧尝试事件不能覆盖 | `U03/FM-020-TC-09/` | 隔离验证，见记录 |
| FM-020-AC-10 | T · TC-11、L · TC-12 | 逐票进度。待补只阻塞当前票。预算与调用状态按原尝试读取 | `U01/FM-020-TC-11/` | 隔离验证，见记录 |
| FM-020-AC-11 | L · TC-14 | S85 · A 补件后核对 SUP 回执。B 等待人工决定。 | `U03/FM-020-TC-14/` | 隔离验证，见记录 |

**本版回归。** 保留逐票调度的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：逐票进度。核对 `readProgress` 及 FM-020.01 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-020/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56)、[FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61)、[FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 逐票调度结果不一致 | 仅耗尽 A 的条目预算，重放 B 的完成事件。A 不继续，B 不新增候选，协调器仍能查到原待办。 | 停止调度新阶段并保留原检查点，核对未交付结果后仅重开合格条目 | 回放原输入，确认一个待办、一张独立候选，失败条目不阻塞另一票。 |
| 上下游不兼容 | readProgress 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 逐票进度交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | A 缺件时 B 独立推进，旧尝试事件不能覆盖 |

停止调度新阶段并保留原检查点，核对未交付结果后仅重开合格条目。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W3 汇合（FM-022）。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
