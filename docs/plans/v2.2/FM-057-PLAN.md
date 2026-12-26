# PLAN — 核对原生输入队列与控制回执

> 任务 ID: FM-057 | 任务规格：[FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [GitHub #92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92)（唯一 Issue） | 实施计划：[PLAN.md](./FM-057-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #160](https://github.com/ChaoDiDiaoAA/Flowmate/pull/160) · 6a74791<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L441) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane Q · 原生输入负责人 · G10 执行许可 · 验证排位 24 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 队列恢复不得重放 OA 外部操作。审批队列由 69 独立处理。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 55。同轮隔离验证为 62。

- 目标：FM-057-AC-01 · 输入队列的可核验结果。分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。
- 不做：不将队列可编辑状态当作业务许可或重排 PG 派发。
- 当前实现证据：[`packages/contracts/src/cloud-queue.ts`](../../../packages/contracts/src/cloud-queue.ts#L17) 的 `CloudQueueControlSchema`（L17）。同时检查[关联引用 apps/cloud-queue-authority.ts:47](../../../apps/cloud-queue-authority.ts#L47)。 编辑或重排指令后断线，需要识别原生输入与业务派发的不同回执。
- 已确定方案：按原 Work、票、Session、Attempt 和阶段读取队列。steer 与 followUp 分开。一次最多 100 条，单条指令上限 22,000 UTF-8 字节。Pi 已处理时只补控制回执。
- 受理与结果：`controlInput(workId:Id, controlRequestId:Key, expectedVersion:Rev, action:cancel/edit/mode/reorder/enqueue) → {state:applied/conflict, version:Rev}`。v2.2.8 沿用设计，尚未实机验收。按原 Work、票、Session、Attempt 和阶段读取队列。steer 与 followUp 分开。一次最多 100 条，单条指令上限 22,000 UTF-8 字节。Pi 已处理时只补控制回执。
- 边界：错误归属、旧版本和重排重复 ID 拒绝。先查 C40，未知时核实原生控制记录，不能重复注入。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：最多 100 条，按 UTF-8 字节限制单条输入。控制指令持有原版本和原生条目标识，不能把任务派发号复用为控制请求号。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-057 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-057-AC-01 | [原文 L29](../../issue/FM-057-核对原生输入队列与控制回执.md#L29) | 输入队列的可核验结果。分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | U01、U02、U03 | TC-01、TC-16 |
| FM-057-AC-02 | [原文 L29](../../issue/FM-057-核对原生输入队列与控制回执.md#L29) | 旧版本、跨票、重复条目和超限输入无新增提交 | U01 | TC-02、TC-14 |
| FM-057-AC-03 | [原文 L31](../../issue/FM-057-核对原生输入队列与控制回执.md#L31) | 应用后断线不会再次 enqueue，冲突返回现有顺序 | U02 | TC-03、TC-15 |
| FM-057-AC-04 | [原文 L65](../../issue/FM-057-核对原生输入队列与控制回执.md#L65) | 重连后 steer 与 followUp 不混用，业务派发不受重排影响 | U03 | TC-04 |
| FM-057-AC-05 | [原文 L68](../../issue/FM-057-核对原生输入队列与控制回执.md#L68) | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | U03 | TC-05 |
| FM-057-AC-06 | [原文 L67](../../issue/FM-057-核对原生输入队列与控制回执.md#L67) | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 按原身份关联 controlRequestId、phaseRequestId、submissionId、entryId 和实际输入。对 applied、conflict 和未知三种结果分别读取、刷新或待查。不把重排当成追加。 | U03 | TC-06 |
| FM-057-AC-07 | [原文 L45](../../issue/FM-057-核对原生输入队列与控制回执.md#L45) | 在原业务约束内测量队列重排耗时、重连到查回的时间与重复注入次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-057-AC-08 | [原文 L32](../../issue/FM-057-核对原生输入队列与控制回执.md#L32) | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | U01、U03 | TC-08 |
| FM-057-AC-09 | [原文 L48](../../issue/FM-057-核对原生输入队列与控制回执.md#L48) | 重复控制号不得二次追加，版本冲突回读原队列 | U03 | TC-09、TC-10 |
| FM-057-AC-10 | [原文 L54](../../issue/FM-057-核对原生输入队列与控制回执.md#L54) | cloud_queue_read · 旧根归属与逐票归属分离，不能用 PG 派发表替代 | U03 | TC-11 |
| FM-057-AC-11 | [原文 L55](../../issue/FM-057-核对原生输入队列与控制回执.md#L55) | cloud_queue_control · 测试 steer 与 followUp、旧版本冲突、乱序、重复 ID 和跨票拒绝 | U03 | TC-12 |
| FM-057-AC-12 | [原文 L56](../../issue/FM-057-核对原生输入队列与控制回执.md#L56) | cloud_queue_query_control · 原生已成功、PG 回执未写时补查，不重复入队 | U03 | TC-13 |

**前端交接 · 桌面 · 原生输入队列**

- 组件化。拟用 `InputQueue(version:Rev, entries:Key[], reorder)`。队列页保持控制号和原顺序，断线先查 C40。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/cloud-queue.tsx。Electron 复用 bun run dev 与 bun run build:desktop。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。C38 读取、C39 操作、C40 回查。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。100 条重排后计算受影响行数及传输大小。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/runtime-durable/cloud-queue.integration.test.ts` 中断言重复控制号不得二次追加，版本冲突回读原队列。
- 设计与实机。按[原 Figma 文件](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)和 v2.2.8 总方案沿用的图 01 至 04 核对 原生输入队列 的正常、等待、失权与恢复变体。宽屏 1440×930 检查切换及焦点。缺少设计访问时保留缺口。 1440×930 复核主流程，1280×800 验焦点及滚动。

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) · [FM-055 计划](./FM-055-PLAN.md) | 派发对账的可核验结果 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | `docs/verification/issue-FM-055/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 绑定原生队列 | [FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | W4 | FM-055 | F02、F04 | 01、02、07、08 | 1 |
| U02 · 查证控制回执 | [FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | W4 | U01 | F01、F04 | 01、03、07 | 2 |
| U03 · 恢复编辑状态 | [FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | W4 | U02 | F03、F04 | 01、04、05、06、07、08、09、10、11、12 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 55"]:::gate
  U01["U01 绑定原生队列"]:::a
  G --> U01
  U02["U02 查证控制回执"]:::a
  U01 --> U02
  U03["U03 恢复编辑状态"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验绑定原生队列，缺 旧版本、跨票、重复条目和超限输入无新增提交 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：19、20、54 → 55 业务派发 → 57 输入队列 → 24 结果。不同原生库及工作区。队列控制不得修改结果投递。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：绑定原生队列 → 查证控制回执 → 恢复编辑状态。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/cloud-queue-authority.ts`](../../../apps/cloud-queue-authority.ts#L17) | `CloudQueueAuthority` · U02 |
| F02 | 核对后修改 | [`packages/runtime-durable/src/queue.ts`](../../../packages/runtime-durable/src/queue.ts#L17) | `queueSubmissionKey` · U01 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/cloud-queue.tsx`](../../../apps/desktop/renderer/src/cloud-queue.tsx#L6) | `CloudQueuePanel` · U03 |
| F04 | 核对后修改 | [`tests/runtime-durable/cloud-queue.integration.test.ts`](../../../tests/runtime-durable/cloud-queue.integration.test.ts#L19) | `FM-057 行为用例` · U01、U02、U03 |

4 项已存在，0 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 绑定原生队列

- Depends on: 核对 FM-055 和本章准入，留存 B 的原始退出码。
- AC: FM-057-AC-01、FM-057-AC-02、FM-057-AC-07、FM-057-AC-08。
- Files: F02、F04 · `packages/runtime-durable/src/queue.ts`、`tests/runtime-durable/cloud-queue.integration.test.ts`。核对 `queueSubmissionKey` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察绑定原生队列。编辑或重排指令后断线，需要识别原生输入与业务派发的不同回执。
- [x] Build：校验 Work、Session、Attempt、票据与期望版本，分别处理五种输入动作。核对 `controlInput` 的现有与拟议字段，先加失败断言。
- [x] Observable result：旧版本、跨票、重复条目和超限输入无新增提交。
- [x] Unit：FM-057-TC-02，按 T 使用 `tests/runtime-durable/cloud-queue.integration.test.ts`。旧版本、跨票、重复条目和超限输入无新增提交。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-057-TC-14。从「绑定原生队列」触发一次并观察「旧版本、跨票、重复条目和超限输入无新增提交」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测队列重排耗时、重连到查回的时间与重复注入次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，错误归属、旧版本和重排重复 ID 拒绝。先查 C40，未知时核实原生控制记录，不能重复注入。 检查 U01/after。
- [x] Commit/PR：FM-057-U01「绑定原生队列」关联 FM-057，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 查证控制回执

- Depends on: FM-057-U01 的 旧版本、跨票、重复条目和超限输入无新增提交。
- AC: FM-057-AC-01、FM-057-AC-03、FM-057-AC-07。
- Files: F01、F04 · `apps/cloud-queue-authority.ts`、`tests/runtime-durable/cloud-queue.integration.test.ts`。核对 `CloudQueueAuthority` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察查证控制回执。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按 controlRequestId 核实原生应用状态及 PG 回执，缺业务记录时只补原凭证。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：应用后断线不会再次 enqueue，冲突返回现有顺序。
- [x] Unit：FM-057-TC-03，按 T 使用 `tests/runtime-durable/cloud-queue.integration.test.ts`。应用后断线不会再次 enqueue，冲突返回现有顺序。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-057-TC-15。从「查证控制回执」触发一次并观察「应用后断线不会再次 enqueue，冲突返回现有顺序」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测队列重排耗时、重连到查回的时间与重复注入次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，按原身份关联 controlRequestId、phaseRequestId、submissionId、entryId 和实际输入。对 applied、conflict 和未知三种结果分别读取、刷新或待查。不把重排当成追加。 检查 U02/after。
- [x] Commit/PR：FM-057-U02「查证控制回执」关联 FM-057，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 恢复编辑状态

- Depends on: FM-057-U02 的 应用后断线不会再次 enqueue，冲突返回现有顺序。
- AC: FM-057-AC-01、FM-057-AC-04、FM-057-AC-05、FM-057-AC-06、FM-057-AC-07、FM-057-AC-08、FM-057-AC-09、FM-057-AC-10、FM-057-AC-11、FM-057-AC-12。
- Files: F03、F04 · `apps/desktop/renderer/src/cloud-queue.tsx`、`tests/runtime-durable/cloud-queue.integration.test.ts`。核对 `CloudQueuePanel` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察恢复编辑状态。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：记录原顺序和输入模式，等待确认后再替换展示。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：重连后 steer 与 followUp 不混用，业务派发不受重排影响。
- [x] Unit：FM-057-TC-04，按 T 使用 `tests/runtime-durable/cloud-queue.integration.test.ts`。重连后 steer 与 followUp 不混用，业务派发不受重排影响。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-057-TC-06。选定 W41 改序后丢弃响应。重连核对 controlRequestId、entryId、原输入顺序与回执。重复请求只保留一次应用。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测队列重排耗时、重连到查回的时间与重复注入次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 检查 U03/after。
- [x] Commit/PR：FM-057-U03「恢复编辑状态」关联 FM-057，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-queue.integration.test.ts`。核对 [`tests/runtime-durable/cloud-queue.integration.test.ts`](../../../tests/runtime-durable/cloud-queue.integration.test.ts#L19) 的 `queue controls and their receipts stay with the original invoice conversation`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/runtime-durable/cloud-queue.integration.test.ts`。复用已存在的测试文件，加入本项断言后运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-queue.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 选定 W41 改序后丢弃响应。重连核对 controlRequestId、entryId、原输入顺序与回执。重复请求只保留一次应用。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察队列重排耗时、重连到查回的时间与重复注入次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-queue.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：原控制号与两个票的输入序列，100/101 条队列及 22000/22001 字节样本。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-057/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。Docker 引擎与 PG 尚无本版实机通过证据。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-057/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-057-TC-01 | FM-057-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「queue controls and their receipts stay with the original invoice conversation」与当前入口，记录输入与原始结果 | 现象可归到 CloudQueueControlSchema 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-057-TC-01/` | 隔离验证，见记录 |
| FM-057-TC-02 | FM-057-AC-02 | U01 | Unit · T | 校验 Work、Session、Attempt、票据与期望版本，分别处理五种输入动作 | 旧版本、跨票、重复条目和超限输入无新增提交 | 核对绑定原生队列前后的输入、输出和对象数量 | `U01/FM-057-TC-02/` | 隔离验证，见记录 |
| FM-057-TC-03 | FM-057-AC-03 | U02 | Integration · T | 按 controlRequestId 核实原生应用状态及 PG 回执，缺业务记录时只补原凭证 | 应用后断线不会再次 enqueue，冲突返回现有顺序 | 核对查证控制回执前后的输入、输出和对象数量 | `U02/FM-057-TC-03/` | 隔离验证，见记录 |
| FM-057-TC-04 | FM-057-AC-04 | U03 | Integration · T | 记录原顺序和输入模式，等待确认后再替换展示 | 重连后 steer 与 followUp 不混用，业务派发不受重排影响 | 核对恢复编辑状态前后的输入、输出和对象数量 | `U03/FM-057-TC-04/` | 隔离验证，见记录 |
| FM-057-TC-05 | FM-057-AC-05 | U03 | Regression · T | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | 错误归属、旧版本和重排重复 ID 拒绝。先查 C40，未知时核实原生控制记录，不能重复注入。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-057-TC-05/` | 隔离验证，见记录 |
| FM-057-TC-06 | FM-057-AC-06 | U03 | Live · L | 选定 W41 改序后丢弃响应。重连核对 controlRequestId、entryId、原输入顺序与回执。重复请求只保留一次应用。 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | `U03/FM-057-TC-06/` | 隔离验证，见记录 |
| FM-057-TC-07 | FM-057-AC-07 | U03 | Performance · P | 队列重排耗时、重连到查回的时间与重复注入次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-057-TC-07/` | 隔离验证，见记录 |
| FM-057-TC-08 | FM-057-AC-08 | U01 | Contract · T | 核对 controlInput(workId:Id, controlRequestId:Key, expectedVersion:Rev, action:cancel/edit/mode/reorder/enqueue) → {state:applied/conflict, version:Rev} 的输入类型与响应分支。分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | 按原身份关联 controlRequestId、phaseRequestId、submissionId、entryId 和实际输入。对 applied、conflict 和未知三种结果分别读取、刷新或待查。不把重排当成追加。 | 错误不能绕过 原生输入负责人 的写入边界 | `U01/FM-057-TC-08/` | 隔离验证，见记录 |
| FM-057-TC-09 | FM-057-AC-09 | U03 | UI · T | 原生输入队列：reorder，另触发取消或失权 | 重复控制号不得二次追加，版本冲突回读原队列 | 队列页保持控制号和原顺序，断线先查 C40 | `U03/FM-057-TC-09/` | 隔离验证，见记录 |
| FM-057-TC-10 | FM-057-AC-09 | U03 | Live · L | 用真实终端复核 InputQueue，记录对照变体、焦点、回退和重连 | C38 读取、C39 操作、C40 回查。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-057-TC-10/` | 隔离验证，见记录 |
| FM-057-TC-11 | FM-057-AC-10 | U03 | Contract · L | C38 cloud_queue_read。自托管 · 按 Work、Session、Attempt、票读取原生队列、版本及活动阶段 | 旧根归属与逐票归属分离，不能用 PG 派发表替代 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-057-TC-11/` | 隔离验证，见记录 |
| FM-057-TC-12 | FM-057-AC-11 | U03 | Contract · L | C39 cloud_queue_control。自托管 · 分别保留 cancel、edit、mode、reorder、enqueue | 测试 steer 与 followUp、旧版本冲突、乱序、重复 ID 和跨票拒绝 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-057-TC-12/` | 隔离验证，见记录 |
| FM-057-TC-13 | FM-057-AC-12 | U03 | Contract · L | C40 cloud_queue_query_control。自托管 · 按 controlRequestId 核对原输入和 applied 或 conflict 回执 | 原生已成功、PG 回执未写时补查，不重复入队 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-057-TC-13/` | 隔离验证，见记录 |
| FM-057-TC-14 | FM-057-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「绑定原生队列」的输入，保留原调用与目标身份 | 旧版本、跨票、重复条目和超限输入无新增提交 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-057-TC-14/` | 隔离验证，见记录 |
| FM-057-TC-15 | FM-057-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「查证控制回执」的输入，保留原调用与目标身份 | 应用后断线不会再次 enqueue，冲突返回现有顺序 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-057-TC-15/` | 隔离验证，见记录 |
| FM-057-TC-16 | FM-057-AC-01 | U03 | Regression · R | 从基线入口重新驱动：按原 Work、票、Session、Attempt 和阶段读取队列。steer 与 followUp 分开。一次最多 100 条，单条指令上限 22,000 UTF-8 字节。Pi 已处理时只补控制回执。 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-057-TC-16/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-057-AC-01 | B · TC-01、R · TC-16 | 输入队列的可核验结果。分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | `U01/FM-057-TC-01/` | 隔离验证，见记录 |
| FM-057-AC-02 | T · TC-02、L · TC-14 | 旧版本、跨票、重复条目和超限输入无新增提交 | `U01/FM-057-TC-02/` | 隔离验证，见记录 |
| FM-057-AC-03 | T · TC-03、L · TC-15 | 应用后断线不会再次 enqueue，冲突返回现有顺序 | `U02/FM-057-TC-03/` | 隔离验证，见记录 |
| FM-057-AC-04 | T · TC-04 | 重连后 steer 与 followUp 不混用，业务派发不受重排影响 | `U03/FM-057-TC-04/` | 隔离验证，见记录 |
| FM-057-AC-05 | T · TC-05 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | `U03/FM-057-TC-05/` | 隔离验证，见记录 |
| FM-057-AC-06 | L · TC-06 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 按原身份关联 controlRequestId、phaseRequestId、submissionId、entryId 和实际输入。对 applied、conflict 和未知三种结果分别读取、刷新或待查。不把重排当成追加。 | `U03/FM-057-TC-06/` | 隔离验证，见记录 |
| FM-057-AC-07 | P · TC-07 | 在原业务约束内测量队列重排耗时、重连到查回的时间与重复注入次数，对比同场景基线。 | `U03/FM-057-TC-07/` | 隔离验证，见记录 |
| FM-057-AC-08 | T · TC-08 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | `U01/FM-057-TC-08/` | 隔离验证，见记录 |
| FM-057-AC-09 | T · TC-09、L · TC-10 | 重复控制号不得二次追加，版本冲突回读原队列 | `U03/FM-057-TC-09/` | 隔离验证，见记录 |
| FM-057-AC-10 | L · TC-11 | cloud_queue_read · 旧根归属与逐票归属分离，不能用 PG 派发表替代 | `U03/FM-057-TC-11/` | 隔离验证，见记录 |
| FM-057-AC-11 | L · TC-12 | cloud_queue_control · 测试 steer 与 followUp、旧版本冲突、乱序、重复 ID 和跨票拒绝 | `U03/FM-057-TC-12/` | 隔离验证，见记录 |
| FM-057-AC-12 | L · TC-13 | cloud_queue_query_control · 原生已成功、PG 回执未写时补查，不重复入队 | `U03/FM-057-TC-13/` | 隔离验证，见记录 |

**本版回归。** 队列恢复不得重放 OA 外部操作。审批队列由 69 独立处理。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：原生输入队列。核对 `controlInput`  的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-057/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)、[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 输入队列结果不一致 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | 暂停编辑，保留原输入及控制号，按 C40 和原生记录重读顺序后再开放 | 回放原输入，确认分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 |
| 上下游不兼容 | controlInput 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 原生输入队列交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 重复控制号不得二次追加，版本冲突回读原队列 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

暂停编辑，保留原输入及控制号，按 C40 和原生记录重读顺序后再开放。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G10 执行许可。
- 停止：M1 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
