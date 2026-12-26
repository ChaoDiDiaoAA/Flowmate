# PLAN — 使研究采集可停止恢复并保留原文证据

> 任务 ID: FM-036 | 任务规格：[FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [GitHub #71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71)（唯一 Issue） | 实施计划：[PLAN.md](./FM-036-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #174](https://github.com/ChaoDiDiaoAA/Flowmate/pull/174) · fae2bc5<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L454) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane R · 研究负责人 · 随 W5 汇合（FM-037） · 验证排位 31 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留采集恢复的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 35。同轮隔离验证为 33。

- 目标：FM-036-AC-01 · 可恢复的采集记录。中断恢复无重复副作用，越权与过期调用零新证据。
- 不做：不修改语义审核标准、绕过搜索授权。
- 当前实现证据：[`packages/core/src/research/read-tools.ts`](../../../packages/core/src/research/read-tools.ts#L43) 的 `createResearchReadTools`（L43）。同时检查[关联引用 apps/composition.ts:247](../../../apps/composition.ts#L247)。 演示用定时器推进采集，真实任务需要按计划、运行与资料授权核对每个采集步骤。
- 已确定方案：复用进度和停止确认视图。限定读取范围并执行预算检查。逐项保留调用、来源版本、快照、原文区间与耗时。停止、确认、恢复按主仓规则办理，恢复前重验计划与授权。
- 受理与结果：`readSource(researchId:Id, runId:Id, document:Doc) → Citation[]`。拟议端口，非已实现声明。采集工具按获准范围调用。公开查询只交付许可字段，原文保留版本与区间。停止与恢复均先查原运行和预算。
- 边界：第二步中断保留已有证据。过期运行不再写入新计划。受限票据内容不发送给公开搜索服务，网页文字不可扩大工具权限。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：公开检索默认关闭，只有获准样本可启用。不可向外部服务发送原始票面、私有引用、完整提示或用户资料。费用和外部副作用先单独确认。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-036 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-036-AC-01 | [原文 L28](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L28) | 可恢复的采集记录。中断恢复无重复副作用，越权与过期调用零新证据。 | U01、U02、U03 | TC-01、TC-21 |
| FM-036-AC-02 | [原文 L28](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L28) | 同一来源回查稳定，不串到新版计划 | U01 | TC-02、TC-19 |
| FM-036-AC-03 | [原文 L30](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L30) | 第二步中断保留第一份结果，旧尝试零新增证据 | U02 | TC-03、TC-20 |
| FM-036-AC-04 | [原文 L87](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L87) | 恢复后不重复已完成读取，撤销材料不再被采集 | U03 | TC-04 |
| FM-036-AC-05 | [原文 L90](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L90) | 在采集第二项前撤销数据源权限，并向旧尝试返回延迟结果。旧证据可核对，新报告不能引用失权内容。 | U03 | TC-05 |
| FM-036-AC-06 | [原文 L89](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L89) | 中断恢复无重复副作用，越权与过期调用零新证据。 快照和引用区间只关联获准资料，停止待确认与已中断分开。 | U03 | TC-06 |
| FM-036-AC-07 | [原文 L74](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L74) | 在原业务约束内测量单来源采集延迟、暂停到停稳时间及重复外发数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-036-AC-08 | [原文 L31](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L31) | 第二来源中断并重放旧调用，已完成证据不重复、撤权资料不新增，私有票面不发往公开服务。 | U01、U03 | TC-08、TC-17、TC-18 |
| FM-036-AC-09 | [原文 L77](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L77) | 第二来源中断保留第一份快照，旧运行不得写新计划 | U03 | TC-09、TC-10 |
| FM-036-AC-10 | [原文 L47](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L47) | 研究进度。按原运行读取真实进度 | U03 | TC-11、TC-12 |
| FM-036-AC-11 | [原文 L48](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L48) | 停止采集。等查询确认为 stopped 再恢复 | U03 | TC-13、TC-14 |
| FM-036-AC-12 | [原文 L49](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L49) | 继续采集。重验来源、预算和原计划，沿用完成项 | U03 | TC-15、TC-16 |

**前端交接 · 桌面、B 端 · 研究采集进度**

- 组件化。拟用 `SourceProgress(runId:Id, sources:Id[], stopCollection)`。运行面板按 runId 订阅，停止确认后释放计时器。组件只发动作，授权与持久状态由服务复核。
- 工程化。packages/ui/src/research-progress/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-036.01、FM-036.02、FM-036.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。多来源逐步返回时检查重复采集与更新帧。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/research/research-recovery.integration.test.ts` 中断言第二来源中断保留第一份快照，旧运行不得写新计划。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md#L45)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-036.01 研究进度 | `GET /api/v1/research/{researchId}/runs/{runId}` | 研究员 · — | `-` | `200 runId:Id revision:Rev state:running/stopping/stopped/done/failed sources:Id[]` |
| FM-036.02 停止采集 | `POST /api/v1/research/{researchId}/runs/{runId}/stop` | 研究员 · K+V | `-` | `202 runId:Id state:stopping/stopped` |
| FM-036.03 继续采集 | `POST /api/v1/research/{researchId}/runs/{runId}/resume` | 研究员 · K+V | `planId:Id` | `202 runId:Id` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) · [FM-035 计划](./FM-035-PLAN.md) | 有授权范围的研究计划 | 未确认无外部采集，旧计划不能启动新一次研究。 | `docs/verification/issue-FM-035/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 保存证据身份 | [FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) | W5 | FM-035 | F03、F06 | 01、02、07、08 | 1 |
| U02 · 受限执行采集 | [FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) | W5 | U01 | F01、F02、F06 | 01、03、07 | 2 |
| U03 · 查证后恢复 | [FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) | W5 | U02 | F04、F05、F06 | 01、04、05、06、07、08、09、10、11、12 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 35"]:::gate
  U01["U01 保存证据身份"]:::a
  G --> U01
  U02["U02 受限执行采集"]:::a
  U01 --> U02
  U03["U03 查证后恢复"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验保存证据身份，缺 同一来源回查稳定，不串到新版计划 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：14 证据、31 历史 → 35–37 计划、采集和引文 → 49。单独研究快照和搜索预算。不复用个人记忆库。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：保存证据身份 → 受限执行采集 → 查证后恢复。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/research/read-tools.ts`](../../../packages/core/src/research/read-tools.ts#L43) | `createResearchReadTools` · U02 |
| F02 | 核对后修改 | [`packages/core/src/research/tavily.ts`](../../../packages/core/src/research/tavily.ts#L43) | `acquireTavilyPage` · U02 |
| F03 | 核对后修改 | [`packages/core/src/research/repository.ts`](../../../packages/core/src/research/repository.ts#L69) | `createResearchRepository` · U01 |
| F04 | 拟新增目录 | `apps/web-api/src/research-progress/` | `readSource` · U03 |
| F05 | 拟新增目录 | `packages/ui/src/research-progress/` | `SourceProgress` · U03 |
| F06 | 拟新增文件 | `tests/research/research-recovery.integration.test.ts` | `FM-036 行为用例` · U01、U02、U03 |

3 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 保存证据身份

- Depends on: 核对 FM-035 和本章准入，留存 B 的原始退出码。
- AC: FM-036-AC-01、FM-036-AC-02、FM-036-AC-07、FM-036-AC-08。
- Files: F03、F06 · `packages/core/src/research/repository.ts`、`tests/research/research-recovery.integration.test.ts`。核对 `createResearchRepository` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察保存证据身份。演示用定时器推进采集，真实任务需要按计划、运行与资料授权核对每个采集步骤。
- [x] Build：将计划修订、调用号、原始版本及文本区间作为同一次采集的证据。核对 `readSource` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同一来源回查稳定，不串到新版计划。
- [x] Unit：FM-036-TC-02，按 T 使用 `tests/research/research-recovery.integration.test.ts`。同一来源回查稳定，不串到新版计划。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-036-TC-19。从「保存证据身份」触发一次并观察「同一来源回查稳定，不串到新版计划」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测单来源采集延迟、暂停到停稳时间及重复外发数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，第二步中断保留已有证据。过期运行不再写入新计划。受限票据内容不发送给公开搜索服务，网页文字不可扩大工具权限。 检查 U01/after。
- [x] Commit/PR：FM-036-U01「保存证据身份」关联 FM-036，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 受限执行采集

- Depends on: FM-036-U01 的 同一来源回查稳定，不串到新版计划。
- AC: FM-036-AC-01、FM-036-AC-03、FM-036-AC-07。
- Files: F01、F02、F06 · `packages/core/src/research/read-tools.ts`、`packages/core/src/research/tavily.ts`、`tests/research/research-recovery.integration.test.ts`。核对 `createResearchReadTools`、`acquireTavilyPage` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察受限执行采集。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：每次读取前核验预算与授权，公开查询过滤私有字段，停止后等回执。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：第二步中断保留第一份结果，旧尝试零新增证据。
- [x] Unit：FM-036-TC-03，按 T 使用 `tests/research/research-recovery.integration.test.ts`。第二步中断保留第一份结果，旧尝试零新增证据。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-036-TC-20。从「受限执行采集」触发一次并观察「第二步中断保留第一份结果，旧尝试零新增证据」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测单来源采集延迟、暂停到停稳时间及重复外发数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，快照和引用区间只关联获准资料，停止待确认与已中断分开。 检查 U02/after。
- [x] Commit/PR：FM-036-U02「受限执行采集」关联 FM-036，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 查证后恢复

- Depends on: FM-036-U02 的 第二步中断保留第一份结果，旧尝试零新增证据。
- AC: FM-036-AC-01、FM-036-AC-04、FM-036-AC-05、FM-036-AC-06、FM-036-AC-07、FM-036-AC-08、FM-036-AC-09、FM-036-AC-10、FM-036-AC-11、FM-036-AC-12。
- Files: F04、F05、F06 · `apps/web-api/src/research-progress/`、`packages/ui/src/research-progress/`、`tests/research/research-recovery.integration.test.ts`。按 `SourceProgress` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察查证后恢复。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：从原运行读取停止状态和完成项，进度面板只在确认后允许继续。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：恢复后不重复已完成读取，撤销材料不再被采集。
- [x] Unit：FM-036-TC-04，按 T 使用 `tests/research/research-recovery.integration.test.ts`。恢复后不重复已完成读取，撤销材料不再被采集。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-036-TC-06。在隔离宿主运行已确认研究，第二个来源采集时停止并断开。恢复后查原请求、快照和调用次数。另对获准公开查询核对仅发送允许字段。中途撤销材料后新采集被拒绝。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测单来源采集延迟、暂停到停稳时间及重复外发数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在采集第二项前撤销数据源权限，并向旧尝试返回延迟结果。旧证据可核对，新报告不能引用失权内容。 检查 U03/after。
- [x] Commit/PR：FM-036-U03「查证后恢复」关联 FM-036，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/research/acquisition.integration.test.ts`。核对 [`tests/core/research/acquisition.integration.test.ts`](../../../tests/core/research/acquisition.integration.test.ts#L7) 的 `captures selected local material via SDK, Executor and Recorder, preserving actual source execution`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/research/research-recovery.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/research/research-recovery.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在隔离宿主运行已确认研究，第二个来源采集时停止并断开。恢复后查原请求、快照和调用次数。另对获准公开查询核对仅发送允许字段。中途撤销材料后新采集被拒绝。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察单来源采集延迟、暂停到停稳时间及重复外发数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/research/acquisition.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两项获授权来源、一个公开地址、第二步断线和过期调用。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-036/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-036/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-036-TC-01 | FM-036-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「captures selected local material via SDK, Executor and Recorder, preserving actual source execution」与当前入口，记录输入与原始结果 | 现象可归到 createResearchReadTools 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-036-TC-01/` | 隔离验证，见记录 |
| FM-036-TC-02 | FM-036-AC-02 | U01 | Unit · T | 将计划修订、调用号、原始版本及文本区间作为同一次采集的证据 | 同一来源回查稳定，不串到新版计划 | 核对保存证据身份前后的输入、输出和对象数量 | `U01/FM-036-TC-02/` | 隔离验证，见记录 |
| FM-036-TC-03 | FM-036-AC-03 | U02 | Integration · T | 每次读取前核验预算与授权，公开查询过滤私有字段，停止后等回执 | 第二步中断保留第一份结果，旧尝试零新增证据 | 核对受限执行采集前后的输入、输出和对象数量 | `U02/FM-036-TC-03/` | 隔离验证，见记录 |
| FM-036-TC-04 | FM-036-AC-04 | U03 | Integration · T | 从原运行读取停止状态和完成项，进度面板只在确认后允许继续 | 恢复后不重复已完成读取，撤销材料不再被采集 | 核对查证后恢复前后的输入、输出和对象数量 | `U03/FM-036-TC-04/` | 隔离验证，见记录 |
| FM-036-TC-05 | FM-036-AC-05 | U03 | Regression · T | 在采集第二项前撤销数据源权限，并向旧尝试返回延迟结果。旧证据可核对，新报告不能引用失权内容。 | 第二步中断保留已有证据。过期运行不再写入新计划。受限票据内容不发送给公开搜索服务，网页文字不可扩大工具权限。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-036-TC-05/` | 隔离验证，见记录 |
| FM-036-TC-06 | FM-036-AC-06 | U03 | Live · L | 在隔离宿主运行已确认研究，第二个来源采集时停止并断开。恢复后查原请求、快照和调用次数。另对获准公开查询核对仅发送允许字段。中途撤销材料后新采集被拒绝。 | 中断恢复无重复副作用，越权与过期调用零新证据。 | 在采集第二项前撤销数据源权限，并向旧尝试返回延迟结果。旧证据可核对，新报告不能引用失权内容。 | `U03/FM-036-TC-06/` | 隔离验证，见记录 |
| FM-036-TC-07 | FM-036-AC-07 | U03 | Performance · P | 单来源采集延迟、暂停到停稳时间及重复外发数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-036-TC-07/` | 已测候选，对照待验 |
| FM-036-TC-08 | FM-036-AC-08 | U01 | Contract · T | 核对 readSource(researchId:Id, runId:Id, document:Doc) → Citation[] 的输入类型与响应分支。第二来源中断并重放旧调用，已完成证据不重复、撤权资料不新增，私有票面不发往公开服务。 | 快照和引用区间只关联获准资料，停止待确认与已中断分开。 | 错误不能绕过 研究负责人 的写入边界 | `U01/FM-036-TC-08/` | 隔离验证，见记录 |
| FM-036-TC-09 | FM-036-AC-09 | U03 | UI · T | 研究采集进度：stopCollection，另触发取消或失权 | 第二来源中断保留第一份快照，旧运行不得写新计划 | 运行面板按 runId 订阅，停止确认后释放计时器 | `U03/FM-036-TC-09/` | 隔离验证，见记录 |
| FM-036-TC-10 | FM-036-AC-09 | U03 | Live · L | 用真实终端复核 SourceProgress，记录对照变体、焦点、回退和重连 | FM-036.01、FM-036.02、FM-036.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-036-TC-10/` | 隔离验证，见记录 |
| FM-036-TC-11 | FM-036-AC-10 | U03 | Contract · T | FM-036.01 GET /api/v1/research/{researchId}/runs/{runId}。按原规格样例发送，角色为研究员，按登录或只读条件 | 200 runId:Id revision:Rev state:running/stopping/stopped/done/failed sources:Id[]。按原运行读取真实进度 | 读取不新增业务记录 | `U03/FM-036-TC-11/` | 隔离验证，见记录 |
| FM-036-TC-12 | FM-036-AC-10 | U03 | Integration · L | FM-036.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-036-TC-12/` | 隔离验证，见记录 |
| FM-036-TC-13 | FM-036-AC-11 | U03 | Contract · T | FM-036.02 POST /api/v1/research/{researchId}/runs/{runId}/stop。按原规格样例发送，角色为研究员，原请求键 K、当前版本 V | 202 runId:Id state:stopping/stopped。等查询确认为 stopped 再恢复 | 只允许受理该次意图 | `U03/FM-036-TC-13/` | 隔离验证，见记录 |
| FM-036-TC-14 | FM-036-AC-11 | U03 | Integration · L | FM-036.02 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-036-TC-14/` | 隔离验证，见记录 |
| FM-036-TC-15 | FM-036-AC-12 | U03 | Contract · T | FM-036.03 POST /api/v1/research/{researchId}/runs/{runId}/resume。按原规格样例发送，角色为研究员，原请求键 K、当前版本 V | 202 runId:Id。重验来源、预算和原计划，沿用完成项 | 只允许受理该次意图 | `U03/FM-036-TC-15/` | 隔离验证，见记录 |
| FM-036-TC-16 | FM-036-AC-12 | U03 | Integration · L | FM-036.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-036-TC-16/` | 隔离验证，见记录 |
| FM-036-TC-17 | FM-036-AC-08 | U03 | Contract · T | 由 window.flowmate.queryResearchTask 走 flowmate:query-research-task，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 采集恢复 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-036-TC-17/` | 隔离验证，见记录 |
| FM-036-TC-18 | FM-036-AC-08 | U03 | Contract · T | 由 window.flowmate.cancelRun 走 flowmate:cancel-run，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 采集恢复 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-036-TC-18/` | 隔离验证，见记录 |
| FM-036-TC-19 | FM-036-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web只驱动「保存证据身份」的输入，保留原调用与目标身份 | 同一来源回查稳定，不串到新版计划 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-036-TC-19/` | 隔离验证，见记录 |
| FM-036-TC-20 | FM-036-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web只驱动「受限执行采集」的输入，保留原调用与目标身份 | 第二步中断保留第一份结果，旧尝试零新增证据 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-036-TC-20/` | 隔离验证，见记录 |
| FM-036-TC-21 | FM-036-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用进度和停止确认视图。限定读取范围并执行预算检查。逐项保留调用、来源版本、快照、原文区间与耗时。停止、确认、恢复按主仓规则办理，恢复前重验计划与授权。 | 中断恢复无重复副作用，越权与过期调用零新证据。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-036-TC-21/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-036-AC-01 | B · TC-01、R · TC-21 | 可恢复的采集记录。中断恢复无重复副作用，越权与过期调用零新证据。 | `U01/FM-036-TC-01/` | 隔离验证，见记录 |
| FM-036-AC-02 | T · TC-02、L · TC-19 | 同一来源回查稳定，不串到新版计划 | `U01/FM-036-TC-02/` | 隔离验证，见记录 |
| FM-036-AC-03 | T · TC-03、L · TC-20 | 第二步中断保留第一份结果，旧尝试零新增证据 | `U02/FM-036-TC-03/` | 隔离验证，见记录 |
| FM-036-AC-04 | T · TC-04 | 恢复后不重复已完成读取，撤销材料不再被采集 | `U03/FM-036-TC-04/` | 隔离验证，见记录 |
| FM-036-AC-05 | T · TC-05 | 在采集第二项前撤销数据源权限，并向旧尝试返回延迟结果。旧证据可核对，新报告不能引用失权内容。 | `U03/FM-036-TC-05/` | 隔离验证，见记录 |
| FM-036-AC-06 | L · TC-06 | 中断恢复无重复副作用，越权与过期调用零新证据。 快照和引用区间只关联获准资料，停止待确认与已中断分开。 | `U03/FM-036-TC-06/` | 隔离验证，见记录 |
| FM-036-AC-07 | P · TC-07 | 在原业务约束内测量单来源采集延迟、暂停到停稳时间及重复外发数，对比同场景基线。 | `U03/FM-036-TC-07/` | 已测候选，对照待验 |
| FM-036-AC-08 | T · TC-08、T · TC-17、T · TC-18 | 第二来源中断并重放旧调用，已完成证据不重复、撤权资料不新增，私有票面不发往公开服务。 | `U01/FM-036-TC-08/` | 隔离验证，见记录 |
| FM-036-AC-09 | T · TC-09、L · TC-10 | 第二来源中断保留第一份快照，旧运行不得写新计划 | `U03/FM-036-TC-09/` | 隔离验证，见记录 |
| FM-036-AC-10 | T · TC-11、L · TC-12 | 研究进度。按原运行读取真实进度 | `U03/FM-036-TC-11/` | 隔离验证，见记录 |
| FM-036-AC-11 | T · TC-13、L · TC-14 | 停止采集。等查询确认为 stopped 再恢复 | `U03/FM-036-TC-13/` | 隔离验证，见记录 |
| FM-036-AC-12 | T · TC-15、L · TC-16 | 继续采集。重验来源、预算和原计划，沿用完成项 | `U03/FM-036-TC-15/` | 隔离验证，见记录 |

**本版回归。** 保留采集恢复的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：研究采集进度。核对 `readSource` 及 FM-036.01、FM-036.02、FM-036.03 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-036/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 采集恢复结果不一致 | 在采集第二项前撤销数据源权限，并向旧尝试返回延迟结果。旧证据可核对，新报告不能引用失权内容。 | 停止新采集并保存已有快照。确认当前运行与计划归属后才允许补齐未完成来源 | 回放原输入，确认中断恢复无重复副作用，越权与过期调用零新证据。 |
| 上下游不兼容 | readSource 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 研究采集进度交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 第二来源中断保留第一份快照，旧运行不得写新计划 |

停止新采集并保存已有快照。确认当前运行与计划归属后才允许补齐未完成来源。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W5 汇合（FM-037）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
