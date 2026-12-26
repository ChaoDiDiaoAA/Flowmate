# PLAN — 按原尝试确认停止并安全续跑或取消

> 任务 ID: FM-023 | 任务规格：[FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [GitHub #58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)（唯一 Issue） | 实施计划：[PLAN.md](./FM-023-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #150](https://github.com/ChaoDiDiaoAA/Flowmate/pull/150) · 06323b2<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L431) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane B · 持续事项负责人 · G5 批次 · 验证排位 19 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留停止续跑的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 22、54。同轮隔离验证为 25。

- 目标：FM-023-AC-01 · 受控的停止与继续结果。过期继续失败，取消后旧回执仍可查。
- 不做：不将取消用作删除、修改自托管传输协议。
- 当前实现证据：[`packages/contracts/src/personal-agent.ts`](../../../packages/contracts/src/personal-agent.ts#L44) 的 `InvoiceWorkContinueRequestSchema`（L44）。同时检查[关联引用 packages/core/src/personal-agent/invoice-work.ts:210](../../../packages/core/src/personal-agent/invoice-work.ts#L210)。 补件已保存不代表可续跑。停止请求、已停止、取消整个事项和结项具有不同后果。
- 已确定方案：按原 Work、票、修订号和 expectedAttemptId 查询停止回执，再验权限、预算、材料及子执行。续跑仅开启合格尝试。整项取消显式二次确认。
- 受理与结果：`continueWork(input:InvoiceWorkContinueRequest) → InvoiceWorkContinueReceipt`。既有服务入参与结果类型，适配待验。保持 expectedAttemptId 必填可空。停止针对原任务及尝试，只有权威状态确认且资料、批准和预算有效才能继续。若业务需要另行批准而当前端不支持，返回阻塞而非默认批准。
- 边界：未确认停止、子执行未退出、授权变化时阻止再次调度。旧尝试迟到不能推进新尝试。取消保留全部历史和已完成结果。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：C24 的个人任务号、业务 attemptId、停止请求号不可互换。C09 要求 expectedAttemptId，只有无原尝试时才允许空值。C10 不可逆，实机测试另用可丢弃样本。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-023 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-023-AC-01 | [原文 L29](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L29) | 受控的停止与继续结果。过期继续失败，取消后旧回执仍可查。 | U01、U02、U03 | TC-01、TC-29 |
| FM-023-AC-02 | [原文 L29](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L29) | 仅收到停止请求仍保留执行名额 | U01 | TC-02、TC-27 |
| FM-023-AC-03 | [原文 L31](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L31) | 陈旧尝试不得新建执行，取消后历史仍可查询 | U02 | TC-03、TC-28 |
| FM-023-AC-04 | [原文 L106](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L106) | W45 仅在本人确认后从尝试 1 进入 2 | U03 | TC-04 |
| FM-023-AC-05 | [原文 L109](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L109) | 在旧尝试停止待查时连续点击继续，再把旧完成事件投给新尝试。新的执行最多创建一次，旧事件不能结束新尝试。 | U03 | TC-05 |
| FM-023-AC-06 | [原文 L108](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L108) | 过期继续失败，取消后旧回执仍可查。 收到停止确认前保留原尝试。后续尝试不得复用前一尝试的终态。 | U03 | TC-06 |
| FM-023-AC-07 | [原文 L84](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L84) | 在原业务约束内测量停止请求到实际确认的耗时、未退出的子执行数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-023-AC-08 | [原文 L32](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L32) | 停止请求丢响应时不能开始第二次尝试。新尝试出现后重放旧尝试 ID 不得产生额外调度。 | U01、U03 | TC-08、TC-19、TC-20、TC-21 |
| FM-023-AC-09 | [原文 L87](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L87) | 子任务未退不得继续。停稳后明确授权才出现下一尝试 | U02、U03 | TC-09、TC-10 |
| FM-023-AC-10 | [原文 L50](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L50) | 申请停止。停止确认与停止申请分开。待查先查询原尝试 | U03 | TC-11、TC-12 |
| FM-023-AC-11 | [原文 L51](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L51) | 停止回查。确认当且仅当存在停止时间 | U03 | TC-13、TC-14 |
| FM-023-AC-12 | [原文 L52](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L52) | 明确继续。无旧尝试才传 null。授权、预算、审批和原尝试条件缺一不可 | U03 | TC-15、TC-16 |
| FM-023-AC-13 | [原文 L53](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L53) | 取消事项。保留历史。取消后不再开始新调度 | U03 | TC-17、TC-18 |
| FM-023-AC-14 | [原文 L93](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L93) | invoice_work_continue · 区分原尝试、新尝试、排队、等待、阻断，已结束 Work 不复活 | U03 | TC-22 |
| FM-023-AC-15 | [原文 L94](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L94) | invoice_work_cancel · 重复取消查原回执，未确认停止不可强制清理 | U03 | TC-23 |
| FM-023-AC-16 | [原文 L95](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L95) | personal_task_stop · 请求成功不代表已停稳。未确认时保留名额且拦截危险续跑 | U03 | TC-24 |
| FM-023-AC-17 | [原文 L96](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L96) | 双模式，补件后进程异常退出，原停止回执在网络中丢失 · 补件 1 条 · 待查 STOP | U03 | TC-25 |
| FM-023-AC-18 | [原文 L17](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L17) | S88 · 先核实子执行与工具，再检查停止回执。停稳后由本人显式继续。 | U03 | TC-26 |

**前端交接 · 桌面、B 端、手机 · 停止、取消与显式继续**

- 组件化。拟用 `AttemptActions(attemptId:Id, stopConfirmed:boolean, requestStop)`。控制器等待原尝试及子执行回执，离开页面停止轮询。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/personal-state.ts、apps/web/src/attempts/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-023.01、FM-023.02、FM-023.03、FM-023.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。W45 重试查询，测停止后轮询是否归零。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/attempt-recovery.integration.test.ts` 中断言子任务未退不得继续。停稳后明确授权才出现下一尝试。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md#L48)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-023.01 申请停止 | `POST /api/v1/works/{workId}/attempts/{attemptId}/stop` | 财务 · K+V | `-` | `202 attemptId:Id stopConfirmed:Bool stoppedAt:Time~` |
| FM-023.02 停止回查 | `GET /api/v1/works/{workId}/attempts/{attemptId}` | 财务 · — | `-` | `200 attemptId:Id stopConfirmed:Bool stoppedAt:Time~` |
| FM-023.03 明确继续 | `POST /api/v1/works/{workId}/continue` | 财务 · K+V | `expectedAttemptId:Id~` | `200 workId:Id revision:Rev execution:Execution` |
| FM-023.04 取消事项 | `POST /api/v1/works/{workId}/cancel` | 财务 · K+V | `-` | `200 workId:Id revision:Rev cancelled:True` |

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57)、[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) · [FM-022 计划](./FM-022-PLAN.md) | 可跨端核对的补件回执 | 模拟丢响应后仍只有一条说明，另一浏览器能查回。 | `docs/verification/issue-FM-022/contracts/` |
| [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · [FM-054 计划](./FM-054-PLAN.md) | 本机六个控制操作与当次许可 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | `docs/verification/issue-FM-054/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 定位原尝试 | [FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | W4 | FM-022、FM-054 | F01、F02、F07 | 01、02、07、08 | 1 |
| U02 · 核对显式继续 | [FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | W4 | U01 | F05、F07 | 01、03、07、09 | 2 |
| U03 · 控制操作可见性 | [FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | W4 | U02 | F03、F04、F06、F07 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 22、54"]:::gate
  U01["U01 定位原尝试"]:::a
  G --> U01
  U02["U02 核对显式继续"]:::a
  U01 --> U02
  U03["U03 控制操作可见性"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验定位原尝试，缺 仅收到停止请求仍保留执行名额 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-017](../../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)、[FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27。独立票组、待办和尝试。禁止替代人工接受。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：定位原尝试 → 核对显式继续 → 控制操作可见性。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/personal-agent/attempts.ts`](../../../packages/core/src/personal-agent/attempts.ts#L51) | `createInvoiceWorkAttemptRepository` · U01 |
| F02 | 核对后修改 | [`packages/core/src/personal-agent/tasks.ts`](../../../packages/core/src/personal-agent/tasks.ts#L32) | `PersonalTasksService` · U01 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/personal-state.ts`](../../../apps/desktop/renderer/src/personal-state.ts#L16) | `capturePersonalWrite` · U03 |
| F04 | 拟新增目录 | `apps/web-api/src/attempts/` | `continueWork` · U03 |
| F05 | 拟新增目录 | `apps/web/src/attempts/` | `AttemptActions` · U02 |
| F06 | 拟新增目录 | `apps/web/src/batch-controls/` | `AttemptActions` · U03 |
| F07 | 拟新增文件 | `tests/finance/attempt-recovery.integration.test.ts` | `FM-023 行为用例` · U01、U02、U03 |

3 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 定位原尝试

- Depends on: 核对 FM-022、FM-054 和本章准入，留存 B 的原始退出码。
- AC: FM-023-AC-01、FM-023-AC-02、FM-023-AC-07、FM-023-AC-08。
- Files: F01、F02、F07 · `packages/core/src/personal-agent/attempts.ts`、`packages/core/src/personal-agent/tasks.ts`、`tests/finance/attempt-recovery.integration.test.ts`。核对 `createInvoiceWorkAttemptRepository`、`PersonalTasksService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察定位原尝试。补件已保存不代表可续跑。停止请求、已停止、取消整个事项和结项具有不同后果。
- [x] Build：按原任务与尝试记录请求和回执，分别核对根、子、工具及在途写入。核对 `continueWork` 的现有与拟议字段，先加失败断言。
- [x] Observable result：仅收到停止请求仍保留执行名额。
- [x] Unit：FM-023-TC-02，按 T 使用 `tests/finance/attempt-recovery.integration.test.ts`。仅收到停止请求仍保留执行名额。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-023-TC-27。从「定位原尝试」触发一次并观察「仅收到停止请求仍保留执行名额」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测停止请求到实际确认的耗时、未退出的子执行数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，未确认停止、子执行未退出、授权变化时阻止再次调度。旧尝试迟到不能推进新尝试。取消保留全部历史和已完成结果。 检查 U01/after。
- [x] Commit/PR：FM-023-U01「定位原尝试」关联 FM-023，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 核对显式继续

- Depends on: FM-023-U01 的 仅收到停止请求仍保留执行名额。
- AC: FM-023-AC-01、FM-023-AC-03、FM-023-AC-07、FM-023-AC-09。
- Files: F05、F07 · `apps/web/src/attempts/`、`tests/finance/attempt-recovery.integration.test.ts`。按 `AttemptActions` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察核对显式继续。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：同时检查 expectedAttemptId、修订、许可和材料，区分取消与重新尝试。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：陈旧尝试不得新建执行，取消后历史仍可查询。
- [x] Unit：FM-023-TC-03，按 T 使用 `tests/finance/attempt-recovery.integration.test.ts`。陈旧尝试不得新建执行，取消后历史仍可查询。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-023-TC-28。从「核对显式继续」触发一次并观察「陈旧尝试不得新建执行，取消后历史仍可查询」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测停止请求到实际确认的耗时、未退出的子执行数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，收到停止确认前保留原尝试。后续尝试不得复用前一尝试的终态。 检查 U02/after。
- [x] Commit/PR：FM-023-U02「核对显式继续」关联 FM-023，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 控制操作可见性

- Depends on: FM-023-U02 的 陈旧尝试不得新建执行，取消后历史仍可查询。
- AC: FM-023-AC-01、FM-023-AC-04、FM-023-AC-05、FM-023-AC-06、FM-023-AC-07、FM-023-AC-08、FM-023-AC-09、FM-023-AC-10、FM-023-AC-11、FM-023-AC-12、FM-023-AC-13、FM-023-AC-14、FM-023-AC-15、FM-023-AC-16、FM-023-AC-17、FM-023-AC-18。
- Files: F03、F04、F06、F07 · `apps/desktop/renderer/src/personal-state.ts`、`apps/web-api/src/attempts/`、`apps/web/src/batch-controls/`、`tests/finance/attempt-recovery.integration.test.ts`。核对 `capturePersonalWrite` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察控制操作可见性。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：停止后断线再回查，未停稳时屏蔽继续，确认后只提交一次 C09。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：W45 仅在本人确认后从尝试 1 进入 2。
- [x] Unit：FM-023-TC-04，按 T 使用 `tests/finance/attempt-recovery.integration.test.ts`。W45 仅在本人确认后从尝试 1 进入 2。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-023-TC-06。请求停止后断线，立即继续应被拒绝。回查停止并补齐条件后只续跑 A，B 的候选不变。另用一份事项验证取消后无新增调度且历史仍可读。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测停止请求到实际确认的耗时、未退出的子执行数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在旧尝试停止待查时连续点击继续，再把旧完成事件投给新尝试。新的执行最多创建一次，旧事件不能结束新尝试。 检查 U03/after。
- [x] Commit/PR：FM-023-U03「控制操作可见性」关联 FM-023，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-attempts.integration.test.ts`。核对 [`tests/core/storage/invoice-work-attempts.integration.test.ts`](../../../tests/core/storage/invoice-work-attempts.integration.test.ts#L168) 的 `stop intent and original receipt persist without claiming a running product Run has stopped`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/attempt-recovery.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/attempt-recovery.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 请求停止后断线，立即继续应被拒绝。回查停止并补齐条件后只续跑 A，B 的候选不变。另用一份事项验证取消后无新增调度且历史仍可读。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察停止请求到实际确认的耗时、未退出的子执行数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-attempts.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：W45、仍占位的第四个子执行、迟到停止确认和一份单独取消样本。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-023/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-023/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-023-TC-01 | FM-023-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「stop intent and original receipt persist without claiming a running product Run has stopped」与当前入口，记录输入与原始结果 | 现象可归到 InvoiceWorkContinueRequestSchema 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-023-TC-01/` | 隔离验证，见记录 |
| FM-023-TC-02 | FM-023-AC-02 | U01 | Unit · T | 按原任务与尝试记录请求和回执，分别核对根、子、工具及在途写入 | 仅收到停止请求仍保留执行名额 | 核对定位原尝试前后的输入、输出和对象数量 | `U01/FM-023-TC-02/` | 隔离验证，见记录 |
| FM-023-TC-03 | FM-023-AC-03 | U02 | Integration · T | 同时检查 expectedAttemptId、修订、许可和材料，区分取消与重新尝试 | 陈旧尝试不得新建执行，取消后历史仍可查询 | 核对核对显式继续前后的输入、输出和对象数量 | `U02/FM-023-TC-03/` | 隔离验证，见记录 |
| FM-023-TC-04 | FM-023-AC-04 | U03 | Integration · T | 停止后断线再回查，未停稳时屏蔽继续，确认后只提交一次 C09 | W45 仅在本人确认后从尝试 1 进入 2 | 核对控制操作可见性前后的输入、输出和对象数量 | `U03/FM-023-TC-04/` | 隔离验证，见记录 |
| FM-023-TC-05 | FM-023-AC-05 | U03 | Regression · T | 在旧尝试停止待查时连续点击继续，再把旧完成事件投给新尝试。新的执行最多创建一次，旧事件不能结束新尝试。 | 未确认停止、子执行未退出、授权变化时阻止再次调度。旧尝试迟到不能推进新尝试。取消保留全部历史和已完成结果。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-023-TC-05/` | 隔离验证，见记录 |
| FM-023-TC-06 | FM-023-AC-06 | U03 | Live · L | 请求停止后断线，立即继续应被拒绝。回查停止并补齐条件后只续跑 A，B 的候选不变。另用一份事项验证取消后无新增调度且历史仍可读。 | 过期继续失败，取消后旧回执仍可查。 | 在旧尝试停止待查时连续点击继续，再把旧完成事件投给新尝试。新的执行最多创建一次，旧事件不能结束新尝试。 | `U03/FM-023-TC-06/` | 隔离验证，见记录 |
| FM-023-TC-07 | FM-023-AC-07 | U03 | Performance · P | 停止请求到实际确认的耗时、未退出的子执行数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-023-TC-07/` | 隔离验证，见记录 |
| FM-023-TC-08 | FM-023-AC-08 | U01 | Contract · T | 核对 continueWork(input:InvoiceWorkContinueRequest) → InvoiceWorkContinueReceipt 的输入类型与响应分支。停止请求丢响应时不能开始第二次尝试。新尝试出现后重放旧尝试 ID 不得产生额外调度。 | 收到停止确认前保留原尝试。后续尝试不得复用前一尝试的终态。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-023-TC-08/` | 隔离验证，见记录 |
| FM-023-TC-09 | FM-023-AC-09 | U02 | UI · T | 停止、取消与显式继续：requestStop，另触发取消或失权 | 子任务未退不得继续。停稳后明确授权才出现下一尝试 | 控制器等待原尝试及子执行回执，离开页面停止轮询 | `U02/FM-023-TC-09/` | 隔离验证，见记录 |
| FM-023-TC-10 | FM-023-AC-09 | U03 | Live · L | 用真实终端复核 AttemptActions，记录对照变体、焦点、回退和重连 | FM-023.01、FM-023.02、FM-023.03、FM-023.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-023-TC-10/` | 隔离验证，见记录 |
| FM-023-TC-11 | FM-023-AC-10 | U03 | Contract · T | FM-023.01 POST /api/v1/works/{workId}/attempts/{attemptId}/stop。按原规格样例发送，角色为财务，原请求键 K、当前版本 V | 202 attemptId:Id stopConfirmed:Bool stoppedAt:Time~。停止确认与停止申请分开。待查先查询原尝试 | 只允许受理该次意图 | `U03/FM-023-TC-11/` | 隔离验证，见记录 |
| FM-023-TC-12 | FM-023-AC-10 | U03 | Integration · L | FM-023.01 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-023-TC-12/` | 隔离验证，见记录 |
| FM-023-TC-13 | FM-023-AC-11 | U03 | Contract · T | FM-023.02 GET /api/v1/works/{workId}/attempts/{attemptId}。按原规格样例发送，角色为财务，按登录或只读条件 | 200 attemptId:Id stopConfirmed:Bool stoppedAt:Time~。确认当且仅当存在停止时间 | 读取不新增业务记录 | `U03/FM-023-TC-13/` | 隔离验证，见记录 |
| FM-023-TC-14 | FM-023-AC-11 | U03 | Integration · L | FM-023.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-023-TC-14/` | 隔离验证，见记录 |
| FM-023-TC-15 | FM-023-AC-12 | U03 | Contract · T | FM-023.03 POST /api/v1/works/{workId}/continue。按原规格样例发送，角色为财务，原请求键 K、当前版本 V | 200 workId:Id revision:Rev execution:Execution。无旧尝试才传 null。授权、预算、审批和原尝试条件缺一不可 | 只允许受理该次意图 | `U03/FM-023-TC-15/` | 隔离验证，见记录 |
| FM-023-TC-16 | FM-023-AC-12 | U03 | Integration · L | FM-023.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-023-TC-16/` | 隔离验证，见记录 |
| FM-023-TC-17 | FM-023-AC-13 | U03 | Contract · T | FM-023.04 POST /api/v1/works/{workId}/cancel。按原规格样例发送，角色为财务，原请求键 K、当前版本 V | 200 workId:Id revision:Rev cancelled:True。保留历史。取消后不再开始新调度 | 只允许受理该次意图 | `U03/FM-023-TC-17/` | 隔离验证，见记录 |
| FM-023-TC-18 | FM-023-AC-13 | U03 | Integration · L | FM-023.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-023-TC-18/` | 隔离验证，见记录 |
| FM-023-TC-19 | FM-023-AC-08 | U03 | Contract · T | 由 window.flowmate.personalTasks.stop 走 flowmate:personal-task-stop，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 停止续跑 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-023-TC-19/` | 隔离验证，见记录 |
| FM-023-TC-20 | FM-023-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.continueWork 走 flowmate:invoice-work-continue，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 停止续跑 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-023-TC-20/` | 隔离验证，见记录 |
| FM-023-TC-21 | FM-023-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.cancelWork 走 flowmate:invoice-work-cancel，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 停止续跑 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-023-TC-21/` | 隔离验证，见记录 |
| FM-023-TC-22 | FM-023-AC-14 | U03 | Contract · L | C09 invoice_work_continue。共有 · 核对 expectedAttemptId、revision、剩余预算与 peerReview | 区分原尝试、新尝试、排队、等待、阻断，已结束 Work 不复活 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-023-TC-22/` | 隔离验证，见记录 |
| FM-023-TC-23 | FM-023-AC-15 | U03 | Contract · L | C10 invoice_work_cancel。共有 · 取消整个 Work，另查原执行是否停稳 | 重复取消查原回执，未确认停止不可强制清理 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-023-TC-23/` | 隔离验证，见记录 |
| FM-023-TC-24 | FM-023-AC-16 | U03 | Contract · L | C24 personal_task_stop。共有 · 停止当前 Attempt 并传递到归属子任务 | 请求成功不代表已停稳。未确认时保留名额且拦截危险续跑 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-023-TC-24/` | 隔离验证，见记录 |
| FM-023-TC-25 | FM-023-AC-17 | U03 | Live · L | D11 双模式，补件后进程异常退出，原停止回执在网络中丢失。SUP-07 已存 · 停止回执丢失 | 补件 1 条 · 待查 STOP | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-023-TC-25/` | 隔离验证，见记录 |
| FM-023-TC-26 | FM-023-AC-18 | U03 | E2E · L | S88 Agent · 停止未确认 · W45。为什么这个事项停止后仍然不能继续？ | 先核实子执行与工具，再检查停止回执。停稳后由本人显式继续。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-023-TC-26/` | 隔离验证，见记录 |
| FM-023-TC-27 | FM-023-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「定位原尝试」的输入，保留原调用与目标身份 | 仅收到停止请求仍保留执行名额 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-023-TC-27/` | 隔离验证，见记录 |
| FM-023-TC-28 | FM-023-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「核对显式继续」的输入，保留原调用与目标身份 | 陈旧尝试不得新建执行，取消后历史仍可查询 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-023-TC-28/` | 隔离验证，见记录 |
| FM-023-TC-29 | FM-023-AC-01 | U03 | Regression · R | 从基线入口重新驱动：按原 Work、票、修订号和 expectedAttemptId 查询停止回执，再验权限、预算、材料及子执行。续跑仅开启合格尝试。整项取消显式二次确认。 | 过期继续失败，取消后旧回执仍可查。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-023-TC-29/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-023-AC-01 | B · TC-01、R · TC-29 | 受控的停止与继续结果。过期继续失败，取消后旧回执仍可查。 | `U01/FM-023-TC-01/` | 隔离验证，见记录 |
| FM-023-AC-02 | T · TC-02、L · TC-27 | 仅收到停止请求仍保留执行名额 | `U01/FM-023-TC-02/` | 隔离验证，见记录 |
| FM-023-AC-03 | T · TC-03、L · TC-28 | 陈旧尝试不得新建执行，取消后历史仍可查询 | `U02/FM-023-TC-03/` | 隔离验证，见记录 |
| FM-023-AC-04 | T · TC-04 | W45 仅在本人确认后从尝试 1 进入 2 | `U03/FM-023-TC-04/` | 隔离验证，见记录 |
| FM-023-AC-05 | T · TC-05 | 在旧尝试停止待查时连续点击继续，再把旧完成事件投给新尝试。新的执行最多创建一次，旧事件不能结束新尝试。 | `U03/FM-023-TC-05/` | 隔离验证，见记录 |
| FM-023-AC-06 | L · TC-06 | 过期继续失败，取消后旧回执仍可查。 收到停止确认前保留原尝试。后续尝试不得复用前一尝试的终态。 | `U03/FM-023-TC-06/` | 隔离验证，见记录 |
| FM-023-AC-07 | P · TC-07 | 在原业务约束内测量停止请求到实际确认的耗时、未退出的子执行数，对比同场景基线。 | `U03/FM-023-TC-07/` | 隔离验证，见记录 |
| FM-023-AC-08 | T · TC-08、T · TC-19、T · TC-20、T · TC-21 | 停止请求丢响应时不能开始第二次尝试。新尝试出现后重放旧尝试 ID 不得产生额外调度。 | `U01/FM-023-TC-08/` | 隔离验证，见记录 |
| FM-023-AC-09 | T · TC-09、L · TC-10 | 子任务未退不得继续。停稳后明确授权才出现下一尝试 | `U02/FM-023-TC-09/` | 隔离验证，见记录 |
| FM-023-AC-10 | T · TC-11、L · TC-12 | 申请停止。停止确认与停止申请分开。待查先查询原尝试 | `U03/FM-023-TC-11/` | 隔离验证，见记录 |
| FM-023-AC-11 | T · TC-13、L · TC-14 | 停止回查。确认当且仅当存在停止时间 | `U03/FM-023-TC-13/` | 隔离验证，见记录 |
| FM-023-AC-12 | T · TC-15、L · TC-16 | 明确继续。无旧尝试才传 null。授权、预算、审批和原尝试条件缺一不可 | `U03/FM-023-TC-15/` | 隔离验证，见记录 |
| FM-023-AC-13 | T · TC-17、L · TC-18 | 取消事项。保留历史。取消后不再开始新调度 | `U03/FM-023-TC-17/` | 隔离验证，见记录 |
| FM-023-AC-14 | L · TC-22 | invoice_work_continue · 区分原尝试、新尝试、排队、等待、阻断，已结束 Work 不复活 | `U03/FM-023-TC-22/` | 隔离验证，见记录 |
| FM-023-AC-15 | L · TC-23 | invoice_work_cancel · 重复取消查原回执，未确认停止不可强制清理 | `U03/FM-023-TC-23/` | 隔离验证，见记录 |
| FM-023-AC-16 | L · TC-24 | personal_task_stop · 请求成功不代表已停稳。未确认时保留名额且拦截危险续跑 | `U03/FM-023-TC-24/` | 隔离验证，见记录 |
| FM-023-AC-17 | L · TC-25 | 双模式，补件后进程异常退出，原停止回执在网络中丢失 · 补件 1 条 · 待查 STOP | `U03/FM-023-TC-25/` | 隔离验证，见记录 |
| FM-023-AC-18 | L · TC-26 | S88 · 先核实子执行与工具，再检查停止回执。停稳后由本人显式继续。 | `U03/FM-023-TC-26/` | 隔离验证，见记录 |

**本版回归。** 保留停止续跑的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：停止、取消与显式继续。核对 `continueWork` 及 FM-023.01、FM-023.02、FM-023.03、FM-023.04 的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-023/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)、[FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 停止续跑结果不一致 | 在旧尝试停止待查时连续点击继续，再把旧完成事件投给新尝试。新的执行最多创建一次，旧事件不能结束新尝试。 | 关闭继续入口，保留 Attempt 与停止记录。先核实真实占位，原取消决定不可恢复为活动 | 回放原输入，确认过期继续失败，取消后旧回执仍可查。 |
| 上下游不兼容 | continueWork 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 停止、取消与显式继续交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 子任务未退不得继续。停稳后明确授权才出现下一尝试 |

关闭继续入口，保留 Attempt 与停止记录。先核实真实占位，原取消决定不可恢复为活动。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
