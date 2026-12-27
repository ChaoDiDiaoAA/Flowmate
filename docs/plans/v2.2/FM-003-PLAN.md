# PLAN — 修复发票技能可选工具声明与发现结果不一致

> 任务 ID: FM-003 | 任务规格：[FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [GitHub #38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38)（唯一 Issue） | 实施计划：[PLAN.md](./FM-003-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #114](https://github.com/ChaoDiDiaoAA/Flowmate/pull/114) · 2e180e1<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L404) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M0 / W0 / Lane K · 发票业务负责人 · G0 基线 · 验证排位 1 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留技能回归的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 无。同轮隔离验证为 01。

- 目标：FM-003-AC-01 · 四种可选能力的可复现实验。available、missing、empty、error 均回归，四者分别查工具授权和真实返回。
- 不做：不针对样例硬编码提示、修改评测分母、顺带重写技能中心。
- 当前实现证据：[`packages/core/src/skill-hub/capability-map.ts`](../../../packages/core/src/skill-hub/capability-map.ts#L33) 的 `checkOptionalCapabilities`（L33）。同时检查[关联引用 packages/core/src/skill-hub/index.ts:101](../../../packages/core/src/skill-hub/index.ts#L101)。 v2.1.0 历史过滤 optional-invoice- 的四例全部失败。available、empty、error 在第 348 行未见可用声明，missing 在第 351 行发现列表为空，期望仍有 invoice v2。当前 8a40de1 按 optional-invoice- 定向复验 4 项通过、0 失败。保留旧记录，未复现时不修改产品。
- 已确定方案：逐跳比对 invoice v2 清单、注册工具、技能发现、资源快照和实际模型请求。用四例首个偏差定位修复点。核实夹具与产品谁违反原契约，只改已证实层。
- 受理与结果：`checkOptionalCapabilities(manifest, tools: ReadonlySet<string>) → {optionalCapabilityChecks?} / visibleFrozenSkills(frozen, tools, extensions?) → ResourceRef[]`。既有签名，回归未通过。直接复用 capability-map.ts 的签名。前者读声明和工具集合，后者筛选启用的依赖。比对清单、发现列表和 SDK 请求，不能仅按工具结果判断可用性。
- 边界：区分工具未授予、工具可用但无表格、调用页码错误。缺增强能力须保留基础流程，不得伪造就绪或放宽授权。若根因分属不同层且超界，停止相关改动并报告。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：历史失败对应测试文件 348 行的工具声明和 351 行的发现列表。逐跳保存资源授权 → manifest → discoveredSkills → frozen → SDK → 线上请求构造结果。仅用脱敏测试 Provider。若第一处差异在授权边界之外，保留失败并反馈。不得先改提示词或放宽断言。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，当前已获实施授权。验收编号在本文件内建立，表中的 U、TC 均以 FM-003 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-003-AC-01 | [原文 L28](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L28) | 四种可选能力的可复现实验。available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 | U01、U02、U03 | TC-01、TC-15 |
| FM-003-AC-02 | [原文 L28](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L28) | 能指出四例各自首个偏差，未复现时不得先改产品 | U01 | TC-02、TC-13 |
| FM-003-AC-03 | [原文 L30](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L30) | 缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权 | U02 | TC-03、TC-14 |
| FM-003-AC-04 | [原文 L48](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L48) | 四个分支均实际运行，missing 无越权调用 | U03 | TC-04 |
| FM-003-AC-05 | [原文 L51](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L51) | 只移除 list_invoice_tables 的授权，再给一个无表格页面。前者不能调用该工具，后者仍可调用但结果为空。两项均须保留 invoice v2 基础能力。 | U03 | TC-05、TC-09、TC-10、TC-11、TC-12 |
| FM-003-AC-06 | [原文 L50](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L50) | available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 对比工具集合、清单、已发现列表和实际请求，不能用空结果推断没有技能。 | U03 | TC-06 |
| FM-003-AC-07 | [原文 L48](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L48) | 在原业务约束内测量资源发现至首个请求的耗时及工具调用数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-003-AC-08 | [原文 L31](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md#L31) | 移除 list_invoice_tables 的授权，再换成已授权空表。前者不可调用，后者可调用但无数据，基础技能都必须可见。 | U01、U03 | TC-08 |

## 2. 任务依赖与交付顺序

[W0 · 验证基线](../../architecture/DEVELOP.md#L319)。01 交出可清理环境后启动 02。03 的四例须复验，M0 明确已知失败及影响。 本项前置为 无。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

无外部实施前置。仍须批准本计划及隔离环境，不允许仅凭起点身份开工。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 还原失败分叉 | [FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) | W0 | 无外部 Issue | F05 | 01、02、07、08 | 1 |
| U02 · 校正首个偏差层 | [FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) | W0 | U01 | F01、F02、F03、F04、F06、F05 | 01、03、07 | 2 |
| U03 · 重验真实请求 | [FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) | W0 | U02 | F05 | 01、04、05、06、07、08 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["从基线开始"]:::gate
  U01["U01 还原失败分叉"]:::a
  G --> U01
  U02["U02 校正首个偏差层"]:::a
  U01 --> U02
  U03["U03 重验真实请求"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验还原失败分叉，缺 能指出四例各自首个偏差，未复现时不得先改产品 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)、[FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：03 可选工具回归、10 权限 → 40–42 技能、扩展与委派 → 49。独立工具清单及设备预算，不改公共注册入口。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：还原失败分叉 → 校正首个偏差层 → 重验真实请求。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/skill-hub/capability-map.ts`](../../../packages/core/src/skill-hub/capability-map.ts#L33) | `checkOptionalCapabilities` · U02 |
| F02 | 核对后修改 | [`packages/core/src/skill-hub/loader.ts`](../../../packages/core/src/skill-hub/loader.ts#L25) | `createResourceLoader` · U02 |
| F03 | 核对后修改 | [`packages/core/src/skill-hub/index.ts`](../../../packages/core/src/skill-hub/index.ts#L19) | `createResourceService` · U02 |
| F04 | 核对后修改 | [`packages/core/src/skill-hub/bundle.ts`](../../../packages/core/src/skill-hub/bundle.ts#L10) | `verifyFrozenResourceMetadata` · U02 |
| F05 | 核对后修改 | [`tests/core/resources/resources.integration.test.ts`](../../../tests/core/resources/resources.integration.test.ts#L348) | `FM-003 行为用例` · U01、U02、U03 |
| F06 | 核对后修改 | [`packages/core/src/skill-hub/state.ts`](../../../packages/core/src/skill-hub/state.ts#L7) | `createResourceState` · U02 |

6 项已存在，0 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 还原失败分叉

- Depends on: 无外部 Issue 前置，核实本章准入，留存 B 的原始退出码。
- AC: FM-003-AC-01、FM-003-AC-02、FM-003-AC-07、FM-003-AC-08。
- Files: F05 · `tests/core/resources/resources.integration.test.ts`。以 `checkOptionalCapabilities` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察还原失败分叉。v2.1.0 历史过滤 optional-invoice- 的四例全部失败。available、empty、error 在第 348 行未见可用声明，missing 在第 351 行发现列表为空，期望仍有 invoice v2。当前 8a40de1 按 optional-invoice- 定向复验 4 项通过、0 失败。保留旧记录，未复现时不修改产品。
- [x] Build：先过滤 optional-invoice-，分别记录声明、实际授权、发现列表和发送前提示。核对 `checkOptionalCapabilities` 的现有与拟议字段，先加失败断言。
- [x] Observable result：能指出四例各自首个偏差，未复现时不得先改产品。
- [x] Unit：FM-003-TC-02，按 T 使用 `tests/core/resources/resources.integration.test.ts`。能指出四例各自首个偏差，未复现时不得先改产品。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-003-TC-13。从「还原失败分叉」触发一次并观察「能指出四例各自首个偏差，未复现时不得先改产品」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测资源发现至首个请求的耗时及工具调用数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，区分工具未授予、工具可用但无表格、调用页码错误。缺增强能力须保留基础流程，不得伪造就绪或放宽授权。若根因分属不同层且超界，停止相关改动并报告。 检查 U01/after。
- [x] Commit/PR：FM-003-U01「还原失败分叉」关联 FM-003，常规，建议第 1 顺位。已通过 PR #114 合并至 main，提交 2e180e1。远程 CI 未执行。

### U02 — 校正首个偏差层

- Depends on: FM-003-U01 的 能指出四例各自首个偏差，未复现时不得先改产品。
- AC: FM-003-AC-01、FM-003-AC-03、FM-003-AC-07。
- Files: F01、F02、F03、F04、F06、F05 · `packages/core/src/skill-hub/capability-map.ts`、`packages/core/src/skill-hub/loader.ts`、`packages/core/src/skill-hub/index.ts`、`packages/core/src/skill-hub/bundle.ts`、`packages/core/src/skill-hub/state.ts`、`tests/core/resources/resources.integration.test.ts`。核对 `checkOptionalCapabilities`、`createResourceLoader`、`createResourceService` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察校正首个偏差层。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：跟踪 loader、capability-map、state、bundle 与导出，按发现事实只改最先违反契约的一层。若差异仅在夹具，保持生产路径不变。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权。
- [x] Unit：FM-003-TC-03，按 T 使用 `tests/core/resources/resources.integration.test.ts`。缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-003-TC-14。从「校正首个偏差层」触发一次并观察「缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测资源发现至首个请求的耗时及工具调用数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，对比工具集合、清单、已发现列表和实际请求，不能用空结果推断没有技能。 检查 U02/after。
- [x] Commit/PR：FM-003-U02「校正首个偏差层」关联 FM-003，常规，建议第 2 顺位。已通过 PR #114 合并至 main，提交 2e180e1。远程 CI 未执行。

### U03 — 重验真实请求

- Depends on: FM-003-U02 的 缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权。
- AC: FM-003-AC-01、FM-003-AC-04、FM-003-AC-05、FM-003-AC-06、FM-003-AC-07、FM-003-AC-08。
- Files: F05 · `tests/core/resources/resources.integration.test.ts`。以 `checkOptionalCapabilities` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察重验真实请求。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：比对实际发送内容和工具调用记录，再跑原文件全部回归。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：四个分支均实际运行，missing 无越权调用。
- [x] Unit：FM-003-TC-04，按 T 使用 `tests/core/resources/resources.integration.test.ts`。四个分支均实际运行，missing 无越权调用。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-003-TC-06。先运行 `bun --no-env-file test --timeout 30000 -t 'optional-invoice-' tests/core/resources/resources.integration.test.ts` 复现。再从桌面选择 invoice v2，用有表、空表、越界页与禁用表格工具的测试件逐次请求。对照 SDK、实际请求和回执，四例必须通过，缺工具时无对应调用。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测资源发现至首个请求的耗时及工具调用数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，只移除 list_invoice_tables 的授权，再给一个无表格页面。前者不能调用该工具，后者仍可调用但结果为空。两项均须保留 invoice v2 基础能力。 检查 U03/after。
- [x] Commit/PR：FM-003-U03「重验真实请求」关联 FM-003，常规，建议第 3 顺位。已通过 PR #114 合并至 main，提交 2e180e1。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，实际结果见本轮证据。

- **B · 原行为。** `bun --no-env-file test --timeout 30000 -t 'optional-invoice-' tests/core/resources/resources.integration.test.ts`。核对 [`tests/core/resources/resources.integration.test.ts`](../../../tests/core/resources/resources.integration.test.ts#L348) 的 `expect(system).toContain(expected)`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/core/resources/resources.integration.test.ts`。复用已存在的测试文件，加入本项断言后运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/resources/resources.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 桌面宿主与测试模型。用干净的技能清单启动测试宿主，先复现原失败。 先运行 `bun --no-env-file test --timeout 30000 -t 'optional-invoice-' tests/core/resources/resources.integration.test.ts` 复现。再从桌面选择 invoice v2，用有表、空表、越界页与禁用表格工具的测试件逐次请求。对照 SDK、实际请求和回执，四例必须通过，缺工具时无对应调用。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察资源发现至首个请求的耗时及工具调用数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/resources/resources.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。先独立复现失败，再接入 01 已验证的实例。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：invoice v2 的 available、empty、error、missing 四份资源夹具。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：实际记录见[本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-003/baseline/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-003-TC-01 | FM-003-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「expect(system).toContain(expected)」与当前入口，记录输入与原始结果 | 现象可归到 checkOptionalCapabilities 或明确记录尚缺的目标接缝。比较四个分支第一次出现偏差的位置。 | 不把旧用例通过当作新增功能验收 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-02 | FM-003-AC-02 | U01 | Unit · T | 先过滤 optional-invoice-，分别记录声明、实际授权、发现列表和发送前提示 | 能指出四例各自首个偏差，未复现时不得先改产品 | 核对还原失败分叉前后的输入、输出和对象数量 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-03 | FM-003-AC-03 | U02 | Integration · T | 跟踪 loader、capability-map、state、bundle 与导出，按发现事实只改最先违反契约的一层。若差异仅在夹具，保持生产路径不变 | 缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权 | 核对校正首个偏差层前后的输入、输出和对象数量 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-04 | FM-003-AC-04 | U03 | Integration · T | 比对实际发送内容和工具调用记录，再跑原文件全部回归 | 四个分支均实际运行，missing 无越权调用 | 核对重验真实请求前后的输入、输出和对象数量 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-05 | FM-003-AC-05 | U03 | Regression · T | 只移除 list_invoice_tables 的授权，再给一个无表格页面。前者不能调用该工具，后者仍可调用但结果为空。两项均须保留 invoice v2 基础能力。 | 区分工具未授予、工具可用但无表格、调用页码错误。缺增强能力须保留基础流程，不得伪造就绪或放宽授权。若根因分属不同层且超界，停止相关改动并报告。 | 禁止把未确认的效果当作可重试失败 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-06 | FM-003-AC-06 | U03 | Live · L | 先运行 `bun --no-env-file test --timeout 30000 -t 'optional-invoice-' tests/core/resources/resources.integration.test.ts` 复现。再从桌面选择 invoice v2，用有表、空表、越界页与禁用表格工具的测试件逐次请求。对照 SDK、实际请求和回执，四例必须通过，缺工具时无对应调用。 | available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 | 只移除 list_invoice_tables 的授权，再给一个无表格页面。前者不能调用该工具，后者仍可调用但结果为空。两项均须保留 invoice v2 基础能力。 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-07 | FM-003-AC-07 | U03 | Performance · P | 资源发现至首个请求的耗时及工具调用数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-08 | FM-003-AC-08 | U01 | Contract · T | 核对 checkOptionalCapabilities(manifest, tools: ReadonlySet<string>) → {optionalCapabilityChecks?} / visibleFrozenSkills(frozen, tools, extensions?) → ResourceRef[] 的输入类型与响应分支。移除 list_invoice_tables 的授权，再换成已授权空表。前者不可调用，后者可调用但无数据，基础技能都必须可见。 | 对比工具集合、清单、已发现列表和实际请求，不能用空结果推断没有技能。 | 错误不能绕过 发票业务负责人 的写入边界 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-09 | FM-003-AC-05 | U03 | Regression · T | optional-invoice-available。捕获 tool 集、索引、SDK 与实际请求 | 声明可用且工具能读表 | 不得改断言或伪造工具存在 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-10 | FM-003-AC-05 | U03 | Regression · T | optional-invoice-missing。捕获 tool 集、索引、SDK 与实际请求 | 无工具调用，基础 invoice v2 仍可发现 | 不得改断言或伪造工具存在 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-11 | FM-003-AC-05 | U03 | Regression · T | optional-invoice-empty。捕获 tool 集、索引、SDK 与实际请求 | 声明可用，空表不降级成缺工具 | 不得改断言或伪造工具存在 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-12 | FM-003-AC-05 | U03 | Regression · T | optional-invoice-error。捕获 tool 集、索引、SDK 与实际请求 | 声明可用，错页返回真实错误 | 不得改断言或伪造工具存在 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-13 | FM-003-AC-02 | U01 | Live · L | 在桌面宿主与测试模型只驱动「还原失败分叉」的输入，保留原调用与目标身份 | 能指出四例各自首个偏差，未复现时不得先改产品 | 未接入正式入口时不得用桩结果放行实机 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-14 | FM-003-AC-03 | U02 | Live · L | 在桌面宿主与测试模型只驱动「校正首个偏差层」的输入，保留原调用与目标身份 | 缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权 | 未接入正式入口时不得用桩结果放行实机 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-TC-15 | FM-003-AC-01 | U03 | Regression · R | 从基线入口重新驱动：逐跳比对 invoice v2 清单、注册工具、技能发现、资源快照和实际模型请求。用四例首个偏差定位修复点。核实夹具与产品谁违反原契约，只改已证实层。 | available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-003-AC-01 | B · TC-01、R · TC-15 | 四种可选能力的可复现实验。available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-AC-02 | T · TC-02、L · TC-13 | 能指出四例各自首个偏差，未复现时不得先改产品 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-AC-03 | T · TC-03、L · TC-14 | 缺可选工具依然发现 invoice v2，已授权的空表和页错不被误报为未授权 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-AC-04 | T · TC-04 | 四个分支均实际运行，missing 无越权调用 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-AC-05 | T · TC-05、T · TC-09、T · TC-10、T · TC-11、T · TC-12 | 只移除 list_invoice_tables 的授权，再给一个无表格页面。前者不能调用该工具，后者仍可调用但结果为空。两项均须保留 invoice v2 基础能力。 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-AC-06 | L · TC-06 | available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 对比工具集合、清单、已发现列表和实际请求，不能用空结果推断没有技能。 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-AC-07 | P · TC-07 | 在原业务约束内测量资源发现至首个请求的耗时及工具调用数，对比同场景基线。 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |
| FM-003-AC-08 | T · TC-08 | 移除 list_invoice_tables 的授权，再换成已授权空表。前者不可调用，后者可调用但无数据，基础技能都必须可见。 | [本轮证据](../../verification/issue-FM-003/baseline/windows-20261226/results.md) | PASS |

**本版回归。** 保留技能回归的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：技能回归。核对 `checkOptionalCapabilities`  的入口、失败状态及验证接缝。
- 外环触发：W0 或大功能收口。[FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) 汇总，单列 `docs/verification/issue-FM-003/outer-loop/`。隔离启动、端口冲突、重复清理，核对原 49 入口、四端 OA、97 样例与技能四例。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查功能地图能定位原始操作。缺失能力逐项登记，M0 通过才允许正式接入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)、[FM-040](../../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地等价检查、实机验证和 OCR，PR 已自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 技能回归结果不一致 | 只移除 list_invoice_tables 的授权，再给一个无表格页面。前者不能调用该工具，后者仍可调用但结果为空。两项均须保留 invoice v2 基础能力。 | 撤回已证实偏差层的修改，恢复原清单和快照。复跑四例，不降低断言 | 回放原输入，确认available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 |
| 上下游不兼容 | checkOptionalCapabilities 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

撤回已证实偏差层的修改，恢复原清单和快照。复跑四例，不降低断言。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。已核实隔离数据与手动基线。
- 执行授权：用户于 2026-12-26 授权本版研发，已认领 #38。G0 基线。
- 停止：先核实隔离环境。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、缺少本项所需的原始样本或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
