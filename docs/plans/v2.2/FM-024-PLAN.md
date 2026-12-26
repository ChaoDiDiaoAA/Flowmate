# PLAN — 按原生凭证补投自托管执行结果

> 任务 ID: FM-024 | 任务规格：[FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [GitHub #59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)（唯一 Issue） | 实施计划：[PLAN.md](./FM-024-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #162](https://github.com/ChaoDiDiaoAA/Flowmate/pull/162) · 6422160<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L443) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane C · 持续事项负责人 · G5 批次、G10 执行许可 · 验证排位 25 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 原结果补投不得用于重发 OA 创建请求。未决操作交给 67。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 19、55、57。同轮隔离验证为 无。

- 目标：FM-024-AC-01 · 原生终态回执与受限补投。W47 投递失败后只补原结果，收据唯一。不得重新调用模型。
- 不做：不自动重跑模型、不提供异机接管，不把输入重排当作补投。
- 当前实现证据：[`apps/cloud-native-result-receiver.ts`](../../../apps/cloud-native-result-receiver.ts#L14) 的 `CloudNativeResultReceiver`（L14）。同时检查[关联引用 apps/cloud-authority-service.ts:82](../../../apps/cloud-authority-service.ts#L82)。 Worker 已有原生终态却没有收到业务确认时，需要只投递既有结果。
- 已确定方案：用原工作区及 deliveryId 查询 C41，匹配阻断原因和权限后调用 C42。由 55 负责业务派发、57 负责原生输入编辑，本项只负责结果链路。
- 受理与结果：`redeliver(workspaceId:Key, deliveryId:Key, requestId:Key) → {state:blocked/sent/confirmed/unknown, receipt:Key~}`。拟议端口，非已实现声明。内部队列端口。设备走已授权 cloudDesktop 桥，Runtime 写待投递结果，Authority 确认业务结果后才能完成。错空间、旧连接不允许接管。
- 边界：错误主机、错工作区、过期授权和本地接管均拒绝。发出后断线先查询原队列，授权失效时不释放旧结果。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：按 deliveryId 和原 receipt 查投递，不以模型调用重试换取“成功”。原生输入、派发与投递分别归 57、55、24。OFF 无法隔离调度时明确拒绝补投。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-024 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-024-AC-01 | [原文 L30](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L30) | 原生终态回执与受限补投。W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 | U01、U02、U03 | TC-01、TC-20 |
| FM-024-AC-02 | [原文 L30](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L30) | RC-47 有且仅有一笔，旧空间不能领取 | U01 | TC-02、TC-18 |
| FM-024-AC-03 | [原文 L32](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L32) | 不可确认是否唤醒执行时禁用补投，超限原文仍可查 | U02 | TC-03、TC-19 |
| FM-024-AC-04 | [原文 L73](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L73) | 接收记录仍为一份，模型与工具调用各增加零次 | U03 | TC-04 |
| FM-024-AC-05 | [原文 L76](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L76) | 重连到另一工作区请求接收未确认结果。不得投递，恢复原工作区后按原标识确认，业务结果仅落一次。 | U03 | TC-05 |
| FM-024-AC-06 | [原文 L75](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L75) | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 原生发件箱保管未确认结果，Authority 按同一交付标识查回唯一接收记录。 | U03 | TC-06 |
| FM-024-AC-07 | [原文 L50](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L50) | 在原业务约束内测量原结果补投至确认耗时及模型、工具增量，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-024-AC-08 | [原文 L33](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L33) | 发送后丢一次确认，重新连接同一工作区查到一笔结果。另一工作区拒绝读取。 | U01、U03 | TC-08、TC-11 |
| FM-024-AC-09 | [原文 L53](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L53) | 补投同一 deliveryId 后仅有 RC-47 一份回执 | U02、U03 | TC-09、TC-10 |
| FM-024-AC-10 | [原文 L59](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L59) | 结果投递失败 · 确认第八次失败，使用仅补投结果。 | U03 | TC-12 |
| FM-024-AC-11 | [原文 L60](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L60) | 数据库已收，回复丢失 · 查既有接收凭证，不重复生成或投递。 | U03 | TC-13 |
| FM-024-AC-12 | [原文 L61](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L61) | cloud_delivery_status · 校验返回会话、阶段、票、participant，区分重试耗尽与超限 | U03 | TC-14 |
| FM-024-AC-13 | [原文 L62](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L62) | cloud_delivery_retry · 重置原投递计数，不再调模型。超限仍阻断并保留原文 | U03 | TC-15 |
| FM-024-AC-14 | [原文 L63](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L63) | 自托管，PG 已收结果但回复丢失、原生终态未入队、断开 PG · 有效凭证 1 · 模型增量 0 | U03 | TC-16 |
| FM-024-AC-15 | [原文 L17](../../issue/FM-024-按原生凭证补投自托管执行结果.md#L17) | S95 · 先按结果身份查询，下游没有凭证时仅补投同一终态。 | U03 | TC-17 |

**前端交接 · 桌面 · 自托管投递详情**

- 组件化。拟用 `DeliveryReceipt(deliveryId:Key, attempts:Rev, blocked:boolean, retryDelivery)`。当前工作区保存投递游标。断开后丢弃旧连接刷新。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/pa-delivery/。Electron 复用 bun run dev 与 bun run build:desktop。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。受限 cloudDesktop 桥的 C41/C42，业务接口不触发模型。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。W47 补投记录网络次数与模型增量，分页只加载当前页。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/result-redelivery.integration.test.ts` 中断言补投同一 deliveryId 后仅有 RC-47 一份回执。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)、[FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [FM-019 计划](./FM-019-PLAN.md) | 带创建回执的固定票组 | 重复创建只返回原 Work，历史材料集合不扩大。 | `docs/verification/issue-FM-019/contracts/` |
| [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) · [FM-055 计划](./FM-055-PLAN.md) | 派发对账的可核验结果 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | `docs/verification/issue-FM-055/live/` |
| [FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) · [FM-057 计划](./FM-057-PLAN.md) | 输入队列的可核验结果 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | `docs/verification/issue-FM-057/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 对账原生终态 | [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | W4 | FM-019、FM-055、FM-057 | F01、F03 | 01、02、07、08 | 1 |
| U02 · 展示补投资格 | [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | W4 | U01 | F02、F04、F03 | 01、03、07、09 | 2 |
| U03 · 复验丢确认 | [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | W4 | U02 | F03 | 01、04、05、06、07、08、09、10、11、12、13、14、15 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 19、55、57"]:::gate
  U01["U01 对账原生终态"]:::a
  G --> U01
  U02["U02 展示补投资格"]:::a
  U01 --> U02
  U03["U03 复验丢确认"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验对账原生终态，缺 RC-47 有且仅有一笔，旧空间不能领取 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：原生结果与 10 授权 → 24 补投、38 模型 → 27、45。独立投递记录和凭据。原运行不能切换新的默认模型。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：对账原生终态 → 展示补投资格 → 复验丢确认。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/cloud-native-result-receiver.ts`](../../../apps/cloud-native-result-receiver.ts#L14) | `CloudNativeResultReceiver` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/cloud-connection-state.ts`](../../../apps/desktop/renderer/src/cloud-connection-state.ts#L3) | `CLOUD_CONNECTION_KEY` · U02 |
| F03 | 拟新增文件 | `tests/finance/result-redelivery.integration.test.ts` | `FM-024 行为用例` · U01、U02、U03 |
| F04 | 拟新增目录 | `apps/desktop/renderer/src/pa-delivery/` | `DeliveryReceipt` · U02 |

2 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 对账原生终态

- Depends on: 核对 FM-019、FM-055、FM-057 和本章准入，留存 B 的原始退出码。
- AC: FM-024-AC-01、FM-024-AC-02、FM-024-AC-07、FM-024-AC-08。
- Files: F01、F03 · `apps/cloud-native-result-receiver.ts`、`tests/finance/result-redelivery.integration.test.ts`。核对 `CloudNativeResultReceiver` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察对账原生终态。Worker 已有原生终态却没有收到业务确认时，需要只投递既有结果。
- [x] Build：用工作区、原提交与投递号比对接收记录，重复结果只返回既有凭证。核对 `redeliver` 的现有与拟议字段，先加失败断言。
- [x] Observable result：RC-47 有且仅有一笔，旧空间不能领取。
- [x] Unit：FM-024-TC-02，按 T 使用 `tests/finance/result-redelivery.integration.test.ts`。RC-47 有且仅有一笔，旧空间不能领取。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-024-TC-18。从「对账原生终态」触发一次并观察「RC-47 有且仅有一笔，旧空间不能领取」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测原结果补投至确认耗时及模型、工具增量。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，错误主机、错工作区、过期授权和本地接管均拒绝。发出后断线先查询原队列，授权失效时不释放旧结果。 检查 U01/after。
- [x] Commit/PR：FM-024-U01「对账原生终态」关联 FM-024，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 展示补投资格

- Depends on: FM-024-U01 的 RC-47 有且仅有一笔，旧空间不能领取。
- AC: FM-024-AC-01、FM-024-AC-03、FM-024-AC-07、FM-024-AC-09。
- Files: F02、F04、F03 · `apps/desktop/renderer/src/cloud-connection-state.ts`、`apps/desktop/renderer/src/pa-delivery/`、`tests/finance/result-redelivery.integration.test.ts`。核对 `CLOUD_CONNECTION_KEY` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察展示补投资格。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：先读 C41 的原因、版本和允许动作，再给获准的 blocked 结果发 C42。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：不可确认是否唤醒执行时禁用补投，超限原文仍可查。
- [x] Unit：FM-024-TC-03，按 T 使用 `tests/finance/result-redelivery.integration.test.ts`。不可确认是否唤醒执行时禁用补投，超限原文仍可查。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-024-TC-19。从「展示补投资格」触发一次并观察「不可确认是否唤醒执行时禁用补投，超限原文仍可查」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测原结果补投至确认耗时及模型、工具增量。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，原生发件箱保管未确认结果，Authority 按同一交付标识查回唯一接收记录。 检查 U02/after。
- [x] Commit/PR：FM-024-U02「展示补投资格」关联 FM-024，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 复验丢确认

- Depends on: FM-024-U02 的 不可确认是否唤醒执行时禁用补投，超限原文仍可查。
- AC: FM-024-AC-01、FM-024-AC-04、FM-024-AC-05、FM-024-AC-06、FM-024-AC-07、FM-024-AC-08、FM-024-AC-09、FM-024-AC-10、FM-024-AC-11、FM-024-AC-12、FM-024-AC-13、FM-024-AC-14、FM-024-AC-15。
- Files: F03 · `tests/finance/result-redelivery.integration.test.ts`。以 `redeliver` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察复验丢确认。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：模拟先持久化后丢回包，断开并回到同一位置查询。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：接收记录仍为一份，模型与工具调用各增加零次。
- [x] Unit：FM-024-TC-04，按 T 使用 `tests/finance/result-redelivery.integration.test.ts`。接收记录仍为一份，模型与工具调用各增加零次。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-024-TC-06。在获准的本机 Docker 合成工作区用 W47 读取 C41，断开桌面并丢一次确认，恢复后仅在允许时 C42 补投原结果。核对 RC-47 一份、模型与工具新增零次。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测原结果补投至确认耗时及模型、工具增量。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，重连到另一工作区请求接收未确认结果。不得投递，恢复原工作区后按原标识确认，业务结果仅落一次。 检查 U03/after。
- [x] Commit/PR：FM-024-U03「复验丢确认」关联 FM-024，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-router.integration.test.ts`。核对 [`tests/runtime-durable/cloud-router.integration.test.ts`](../../../tests/runtime-durable/cloud-router.integration.test.ts#L17) 的 `the cloud router authorizes before opening a Session and keeps one native owner per binding`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/result-redelivery.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/result-redelivery.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron 与本机 Docker 隔离工作区。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在获准的本机 Docker 合成工作区用 W47 读取 C41，断开桌面并丢一次确认，恢复后仅在允许时 C42 补投原结果。核对 RC-47 一份、模型与工具新增零次。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察原结果补投至确认耗时及模型、工具增量。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-router.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：W47、已存在的 deliveryId、收到 RC-47 但丢失确认。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-024/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。Docker 引擎与 PG 尚无本版实机通过证据。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-024/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-024-TC-01 | FM-024-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「the cloud router authorizes before opening a Session and keeps one native owner per binding」与当前入口，记录输入与原始结果 | 现象可归到 CloudNativeResultReceiver 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-024-TC-01/` | 隔离验证，见记录 |
| FM-024-TC-02 | FM-024-AC-02 | U01 | Unit · T | 用工作区、原提交与投递号比对接收记录，重复结果只返回既有凭证 | RC-47 有且仅有一笔，旧空间不能领取 | 核对对账原生终态前后的输入、输出和对象数量 | `U01/FM-024-TC-02/` | 隔离验证，见记录 |
| FM-024-TC-03 | FM-024-AC-03 | U02 | Integration · T | 先读 C41 的原因、版本和允许动作，再给获准的 blocked 结果发 C42 | 不可确认是否唤醒执行时禁用补投，超限原文仍可查 | 核对展示补投资格前后的输入、输出和对象数量 | `U02/FM-024-TC-03/` | 隔离验证，见记录 |
| FM-024-TC-04 | FM-024-AC-04 | U03 | Integration · T | 模拟先持久化后丢回包，断开并回到同一位置查询 | 接收记录仍为一份，模型与工具调用各增加零次 | 核对复验丢确认前后的输入、输出和对象数量 | `U03/FM-024-TC-04/` | 隔离验证，见记录 |
| FM-024-TC-05 | FM-024-AC-05 | U03 | Regression · T | 重连到另一工作区请求接收未确认结果。不得投递，恢复原工作区后按原标识确认，业务结果仅落一次。 | 错误主机、错工作区、过期授权和本地接管均拒绝。发出后断线先查询原队列，授权失效时不释放旧结果。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-024-TC-05/` | 隔离验证，见记录 |
| FM-024-TC-06 | FM-024-AC-06 | U03 | Live · L | 在获准的本机 Docker 合成工作区用 W47 读取 C41，断开桌面并丢一次确认，恢复后仅在允许时 C42 补投原结果。核对 RC-47 一份、模型与工具新增零次。 | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 | 重连到另一工作区请求接收未确认结果。不得投递，恢复原工作区后按原标识确认，业务结果仅落一次。 | `U03/FM-024-TC-06/` | 隔离验证，见记录 |
| FM-024-TC-07 | FM-024-AC-07 | U03 | Performance · P | 原结果补投至确认耗时及模型、工具增量。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-024-TC-07/` | 回查已测，同场待验 |
| FM-024-TC-08 | FM-024-AC-08 | U01 | Contract · T | 核对 redeliver(workspaceId:Key, deliveryId:Key, requestId:Key) → {state:blocked/sent/confirmed/unknown, receipt:Key~} 的输入类型与响应分支。发送后丢一次确认，重新连接同一工作区查到一笔结果。另一工作区拒绝读取。 | 原生发件箱保管未确认结果，Authority 按同一交付标识查回唯一接收记录。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-024-TC-08/` | 隔离验证，见记录 |
| FM-024-TC-09 | FM-024-AC-09 | U02 | UI · T | 自托管投递详情：retryDelivery，另触发取消或失权 | 补投同一 deliveryId 后仅有 RC-47 一份回执 | 当前工作区保存投递游标。断开后丢弃旧连接刷新 | `U02/FM-024-TC-09/` | 隔离验证，见记录 |
| FM-024-TC-10 | FM-024-AC-09 | U03 | Live · L | 用真实终端复核 DeliveryReceipt，记录对照变体、焦点、回退和重连 | 受限 cloudDesktop 桥的 C41/C42，业务接口不触发模型。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-024-TC-10/` | 隔离验证，见记录 |
| FM-024-TC-11 | FM-024-AC-08 | U03 | Contract · T | 由 window.flowmate.cloudDesktop 走 flowmate:cloud-request，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 原结果补投 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-024-TC-11/` | 隔离验证，见记录 |
| FM-024-TC-12 | FM-024-AC-10 | U03 | Recovery · L | F11 结果投递失败。从独立初始状态触发 | 确认第八次失败，使用仅补投结果。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-024-TC-12/` | 隔离验证，见记录 |
| FM-024-TC-13 | FM-024-AC-11 | U03 | Recovery · L | F14 数据库已收，回复丢失。从独立初始状态触发 | 查既有接收凭证，不重复生成或投递。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-024-TC-13/` | 隔离验证，见记录 |
| FM-024-TC-14 | FM-024-AC-12 | U03 | Contract · L | C41 cloud_delivery_status。自托管 · 按原归属和游标查原生提交、wake 和投递详情 | 校验返回会话、阶段、票、participant，区分重试耗尽与超限 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-024-TC-14/` | 隔离验证，见记录 |
| FM-024-TC-15 | FM-024-AC-13 | U03 | Contract · L | C42 cloud_delivery_retry。自托管 · 只重投原本被允许补投的 blocked 结果 | 重置原投递计数，不再调模型。超限仍阻断并保留原文 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-024-TC-15/` | 隔离验证，见记录 |
| FM-024-TC-16 | FM-024-AC-14 | U03 | Live · L | D14 自托管，PG 已收结果但回复丢失、原生终态未入队、断开 PG。PG 已收 RC47 · 响应丢失 | 有效凭证 1 · 模型增量 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-024-TC-16/` | 隔离验证，见记录 |
| FM-024-TC-17 | FM-024-AC-15 | U03 | E2E · L | S95 Agent · 投递阻断 · W47。为什么已完成的任务没有成功投递？ | 先按结果身份查询，下游没有凭证时仅补投同一终态。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-024-TC-17/` | 隔离验证，见记录 |
| FM-024-TC-18 | FM-024-AC-02 | U01 | Live · L | 在Windows Electron 与本机 Docker 隔离工作区只驱动「对账原生终态」的输入，保留原调用与目标身份 | RC-47 有且仅有一笔，旧空间不能领取 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-024-TC-18/` | 隔离验证，见记录 |
| FM-024-TC-19 | FM-024-AC-03 | U02 | Live · L | 在Windows Electron 与本机 Docker 隔离工作区只驱动「展示补投资格」的输入，保留原调用与目标身份 | 不可确认是否唤醒执行时禁用补投，超限原文仍可查 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-024-TC-19/` | 隔离验证，见记录 |
| FM-024-TC-20 | FM-024-AC-01 | U03 | Regression · R | 从基线入口重新驱动：用原工作区及 deliveryId 查询 C41，匹配阻断原因和权限后调用 C42。由 55 负责业务派发、57 负责原生输入编辑，本项只负责结果链路。 | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-024-TC-20/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-024-AC-01 | B · TC-01、R · TC-20 | 原生终态回执与受限补投。W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 | `U01/FM-024-TC-01/` | 隔离验证，见记录 |
| FM-024-AC-02 | T · TC-02、L · TC-18 | RC-47 有且仅有一笔，旧空间不能领取 | `U01/FM-024-TC-02/` | 隔离验证，见记录 |
| FM-024-AC-03 | T · TC-03、L · TC-19 | 不可确认是否唤醒执行时禁用补投，超限原文仍可查 | `U02/FM-024-TC-03/` | 隔离验证，见记录 |
| FM-024-AC-04 | T · TC-04 | 接收记录仍为一份，模型与工具调用各增加零次 | `U03/FM-024-TC-04/` | 隔离验证，见记录 |
| FM-024-AC-05 | T · TC-05 | 重连到另一工作区请求接收未确认结果。不得投递，恢复原工作区后按原标识确认，业务结果仅落一次。 | `U03/FM-024-TC-05/` | 隔离验证，见记录 |
| FM-024-AC-06 | L · TC-06 | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 原生发件箱保管未确认结果，Authority 按同一交付标识查回唯一接收记录。 | `U03/FM-024-TC-06/` | 隔离验证，见记录 |
| FM-024-AC-07 | P · TC-07 | 在原业务约束内测量原结果补投至确认耗时及模型、工具增量，对比同场景基线。 | `U03/FM-024-TC-07/` | 回查已测，同场待验 |
| FM-024-AC-08 | T · TC-08、T · TC-11 | 发送后丢一次确认，重新连接同一工作区查到一笔结果。另一工作区拒绝读取。 | `U01/FM-024-TC-08/` | 隔离验证，见记录 |
| FM-024-AC-09 | T · TC-09、L · TC-10 | 补投同一 deliveryId 后仅有 RC-47 一份回执 | `U02/FM-024-TC-09/` | 隔离验证，见记录 |
| FM-024-AC-10 | L · TC-12 | 结果投递失败 · 确认第八次失败，使用仅补投结果。 | `U03/FM-024-TC-12/` | 隔离验证，见记录 |
| FM-024-AC-11 | L · TC-13 | 数据库已收，回复丢失 · 查既有接收凭证，不重复生成或投递。 | `U03/FM-024-TC-13/` | 隔离验证，见记录 |
| FM-024-AC-12 | L · TC-14 | cloud_delivery_status · 校验返回会话、阶段、票、participant，区分重试耗尽与超限 | `U03/FM-024-TC-14/` | 隔离验证，见记录 |
| FM-024-AC-13 | L · TC-15 | cloud_delivery_retry · 重置原投递计数，不再调模型。超限仍阻断并保留原文 | `U03/FM-024-TC-15/` | 隔离验证，见记录 |
| FM-024-AC-14 | L · TC-16 | 自托管，PG 已收结果但回复丢失、原生终态未入队、断开 PG · 有效凭证 1 · 模型增量 0 | `U03/FM-024-TC-16/` | 隔离验证，见记录 |
| FM-024-AC-15 | L · TC-17 | S95 · 先按结果身份查询，下游没有凭证时仅补投同一终态。 | `U03/FM-024-TC-17/` | 隔离验证，见记录 |

**本版回归。** 原结果补投不得用于重发 OA 创建请求。未决操作交给 67。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：自托管投递详情。核对 `redeliver`  的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-024/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)、[FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 原结果补投结果不一致 | 重连到另一工作区请求接收未确认结果。不得投递，恢复原工作区后按原标识确认，业务结果仅落一次。 | 暂停补投，保留原生发件箱和业务凭证，修复连接后查证同一 deliveryId | 回放原输入，确认W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 |
| 上下游不兼容 | redeliver 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 自托管投递详情交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 补投同一 deliveryId 后仅有 RC-47 一份回执 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

暂停补投，保留原生发件箱和业务凭证，修复连接后查证同一 deliveryId。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次、G10 执行许可。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
