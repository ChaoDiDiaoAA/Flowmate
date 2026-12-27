# PLAN — 把运行反馈转为受审样本并按版本发布回归基准

> 任务 ID: FM-046 | 任务规格：[FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [GitHub #81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81)（唯一 Issue） | 实施计划：[PLAN.md](./FM-046-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #189](https://github.com/ChaoDiDiaoAA/Flowmate/pull/189) · bd3fb16<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L464) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M3 / W7 / Lane E · 评测负责人 · G7 回归 · 验证排位 38 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留回归发布的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 43、45。同轮隔离验证为 47。

- 目标：FM-046-AC-01 · 可审核的样本与回归版本。旧门禁不能发布新版本，原始失败可追溯。
- 不做：不自动修改产品、基于一次成功删除失败记录或向公网发布。
- 当前实现证据：[`agent-eval/src/curation/replay.ts`](../../../agent-eval/src/curation/replay.ts#L11) 的 `createControlledReplay`（L11）。 演示可切换修复版并发布，正式流程必须证明候选版本、审核与回归结果一致。
- 已确定方案：从获准的原调用收集脱敏反馈，转为候选样本。审核后以固定评分器与重复条件重评，保留原始失败和修订版本。按同版本门禁发布到隔离基准。
- 受理与结果：`publishSample(sampleId:Key, rev:Rev, executionId:Key) → {datasetId:Key, datasetVersion:Id}`。拟议端口，非已实现声明。反馈必须溯源到获准运行。候选编辑后废止旧审核与回放。发布校验样本、评分器和回归记录为同一版本。
- 边界：未审核、重新编辑、旧版回归、无权来源或证据缺失时阻止发布。回归演练不得覆盖原 E-40 和正式生产数据。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“T29 合成失败、两个样本修订及旧的通过记录”复核 publishSample 能否满足原规格。基准发布必须引用当前已审核的样本版本。历史失败、原分数和重评分别保留。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-046 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-046-AC-01 | [原文 L28](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L28) | 可审核的样本与回归版本。旧门禁不能发布新版本，原始失败可追溯。 | U01、U02、U03、U04 | TC-01、TC-26 |
| FM-046-AC-02 | [原文 L28](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L28) | 失权或敏感来源不可入集，重复反馈能查原候选 | U01 | TC-02、TC-23 |
| FM-046-AC-03 | [原文 L30](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L30) | 未经复核或改版不能复用旧门禁 | U02 | TC-03、TC-24 |
| FM-046-AC-04 | [原文 L30](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L30) | 旧执行号拒绝，重复发布只产生一份基准 | U03 | TC-04、TC-25 |
| FM-046-AC-05 | [原文 L101](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L101) | 修改后不可直接发布，重新审核通过才可选正确版本 | U04 | TC-05 |
| FM-046-AC-06 | [原文 L104](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L104) | 审核后只修改候选验收条件，再提交旧回归凭据。必须阻止发布，重新审核前旧基准仍可重跑。 | U04 | TC-06 |
| FM-046-AC-07 | [原文 L103](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L103) | 旧门禁不能发布新版本，原始失败可追溯。 基准发布必须引用当前已审核的样本版本。历史失败、原分数和重评分别保留。 | U04 | TC-07 |
| FM-046-AC-08 | [原文 L88](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L88) | 在原业务约束内测量回放耗时、发布写入数、旧基准读取次数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-046-AC-09 | [原文 L31](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L31) | 修改候选后提交旧回归结果，拒绝发布且原失败保留。新凭据重复使用只发布一次。 | U01、U04 | TC-09、TC-22 |
| FM-046-AC-10 | [原文 L91](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L91) | 修改条件后原门禁不得发布，保留原失败记录 | U04 | TC-10、TC-11 |
| FM-046-AC-11 | [原文 L47](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L47) | 提交脱敏反馈。只取授权轨迹，不自动发布数据集 | U01、U04 | TC-12、TC-13 |
| FM-046-AC-12 | [原文 L48](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L48) | 修改验收条件。原审核与回归凭据失效 | U01、U04 | TC-14、TC-15 |
| FM-046-AC-13 | [原文 L49](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L49) | 复核候选样本。拒绝保留原因，不覆盖初始失败 | U01、U04 | TC-16、TC-17 |
| FM-046-AC-14 | [原文 L50](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L50) | 受控回放。仅当前已审核版，保留原始结果 | U01、U04 | TC-18、TC-19 |
| FM-046-AC-15 | [原文 L51](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L51) | 发布回归版本。仅匹配当前审核版本和通过的回归执行 | U01、U04 | TC-20、TC-21 |

**前端交接 · 桌面、B 端 · 回归样本审核**

- 组件化。拟用 `ReplayApproval(sampleId:Key, revision:Rev, approveSample)`。审核页维护当前修订，编辑即失效旧结果。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/evaluation-loop.tsx、apps/web/src/regression/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-046.01、FM-046.02、FM-046.03、FM-046.04、FM-046.05。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。多轮重评切换，核对旧版请求与重复发布数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/evaluation/benchmark-publication.integration.test.ts` 中断言修改条件后原门禁不得发布，保留原失败记录。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md#L45)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-046.01 提交脱敏反馈 | `POST /api/v1/evaluations/{executionId}/feedback` | 评测员 · K | `caseId:Key callId:Key reason:Reason` | `201 feedbackId:Key sampleId:Key rev:Rev` |
| FM-046.02 修改验收条件 | `PATCH /api/v1/samples/{sampleId}` | 评测员 · K+V | `criteria:Text` | `200 rev:Rev` |
| FM-046.03 复核候选样本 | `POST /api/v1/samples/{sampleId}/review` | 审核人 · K+V | `verdict:approve/reject reason:Reason` | `200 approved:Bool rev:Rev` |
| FM-046.04 受控回放 | `POST /api/v1/samples/{sampleId}/replay` | 评测员 · K+V | `scorer:Key repetitions:Id` | `202 executionId:Key` |
| FM-046.05 发布回归版本 | `POST /api/v1/samples/{sampleId}/publish` | 审核人 · K+V | `executionId:Key` | `201 datasetId:Key datasetVersion:Id` |

## 2. 任务依赖与交付顺序

[W7 · 评测回归](../../architecture/DEVELOP.md#L326)。M2 通过。45 同时需要 38、44，46 另等 43。48 的工程检查独立出证。 本项前置为 [FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)、[FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) · [FM-043 计划](./FM-043-PLAN.md) | 跨终端运行事实与授权视图 | 重复事件不增加步骤，查询不发起执行，耗时可核对。 | `docs/verification/issue-FM-043/live/` |
| [FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) · [FM-045 计划](./FM-045-PLAN.md) | 可按原始分母复算的评分报告 | 39/40 能查到失败 T29，分母不同的用例不会共用比率。 | `docs/verification/issue-FM-045/regression/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 建立可追溯样本 | [FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | W7 | FM-043、FM-045 | F01、F06、F07 | 01、02、08、09、11、12、13、14、15 | 1 |
| U02 · 限制重评输入 | [FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | W7 | U01 | F02、F07 | 01、03、08 | 2 |
| U03 · 发布精确版本 | [FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | W7 | U02 | F03、F07 | 01、04、08 | 3 |
| U04 · 追踪反馈闭环 | [FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | W7 | U03 | F04、F05、F07 | 01、05、06、07、08、09、10、11、12、13、14、15 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 43、45"]:::gate
  U01["U01 建立可追溯样本"]:::a
  G --> U01
  U02["U02 限制重评输入"]:::a
  U01 --> U02
  U03["U03 发布精确版本"]:::a
  U02 --> U03
  U04["U04 追踪反馈闭环"]:::verify
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验建立可追溯样本，缺 失权或敏感来源不可入集，重复反馈能查原候选 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-047](../../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：43 运行事实、44 隔离实验 → 45 评分、46 回归基准 → 49。评测根与生产库分离，不改线上结果。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：建立可追溯样本 → 限制重评输入 → 发布精确版本 → 追踪反馈闭环。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`agent-eval/src/curation/feedback.ts`](../../../agent-eval/src/curation/feedback.ts#L8) | `feedbackConditions` · U01 |
| F02 | 核对后修改 | [`agent-eval/src/curation/replay.ts`](../../../agent-eval/src/curation/replay.ts#L11) | `createControlledReplay` · U02 |
| F03 | 核对后修改 | [`agent-eval/src/curation/publication.ts`](../../../agent-eval/src/curation/publication.ts#L81) | `publishedBenchmarkFile` · U03 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/evaluation-loop.tsx`](../../../apps/desktop/renderer/src/evaluation-loop.tsx#L67) | `EvaluationLoop` · U04 |
| F05 | 拟新增目录 | `apps/web/src/regression/` | `ReplayApproval` · U04 |
| F06 | 拟新增目录 | `apps/web-api/src/regression/` | `publishSample` · U01 |
| F07 | 拟新增文件 | `tests/evaluation/benchmark-publication.integration.test.ts` | `FM-046 行为用例` · U01、U02、U03、U04 |

4 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 建立可追溯样本

- Depends on: 核对 FM-043、FM-045 和本章准入，留存 B 的原始退出码。
- AC: FM-046-AC-01、FM-046-AC-02、FM-046-AC-08、FM-046-AC-09、FM-046-AC-11、FM-046-AC-12、FM-046-AC-13、FM-046-AC-14、FM-046-AC-15。
- Files: F01、F06、F07 · `agent-eval/src/curation/feedback.ts`、`apps/web-api/src/regression/`、`tests/evaluation/benchmark-publication.integration.test.ts`。核对 `feedbackConditions` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察建立可追溯样本。演示可切换修复版并发布，正式流程必须证明候选版本、审核与回归结果一致。
- [x] Build：从获准调用提取脱敏反馈，保存验收条件及样本修订。核对 `publishSample` 的现有与拟议字段，先加失败断言。
- [x] Observable result：失权或敏感来源不可入集，重复反馈能查原候选。
- [x] Unit：FM-046-TC-02，按 T 使用 `tests/evaluation/benchmark-publication.integration.test.ts`。失权或敏感来源不可入集，重复反馈能查原候选。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-046-TC-23。从「建立可追溯样本」触发一次并观察「失权或敏感来源不可入集，重复反馈能查原候选」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测回放耗时、发布写入数、旧基准读取次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，未审核、重新编辑、旧版回归、无权来源或证据缺失时阻止发布。回归演练不得覆盖原 E-40 和正式生产数据。 检查 U01/after。
- [x] Commit/PR：FM-046-U01「建立可追溯样本」关联 FM-046，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 限制重评输入

- Depends on: FM-046-U01 的 失权或敏感来源不可入集，重复反馈能查原候选。
- AC: FM-046-AC-01、FM-046-AC-03、FM-046-AC-08。
- Files: F02、F07 · `agent-eval/src/curation/replay.ts`、`tests/evaluation/benchmark-publication.integration.test.ts`。核对 `createControlledReplay` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察限制重评输入。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按当前已审版本和指定评分器重放，编辑条件使旧审核及成绩失效。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：未经复核或改版不能复用旧门禁。
- [x] Unit：FM-046-TC-03，按 T 使用 `tests/evaluation/benchmark-publication.integration.test.ts`。未经复核或改版不能复用旧门禁。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-046-TC-24。从「限制重评输入」触发一次并观察「未经复核或改版不能复用旧门禁」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测回放耗时、发布写入数、旧基准读取次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，基准发布必须引用当前已审核的样本版本。历史失败、原分数和重评分别保留。 检查 U02/after。
- [x] Commit/PR：FM-046-U02「限制重评输入」关联 FM-046，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 发布精确版本

- Depends on: FM-046-U02 的 未经复核或改版不能复用旧门禁。
- AC: FM-046-AC-01、FM-046-AC-04、FM-046-AC-08。
- Files: F03、F07 · `agent-eval/src/curation/publication.ts`、`tests/evaluation/benchmark-publication.integration.test.ts`。核对 `publishedBenchmarkFile` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察发布精确版本。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：将样本修订和回归凭据核对后写入隔离数据集，保留首个失败。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：旧执行号拒绝，重复发布只产生一份基准。
- [x] Unit：FM-046-TC-04，按 T 使用 `tests/evaluation/benchmark-publication.integration.test.ts`。旧执行号拒绝，重复发布只产生一份基准。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-046-TC-25。从「发布精确版本」触发一次并观察「旧执行号拒绝，重复发布只产生一份基准」。记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测回放耗时、发布写入数、旧基准读取次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，基准发布必须引用当前已审核的样本版本。历史失败、原分数和重评分别保留。 检查 U03/after。
- [x] Commit/PR：FM-046-U03「发布精确版本」关联 FM-046，高风险，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U04 — 追踪反馈闭环

- Depends on: FM-046-U03 的 旧执行号拒绝，重复发布只产生一份基准。
- AC: FM-046-AC-01、FM-046-AC-05、FM-046-AC-06、FM-046-AC-07、FM-046-AC-08、FM-046-AC-09、FM-046-AC-10、FM-046-AC-11、FM-046-AC-12、FM-046-AC-13、FM-046-AC-14、FM-046-AC-15。
- Files: F04、F05、F07 · `apps/desktop/renderer/src/evaluation-loop.tsx`、`apps/web/src/regression/`、`tests/evaluation/benchmark-publication.integration.test.ts`。核对 `EvaluationLoop` 的调用与返回。
- [x] Baseline：按 B 留下 U04/before，观察追踪反馈闭环。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：从评测界面浏览反馈、审核、重放与发布阻塞原因。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：修改后不可直接发布，重新审核通过才可选正确版本。
- [x] Unit：FM-046-TC-05，按 T 使用 `tests/evaluation/benchmark-publication.integration.test.ts`。修改后不可直接发布，重新审核通过才可选正确版本。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-046-TC-07。从 T29 重复提交风险产生反馈，编辑验收条件，复核后回放。发布前再改样本，旧通过结果须失效。重新复核回归后仅发布对应版本一次。检查原成绩仍在。 记录 U04/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U04 前后，测回放耗时、发布写入数、旧基准读取次数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，审核后只修改候选验收条件，再提交旧回归凭据。必须阻止发布，重新审核前旧基准仍可重跑。 检查 U04/after。
- [x] Commit/PR：FM-046-U04「追踪反馈闭环」关联 FM-046，常规，建议第 4 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-workflow.integration.test.ts`。核对 [`tests/desktop/evaluation-workflow.integration.test.ts`](../../../tests/desktop/evaluation-workflow.integration.test.ts#L12) 的 `the desktop workflow persists independent opt-in switches through the real Worker without executing models`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/evaluation/benchmark-publication.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/evaluation/benchmark-publication.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 从 T29 重复提交风险产生反馈，编辑验收条件，复核后回放。发布前再改样本，旧通过结果须失效。重新复核回归后仅发布对应版本一次。检查原成绩仍在。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察回放耗时、发布写入数、旧基准读取次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-workflow.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：T29 合成失败、两个样本修订及旧的通过记录。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-046/live/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-046/regression/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-046-TC-01 | FM-046-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「the desktop workflow persists independent opt-in switches through the real Worker without executing models」与当前入口，记录输入与原始结果 | 现象可归到 createControlledReplay 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-046-TC-01/` | 隔离验证，见记录 |
| FM-046-TC-02 | FM-046-AC-02 | U01 | Unit · T | 从获准调用提取脱敏反馈，保存验收条件及样本修订 | 失权或敏感来源不可入集，重复反馈能查原候选 | 核对建立可追溯样本前后的输入、输出和对象数量 | `U01/FM-046-TC-02/` | 隔离验证，见记录 |
| FM-046-TC-03 | FM-046-AC-03 | U02 | Integration · T | 按当前已审版本和指定评分器重放，编辑条件使旧审核及成绩失效 | 未经复核或改版不能复用旧门禁 | 核对限制重评输入前后的输入、输出和对象数量 | `U02/FM-046-TC-03/` | 隔离验证，见记录 |
| FM-046-TC-04 | FM-046-AC-04 | U03 | Integration · T | 将样本修订和回归凭据核对后写入隔离数据集，保留首个失败 | 旧执行号拒绝，重复发布只产生一份基准 | 核对发布精确版本前后的输入、输出和对象数量 | `U03/FM-046-TC-04/` | 隔离验证，见记录 |
| FM-046-TC-05 | FM-046-AC-05 | U04 | Integration · T | 从评测界面浏览反馈、审核、重放与发布阻塞原因 | 修改后不可直接发布，重新审核通过才可选正确版本 | 核对追踪反馈闭环前后的输入、输出和对象数量 | `U04/FM-046-TC-05/` | 隔离验证，见记录 |
| FM-046-TC-06 | FM-046-AC-06 | U04 | Regression · T | 审核后只修改候选验收条件，再提交旧回归凭据。必须阻止发布，重新审核前旧基准仍可重跑。 | 未审核、重新编辑、旧版回归、无权来源或证据缺失时阻止发布。回归演练不得覆盖原 E-40 和正式生产数据。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-046-TC-06/` | 隔离验证，见记录 |
| FM-046-TC-07 | FM-046-AC-07 | U04 | Live · L | 从 T29 重复提交风险产生反馈，编辑验收条件，复核后回放。发布前再改样本，旧通过结果须失效。重新复核回归后仅发布对应版本一次。检查原成绩仍在。 | 旧门禁不能发布新版本，原始失败可追溯。 | 审核后只修改候选验收条件，再提交旧回归凭据。必须阻止发布，重新审核前旧基准仍可重跑。 | `U04/FM-046-TC-07/` | 隔离验证，见记录 |
| FM-046-TC-08 | FM-046-AC-08 | U04 | Performance · P | 回放耗时、发布写入数、旧基准读取次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-046-TC-08/` | 三轮隔离验证，旧版对照待验 |
| FM-046-TC-09 | FM-046-AC-09 | U01 | Contract · T | 核对 publishSample(sampleId:Key, rev:Rev, executionId:Key) → {datasetId:Key, datasetVersion:Id} 的输入类型与响应分支。修改候选后提交旧回归结果，拒绝发布且原失败保留。新凭据重复使用只发布一次。 | 基准发布必须引用当前已审核的样本版本。历史失败、原分数和重评分别保留。 | 错误不能绕过 评测负责人 的写入边界 | `U01/FM-046-TC-09/` | 隔离验证，见记录 |
| FM-046-TC-10 | FM-046-AC-10 | U04 | UI · T | 回归样本审核：approveSample，另触发取消或失权 | 修改条件后原门禁不得发布，保留原失败记录 | 审核页维护当前修订，编辑即失效旧结果 | `U04/FM-046-TC-10/` | 隔离验证，见记录 |
| FM-046-TC-11 | FM-046-AC-10 | U04 | Live · L | 用真实终端复核 ReplayApproval，记录对照变体、焦点、回退和重连 | FM-046.01、FM-046.02、FM-046.03、FM-046.04、FM-046.05。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U04/FM-046-TC-11/` | 隔离验证，见记录 |
| FM-046-TC-12 | FM-046-AC-11 | U01 | Contract · T | FM-046.01 POST /api/v1/evaluations/{executionId}/feedback。按原规格样例发送，角色为评测员，原请求键 K | 201 feedbackId:Key sampleId:Key rev:Rev。只取授权轨迹，不自动发布数据集 | 只允许受理该次意图 | `U01/FM-046-TC-12/` | 隔离验证，见记录 |
| FM-046-TC-13 | FM-046-AC-11 | U04 | Integration · L | FM-046.01 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-046-TC-13/` | 隔离验证，见记录 |
| FM-046-TC-14 | FM-046-AC-12 | U01 | Contract · T | FM-046.02 PATCH /api/v1/samples/{sampleId}。按原规格样例发送，角色为评测员，原请求键 K、当前版本 V | 200 rev:Rev。原审核与回归凭据失效 | 只允许受理该次意图 | `U01/FM-046-TC-14/` | 隔离验证，见记录 |
| FM-046-TC-15 | FM-046-AC-12 | U04 | Integration · L | FM-046.02 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-046-TC-15/` | 隔离验证，见记录 |
| FM-046-TC-16 | FM-046-AC-13 | U01 | Contract · T | FM-046.03 POST /api/v1/samples/{sampleId}/review。按原规格样例发送，角色为审核人，原请求键 K、当前版本 V | 200 approved:Bool rev:Rev。拒绝保留原因，不覆盖初始失败 | 只允许受理该次意图 | `U01/FM-046-TC-16/` | 隔离验证，见记录 |
| FM-046-TC-17 | FM-046-AC-13 | U04 | Integration · L | FM-046.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-046-TC-17/` | 隔离验证，见记录 |
| FM-046-TC-18 | FM-046-AC-14 | U01 | Contract · T | FM-046.04 POST /api/v1/samples/{sampleId}/replay。按原规格样例发送，角色为评测员，原请求键 K、当前版本 V | 202 executionId:Key。仅当前已审核版，保留原始结果 | 只允许受理该次意图 | `U01/FM-046-TC-18/` | 隔离验证，见记录 |
| FM-046-TC-19 | FM-046-AC-14 | U04 | Integration · L | FM-046.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-046-TC-19/` | 隔离验证，见记录 |
| FM-046-TC-20 | FM-046-AC-15 | U01 | Contract · T | FM-046.05 POST /api/v1/samples/{sampleId}/publish。按原规格样例发送，角色为审核人，原请求键 K、当前版本 V | 201 datasetId:Key datasetVersion:Id。仅匹配当前审核版本和通过的回归执行 | 只允许受理该次意图 | `U01/FM-046-TC-20/` | 隔离验证，见记录 |
| FM-046-TC-21 | FM-046-AC-15 | U04 | Integration · L | FM-046.05 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-046-TC-21/` | 隔离验证，见记录 |
| FM-046-TC-22 | FM-046-AC-09 | U04 | Contract · T | 由 window.flowmate.addEvaluationFeedback 走 flowmate:add-evaluation-feedback，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 回归发布 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-046-TC-22/` | 隔离验证，见记录 |
| FM-046-TC-23 | FM-046-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web只驱动「建立可追溯样本」的输入，保留原调用与目标身份 | 失权或敏感来源不可入集，重复反馈能查原候选 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-046-TC-23/` | 隔离验证，见记录 |
| FM-046-TC-24 | FM-046-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web只驱动「限制重评输入」的输入，保留原调用与目标身份 | 未经复核或改版不能复用旧门禁 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-046-TC-24/` | 隔离验证，见记录 |
| FM-046-TC-25 | FM-046-AC-04 | U03 | Live · L | 在Windows Electron、B 端财务 Web只驱动「发布精确版本」的输入，保留原调用与目标身份 | 旧执行号拒绝，重复发布只产生一份基准 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-046-TC-25/` | 隔离验证，见记录 |
| FM-046-TC-26 | FM-046-AC-01 | U04 | Regression · R | 从基线入口重新驱动：从获准的原调用收集脱敏反馈，转为候选样本。审核后以固定评分器与重复条件重评，保留原始失败和修订版本。按同版本门禁发布到隔离基准。 | 旧门禁不能发布新版本，原始失败可追溯。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-046-TC-26/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-046-AC-01 | B · TC-01、R · TC-26 | 可审核的样本与回归版本。旧门禁不能发布新版本，原始失败可追溯。 | `U01/FM-046-TC-01/` | 隔离验证，见记录 |
| FM-046-AC-02 | T · TC-02、L · TC-23 | 失权或敏感来源不可入集，重复反馈能查原候选 | `U01/FM-046-TC-02/` | 隔离验证，见记录 |
| FM-046-AC-03 | T · TC-03、L · TC-24 | 未经复核或改版不能复用旧门禁 | `U02/FM-046-TC-03/` | 隔离验证，见记录 |
| FM-046-AC-04 | T · TC-04、L · TC-25 | 旧执行号拒绝，重复发布只产生一份基准 | `U03/FM-046-TC-04/` | 隔离验证，见记录 |
| FM-046-AC-05 | T · TC-05 | 修改后不可直接发布，重新审核通过才可选正确版本 | `U04/FM-046-TC-05/` | 隔离验证，见记录 |
| FM-046-AC-06 | T · TC-06 | 审核后只修改候选验收条件，再提交旧回归凭据。必须阻止发布，重新审核前旧基准仍可重跑。 | `U04/FM-046-TC-06/` | 隔离验证，见记录 |
| FM-046-AC-07 | L · TC-07 | 旧门禁不能发布新版本，原始失败可追溯。 基准发布必须引用当前已审核的样本版本。历史失败、原分数和重评分别保留。 | `U04/FM-046-TC-07/` | 隔离验证，见记录 |
| FM-046-AC-08 | P · TC-08 | 在原业务约束内测量回放耗时、发布写入数、旧基准读取次数，对比同场景基线。 | `U04/FM-046-TC-08/` | 三轮隔离验证，旧版对照待验 |
| FM-046-AC-09 | T · TC-09、T · TC-22 | 修改候选后提交旧回归结果，拒绝发布且原失败保留。新凭据重复使用只发布一次。 | `U01/FM-046-TC-09/` | 隔离验证，见记录 |
| FM-046-AC-10 | T · TC-10、L · TC-11 | 修改条件后原门禁不得发布，保留原失败记录 | `U04/FM-046-TC-10/` | 隔离验证，见记录 |
| FM-046-AC-11 | T · TC-12、L · TC-13 | 提交脱敏反馈。只取授权轨迹，不自动发布数据集 | `U01/FM-046-TC-12/` | 隔离验证，见记录 |
| FM-046-AC-12 | T · TC-14、L · TC-15 | 修改验收条件。原审核与回归凭据失效 | `U01/FM-046-TC-14/` | 隔离验证，见记录 |
| FM-046-AC-13 | T · TC-16、L · TC-17 | 复核候选样本。拒绝保留原因，不覆盖初始失败 | `U01/FM-046-TC-16/` | 隔离验证，见记录 |
| FM-046-AC-14 | T · TC-18、L · TC-19 | 受控回放。仅当前已审核版，保留原始结果 | `U01/FM-046-TC-18/` | 隔离验证，见记录 |
| FM-046-AC-15 | T · TC-20、L · TC-21 | 发布回归版本。仅匹配当前审核版本和通过的回归执行 | `U01/FM-046-TC-20/` | 隔离验证，见记录 |

**本版回归。** 保留回归发布的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：回归样本审核。核对 `publishSample` 及 FM-046.01、FM-046.02、FM-046.03、FM-046.04、FM-046.05 的入口、失败状态及验证接缝。
- 外环触发：W7 或大功能收口。[FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) 汇总，单列 `docs/verification/issue-FM-046/outer-loop/`。E-40 核对 39/40、T29 与适用机会分母。编辑样本后拒绝旧回归凭据，导出断线查远端对象。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查匿名化、评分超时、零作业、证据保留和版本一致性，交给 49。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 回归发布结果不一致 | 审核后只修改候选验收条件，再提交旧回归凭据。必须阻止发布，重新审核前旧基准仍可重跑。 | 停止新基准推广，恢复既有基准选择，保留候选、失败、重评和审核记录 | 回放原输入，确认旧门禁不能发布新版本，原始失败可追溯。 |
| 上下游不兼容 | publishSample 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 回归样本审核交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 修改条件后原门禁不得发布，保留原失败记录 |

停止新基准推广，恢复既有基准选择，保留候选、失败、重评和审核记录。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G7 回归。
- 停止：先核对 M2 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
