# PLAN — 核验本地唯一写者与启动修正

> 任务 ID: FM-050 | 任务规格：[FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [GitHub #85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)（唯一 Issue） | 实施计划：[PLAN.md](./FM-050-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #128](https://github.com/ChaoDiDiaoAA/Flowmate/pull/128) · ff657a5<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L415) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W2 / Lane L · 本地运行时负责人 · G9 本地与部署 · 验证排位 9 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 本地离线不直连 OA，可信交接必须由本人选择。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 01。同轮隔离验证为 51。

- 目标：FM-050-AC-01 · 本地启动的可核验结果。事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。
- 不做：不将本地库搬入 PG 或改变本地原有恢复策略。
- 当前实现证据：[`apps/local-durable-runtime.ts`](../../../apps/local-durable-runtime.ts#L6) 的 `createLocalDurableRuntime`（L6）。同时检查[关联引用 apps/personal-agent.ts:377](../../../apps/personal-agent.ts#L377)。 Docker 不可达时，本地原任务仍须能由唯一宿主查回。
- 已确定方案：手动启动本地工作区。由 Bun Host 或 ServiceOwner 独占原数据根，应用与 Pi 共用 data/app.sqlite 的协调器。事务提交后才通知，关闭门面后不再受理。启动修正按原工作区依次核实模型发送、设备占位、记忆操作与原始停止请求。
- 受理与结果：`openLocal(root:Path, owner:host/service, workspaceId:Key) → {writable:Bool, repaired:Rev}`。v2.2.8 沿用设计，尚未实机验收。手动启动本地工作区。由 Bun Host 或 ServiceOwner 独占原数据根，应用与 Pi 共用 data/app.sqlite 的协调器。事务提交后才通知，关闭门面后不再受理。启动修正按原工作区依次核实模型发送、设备占位、记忆操作与原始停止请求。
- 边界：空库、错误根、第二写者必须拒绝。未确认写入查旧回执，不借自托管服务修复本地数据。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：保持本地 APP 数据根与 fm_durable_* 同库协调，原服务失联不得另起写者。未确认原锁释放前保持只读，不套用自托管许可控制。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-050 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-050-AC-01 | [原文 L29](../../issue/FM-050-核验本地唯一写者与启动修正.md#L29) | 本地启动的可核验结果。事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | U01、U02、U03 | TC-01、TC-17 |
| FM-050-AC-02 | [原文 L29](../../issue/FM-050-核验本地唯一写者与启动修正.md#L29) | 事务失败无残留，通知失败不撤销已提交结果 | U01 | TC-02、TC-15 |
| FM-050-AC-03 | [原文 L31](../../issue/FM-050-核验本地唯一写者与启动修正.md#L31) | 本地不依赖 PG，服务断线后 Host 不接管 | U02 | TC-03、TC-16 |
| FM-050-AC-04 | [原文 L58](../../issue/FM-050-核验本地唯一写者与启动修正.md#L58) | 第二轮无重复修正，关闭后拒绝新写，原件与回执仍可查 | U03 | TC-04 |
| FM-050-AC-05 | [原文 L61](../../issue/FM-050-核验本地唯一写者与启动修正.md#L61) | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | U03 | TC-05 |
| FM-050-AC-06 | [原文 L60](../../issue/FM-050-核验本地唯一写者与启动修正.md#L60) | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 同一根只允许一个实际写者。原服务断线不可启动第二 Host。复查 personal_agents、invoice_work_attempt_stop_requests、invoice_work_model_bindings 与旧根会话。观测过期不删除原反馈。 | U03 | TC-06 |
| FM-050-AC-07 | [原文 L58](../../issue/FM-050-核验本地唯一写者与启动修正.md#L58) | 在原业务约束内测量打开原库耗时、待处理扫描量、二次修正增量与活动写者数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-050-AC-08 | [原文 L32](../../issue/FM-050-核验本地唯一写者与启动修正.md#L32) | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | U01、U03 | TC-08 |
| FM-050-AC-09 | [原文 L44](../../issue/FM-050-核验本地唯一写者与启动修正.md#L44) | 正常关闭程序 · 正常结束写入，不将全部事项取消。检查原进度。 | U03 | TC-09 |
| FM-050-AC-10 | [原文 L45](../../issue/FM-050-核验本地唯一写者与启动修正.md#L45) | 未装 Docker，未配置 PG，打开本地已有事项 · W07 可读 · PG 连接 0 | U03 | TC-10 |
| FM-050-AC-11 | [原文 L46](../../issue/FM-050-核验本地唯一写者与启动修正.md#L46) | 同一数据根已有 ServiceOwner，再启动 Host 或故意断开服务 · 第二 Host 拒绝 · 写入者 1 | U03 | TC-11 |
| FM-050-AC-12 | [原文 L47](../../issue/FM-050-核验本地唯一写者与启动修正.md#L47) | 本地，启动原数据根、错误根、空目录及第二写入者 · 仅原根可读 · 新建空库 0 | U03 | TC-12 |
| FM-050-AC-13 | [原文 L48](../../issue/FM-050-核验本地唯一写者与启动修正.md#L48) | 本地，业务事务抛错、提交后通知失败、队列重入、关闭门面 · 前者回滚 · 后者保留提交 | U03 | TC-13 |
| FM-050-AC-14 | [原文 L49](../../issue/FM-050-核验本地唯一写者与启动修正.md#L49) | 双模式，重复执行启动修正，混入另一工作区活跃记录 · 首遍 3 项 · 次遍 0 项 | U03 | TC-14 |

## 2. 任务依赖与交付顺序

[W2 · 双模式与存储](../../architecture/DEVELOP.md#L321)。50 与 51 分离主机资源。52 另需 11，53 需 50、51。54 需两库与 09，查状态不触发执行。 本项前置为 [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) · [FM-001 计划](./FM-001-PLAN.md) | 可重复启动的测试环境 | 第二次清理后无遗留进程，已有文件不变。 | `docs/verification/issue-FM-001/baseline/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 串行化同库写入 | [FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) | W2 | FM-001 | F02、F03 | 01、02、07、08 | 1 |
| U02 · 限定原宿主恢复 | [FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) | W2 | U01 | F01、F03 | 01、03、07 | 2 |
| U03 · 验证冷启与关闭 | [FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) | W2 | U02 | F03 | 01、04、05、06、07、08、09、10、11、12、13、14 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 01"]:::gate
  U01["U01 串行化同库写入"]:::a
  G --> U01
  U02["U02 限定原宿主恢复"]:::a
  U01 --> U02
  U03["U03 验证冷启与关闭"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验串行化同库写入，缺 事务失败无残留，通知失败不撤销已提交结果 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：01 隔离根 → 50 本地启动修正 → 53、60。只用本地副本，Host 与 ServiceOwner 互斥。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：串行化同库写入 → 限定原宿主恢复 → 验证冷启与关闭。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/local-durable-runtime.ts`](../../../apps/local-durable-runtime.ts#L6) | `createLocalDurableRuntime` · U02 |
| F02 | 核对后修改 | [`packages/core/src/storage/write-coordinator.ts`](../../../packages/core/src/storage/write-coordinator.ts#L43) | `createDatabaseCoordinator` · U01 |
| F03 | 核对后修改 | [`tests/runtime-durable/storage.integration.test.ts`](../../../tests/runtime-durable/storage.integration.test.ts#L17) | `FM-050 行为用例` · U01、U02、U03 |

3 项已存在，0 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 串行化同库写入

- Depends on: 核对 FM-001 和本章准入，留存 B 的原始退出码。
- AC: FM-050-AC-01、FM-050-AC-02、FM-050-AC-07、FM-050-AC-08。
- Files: F02、F03 · `packages/core/src/storage/write-coordinator.ts`、`tests/runtime-durable/storage.integration.test.ts`。核对 `createDatabaseCoordinator` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察串行化同库写入。Docker 不可达时，本地原任务仍须能由唯一宿主查回。
- [x] Build：区分业务事务异常和提交后通知失败，在同一写协调器中读写原生表。核对 `openLocal` 的现有与拟议字段，先加失败断言。
- [x] Observable result：事务失败无残留，通知失败不撤销已提交结果。
- [x] Unit：FM-050-TC-02，按 T 使用 `tests/runtime-durable/storage.integration.test.ts`。事务失败无残留，通知失败不撤销已提交结果。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-050-TC-15。从「串行化同库写入」触发一次并观察「事务失败无残留，通知失败不撤销已提交结果」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测打开原库耗时、待处理扫描量、二次修正增量与活动写者数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，空库、错误根、第二写者必须拒绝。未确认写入查旧回执，不借自托管服务修复本地数据。 检查 U01/after。
- [x] Commit/PR：FM-050-U01「串行化同库写入」关联 FM-050，高风险，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 限定原宿主恢复

- Depends on: FM-050-U01 的 事务失败无残留，通知失败不撤销已提交结果。
- AC: FM-050-AC-01、FM-050-AC-03、FM-050-AC-07。
- Files: F01、F03 · `apps/local-durable-runtime.ts`、`tests/runtime-durable/storage.integration.test.ts`。核对 `createLocalDurableRuntime` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察限定原宿主恢复。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：锁定本地根和工作区，复查模型、停止、记忆及未决外部效果，拒绝第二写者。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：本地不依赖 PG，服务断线后 Host 不接管。
- [x] Unit：FM-050-TC-03，按 T 使用 `tests/runtime-durable/storage.integration.test.ts`。本地不依赖 PG，服务断线后 Host 不接管。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-050-TC-16。从「限定原宿主恢复」触发一次并观察「本地不依赖 PG，服务断线后 Host 不接管」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测打开原库耗时、待处理扫描量、二次修正增量与活动写者数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同一根只允许一个实际写者。原服务断线不可启动第二 Host。复查 personal_agents、invoice_work_attempt_stop_requests、invoice_work_model_bindings 与旧根会话。观测过期不删除原反馈。 检查 U02/after。
- [x] Commit/PR：FM-050-U02「限定原宿主恢复」关联 FM-050，高风险，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 验证冷启与关闭

- Depends on: FM-050-U02 的 本地不依赖 PG，服务断线后 Host 不接管。
- AC: FM-050-AC-01、FM-050-AC-04、FM-050-AC-05、FM-050-AC-06、FM-050-AC-07、FM-050-AC-08、FM-050-AC-09、FM-050-AC-10、FM-050-AC-11、FM-050-AC-12、FM-050-AC-13、FM-050-AC-14。
- Files: F03 · `tests/runtime-durable/storage.integration.test.ts`。以 `openLocal` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察验证冷启与关闭。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：重复启动修正并关闭门面，比较两轮新增修正与数据身份。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：第二轮无重复修正，关闭后拒绝新写，原件与回执仍可查。
- [x] Unit：FM-050-TC-04，按 T 使用 `tests/runtime-durable/storage.integration.test.ts`。第二轮无重复修正，关闭后拒绝新写，原件与回执仍可查。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-050-TC-06。在隔离旧根建立 W41，分别测试 Host 退出与显式后台服务存活。断开 Docker 后仍可开原库，二次对账新增修正为零。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测打开原库耗时、待处理扫描量、二次修正增量与活动写者数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 检查 U03/after。
- [x] Commit/PR：FM-050-U03「验证冷启与关闭」关联 FM-050，高风险，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/storage.integration.test.ts`。核对 [`tests/runtime-durable/storage.integration.test.ts`](../../../tests/runtime-durable/storage.integration.test.ts#L17) 的 `the actual product database and Durable share its owner queue without changing product migrations or closing legacy storage`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/runtime-durable/storage.integration.test.ts`。复用已存在的测试文件，加入本项断言后运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/storage.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 隔离的 Windows 本地数据根。核对原始库、写入者和测试账号，先验证 Docker 不可用时仍能启动本地。 在隔离旧根建立 W41，分别测试 Host 退出与显式后台服务存活。断开 Docker 后仍可开原库，二次对账新增修正为零。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动和重连各用 3 个隔离副本，记录每次耗时、最差值和原始计数。物理中断仅在专项获批后进行。 用单调计时器、进程资源采样和只读业务计数。 观察打开原库耗时、待处理扫描量、二次修正增量与活动写者数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/storage.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。只有获授权的隔离 Windows 服务环境才使用 bun run test:service:windows。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

本任务须在无 Docker 环境先验本地模式，不要求启动自托管。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：隔离旧根、已有 Work、一个持写权的服务和损坏绑定副本。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-050/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。按本项验证记录区分隔离实测和生产切换。
- 证据根（拟）：`docs/verification/issue-FM-050/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-050-TC-01 | FM-050-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「the actual product database and Durable share its owner queue without changing product migrations or closing legacy storage」与当前入口，记录输入与原始结果 | 现象可归到 createLocalDurableRuntime 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-050-TC-01/` | PASS（隔离实验） |
| FM-050-TC-02 | FM-050-AC-02 | U01 | Unit · T | 区分业务事务异常和提交后通知失败，在同一写协调器中读写原生表 | 事务失败无残留，通知失败不撤销已提交结果 | 核对串行化同库写入前后的输入、输出和对象数量 | `U01/FM-050-TC-02/` | PASS（隔离实验） |
| FM-050-TC-03 | FM-050-AC-03 | U02 | Integration · T | 锁定本地根和工作区，复查模型、停止、记忆及未决外部效果，拒绝第二写者 | 本地不依赖 PG，服务断线后 Host 不接管 | 核对限定原宿主恢复前后的输入、输出和对象数量 | `U02/FM-050-TC-03/` | PASS（隔离实验） |
| FM-050-TC-04 | FM-050-AC-04 | U03 | Integration · T | 重复启动修正并关闭门面，比较两轮新增修正与数据身份 | 第二轮无重复修正，关闭后拒绝新写，原件与回执仍可查 | 核对验证冷启与关闭前后的输入、输出和对象数量 | `U03/FM-050-TC-04/` | PASS（隔离实验） |
| FM-050-TC-05 | FM-050-AC-05 | U03 | Regression · T | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | 空库、错误根、第二写者必须拒绝。未确认写入查旧回执，不借自托管服务修复本地数据。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-050-TC-05/` | PASS（隔离实验） |
| FM-050-TC-06 | FM-050-AC-06 | U03 | Live · L | 在隔离旧根建立 W41，分别测试 Host 退出与显式后台服务存活。断开 Docker 后仍可开原库，二次对账新增修正为零。 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | `U03/FM-050-TC-06/` | PASS（隔离实验） |
| FM-050-TC-07 | FM-050-AC-07 | U03 | Performance · P | 打开原库耗时、待处理扫描量、二次修正增量与活动写者数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-050-TC-07/` | PASS（隔离实验） |
| FM-050-TC-08 | FM-050-AC-08 | U01 | Contract · T | 核对 openLocal(root:Path, owner:host/service, workspaceId:Key) → {writable:Bool, repaired:Rev} 的输入类型与响应分支。事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | 同一根只允许一个实际写者。原服务断线不可启动第二 Host。复查 personal_agents、invoice_work_attempt_stop_requests、invoice_work_model_bindings 与旧根会话。观测过期不删除原反馈。 | 错误不能绕过 本地运行时负责人 的写入边界 | `U01/FM-050-TC-08/` | PASS（隔离实验） |
| FM-050-TC-09 | FM-050-AC-09 | U03 | Recovery · L | F01 正常关闭程序。从独立初始状态触发 | 正常结束写入，不将全部事项取消。检查原进度。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-050-TC-09/` | PASS（隔离实验） |
| FM-050-TC-10 | FM-050-AC-10 | U03 | Live · L | M01 未装 Docker，未配置 PG，打开本地已有事项。仅有本地 app.sqlite | W07 可读 · PG 连接 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-050-TC-10/` | PASS（隔离实验） |
| FM-050-TC-11 | FM-050-AC-11 | U03 | Live · L | M02 同一数据根已有 ServiceOwner，再启动 Host 或故意断开服务。ServiceOwner 持有写权 | 第二 Host 拒绝 · 写入者 1 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-050-TC-11/` | PASS（隔离实验） |
| FM-050-TC-12 | FM-050-AC-12 | U03 | Live · L | D01 本地，启动原数据根、错误根、空目录及第二写入者。原根、空根、第二写入者 | 仅原根可读 · 新建空库 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-050-TC-12/` | PASS（隔离实验） |
| FM-050-TC-13 | FM-050-AC-13 | U03 | Live · L | D02 本地，业务事务抛错、提交后通知失败、队列重入、关闭门面。事务异常 / 提交后通知失败 | 前者回滚 · 后者保留提交 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-050-TC-13/` | PASS（隔离实验） |
| FM-050-TC-14 | FM-050-AC-14 | U03 | Live · L | D04 双模式，重复执行启动修正，混入另一工作区活跃记录。同一工作区启动修正两遍 | 首遍 3 项 · 次遍 0 项 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-050-TC-14/` | PASS（隔离实验） |
| FM-050-TC-15 | FM-050-AC-02 | U01 | Live · L | 在隔离的 Windows 本地数据根只驱动「串行化同库写入」的输入，保留原调用与目标身份 | 事务失败无残留，通知失败不撤销已提交结果 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-050-TC-15/` | PASS（隔离实验） |
| FM-050-TC-16 | FM-050-AC-03 | U02 | Live · L | 在隔离的 Windows 本地数据根只驱动「限定原宿主恢复」的输入，保留原调用与目标身份 | 本地不依赖 PG，服务断线后 Host 不接管 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-050-TC-16/` | PASS（隔离实验） |
| FM-050-TC-17 | FM-050-AC-01 | U03 | Regression · R | 从基线入口重新驱动：手动启动本地工作区。由 Bun Host 或 ServiceOwner 独占原数据根，应用与 Pi 共用 data/app.sqlite 的协调器。事务提交后才通知，关闭门面后不再受理。启动修正按原工作区依次核实模型发送、设备占位、记忆操作与原始停止请求。 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-050-TC-17/` | PASS（隔离实验） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-050-AC-01 | B · TC-01、R · TC-17 | 本地启动的可核验结果。事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | `U01/FM-050-TC-01/` | PASS（隔离实验） |
| FM-050-AC-02 | T · TC-02、L · TC-15 | 事务失败无残留，通知失败不撤销已提交结果 | `U01/FM-050-TC-02/` | PASS（隔离实验） |
| FM-050-AC-03 | T · TC-03、L · TC-16 | 本地不依赖 PG，服务断线后 Host 不接管 | `U02/FM-050-TC-03/` | PASS（隔离实验） |
| FM-050-AC-04 | T · TC-04 | 第二轮无重复修正，关闭后拒绝新写，原件与回执仍可查 | `U03/FM-050-TC-04/` | PASS（隔离实验） |
| FM-050-AC-05 | T · TC-05 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | `U03/FM-050-TC-05/` | PASS（隔离实验） |
| FM-050-AC-06 | L · TC-06 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 同一根只允许一个实际写者。原服务断线不可启动第二 Host。复查 personal_agents、invoice_work_attempt_stop_requests、invoice_work_model_bindings 与旧根会话。观测过期不删除原反馈。 | `U03/FM-050-TC-06/` | PASS（隔离实验） |
| FM-050-AC-07 | P · TC-07 | 在原业务约束内测量打开原库耗时、待处理扫描量、二次修正增量与活动写者数，对比同场景基线。 | `U03/FM-050-TC-07/` | PASS（隔离实验） |
| FM-050-AC-08 | T · TC-08 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | `U01/FM-050-TC-08/` | PASS（隔离实验） |
| FM-050-AC-09 | L · TC-09 | 正常关闭程序 · 正常结束写入，不将全部事项取消。检查原进度。 | `U03/FM-050-TC-09/` | PASS（隔离实验） |
| FM-050-AC-10 | L · TC-10 | 未装 Docker，未配置 PG，打开本地已有事项 · W07 可读 · PG 连接 0 | `U03/FM-050-TC-10/` | PASS（隔离实验） |
| FM-050-AC-11 | L · TC-11 | 同一数据根已有 ServiceOwner，再启动 Host 或故意断开服务 · 第二 Host 拒绝 · 写入者 1 | `U03/FM-050-TC-11/` | PASS（隔离实验） |
| FM-050-AC-12 | L · TC-12 | 本地，启动原数据根、错误根、空目录及第二写入者 · 仅原根可读 · 新建空库 0 | `U03/FM-050-TC-12/` | PASS（隔离实验） |
| FM-050-AC-13 | L · TC-13 | 本地，业务事务抛错、提交后通知失败、队列重入、关闭门面 · 前者回滚 · 后者保留提交 | `U03/FM-050-TC-13/` | PASS（隔离实验） |
| FM-050-AC-14 | L · TC-14 | 双模式，重复执行启动修正，混入另一工作区活跃记录 · 首遍 3 项 · 次遍 0 项 | `U03/FM-050-TC-14/` | PASS（隔离实验） |

**本版回归。** 本地离线不直连 OA，可信交接必须由本人选择。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：本地启动。核对 `openLocal`  的入口、失败状态及验证接缝。
- 外环触发：W2 或大功能收口。[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) 汇总，单列 `docs/verification/issue-FM-050/outer-loop/`。无 Docker 验证本地原库。再核实 PG 专库角色、原卷写者、Socket 和执行许可。旧 epoch 不能派发。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查三服务网络与凭据、存储权限、原生格式和未决动作。各凭证独立验证。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 本地启动结果不一致 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | 关停测试创建的写者，保留原库和未决凭据。仅在确认锁释放后恢复原宿主 | 回放原输入，确认事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 |
| 上下游不兼容 | openLocal 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

关停测试创建的写者，保留原库和未决凭据。仅在确认锁释放后恢复原宿主。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。W0 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G9 本地与部署。
- 停止：M0 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
