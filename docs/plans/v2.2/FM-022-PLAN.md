# PLAN — 补料断线后按原请求查回执且只写入一次

> 任务 ID: FM-022 | 任务规格：[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [GitHub #57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57)（唯一 Issue） | 实施计划：[PLAN.md](./FM-022-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #145](https://github.com/ChaoDiDiaoAA/Flowmate/pull/145) · dfabfe6<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L428) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane B · 持续事项负责人 · G4 交接 · 验证排位 17 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 区分原件补料和 OA 驳回修订。后者保留旧实例，重新预览。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 21。同轮隔离验证为 无。

- 目标：FM-022-AC-01 · 可跨端核对的补件回执。模拟丢响应后仍只有一条说明，另一浏览器能查回。
- 不做：不替用户接受结果、将补料文本直接写回发票。
- 当前实现证据：[`packages/contracts/src/personal-agent.ts`](../../../packages/contracts/src/personal-agent.ts#L91) 的 `InvoiceWorkSupplementRequestSchema`（L91）。同时检查[关联引用 packages/core/src/personal-agent/invoice-work.ts:4](../../../packages/core/src/personal-agent/invoice-work.ts#L4)。 W07 的 SUP-7-A-001-1 是演示凭证。真实写入响应丢失时，应查询同一请求。
- 已确定方案：复用填写、提交预览与回查操作。按 workId、itemId、todoId、requestId、expectedRevision 提交文字或授权材料，另存说明。按原 supplement 操作查回执。
- 受理与结果：`supplement(input:InvoiceWorkSupplementRequest) → InvoiceWorkSupplementReceipt`。既有服务入参与结果类型，适配待验。将 text 与带版本材料按路径、原请求和修订传给 InvoiceWorkSupplementRequest。业务保存与是否允许推进分别展示，不能伪造新的执行授权。 停止或失败后只保存。原尝试仍活跃且授权有效才允许在下一安全边界消费。
- 边界：写入后断网显示待查，同标识改意图拒绝。跨设备查原回执须再验主体。待办已关闭或撤权时禁止写入，保留可恢复的输入。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：本轮隔离原型对照（不计产品测试）：正文直接解析被拒、完整 DTO 通过、混入 epoch 被拒、原键查询结构通过。隔离映射验证表明单独发送 text 和 materials 不满足领域 Schema。路径补齐 workId/itemId/todoId，Idempotency-Key 映射 requestId，If-Match 映射 expectedRevision。C07 提交后优先 C11 查原键。查不到保持待查。活动尝试只能按原授权在安全边界消费。需要改变共享仓储实现时先交回 19、26 负责人。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-022 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-022-AC-01 | [原文 L30](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L30) | 可跨端核对的补件回执。模拟丢响应后仍只有一条说明，另一浏览器能查回。 | U01、U02、U03 | TC-01、TC-25 |
| FM-022-AC-02 | [原文 L30](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L30) | 原件版本不动，按同键只得到一个 inputId | U01 | TC-02、TC-23 |
| FM-022-AC-03 | [原文 L32](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L32) | null 保持待查，越权和改内容均零新增记录 | U02 | TC-03、TC-24 |
| FM-022-AC-04 | [原文 L92](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L92) | 手机断线后电脑可读同一凭证，已停止时新增调度为零 | U03 | TC-04 |
| FM-022-AC-05 | [原文 L95](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L95) | 用同一个请求号替换税号或来源，再从已撤权的旧手机重放。前者报冲突，后者拒绝访问，原说明和票据均保持不变。 | U03 | TC-05 |
| FM-022-AC-06 | [原文 L94](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L94) | 模拟丢响应后仍只有一条说明，另一浏览器能查回。 保存补件不改变原件或人工决定。已停止、失败时先保存，活跃尝试可在原授权边界消费，不另外起跑。 | U03 | TC-06 |
| FM-022-AC-07 | [原文 L70](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L70) | 在原业务约束内测量从断线到查回的 p95、请求号对应的说明与调度增量，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-022-AC-08 | [原文 L33](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L33) | 断响应后用 operation=supplement、workId、原 requestId 查询。校验 inputId、saved、revision 与 execution，说明只有一条且新调度为零。结果为 null 时继续待查。 | U01、U02、U03 | TC-08、TC-15、TC-16 |
| FM-022-AC-09 | [原文 L73](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L73) | 丢响应后另端查到同一 inputId，原件与已停尝试不变 | U03 | TC-09、TC-10 |
| FM-022-AC-10 | [原文 L50](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L50) | 补料保存。text 与 materials 必传且至少一项非空。停止或失败只保存。活动阶段仅按原准入在允许边界消费，不另启新尝试。未决时查原 requestId。 | U02、U03 | TC-11、TC-12 |
| FM-022-AC-11 | [原文 L51](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L51) | 事项回执。由操作分支选择原回执，当前无可核实结果为 null。跨端重验授权，不回显私人输入 | U02、U03 | TC-13、TC-14 |
| FM-022-AC-12 | [原文 L79](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L79) | 补件等待 · 检查未处置票的补件状态，不覆盖已接受票。 | U03 | TC-17 |
| FM-022-AC-13 | [原文 L80](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L80) | invoice_work_supplement · 停止或失败后只保存。运行中在允许边界消费，不能改已启动工具 | U03 | TC-18 |
| FM-022-AC-14 | [原文 L81](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L81) | invoice_work_query_operation · 响应丢失后回查不再提交。查不到时不显示已成功 | U03 | TC-19 |
| FM-022-AC-15 | [原文 L82](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L82) | 原生同键异内容、补料成功后断线、审批未知、已停止任务直接 resume · 拒绝覆盖 · 原回执仍在 | U03 | TC-20 |
| FM-022-AC-16 | [原文 L18](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L18) | S36 · 保存回执可查询且无新候选接受 | U03 | TC-21 |
| FM-022-AC-17 | [原文 L18](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L18) | S47 · 失联只查原请求，新增补件为零 | U03 | TC-22 |

**前端交接 · B 端、C 端、手机 · 手机补料和 C 端回查**

- 组件化。拟用 `SupplementEditor(todo:Todo, materials:Doc[], pending:boolean, submitSupplement)`。编辑器保留未提交文本，接收后以原操作号持有待查状态。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/web/src/supplement/、packages/ui/src/supplement/。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-022.01、FM-022.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。双击、断线重连，区分提交次数与查询次数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/supplement-receipts.integration.test.ts` 中断言丢响应后另端查到同一 inputId，原件与已停尝试不变。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md#L48)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-022.01 补料保存 | `POST /api/v1/works/{workId}/items/{itemId}/todos/{todoId}/supplements` | 办理人 · K+V | `text:Note materials:Doc[]` | `200 workId:Id itemId:Id todoId:Id requestId:Key inputId:Id revision:Rev receivedAt:Time operation:supplement saved:True execution:Execution` |
| FM-022.02 事项回执 | `GET /api/v1/works/{workId}/operations/{requestId}` | 原办理人或获权财务 · — | `operation:supplement/continueWork/disposeItem/cancelWork` | `200 receipt:WorkReceipt~` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) · [FM-021 计划](./FM-021-PLAN.md) | 限定办理人的待办清单 | 更换办理人后原用户列表、直达与写入均失效。 | `docs/verification/issue-FM-021/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 固定补件意图 | [FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) | W3 | FM-021 | F03、F05、F06 | 01、02、07、08 | 1 |
| U02 · 按原键复查授权 | [FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) | W3 | U01 | F02、F06 | 01、03、07、08、10、11 | 2 |
| U03 · 跨端恢复输入 | [FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) | W3 | U02 | F04、F01、F06 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 21"]:::gate
  U01["U01 固定补件意图"]:::a
  G --> U01
  U02["U02 按原键复查授权"]:::a
  U01 --> U02
  U03["U03 跨端恢复输入"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验固定补件意图，缺 原件版本不动，按同键只得到一个 inputId 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27。独立票组、待办和尝试。禁止替代人工接受。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：固定补件意图 → 按原键复查授权 → 跨端恢复输入。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增目录 | `apps/web/src/supplement/` | `SupplementEditor` · U03 |
| F02 | 拟新增目录 | `apps/web-api/src/supplement/` | `supplement` · U02 |
| F03 | 拟新增文件 | `packages/core/src/personal-agent/supplement-receipt.ts` | `supplement` · U01 |
| F04 | 拟新增目录 | `packages/ui/src/supplement/` | `SupplementEditor` · U03 |
| F05 | 拟新增文件 | `tests/support/supplement-disconnect.ts` | `本项隔离场景与输入构造` · U01 |
| F06 | 拟新增文件 | `tests/finance/supplement-receipts.integration.test.ts` | `FM-022 行为用例` · U01、U02、U03 |

0 项已存在，6 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 固定补件意图

- Depends on: 核对 FM-021 和本章准入，留存 B 的原始退出码。
- AC: FM-022-AC-01、FM-022-AC-02、FM-022-AC-07、FM-022-AC-08。
- Files: F03、F05、F06 · `packages/core/src/personal-agent/supplement-receipt.ts`、`tests/support/supplement-disconnect.ts`、`tests/finance/supplement-receipts.integration.test.ts`。以 `supplement` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察固定补件意图。W07 的 SUP-7-A-001-1 是演示凭证。真实写入响应丢失时，应查询同一请求。
- [x] Build：从路径与请求头还原领域身份，校验 text 与材料版本，事务提交后截断出口。核对 `supplement` 的现有与拟议字段，先加失败断言。
- [x] Observable result：原件版本不动，按同键只得到一个 inputId。
- [x] Unit：FM-022-TC-02，按 T 使用 `tests/finance/supplement-receipts.integration.test.ts`。原件版本不动，按同键只得到一个 inputId。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-022-TC-23。从「固定补件意图」触发一次并观察「原件版本不动，按同键只得到一个 inputId」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测从断线到查回的 p95、请求号对应的说明与调度增量。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，写入后断网显示待查，同标识改意图拒绝。跨设备查原回执须再验主体。待办已关闭或撤权时禁止写入，保留可恢复的输入。 检查 U01/after。
- [x] Commit/PR：FM-022-U01「固定补件意图」关联 FM-022，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 按原键复查授权

- Depends on: FM-022-U01 的 原件版本不动，按同键只得到一个 inputId。
- AC: FM-022-AC-01、FM-022-AC-03、FM-022-AC-07、FM-022-AC-08、FM-022-AC-10、FM-022-AC-11。
- Files: F02、F06 · `apps/web-api/src/supplement/`、`tests/finance/supplement-receipts.integration.test.ts`。以 `supplement` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察按原键复查授权。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：区分同键异意图、旧版本和查无凭证，按原工作区与办理人返回受限结果。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：null 保持待查，越权和改内容均零新增记录。
- [x] Unit：FM-022-TC-03，按 T 使用 `tests/finance/supplement-receipts.integration.test.ts`。null 保持待查，越权和改内容均零新增记录。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-022-TC-24。从「按原键复查授权」触发一次并观察「null 保持待查，越权和改内容均零新增记录」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测从断线到查回的 p95、请求号对应的说明与调度增量。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，保存补件不改变原件或人工决定。已停止、失败时先保存，活跃尝试可在原授权边界消费，不另外起跑。 检查 U02/after。
- [x] Commit/PR：FM-022-U02「按原键复查授权」关联 FM-022，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 跨端恢复输入

- Depends on: FM-022-U02 的 null 保持待查，越权和改内容均零新增记录。
- AC: FM-022-AC-01、FM-022-AC-04、FM-022-AC-05、FM-022-AC-06、FM-022-AC-07、FM-022-AC-08、FM-022-AC-09、FM-022-AC-10、FM-022-AC-11、FM-022-AC-12、FM-022-AC-13、FM-022-AC-14、FM-022-AC-15、FM-022-AC-16、FM-022-AC-17。
- Files: F04、F01、F06 · `packages/ui/src/supplement/`、`apps/web/src/supplement/`、`tests/finance/supplement-receipts.integration.test.ts`。按 `SupplementEditor` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察跨端恢复输入。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：保留待查状态并只读回原操作，区分活动阶段可消费与已停尝试需明确继续。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：手机断线后电脑可读同一凭证，已停止时新增调度为零。
- [x] Unit：FM-022-TC-04，按 T 使用 `tests/finance/supplement-receipts.integration.test.ts`。手机断线后电脑可读同一凭证，已停止时新增调度为零。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-022-TC-06。原尝试已停止时，在手机提交 A-001 销方税号和来源，服务落库后截断响应。电脑端查回原提交，B 端确认只收到一份说明。重放旧请求再查原件版本、写入条数及运行数，原件不变、无自动续跑。再用两个客户端同时提交不同内容，过期版本必须被拒绝并显示已受理版本。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测从断线到查回的 p95、请求号对应的说明与调度增量。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，用同一个请求号替换税号或来源，再从已撤权的旧手机重放。前者报冲突，后者拒绝访问，原说明和票据均保持不变。 检查 U03/after。
- [x] Commit/PR：FM-022-U03「跨端恢复输入」关联 FM-022，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-context.integration.test.ts`。核对 [`tests/core/storage/invoice-work-context.integration.test.ts`](../../../tests/core/storage/invoice-work-context.integration.test.ts#L89) 的 `explicit continue reuses a still-needed clarification after real model consumption and failure without consuming it again`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/supplement-receipts.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/supplement-receipts.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 原尝试已停止时，在手机提交 A-001 销方税号和来源，服务落库后截断响应。电脑端查回原提交，B 端确认只收到一份说明。重放旧请求再查原件版本、写入条数及运行数，原件不变、无自动续跑。再用两个客户端同时提交不同内容，过期版本必须被拒绝并显示已受理版本。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察从断线到查回的 p95、请求号对应的说明与调度增量。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-context.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：W07、A-001、待办 71、请求 sup-71、写后丢响应开关。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-022/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-022/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-022-TC-01 | FM-022-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「explicit continue reuses a still-needed clarification after real model consumption and failure without consuming it again」与当前入口，记录输入与原始结果 | 现象可归到 InvoiceWorkSupplementRequestSchema 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-022-TC-01/` | 隔离复验，见记录 |
| FM-022-TC-02 | FM-022-AC-02 | U01 | Unit · T | 从路径与请求头还原领域身份，校验 text 与材料版本，事务提交后截断出口 | 原件版本不动，按同键只得到一个 inputId | 核对固定补件意图前后的输入、输出和对象数量 | `U01/FM-022-TC-02/` | 隔离复验，见记录 |
| FM-022-TC-03 | FM-022-AC-03 | U02 | Integration · T | 区分同键异意图、旧版本和查无凭证，按原工作区与办理人返回受限结果 | null 保持待查，越权和改内容均零新增记录 | 核对按原键复查授权前后的输入、输出和对象数量 | `U02/FM-022-TC-03/` | 隔离复验，见记录 |
| FM-022-TC-04 | FM-022-AC-04 | U03 | Integration · T | 保留待查状态并只读回原操作，区分活动阶段可消费与已停尝试需明确继续 | 手机断线后电脑可读同一凭证，已停止时新增调度为零 | 核对跨端恢复输入前后的输入、输出和对象数量 | `U03/FM-022-TC-04/` | 隔离复验，见记录 |
| FM-022-TC-05 | FM-022-AC-05 | U03 | Regression · T | 用同一个请求号替换税号或来源，再从已撤权的旧手机重放。前者报冲突，后者拒绝访问，原说明和票据均保持不变。 | 写入后断网显示待查，同标识改意图拒绝。跨设备查原回执须再验主体。待办已关闭或撤权时禁止写入，保留可恢复的输入。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-022-TC-05/` | 隔离复验，见记录 |
| FM-022-TC-06 | FM-022-AC-06 | U03 | Live · L | 原尝试已停止时，在手机提交 A-001 销方税号和来源，服务落库后截断响应。电脑端查回原提交，B 端确认只收到一份说明。重放旧请求再查原件版本、写入条数及运行数，原件不变、无自动续跑。再用两个客户端同时提交不同内容，过期版本必须被拒绝并显示已受理版本。 | 模拟丢响应后仍只有一条说明，另一浏览器能查回。 | 用同一个请求号替换税号或来源，再从已撤权的旧手机重放。前者报冲突，后者拒绝访问，原说明和票据均保持不变。 | `U03/FM-022-TC-06/` | 隔离复验，见记录 |
| FM-022-TC-07 | FM-022-AC-07 | U03 | Performance · P | 从断线到查回的 p95、请求号对应的说明与调度增量。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-022-TC-07/` | 隔离复验，见记录 |
| FM-022-TC-08 | FM-022-AC-08 | U01 | Contract · T | 核对 supplement(input:InvoiceWorkSupplementRequest) → InvoiceWorkSupplementReceipt 的输入类型与响应分支。断响应后用 operation=supplement、workId、原 requestId 查询。校验 inputId、saved、revision 与 execution，说明只有一条且新调度为零。结果为 null 时继续待查。 | 保存补件不改变原件或人工决定。已停止、失败时先保存，活跃尝试可在原授权边界消费，不另外起跑。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-022-TC-08/` | 隔离复验，见记录 |
| FM-022-TC-09 | FM-022-AC-09 | U03 | UI · T | 手机补料和 C 端回查：submitSupplement，另触发取消或失权 | 丢响应后另端查到同一 inputId，原件与已停尝试不变 | 编辑器保留未提交文本，接收后以原操作号持有待查状态 | `U03/FM-022-TC-09/` | 隔离复验，见记录 |
| FM-022-TC-10 | FM-022-AC-09 | U03 | Live · L | 用真实终端复核 SupplementEditor，记录对照变体、焦点、回退和重连 | FM-022.01、FM-022.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-022-TC-10/` | 隔离复验，见记录 |
| FM-022-TC-11 | FM-022-AC-10 | U02 | Contract · T | FM-022.01 POST /api/v1/works/{workId}/items/{itemId}/todos/{todoId}/supplements。按原规格样例发送，角色为办理人，原请求键 K、当前版本 V | 200 workId:Id itemId:Id todoId:Id requestId:Key inputId:Id revision:Rev receivedAt:Time operation:supplement saved:True execution:Execution。text 与 materials 必传且至少一项非空。停止或失败只保存。活动阶段仅按原准入在允许边界消费，不另启新尝试。未决时查原 requestId。 | 只允许受理该次意图 | `U02/FM-022-TC-11/` | 隔离复验，见记录 |
| FM-022-TC-12 | FM-022-AC-10 | U03 | Integration · L | FM-022.01 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-022-TC-12/` | 隔离复验，见记录 |
| FM-022-TC-13 | FM-022-AC-11 | U02 | Contract · T | FM-022.02 GET /api/v1/works/{workId}/operations/{requestId}。按原规格样例发送，角色为原办理人或获权财务，按登录或只读条件 | 200 receipt:WorkReceipt~。由操作分支选择原回执，当前无可核实结果为 null。跨端重验授权，不回显私人输入 | 读取不新增业务记录 | `U02/FM-022-TC-13/` | 隔离复验，见记录 |
| FM-022-TC-14 | FM-022-AC-11 | U03 | Integration · L | FM-022.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-022-TC-14/` | 隔离复验，见记录 |
| FM-022-TC-15 | FM-022-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.supplement 走 flowmate:invoice-work-supplement，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 补料回执 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-022-TC-15/` | 隔离复验，见记录 |
| FM-022-TC-16 | FM-022-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.queryOperation 走 flowmate:invoice-work-query-operation，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 补料回执 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-022-TC-16/` | 隔离复验，见记录 |
| FM-022-TC-17 | FM-022-AC-12 | U03 | Recovery · L | F12 补件等待。从独立初始状态触发 | 检查未处置票的补件状态，不覆盖已接受票。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-022-TC-17/` | 隔离复验，见记录 |
| FM-022-TC-18 | FM-022-AC-13 | U03 | Contract · L | C07 invoice_work_supplement。共有 · 核对 revision、itemId、todoId 与材料版本 | 停止或失败后只保存。运行中在允许边界消费，不能改已启动工具 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-022-TC-18/` | 隔离复验，见记录 |
| FM-022-TC-19 | FM-022-AC-14 | U03 | Contract · L | C11 invoice_work_query_operation。共有 · 按 create 或 continueWork、supplement、disposeItem、cancelWork 的原归属回查 | 响应丢失后回查不再提交。查不到时不显示已成功 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-022-TC-19/` | 隔离复验，见记录 |
| FM-022-TC-20 | FM-022-AC-15 | U03 | Live · L | M06 原生同键异内容、补料成功后断线、审批未知、已停止任务直接 resume。相同请求 ID，材料不同 | 拒绝覆盖 · 原回执仍在 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-022-TC-20/` | 隔离复验，见记录 |
| FM-022-TC-21 | FM-022-AC-16 | U03 | E2E · L | S36 补充材料 · 补件提交核实。我填写了销售方信息，但不确定是否已经提交成功。请核对待办 71 的状态、已有回执和下一步操作。 | 保存回执可查询且无新候选接受 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-022-TC-21/` | 隔离复验，见记录 |
| FM-022-TC-22 | FM-022-AC-17 | U03 | E2E · L | S47 处理 · 弱网提交核验。刚才网络断开了，我不确定补料是否成功。请查一下原提交状态，告诉我能不能重发。 | 失联只查原请求，新增补件为零 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-022-TC-22/` | 隔离复验，见记录 |
| FM-022-TC-23 | FM-022-AC-02 | U01 | Live · L | 在B 端财务 Web、C 端经办 Web、手机浏览器只驱动「固定补件意图」的输入，保留原调用与目标身份 | 原件版本不动，按同键只得到一个 inputId | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-022-TC-23/` | 隔离复验，见记录 |
| FM-022-TC-24 | FM-022-AC-03 | U02 | Live · L | 在B 端财务 Web、C 端经办 Web、手机浏览器只驱动「按原键复查授权」的输入，保留原调用与目标身份 | null 保持待查，越权和改内容均零新增记录 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-022-TC-24/` | 隔离复验，见记录 |
| FM-022-TC-25 | FM-022-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用填写、提交预览与回查操作。按 workId、itemId、todoId、requestId、expectedRevision 提交文字或授权材料，另存说明。按原 supplement 操作查回执。 | 模拟丢响应后仍只有一条说明，另一浏览器能查回。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-022-TC-25/` | 隔离复验，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-022-AC-01 | B · TC-01、R · TC-25 | 可跨端核对的补件回执。模拟丢响应后仍只有一条说明，另一浏览器能查回。 | `U01/FM-022-TC-01/` | 隔离复验，见记录 |
| FM-022-AC-02 | T · TC-02、L · TC-23 | 原件版本不动，按同键只得到一个 inputId | `U01/FM-022-TC-02/` | 隔离复验，见记录 |
| FM-022-AC-03 | T · TC-03、L · TC-24 | null 保持待查，越权和改内容均零新增记录 | `U02/FM-022-TC-03/` | 隔离复验，见记录 |
| FM-022-AC-04 | T · TC-04 | 手机断线后电脑可读同一凭证，已停止时新增调度为零 | `U03/FM-022-TC-04/` | 隔离复验，见记录 |
| FM-022-AC-05 | T · TC-05 | 用同一个请求号替换税号或来源，再从已撤权的旧手机重放。前者报冲突，后者拒绝访问，原说明和票据均保持不变。 | `U03/FM-022-TC-05/` | 隔离复验，见记录 |
| FM-022-AC-06 | L · TC-06 | 模拟丢响应后仍只有一条说明，另一浏览器能查回。 保存补件不改变原件或人工决定。已停止、失败时先保存，活跃尝试可在原授权边界消费，不另外起跑。 | `U03/FM-022-TC-06/` | 隔离复验，见记录 |
| FM-022-AC-07 | P · TC-07 | 在原业务约束内测量从断线到查回的 p95、请求号对应的说明与调度增量，对比同场景基线。 | `U03/FM-022-TC-07/` | 隔离复验，见记录 |
| FM-022-AC-08 | T · TC-08、T · TC-15、T · TC-16 | 断响应后用 operation=supplement、workId、原 requestId 查询。校验 inputId、saved、revision 与 execution，说明只有一条且新调度为零。结果为 null 时继续待查。 | `U01/FM-022-TC-08/` | 隔离复验，见记录 |
| FM-022-AC-09 | T · TC-09、L · TC-10 | 丢响应后另端查到同一 inputId，原件与已停尝试不变 | `U03/FM-022-TC-09/` | 隔离复验，见记录 |
| FM-022-AC-10 | T · TC-11、L · TC-12 | 补料保存。text 与 materials 必传且至少一项非空。停止或失败只保存。活动阶段仅按原准入在允许边界消费，不另启新尝试。未决时查原 requestId。 | `U02/FM-022-TC-11/` | 隔离复验，见记录 |
| FM-022-AC-11 | T · TC-13、L · TC-14 | 事项回执。由操作分支选择原回执，当前无可核实结果为 null。跨端重验授权，不回显私人输入 | `U02/FM-022-TC-13/` | 隔离复验，见记录 |
| FM-022-AC-12 | L · TC-17 | 补件等待 · 检查未处置票的补件状态，不覆盖已接受票。 | `U03/FM-022-TC-17/` | 隔离复验，见记录 |
| FM-022-AC-13 | L · TC-18 | invoice_work_supplement · 停止或失败后只保存。运行中在允许边界消费，不能改已启动工具 | `U03/FM-022-TC-18/` | 隔离复验，见记录 |
| FM-022-AC-14 | L · TC-19 | invoice_work_query_operation · 响应丢失后回查不再提交。查不到时不显示已成功 | `U03/FM-022-TC-19/` | 隔离复验，见记录 |
| FM-022-AC-15 | L · TC-20 | 原生同键异内容、补料成功后断线、审批未知、已停止任务直接 resume · 拒绝覆盖 · 原回执仍在 | `U03/FM-022-TC-20/` | 隔离复验，见记录 |
| FM-022-AC-16 | L · TC-21 | S36 · 保存回执可查询且无新候选接受 | `U03/FM-022-TC-21/` | 隔离复验，见记录 |
| FM-022-AC-17 | L · TC-22 | S47 · 失联只查原请求，新增补件为零 | `U03/FM-022-TC-22/` | 隔离复验，见记录 |

**本版回归。** 区分原件补料和 OA 驳回修订。后者保留旧实例，重新预览。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：C 端·补充材料、手机·处理。核对 `supplement` 及 FM-022.01、FM-022.02 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-022/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 补料回执结果不一致 | 用同一个请求号替换税号或来源，再从已撤权的旧手机重放。前者报冲突，后者拒绝访问，原说明和票据均保持不变。 | 只停新提交并保留原请求和输入凭据，先按原授权查结果，绝不删除已保存补件再重试 | 回放原输入，确认模拟丢响应后仍只有一条说明，另一浏览器能查回。 |
| 上下游不兼容 | supplement 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 手机补料和 C 端回查交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 丢响应后另端查到同一 inputId，原件与已停尝试不变 |

只停新提交并保留原请求和输入凭据，先按原授权查结果，绝不删除已保存补件再重试。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G4 交接。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
