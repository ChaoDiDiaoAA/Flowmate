# PLAN — 实测团队评测委托与试验目录隔离

> 任务 ID: FM-044 | 任务规格：[FM-044](../../issue/FM-044-实测团队评测委托与试验目录隔离.md) [GitHub #79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79)（唯一 Issue） | 实施计划：[PLAN.md](./FM-044-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #185](https://github.com/ChaoDiDiaoAA/Flowmate/pull/185) · 01d665e<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L460) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M3 / W7 / Lane E · 原型验证负责人 · G7 回归 · 验证排位 36 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留评测委托的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 10。同轮隔离验证为 48。

- 目标：FM-044-AC-01 · 团队评测委托的实测结论。两组织结果互不可见，试验结束无在途写入。
- 不做：不在正式服务器部署评测集群、把进程目录隔离宣称为操作系统沙箱。
- 当前实现证据：[`agent-eval/src/desktop/worker.ts`](../../../agent-eval/src/desktop/worker.ts#L14) 的 `runEvaluationWorker`（L14）。 现有桌面可以运行独立试验，浏览器直接复用桌面进程会混淆凭据和团队边界。
- 已确定方案：用同一合成用例比较受限在线调度既有评测进程和独立执行进程。明确试验根、主体、取消与结果读取的关系，复用证据扫描和原始 Worker 协议。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。
- 受理与结果：`probeWorker(orgId:Key, root:Path, datasetId:Key, cancel:Bool) → {executionId:Key, peakBytes:Rev, stopped:Bool}`。拟议端口，非已实现声明。隔离试验比较宿主委托和独立 Worker，使用同一授权样本与执行预算。回查任务、取消确认和输出归属，不从浏览器传入任意路径。
- 边界：两个组织交叉读写、目录逸出、密钥透传、取消后仍写入生产或未确认停止即复用进程均判失败。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：两个方案共用样本版本、模型和预算，分离账号与数据根。对照受限在线调度和独立执行进程。越权、写入生产或取消不完整均直接淘汰。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-044 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-044-AC-01 | [原文 L28](../../issue/FM-044-实测团队评测委托与试验目录隔离.md#L28) | 团队评测委托的实测结论。两组织结果互不可见，试验结束无在途写入。 | U01、U02 | TC-01、TC-09 |
| FM-044-AC-02 | [原文 L28](../../issue/FM-044-实测团队评测委托与试验目录隔离.md#L28) | 同名数据集在两个组织中无跨根读写 | U01 | TC-02、TC-08 |
| FM-044-AC-03 | [原文 L49](../../issue/FM-044-实测团队评测委托与试验目录隔离.md#L49) | 未确认停止时不得复用，正确性不通过的方案不推荐 | U02 | TC-03 |
| FM-044-AC-04 | [原文 L52](../../issue/FM-044-实测团队评测委托与试验目录隔离.md#L52) | 让组织乙读取甲的试验根，在停止未确认时请求复用执行进程。跨组织返回零结果，旧进程不能提前分给新试验。 | U02 | TC-04 |
| FM-044-AC-05 | [原文 L51](../../issue/FM-044-实测团队评测委托与试验目录隔离.md#L51) | 两组织结果互不可见，试验结束无在途写入。 试验数据与生产分开，凭据和导出结果按组织核验，取消必须可查回。 | U02 | TC-05 |
| FM-044-AC-06 | [原文 L49](../../issue/FM-044-实测团队评测委托与试验目录隔离.md#L49) | 在原业务约束内测量排队与启动耗时、恢复时间、峰值内存、孤立写入数，对比同场景基线。 | U01、U02 | TC-06 |
| FM-044-AC-07 | [原文 L31](../../issue/FM-044-实测团队评测委托与试验目录隔离.md#L31) | 两组织交换请求号查无试验内容。取消未确认不得复用进程，实验后无生产写入。 | U01、U02 | TC-07 |

## 2. 任务依赖与交付顺序

[W7 · 评测回归](../../architecture/DEVELOP.md#L326)。M2 通过。45 同时需要 38、44，46 另等 43。48 的工程检查独立出证。 本项前置为 [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · [FM-010 计划](./FM-010-PLAN.md) | 可复用的对象权限判断 | 相同票号在不同主体下只返回获准字段。 | `docs/verification/issue-FM-010/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 定义相同对照输入 | [FM-044](../../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) | W7 | FM-010 | F03、F02、F01 | 01、02、06、07 | 1 |
| U02 · 比较进程与恢复 | [FM-044](../../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) | W7 | U01 | F01 | 01、03、04、05、06、07 | 2 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 10"]:::gate
  U01["U01 定义相同对照输入"]:::a
  G --> U01
  U02["U02 比较进程与恢复"]:::verify
  U01 --> U02
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验定义相同对照输入，缺 同名数据集在两个组织中无跨根读写 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：43 运行事实、44 隔离实验 → 45 评分、46 回归基准 → 49。评测根与生产库分离，不改线上结果。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：定义相同对照输入 → 比较进程与恢复。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `tests/experiments/evaluation-delegation.integration.test.ts` | `FM-044 行为用例` · U01、U02 |
| F02 | 拟新增目录 | `tests/experiments/evaluation-delegation/` | `本项隔离场景与输入构造` · U01 |
| F03 | 拟新增文件 | `tests/experiments/evaluation-fixtures.ts` | `本项隔离场景与输入构造` · U01 |

0 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 定义相同对照输入

- Depends on: 核对 FM-010 和本章准入，留存 B 的原始退出码。
- AC: FM-044-AC-01、FM-044-AC-02、FM-044-AC-06、FM-044-AC-07。
- Files: F03、F02、F01 · `tests/experiments/evaluation-fixtures.ts`、`tests/experiments/evaluation-delegation/`、`tests/experiments/evaluation-delegation.integration.test.ts`。以 `probeWorker` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察定义相同对照输入。现有桌面可以运行独立试验，浏览器直接复用桌面进程会混淆凭据和团队边界。
- [x] Build：先验证组织、执行号、预算和根目录隔离，再分别接入现有与独立进程。核对 `probeWorker` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同名数据集在两个组织中无跨根读写。
- [x] Unit：FM-044-TC-02，按 T 使用 `tests/experiments/evaluation-delegation.integration.test.ts`。同名数据集在两个组织中无跨根读写。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-044-TC-08。从「定义相同对照输入」触发一次并观察「同名数据集在两个组织中无跨根读写」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测排队与启动耗时、恢复时间、峰值内存、孤立写入数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，两个组织交叉读写、目录逸出、密钥透传、取消后仍写入生产或未确认停止即复用进程均判失败。 检查 U01/after。
- [x] Commit/PR：FM-044-U01「定义相同对照输入」关联 FM-044，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 比较进程与恢复

- Depends on: FM-044-U01 的 同名数据集在两个组织中无跨根读写。
- AC: FM-044-AC-01、FM-044-AC-03、FM-044-AC-04、FM-044-AC-05、FM-044-AC-06、FM-044-AC-07。
- Files: F01 · `tests/experiments/evaluation-delegation.integration.test.ts`。以 `probeWorker` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察比较进程与恢复。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：依次注入取消、回包丢失和错误归属，比较进程成本与安全边界。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：未确认停止时不得复用，正确性不通过的方案不推荐。
- [x] Unit：FM-044-TC-03，按 T 使用 `tests/experiments/evaluation-delegation.integration.test.ts`。未确认停止时不得复用，正确性不通过的方案不推荐。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-044-TC-05。在隔离环境为两个组织各跑正常、取消、丢响应试验。核对试验根和生产副作用，记录启动开销、恢复时间、峰值内存、排队和错误样本。给出可复跑结论和获胜方案的边界。 记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测排队与启动耗时、恢复时间、峰值内存、孤立写入数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，让组织乙读取甲的试验根，在停止未确认时请求复用执行进程。跨组织返回零结果，旧进程不能提前分给新试验。 检查 U02/after。
- [x] Commit/PR：FM-044-U02「比较进程与恢复」关联 FM-044，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-worker.integration.test.ts`。核对 [`tests/desktop/evaluation-worker.integration.test.ts`](../../../tests/desktop/evaluation-worker.integration.test.ts#L11) 的 `an invalid evaluation root exits the real Worker without waiting for its parent to close stdin`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/experiments/evaluation-delegation.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/experiments/evaluation-delegation.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 两组隔离评测进程。核实两套评测根和工作进程的权限。标清原型、夹具与正式服务的边界。 在隔离环境为两个组织各跑正常、取消、丢响应试验。核对试验根和生产副作用，记录启动开销、恢复时间、峰值内存、排队和错误样本。给出可复跑结论和获胜方案的边界。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察排队与启动耗时、恢复时间、峰值内存、孤立写入数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-worker.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两个组织的相同合成试验、独立输出根和延迟停止的 Worker。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-044/regression/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-044/regression/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-044-TC-01 | FM-044-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「an invalid evaluation root exits the real Worker without waiting for its parent to close stdin」与当前入口，记录输入与原始结果 | 现象可归到 runEvaluationWorker 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-044-TC-01/` | 隔离验证，见记录 |
| FM-044-TC-02 | FM-044-AC-02 | U01 | Integration · T | 先验证组织、执行号、预算和根目录隔离，再分别接入现有与独立进程 | 同名数据集在两个组织中无跨根读写 | 核对定义相同对照输入前后的输入、输出和对象数量 | `U01/FM-044-TC-02/` | 隔离验证，见记录 |
| FM-044-TC-03 | FM-044-AC-03 | U02 | Integration · T | 依次注入取消、回包丢失和错误归属，比较进程成本与安全边界 | 未确认停止时不得复用，正确性不通过的方案不推荐 | 核对比较进程与恢复前后的输入、输出和对象数量 | `U02/FM-044-TC-03/` | 隔离验证，见记录 |
| FM-044-TC-04 | FM-044-AC-04 | U02 | Regression · T | 让组织乙读取甲的试验根，在停止未确认时请求复用执行进程。跨组织返回零结果，旧进程不能提前分给新试验。 | 两个组织交叉读写、目录逸出、密钥透传、取消后仍写入生产或未确认停止即复用进程均判失败。 | 禁止把未确认的效果当作可重试失败 | `U02/FM-044-TC-04/` | 隔离验证，见记录 |
| FM-044-TC-05 | FM-044-AC-05 | U02 | Live · L | 在隔离环境为两个组织各跑正常、取消、丢响应试验。核对试验根和生产副作用，记录启动开销、恢复时间、峰值内存、排队和错误样本。给出可复跑结论和获胜方案的边界。 | 两组织结果互不可见，试验结束无在途写入。 | 让组织乙读取甲的试验根，在停止未确认时请求复用执行进程。跨组织返回零结果，旧进程不能提前分给新试验。 | `U02/FM-044-TC-05/` | 隔离验证，见记录 |
| FM-044-TC-06 | FM-044-AC-06 | U02 | Performance · P | 排队与启动耗时、恢复时间、峰值内存、孤立写入数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U02/FM-044-TC-06/` | 三轮隔离对照，未设生产阈值 |
| FM-044-TC-07 | FM-044-AC-07 | U01 | Contract · T | 核对 probeWorker(orgId:Key, root:Path, datasetId:Key, cancel:Bool) → {executionId:Key, peakBytes:Rev, stopped:Bool} 的输入类型与响应分支。两组织交换请求号查无试验内容。取消未确认不得复用进程，实验后无生产写入。 | 试验数据与生产分开，凭据和导出结果按组织核验，取消必须可查回。 | 错误不能绕过 原型验证负责人 的写入边界 | `U01/FM-044-TC-07/` | 隔离验证，见记录 |
| FM-044-TC-08 | FM-044-AC-02 | U01 | Live · L | 在两组隔离评测进程只驱动「定义相同对照输入」的输入，保留原调用与目标身份 | 同名数据集在两个组织中无跨根读写 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-044-TC-08/` | 隔离验证，见记录 |
| FM-044-TC-09 | FM-044-AC-01 | U02 | Regression · R | 从基线入口重新驱动：用同一合成用例比较受限在线调度既有评测进程和独立执行进程。明确试验根、主体、取消与结果读取的关系，复用证据扫描和原始 Worker 协议。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。 | 两组织结果互不可见，试验结束无在途写入。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U02/FM-044-TC-09/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-044-AC-01 | B · TC-01、R · TC-09 | 团队评测委托的实测结论。两组织结果互不可见，试验结束无在途写入。 | `U01/FM-044-TC-01/` | 隔离验证，见记录 |
| FM-044-AC-02 | T · TC-02、L · TC-08 | 同名数据集在两个组织中无跨根读写 | `U01/FM-044-TC-02/` | 隔离验证，见记录 |
| FM-044-AC-03 | T · TC-03 | 未确认停止时不得复用，正确性不通过的方案不推荐 | `U02/FM-044-TC-03/` | 隔离验证，见记录 |
| FM-044-AC-04 | T · TC-04 | 让组织乙读取甲的试验根，在停止未确认时请求复用执行进程。跨组织返回零结果，旧进程不能提前分给新试验。 | `U02/FM-044-TC-04/` | 隔离验证，见记录 |
| FM-044-AC-05 | L · TC-05 | 两组织结果互不可见，试验结束无在途写入。 试验数据与生产分开，凭据和导出结果按组织核验，取消必须可查回。 | `U02/FM-044-TC-05/` | 隔离验证，见记录 |
| FM-044-AC-06 | P · TC-06 | 在原业务约束内测量排队与启动耗时、恢复时间、峰值内存、孤立写入数，对比同场景基线。 | `U02/FM-044-TC-06/` | 三轮隔离对照，未设生产阈值 |
| FM-044-AC-07 | T · TC-07 | 两组织交换请求号查无试验内容。取消未确认不得复用进程，实验后无生产写入。 | `U01/FM-044-TC-07/` | 隔离验证，见记录 |

**本版回归。** 保留评测委托的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：评测委托。核对 `probeWorker`  的入口、失败状态及验证接缝。
- 外环触发：W7 或大功能收口。[FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) 汇总，单列 `docs/verification/issue-FM-044/outer-loop/`。E-40 核对 39/40、T29 与适用机会分母。编辑样本后拒绝旧回归凭据，导出断线查远端对象。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查匿名化、评分超时、零作业、证据保留和版本一致性，交给 49。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 评测委托结果不一致 | 让组织乙读取甲的试验根，在停止未确认时请求复用执行进程。跨组织返回零结果，旧进程不能提前分给新试验。 | 停发受控试验并等 Worker 退出，保留隔离记录。无法确认退出的根不复用 | 回放原输入，确认两组织结果互不可见，试验结束无在途写入。 |
| 上下游不兼容 | probeWorker 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

停发受控试验并等 Worker 退出，保留隔离记录。无法确认退出的根不复用。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G7 回归。
- 停止：先核对 M2 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
