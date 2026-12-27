# PLAN — 让桌面和团队端按真实分母核验评测结果

> 任务 ID: FM-045 | 任务规格：[FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [GitHub #80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80)（唯一 Issue） | 实施计划：[PLAN.md](./FM-045-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #187](https://github.com/ChaoDiDiaoAA/Flowmate/pull/187) · 51e8bbe<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L462) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M3 / W7 / Lane E · 评测负责人 · G7 回归 · 验证排位 37 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留评分分母的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 38、44。同轮隔离验证为 64。

- 目标：FM-045-AC-01 · 可按原始分母复算的评分报告。39/40 能查到失败 T29，分母不同的用例不会共用比率。
- 不做：不硬编码 97.5%、改评分标准或把单次通过当成修复证据。
- 当前实现证据：[`agent-eval/src/desktop/service.ts`](../../../agent-eval/src/desktop/service.ts#L35) 的 `createEvaluationService`（L35）。同时检查[关联引用 agent-eval/src/desktop/worker.ts:27](../../../agent-eval/src/desktop/worker.ts#L27)。 E-40 演示门禁与完成核验正确率可同时显示 97.5%，却按试验数和适用机会两个口径统计。
- 已确定方案：按验证过的隔离方式读取数据集、执行器和评分器配置。展开指标时显示分子、分母、单位、方向与覆盖，区分失败、零分、超时、未评分和实际发布条件。
- 受理与结果：`readResult(executionId:Key) → {evaluation:Evaluation, metrics:Metric[]}`。拟议端口，非已实现声明。评测服务固定数据集、执行器与评分器版本。通过数分母为试验数，机会指标按适用次数。无机会、未评与超时分别标识。
- 边界：没有适用机会时禁止除零或填满分。报告已保存不代表通过。其他组织不得查看轨迹，停止未确认时不宣称已取消。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：按试验数和适用机会分别保留分母。E-40 的 39/40 是验算样例，不能作为真实修复结论。没有评分服务时仍可核对报告结构和数据裁剪。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-045 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-045-AC-01 | [原文 L30](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L30) | 可按原始分母复算的评分报告。39/40 能查到失败 T29，分母不同的用例不会共用比率。 | U01、U02、U03 | TC-01、TC-26 |
| FM-045-AC-02 | [原文 L30](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L30) | 能按执行号查回运行，取消未确认前不复用资源 | U01 | TC-02、TC-24 |
| FM-045-AC-03 | [原文 L32](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L32) | 39/40 可定位 T29，未评分不计为满分 | U02 | TC-03、TC-25 |
| FM-045-AC-04 | [原文 L98](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L98) | 相同百分比不合并统计口径，改样本后可见差异 | U03 | TC-04 |
| FM-045-AC-05 | [原文 L101](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L101) | 增加一个没有适用机会的指标并令一项评分超时。前者显示不适用，后者保留超时原因，均不能填成满分。 | U03 | TC-05 |
| FM-045-AC-06 | [原文 L100](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L100) | 39/40 能查到失败 T29，分母不同的用例不会共用比率。 固化数据集、执行器、评分器与评分版本。门禁状态与报告保存状态独立。 | U03 | TC-06 |
| FM-045-AC-07 | [原文 L85](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L85) | 在原业务约束内测量报告读取 p95、指标计算耗时和重复执行数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-045-AC-08 | [原文 L33](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L33) | 核对 E-40 的 39/40 与 T29。零分母不返回满分，超时不静默删除失败项。 | U01、U03 | TC-08、TC-19、TC-20、TC-21 |
| FM-045-AC-09 | [原文 L88](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L88) | 超时不算满分，机会分母不等于试验次数 | U03 | TC-09、TC-10 |
| FM-045-AC-10 | [原文 L51](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L51) | 评测历史。仅本组织受权数据集 | U01、U03 | TC-11、TC-12 |
| FM-045-AC-11 | [原文 L52](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L52) | 发起隔离评测。锁定此次输入与评分版本，禁止写入生产数据 | U01、U03 | TC-13、TC-14 |
| FM-045-AC-12 | [原文 L53](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L53) | 读取评分。按适用机会展示分子分母。无适用项不计算比率 | U01、U03 | TC-15、TC-16 |
| FM-045-AC-13 | [原文 L54](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L54) | 申请取消。确认前不得复用执行进程 | U01、U03 | TC-17、TC-18 |
| FM-045-AC-14 | [原文 L18](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L18) | S13 · T29 原失败可定位，报告与修复效果分开 | U03 | TC-22 |
| FM-045-AC-15 | [原文 L18](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L18) | S28 · 39/40 保留未通过项，不能据此宣称修复完成 | U03 | TC-23 |

**前端交接 · 桌面、B 端 · 评测结果与分母**

- 组件化。拟用 `EvaluationMetrics(evaluation:Evaluation, metrics:Metric[], inspectScore)`。指标面板保存样本选择，切换试验作废旧请求。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/evaluation.tsx、apps/desktop/renderer/src/evaluation-metrics.tsx。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-045.01、FM-045.02、FM-045.03、FM-045.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。展开 E-40 明细，测按需加载与单行更新。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/evaluation/evaluation-results.integration.test.ts` 中断言超时不算满分，机会分母不等于试验次数。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md#L49)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-045.01 评测历史 | `GET /api/v1/evaluations` | 评测员 · — | `Page` | `200 items:Evaluation[] next:Cursor~` |
| FM-045.02 发起隔离评测 | `POST /api/v1/evaluations` | 评测员 · K | `datasetId:Key datasetVersion:Id runner:Key scorer:Key` | `202 executionId:Key rev:Rev` |
| FM-045.03 读取评分 | `GET /api/v1/evaluations/{executionId}` | 评测员 · — | `-` | `200 evaluation:Evaluation metrics:Metric[] failures:Key[]` |
| FM-045.04 申请取消 | `POST /api/v1/evaluations/{executionId}/cancel` | 评测员 · K+V | `-` | `202 state:stopping/stopped` |

## 2. 任务依赖与交付顺序

[W7 · 评测回归](../../architecture/DEVELOP.md#L326)。M2 通过。45 同时需要 38、44，46 另等 43。48 的工程检查独立出证。 本项前置为 [FM-038](../../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)、[FM-044](../../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-038](../../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) · [FM-038 计划](./FM-038-PLAN.md) | 按用途隔离的有效模型配置 | 变更后新请求生效，旧运行与另两种用途不被连带修改。 | `docs/verification/issue-FM-038/live/` |
| [FM-044](../../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) · [FM-044 计划](./FM-044-PLAN.md) | 团队评测委托的实测结论 | 两组织结果互不可见，试验结束无在途写入。 | `docs/verification/issue-FM-044/regression/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 固定评测输入 | [FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) | W7 | FM-038、FM-044 | F01、F07、F08 | 01、02、07、08、10、11、12、13 | 1 |
| U02 · 区分评分分母 | [FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) | W7 | U01 | F02、F06、F08 | 01、03、07 | 2 |
| U03 · 展示可复算指标 | [FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) | W7 | U02 | F03、F04、F05、F08 | 01、04、05、06、07、08、09、10、11、12、13、14、15 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 38、44"]:::gate
  U01["U01 固定评测输入"]:::a
  G --> U01
  U02["U02 区分评分分母"]:::a
  U01 --> U02
  U03["U03 展示可复算指标"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验固定评测输入，缺 能按执行号查回运行，取消未确认前不复用资源 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：43 运行事实、44 隔离实验 → 45 评分、46 回归基准 → 49。评测根与生产库分离，不改线上结果。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：固定评测输入 → 区分评分分母 → 展示可复算指标。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`agent-eval/src/desktop/service.ts`](../../../agent-eval/src/desktop/service.ts#L35) | `createEvaluationService` · U01 |
| F02 | 核对后修改 | [`agent-eval/src/desktop/results.ts`](../../../agent-eval/src/desktop/results.ts#L150) | `exportView` · U02 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/evaluation.tsx`](../../../apps/desktop/renderer/src/evaluation.tsx#L107) | `EvaluationScores` · U03 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/evaluation-metrics.tsx`](../../../apps/desktop/renderer/src/evaluation-metrics.tsx#L23) | `metricCategoryName` · U03 |
| F05 | 拟新增目录 | `apps/web/src/evaluation/` | `EvaluationMetrics` · U03 |
| F06 | 拟新增目录 | `apps/web-api/src/evaluations/` | `readResult` · U02 |
| F07 | 拟新增目录 | `apps/web-api/src/evaluation-runner/` | `readResult` · U01 |
| F08 | 拟新增文件 | `tests/evaluation/evaluation-results.integration.test.ts` | `FM-045 行为用例` · U01、U02、U03 |

4 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 固定评测输入

- Depends on: 核对 FM-038、FM-044 和本章准入，留存 B 的原始退出码。
- AC: FM-045-AC-01、FM-045-AC-02、FM-045-AC-07、FM-045-AC-08、FM-045-AC-10、FM-045-AC-11、FM-045-AC-12、FM-045-AC-13。
- Files: F01、F07、F08 · `agent-eval/src/desktop/service.ts`、`apps/web-api/src/evaluation-runner/`、`tests/evaluation/evaluation-results.integration.test.ts`。核对 `createEvaluationService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察固定评测输入。E-40 演示门禁与完成核验正确率可同时显示 97.5%，却按试验数和适用机会两个口径统计。
- [x] Build：选择同一数据版本、评分器、执行器和预算，启动受限试验。核对 `readResult` 的现有与拟议字段，先加失败断言。
- [x] Observable result：能按执行号查回运行，取消未确认前不复用资源。
- [x] Unit：FM-045-TC-02，按 T 使用 `tests/evaluation/evaluation-results.integration.test.ts`。能按执行号查回运行，取消未确认前不复用资源。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-045-TC-24。从「固定评测输入」触发一次并观察「能按执行号查回运行，取消未确认前不复用资源」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测报告读取 p95、指标计算耗时和重复执行数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，没有适用机会时禁止除零或填满分。报告已保存不代表通过。其他组织不得查看轨迹，停止未确认时不宣称已取消。 检查 U01/after。
- [x] Commit/PR：FM-045-U01「固定评测输入」关联 FM-045，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 区分评分分母

- Depends on: FM-045-U01 的 能按执行号查回运行，取消未确认前不复用资源。
- AC: FM-045-AC-01、FM-045-AC-03、FM-045-AC-07。
- Files: F02、F06、F08 · `agent-eval/src/desktop/results.ts`、`apps/web-api/src/evaluations/`、`tests/evaluation/evaluation-results.integration.test.ts`。核对 `exportView` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察区分评分分母。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：从原始报告计算试验通过与适用机会，零分母标不适用，保留超时。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：39/40 可定位 T29，未评分不计为满分。
- [x] Unit：FM-045-TC-03，按 T 使用 `tests/evaluation/evaluation-results.integration.test.ts`。39/40 可定位 T29，未评分不计为满分。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-045-TC-25。从「区分评分分母」触发一次并观察「39/40 可定位 T29，未评分不计为满分」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测报告读取 p95、指标计算耗时和重复执行数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，固化数据集、执行器、评分器与评分版本。门禁状态与报告保存状态独立。 检查 U02/after。
- [x] Commit/PR：FM-045-U02「区分评分分母」关联 FM-045，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 展示可复算指标

- Depends on: FM-045-U02 的 39/40 可定位 T29，未评分不计为满分。
- AC: FM-045-AC-01、FM-045-AC-04、FM-045-AC-05、FM-045-AC-06、FM-045-AC-07、FM-045-AC-08、FM-045-AC-09、FM-045-AC-10、FM-045-AC-11、FM-045-AC-12、FM-045-AC-13、FM-045-AC-14、FM-045-AC-15。
- Files: F03、F04、F05、F08 · `apps/desktop/renderer/src/evaluation.tsx`、`apps/desktop/renderer/src/evaluation-metrics.tsx`、`apps/web/src/evaluation/`、`tests/evaluation/evaluation-results.integration.test.ts`。核对 `EvaluationScores`、`metricCategoryName` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察展示可复算指标。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：展开指标的分子、分母、单位及方向，在两个端核对版本。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：相同百分比不合并统计口径，改样本后可见差异。
- [x] Unit：FM-045-TC-04，按 T 使用 `tests/evaluation/evaluation-results.integration.test.ts`。相同百分比不合并统计口径，改样本后可见差异。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-045-TC-06。以 E-40 对照 40 次试验、T29、9 类 39 项，核对 39/40 分母含义。另用适用机会不等于试验数的测试集和超时评分器执行真实隔离试验，对照原始报告、运行号和页面值。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测报告读取 p95、指标计算耗时和重复执行数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，增加一个没有适用机会的指标并令一项评分超时。前者显示不适用，后者保留超时原因，均不能填成满分。 检查 U03/after。
- [x] Commit/PR：FM-045-U03「展示可复算指标」关联 FM-045，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-scores.unit.test.ts`。核对 [`tests/desktop/evaluation-scores.unit.test.ts`](../../../tests/desktop/evaluation-scores.unit.test.ts#L14) 的 `报告已保存和复核通过与实际门禁阻塞同时可见`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/evaluation/evaluation-results.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/evaluation/evaluation-results.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 以 E-40 对照 40 次试验、T29、9 类 39 项，核对 39/40 分母含义。另用适用机会不等于试验数的测试集和超时评分器执行真实隔离试验，对照原始报告、运行号和页面值。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察报告读取 p95、指标计算耗时和重复执行数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-scores.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：E-40、T29、适用机会分母不等于 40 的样本及超时评分器。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-045/live/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-045/regression/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-045-TC-01 | FM-045-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「报告已保存和复核通过与实际门禁阻塞同时可见」与当前入口，记录输入与原始结果 | 现象可归到 createEvaluationService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-045-TC-01/` | 隔离验证，见记录 |
| FM-045-TC-02 | FM-045-AC-02 | U01 | Unit · T | 选择同一数据版本、评分器、执行器和预算，启动受限试验 | 能按执行号查回运行，取消未确认前不复用资源 | 核对固定评测输入前后的输入、输出和对象数量 | `U01/FM-045-TC-02/` | 隔离验证，见记录 |
| FM-045-TC-03 | FM-045-AC-03 | U02 | Integration · T | 从原始报告计算试验通过与适用机会，零分母标不适用，保留超时 | 39/40 可定位 T29，未评分不计为满分 | 核对区分评分分母前后的输入、输出和对象数量 | `U02/FM-045-TC-03/` | 隔离验证，见记录 |
| FM-045-TC-04 | FM-045-AC-04 | U03 | Integration · T | 展开指标的分子、分母、单位及方向，在两个端核对版本 | 相同百分比不合并统计口径，改样本后可见差异 | 核对展示可复算指标前后的输入、输出和对象数量 | `U03/FM-045-TC-04/` | 隔离验证，见记录 |
| FM-045-TC-05 | FM-045-AC-05 | U03 | Regression · T | 增加一个没有适用机会的指标并令一项评分超时。前者显示不适用，后者保留超时原因，均不能填成满分。 | 没有适用机会时禁止除零或填满分。报告已保存不代表通过。其他组织不得查看轨迹，停止未确认时不宣称已取消。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-045-TC-05/` | 隔离验证，见记录 |
| FM-045-TC-06 | FM-045-AC-06 | U03 | Live · L | 以 E-40 对照 40 次试验、T29、9 类 39 项，核对 39/40 分母含义。另用适用机会不等于试验数的测试集和超时评分器执行真实隔离试验，对照原始报告、运行号和页面值。 | 39/40 能查到失败 T29，分母不同的用例不会共用比率。 | 增加一个没有适用机会的指标并令一项评分超时。前者显示不适用，后者保留超时原因，均不能填成满分。 | `U03/FM-045-TC-06/` | 隔离验证，见记录 |
| FM-045-TC-07 | FM-045-AC-07 | U03 | Performance · P | 报告读取 p95、指标计算耗时和重复执行数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-045-TC-07/` | 已测候选，对照待验 |
| FM-045-TC-08 | FM-045-AC-08 | U01 | Contract · T | 核对 readResult(executionId:Key) → {evaluation:Evaluation, metrics:Metric[]} 的输入类型与响应分支。核对 E-40 的 39/40 与 T29。零分母不返回满分，超时不静默删除失败项。 | 固化数据集、执行器、评分器与评分版本。门禁状态与报告保存状态独立。 | 错误不能绕过 评测负责人 的写入边界 | `U01/FM-045-TC-08/` | 隔离验证，见记录 |
| FM-045-TC-09 | FM-045-AC-09 | U03 | UI · T | 评测结果与分母：inspectScore，另触发取消或失权 | 超时不算满分，机会分母不等于试验次数 | 指标面板保存样本选择，切换试验作废旧请求 | `U03/FM-045-TC-09/` | 隔离验证，见记录 |
| FM-045-TC-10 | FM-045-AC-09 | U03 | Live · L | 用真实终端复核 EvaluationMetrics，记录对照变体、焦点、回退和重连 | FM-045.01、FM-045.02、FM-045.03、FM-045.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-045-TC-10/` | 隔离验证，见记录 |
| FM-045-TC-11 | FM-045-AC-10 | U01 | Contract · T | FM-045.01 GET /api/v1/evaluations。按原规格样例发送，角色为评测员，按登录或只读条件 | 200 items:Evaluation[] next:Cursor~。仅本组织受权数据集 | 读取不新增业务记录 | `U01/FM-045-TC-11/` | 隔离验证，见记录 |
| FM-045-TC-12 | FM-045-AC-10 | U03 | Integration · L | FM-045.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-045-TC-12/` | 隔离验证，见记录 |
| FM-045-TC-13 | FM-045-AC-11 | U01 | Contract · T | FM-045.02 POST /api/v1/evaluations。按原规格样例发送，角色为评测员，原请求键 K | 202 executionId:Key rev:Rev。锁定此次输入与评分版本，禁止写入生产数据 | 只允许受理该次意图 | `U01/FM-045-TC-13/` | 隔离验证，见记录 |
| FM-045-TC-14 | FM-045-AC-11 | U03 | Integration · L | FM-045.02 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-045-TC-14/` | 隔离验证，见记录 |
| FM-045-TC-15 | FM-045-AC-12 | U01 | Contract · T | FM-045.03 GET /api/v1/evaluations/{executionId}。按原规格样例发送，角色为评测员，按登录或只读条件 | 200 evaluation:Evaluation metrics:Metric[] failures:Key[]。按适用机会展示分子分母。无适用项不计算比率 | 读取不新增业务记录 | `U01/FM-045-TC-15/` | 隔离验证，见记录 |
| FM-045-TC-16 | FM-045-AC-12 | U03 | Integration · L | FM-045.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-045-TC-16/` | 隔离验证，见记录 |
| FM-045-TC-17 | FM-045-AC-13 | U01 | Contract · T | FM-045.04 POST /api/v1/evaluations/{executionId}/cancel。按原规格样例发送，角色为评测员，原请求键 K、当前版本 V | 202 state:stopping/stopped。确认前不得复用执行进程 | 只允许受理该次意图 | `U01/FM-045-TC-17/` | 隔离验证，见记录 |
| FM-045-TC-18 | FM-045-AC-13 | U03 | Integration · L | FM-045.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-045-TC-18/` | 隔离验证，见记录 |
| FM-045-TC-19 | FM-045-AC-08 | U03 | Contract · T | 由 window.flowmate.startEvaluation 走 flowmate:start-evaluation，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 评分分母 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-045-TC-19/` | 隔离验证，见记录 |
| FM-045-TC-20 | FM-045-AC-08 | U03 | Contract · T | 由 window.flowmate.queryEvaluationResult 走 flowmate:query-evaluation-result，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 评分分母 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-045-TC-20/` | 隔离验证，见记录 |
| FM-045-TC-21 | FM-045-AC-08 | U03 | Contract · T | 由 window.flowmate.cancelEvaluation 走 flowmate:cancel-evaluation，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 评分分母 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-045-TC-21/` | 隔离验证，见记录 |
| FM-045-TC-22 | FM-045-AC-14 | U03 | E2E · L | S13 评测 · E-40 · 质量复盘。请复盘 E-40 的门禁表现，说明 97.5% 的分母和评分维度，列出未通过项的复验顺序。不要把故障练习混入正式样例。 | T29 原失败可定位，报告与修复效果分开 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-045-TC-22/` | 隔离验证，见记录 |
| FM-045-TC-23 | FM-045-AC-15 | U03 | E2E · L | S28 评测 · E-40 · 发布评审。把 E-40 做成发布评审简报。列出通过数、未通过数、全部评分覆盖，再说明 97.5% 是否足以证明本次修复有效。 | 39/40 保留未通过项，不能据此宣称修复完成 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-045-TC-23/` | 隔离验证，见记录 |
| FM-045-TC-24 | FM-045-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web只驱动「固定评测输入」的输入，保留原调用与目标身份 | 能按执行号查回运行，取消未确认前不复用资源 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-045-TC-24/` | 隔离验证，见记录 |
| FM-045-TC-25 | FM-045-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web只驱动「区分评分分母」的输入，保留原调用与目标身份 | 39/40 可定位 T29，未评分不计为满分 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-045-TC-25/` | 隔离验证，见记录 |
| FM-045-TC-26 | FM-045-AC-01 | U03 | Regression · R | 从基线入口重新驱动：按验证过的隔离方式读取数据集、执行器和评分器配置。展开指标时显示分子、分母、单位、方向与覆盖，区分失败、零分、超时、未评分和实际发布条件。 | 39/40 能查到失败 T29，分母不同的用例不会共用比率。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-045-TC-26/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-045-AC-01 | B · TC-01、R · TC-26 | 可按原始分母复算的评分报告。39/40 能查到失败 T29，分母不同的用例不会共用比率。 | `U01/FM-045-TC-01/` | 隔离验证，见记录 |
| FM-045-AC-02 | T · TC-02、L · TC-24 | 能按执行号查回运行，取消未确认前不复用资源 | `U01/FM-045-TC-02/` | 隔离验证，见记录 |
| FM-045-AC-03 | T · TC-03、L · TC-25 | 39/40 可定位 T29，未评分不计为满分 | `U02/FM-045-TC-03/` | 隔离验证，见记录 |
| FM-045-AC-04 | T · TC-04 | 相同百分比不合并统计口径，改样本后可见差异 | `U03/FM-045-TC-04/` | 隔离验证，见记录 |
| FM-045-AC-05 | T · TC-05 | 增加一个没有适用机会的指标并令一项评分超时。前者显示不适用，后者保留超时原因，均不能填成满分。 | `U03/FM-045-TC-05/` | 隔离验证，见记录 |
| FM-045-AC-06 | L · TC-06 | 39/40 能查到失败 T29，分母不同的用例不会共用比率。 固化数据集、执行器、评分器与评分版本。门禁状态与报告保存状态独立。 | `U03/FM-045-TC-06/` | 隔离验证，见记录 |
| FM-045-AC-07 | P · TC-07 | 在原业务约束内测量报告读取 p95、指标计算耗时和重复执行数，对比同场景基线。 | `U03/FM-045-TC-07/` | 已测候选，对照待验 |
| FM-045-AC-08 | T · TC-08、T · TC-19、T · TC-20、T · TC-21 | 核对 E-40 的 39/40 与 T29。零分母不返回满分，超时不静默删除失败项。 | `U01/FM-045-TC-08/` | 隔离验证，见记录 |
| FM-045-AC-09 | T · TC-09、L · TC-10 | 超时不算满分，机会分母不等于试验次数 | `U03/FM-045-TC-09/` | 隔离验证，见记录 |
| FM-045-AC-10 | T · TC-11、L · TC-12 | 评测历史。仅本组织受权数据集 | `U01/FM-045-TC-11/` | 隔离验证，见记录 |
| FM-045-AC-11 | T · TC-13、L · TC-14 | 发起隔离评测。锁定此次输入与评分版本，禁止写入生产数据 | `U01/FM-045-TC-13/` | 隔离验证，见记录 |
| FM-045-AC-12 | T · TC-15、L · TC-16 | 读取评分。按适用机会展示分子分母。无适用项不计算比率 | `U01/FM-045-TC-15/` | 隔离验证，见记录 |
| FM-045-AC-13 | T · TC-17、L · TC-18 | 申请取消。确认前不得复用执行进程 | `U01/FM-045-TC-17/` | 隔离验证，见记录 |
| FM-045-AC-14 | L · TC-22 | S13 · T29 原失败可定位，报告与修复效果分开 | `U03/FM-045-TC-22/` | 隔离验证，见记录 |
| FM-045-AC-15 | L · TC-23 | S28 · 39/40 保留未通过项，不能据此宣称修复完成 | `U03/FM-045-TC-23/` | 隔离验证，见记录 |

**本版回归。** 保留评分分母的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·评测、B 端·评测。核对 `readResult` 及 FM-045.01、FM-045.02、FM-045.03、FM-045.04 的入口、失败状态及验证接缝。
- 外环触发：W7 或大功能收口。[FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) 汇总，单列 `docs/verification/issue-FM-045/outer-loop/`。E-40 核对 39/40、T29 与适用机会分母。编辑样本后拒绝旧回归凭据，导出断线查远端对象。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查匿名化、评分超时、零作业、证据保留和版本一致性，交给 49。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81)、[FM-047](../../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 评分分母结果不一致 | 增加一个没有适用机会的指标并令一项评分超时。前者显示不适用，后者保留超时原因，均不能填成满分。 | 暂停新评测，保留原始成绩及执行号。先核实取消终态，再切回原读取器 | 回放原输入，确认39/40 能查到失败 T29，分母不同的用例不会共用比率。 |
| 上下游不兼容 | readResult 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 评测结果与分母交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 超时不算满分，机会分母不等于试验次数 |

暂停新评测，保留原始成绩及执行号。先核实取消终态，再切回原读取器。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G7 回归。
- 停止：先核对 M2 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
