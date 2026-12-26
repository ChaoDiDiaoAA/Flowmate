# PLAN — 核验原生卷绑定与 Pi 任务恢复

> 任务 ID: FM-053 | 任务规格：[FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [GitHub #88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)（唯一 Issue） | 实施计划：[PLAN.md](./FM-053-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #132](https://github.com/ChaoDiDiaoAA/Flowmate/pull/132) · 1b4ad95<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L418) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W2 / Lane N · 原生运行时负责人 · G9 本地与部署 · 验证排位 10 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** OA 账本不写入 Pi 原生卷。缺卷不得创建替代根。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 50、51。同轮隔离验证为 52。

- 目标：FM-053-AC-01 · 原生卷的可核验结果。同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。
- 不做：不升级 Pi 依赖、直接重置原生内部 JSON 或离线恢复已丢失卷。
- 当前实现证据：[`apps/cloud-runtime-storage.ts`](../../../apps/cloud-runtime-storage.ts#L109) 的 `openCloudRuntimeStore`（L109）。同时检查[关联引用 apps/cloud-runtime-service.ts:22](../../../apps/cloud-runtime-service.ts#L22)。 打开原生执行器可能修改任务。错误的卷或版本不能作为新工作区继续。
- 已确定方案：Worker 校验原实例、工作区、runtime 绑定、独占写锁、format 2 与引用序列。只读检查绕开会写库的 scheduler.open。按全部分页识别六种状态及中止标志。原生 SQLite 始终位于 Linux 持久卷。
- 受理与结果：`inspectNative(binding:Key, format:Id, readOnly:Bool) → {valid:Bool, pendingEffects:Rev, next:Cursor~}`。v2.2.8 沿用设计，尚未实机验收。Worker 校验原实例、工作区、runtime 绑定、独占写锁、format 2 与引用序列。只读检查绕开会写库的 scheduler.open。按全部分页识别六种状态及中止标志。原生 SQLite 始终位于 Linux 持久卷。
- 边界：卷缺失、格式错误、孤儿任务、占位 ID 或锁冲突时拒绝初始化。跨重启计数达到上限时按原设置停驻。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：Pi Durable 依赖版本 1.4.0 与存储格式 2 分离。原生 scheduler.open 会修正 running 记录，绝不能拿它当作只读探测。检查 next_id 文本、原始绑定和全部页。未知或缺卷直接停在只读。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-053 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-053-AC-01 | [原文 L29](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L29) | 原生卷的可核验结果。同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | U01、U02、U03 | TC-01、TC-27 |
| FM-053-AC-02 | [原文 L29](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L29) | 缺卷或第二页孤儿引用拒绝初始化，无替代空库 | U01 | TC-02、TC-25 |
| FM-053-AC-03 | [原文 L31](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L31) | 关闭许可时不唤醒，已有结果不重新生成 | U02 | TC-03、TC-26 |
| FM-053-AC-04 | [原文 L62](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L62) | 只对符合条件的样本报告停驻，不重置原记录 | U03 | TC-04 |
| FM-053-AC-05 | [原文 L65](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L65) | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | U03 | TC-05 |
| FM-053-AC-06 | [原文 L64](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L64) | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 原生格式 2 与依赖 1.4.0 独立。只读核验不调用 scheduler.open。running 改 pending 只允许在执行器获准启动后发生，保留 checkpoint、重启计数及取消意图。遇缺页或非原生根禁止新建。 | U03 | TC-06、TC-19、TC-20、TC-21、TC-22、TC-23、TC-24 |
| FM-053-AC-07 | [原文 L62](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L62) | 在原业务约束内测量全页扫描耗时、原生写者计数与重启累计数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-053-AC-08 | [原文 L32](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L32) | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | U01、U03 | TC-08 |
| FM-053-AC-09 | [原文 L44](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L44) | Worker 异常退出 · 运行中回到可恢复，观察无进展次数。 | U03 | TC-09 |
| FM-053-AC-10 | [原文 L45](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L45) | 连续中断 5 次 · 查看停驻原因，经本人授权重试。 | U03 | TC-10 |
| FM-053-AC-11 | [原文 L46](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L46) | 原生数据卷缺失 · 禁用执行，接回原卷后再检查。 | U03 | TC-11 |
| FM-053-AC-12 | [原文 L47](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L47) | 保留原卷重建自托管容器，再用错误卷重复测试 · 原卷 1 项 · 错卷阻断 | U03 | TC-12 |
| FM-053-AC-13 | [原文 L48](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L48) | 切换 Work 所属位置或在错误实例挂载原生目录 · 身份不符 · 外发 0 | U03 | TC-13 |
| FM-053-AC-14 | [原文 L49](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L49) | 双模式，优雅退出和强杀分别发生在同一运行检查点 · 重启增量分别 0 和 1 | U03 | TC-14 |
| FM-053-AC-15 | [原文 L50](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L50) | 双模式，预置 waiting、sleeping、completing、terminal 和重启中止标志 · 依赖和到期点保留 · 终态重算 0 | U03 | TC-15 |
| FM-053-AC-16 | [原文 L51](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L51) | 双模式，连续中断至限制，分别重复相同检查点、提交不同状态 · 停止自动重启 · 原进展保留 | U03 | TC-16 |
| FM-053-AC-17 | [原文 L52](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L52) | 双模式，构造 101 条提交、101 个会话与 257 个同状态任务，第 2 页放缺绑定项 · 第 2 页发现 1 个缺失绑定 · 拒绝执行 | U03 | TC-17 |
| FM-053-AC-18 | [原文 L53](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md#L53) | 自托管，交换原生卷、去掉一张表、错版本、allocated 残留 ID、孤儿引用 · 拒绝初始化 · 覆盖 0 | U03 | TC-18 |

## 2. 任务依赖与交付顺序

[W2 · 双模式与存储](../../architecture/DEVELOP.md#L321)。50 与 51 分离主机资源。52 另需 11，53 需 50、51。54 需两库与 09，查状态不触发执行。 本项前置为 [FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)、[FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) · [FM-050 计划](./FM-050-PLAN.md) | 本地启动的可核验结果 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | `docs/verification/issue-FM-050/contracts/` |
| [FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) · [FM-051 计划](./FM-051-PLAN.md) | 容器接线的可核验结果 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | `docs/verification/issue-FM-051/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 只读验证卷身份 | [FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) | W2 | FM-050、FM-051 | F01、F03 | 01、02、07、08 | 1 |
| U02 · 按原生状态恢复 | [FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) | W2 | U01 | F02、F03 | 01、03、07 | 2 |
| U03 · 核对中断计数 | [FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) | W2 | U02 | F03 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 50、51"]:::gate
  U01["U01 只读验证卷身份"]:::a
  G --> U01
  U02["U02 按原生状态恢复"]:::a
  U01 --> U02
  U03["U03 核对中断计数"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验只读验证卷身份，缺 缺卷或第二页孤儿引用拒绝初始化，无替代空库 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：50、51 → 53 绑定、原生检查点与写者 → 54、59。独占原卷和恢复检查。只读检查不得调用会写入的执行器。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：只读验证卷身份 → 按原生状态恢复 → 核对中断计数。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/cloud-runtime-storage.ts`](../../../apps/cloud-runtime-storage.ts#L109) | `openCloudRuntimeStore` · U01 |
| F02 | 核对后修改 | [`packages/runtime-durable/src/runtime.ts`](../../../packages/runtime-durable/src/runtime.ts#L116) | `createDurableRuntime` · U02 |
| F03 | 拟新增文件 | `tests/runtime-durable/pa-restart.integration.test.ts` | `FM-053 行为用例` · U01、U02、U03 |

2 项已存在，1 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 只读验证卷身份

- Depends on: 核对 FM-050、FM-051 和本章准入，留存 B 的原始退出码。
- AC: FM-053-AC-01、FM-053-AC-02、FM-053-AC-07、FM-053-AC-08。
- Files: F01、F03 · `apps/cloud-runtime-storage.ts`、`tests/runtime-durable/pa-restart.integration.test.ts`。核对 `openCloudRuntimeStore` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察只读验证卷身份。打开原生执行器可能修改任务。错误的卷或版本不能作为新工作区继续。
- [x] Build：在打开会写库的执行器前检查绑定、格式 2、原始序列、目录权限和所有页。核对 `inspectNative` 的现有与拟议字段，先加失败断言。
- [x] Observable result：缺卷或第二页孤儿引用拒绝初始化，无替代空库。
- [x] Unit：FM-053-TC-02，按 T 使用 `tests/runtime-durable/pa-restart.integration.test.ts`。缺卷或第二页孤儿引用拒绝初始化，无替代空库。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-053-TC-25。从「只读验证卷身份」触发一次并观察「缺卷或第二页孤儿引用拒绝初始化，无替代空库」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测全页扫描耗时、原生写者计数与重启累计数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，卷缺失、格式错误、孤儿任务、占位 ID 或锁冲突时拒绝初始化。跨重启计数达到上限时按原设置停驻。 检查 U01/after。
- [x] Commit/PR：FM-053-U01「只读验证卷身份」关联 FM-053，高风险，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 按原生状态恢复

- Depends on: FM-053-U01 的 缺卷或第二页孤儿引用拒绝初始化，无替代空库。
- AC: FM-053-AC-01、FM-053-AC-03、FM-053-AC-07。
- Files: F02、F03 · `packages/runtime-durable/src/runtime.ts`、`tests/runtime-durable/pa-restart.integration.test.ts`。核对 `createDurableRuntime` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察按原生状态恢复。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：保留检查点、等待依赖与截止点，区分中止、无进展、收尾与终态。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：关闭许可时不唤醒，已有结果不重新生成。
- [x] Unit：FM-053-TC-03，按 T 使用 `tests/runtime-durable/pa-restart.integration.test.ts`。关闭许可时不唤醒，已有结果不重新生成。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-053-TC-26。从「按原生状态恢复」触发一次并观察「关闭许可时不唤醒，已有结果不重新生成」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测全页扫描耗时、原生写者计数与重启累计数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，原生格式 2 与依赖 1.4.0 独立。只读核验不调用 scheduler.open。running 改 pending 只允许在执行器获准启动后发生，保留 checkpoint、重启计数及取消意图。遇缺页或非原生根禁止新建。 检查 U02/after。
- [x] Commit/PR：FM-053-U02「按原生状态恢复」关联 FM-053，高风险，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 核对中断计数

- Depends on: FM-053-U02 的 关闭许可时不唤醒，已有结果不重新生成。
- AC: FM-053-AC-01、FM-053-AC-04、FM-053-AC-05、FM-053-AC-06、FM-053-AC-07、FM-053-AC-08、FM-053-AC-09、FM-053-AC-10、FM-053-AC-11、FM-053-AC-12、FM-053-AC-13、FM-053-AC-14、FM-053-AC-15、FM-053-AC-16、FM-053-AC-17、FM-053-AC-18。
- Files: F03 · `tests/runtime-durable/pa-restart.integration.test.ts`。以 `inspectNative` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察核对中断计数。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分别注入正常退出、强制中断和已请求中止，观察第 5 次无进展。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：只对符合条件的样本报告停驻，不重置原记录。
- [x] Unit：FM-053-TC-04，按 T 使用 `tests/runtime-durable/pa-restart.integration.test.ts`。只对符合条件的样本报告停驻，不重置原记录。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-053-TC-06。准备 101 条提交、101 个会话和 257 个任务，第二页放一条错误绑定。只读扫描须拦截。用原卷核对 pending、running、waiting、sleeping、completing、terminal 的恢复结果。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测全页扫描耗时、原生写者计数与重启累计数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 检查 U03/after。
- [x] Commit/PR：FM-053-U03「核对中断计数」关联 FM-053，高风险，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-storage.integration.test.ts`。核对 [`tests/runtime-durable/cloud-storage.integration.test.ts`](../../../tests/runtime-durable/cloud-storage.integration.test.ts#L23) 的 `cloud sessions keep independent real Durable databases and reopen only their original binding`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/runtime-durable/pa-restart.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/pa-restart.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 准备 101 条提交、101 个会话和 257 个任务，第二页放一条错误绑定。只读扫描须拦截。用原卷核对 pending、running、waiting、sleeping、completing、terminal 的恢复结果。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动和重连各用 3 个隔离副本，记录每次耗时、最差值和原始计数。物理中断仅在专项获批后进行。 用单调计时器、进程资源采样和只读业务计数。 观察全页扫描耗时、原生写者计数与重启累计数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-storage.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。
未来操作顺序为核查只读备份与恢复演练 → 校验 PG 角色、主机身份与原卷 → 本机受信控制器启动 control → 只读检查 → 本人授权 → Worker 受限接入 → 仅选择合格事项。Bridge 候选监听 127.0.0.1:2222，Worker 无外网与 PG 凭据。核验只读密钥及 Socket 权限。停用使用 pa.stop 并查原停用号，未确认停止保留占位。实际启停及真实断电须另获授权。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：原卷副本、错误绑定卷、101 个提交、101 个会话和 257 个任务。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-053/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。按本项验证记录区分隔离实测和生产切换。
- 证据根（拟）：`docs/verification/issue-FM-053/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-053-TC-01 | FM-053-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「cloud sessions keep independent real Durable databases and reopen only their original binding」与当前入口，记录输入与原始结果 | 现象可归到 openCloudRuntimeStore 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-053-TC-01/` | PASS（隔离实测） |
| FM-053-TC-02 | FM-053-AC-02 | U01 | Unit · T | 在打开会写库的执行器前检查绑定、格式 2、原始序列、目录权限和所有页 | 缺卷或第二页孤儿引用拒绝初始化，无替代空库 | 核对只读验证卷身份前后的输入、输出和对象数量 | `U01/FM-053-TC-02/` | PASS（隔离实测） |
| FM-053-TC-03 | FM-053-AC-03 | U02 | Integration · T | 保留检查点、等待依赖与截止点，区分中止、无进展、收尾与终态 | 关闭许可时不唤醒，已有结果不重新生成 | 核对按原生状态恢复前后的输入、输出和对象数量 | `U02/FM-053-TC-03/` | PASS（隔离实测） |
| FM-053-TC-04 | FM-053-AC-04 | U03 | Integration · T | 分别注入正常退出、强制中断和已请求中止，观察第 5 次无进展 | 只对符合条件的样本报告停驻，不重置原记录 | 核对核对中断计数前后的输入、输出和对象数量 | `U03/FM-053-TC-04/` | PASS（隔离实测） |
| FM-053-TC-05 | FM-053-AC-05 | U03 | Regression · T | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | 卷缺失、格式错误、孤儿任务、占位 ID 或锁冲突时拒绝初始化。跨重启计数达到上限时按原设置停驻。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-053-TC-05/` | PASS（隔离实测） |
| FM-053-TC-06 | FM-053-AC-06 | U03 | Live · L | 准备 101 条提交、101 个会话和 257 个任务，第二页放一条错误绑定。只读扫描须拦截。用原卷核对 pending、running、waiting、sleeping、completing、terminal 的恢复结果。 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | `U03/FM-053-TC-06/` | PASS（隔离实测） |
| FM-053-TC-07 | FM-053-AC-07 | U03 | Performance · P | 全页扫描耗时、原生写者计数与重启累计数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-053-TC-07/` | PASS（隔离实测） |
| FM-053-TC-08 | FM-053-AC-08 | U01 | Contract · T | 核对 inspectNative(binding:Key, format:Id, readOnly:Bool) → {valid:Bool, pendingEffects:Rev, next:Cursor~} 的输入类型与响应分支。同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | 原生格式 2 与依赖 1.4.0 独立。只读核验不调用 scheduler.open。running 改 pending 只允许在执行器获准启动后发生，保留 checkpoint、重启计数及取消意图。遇缺页或非原生根禁止新建。 | 错误不能绕过 原生运行时负责人 的写入边界 | `U01/FM-053-TC-08/` | PASS（隔离实测） |
| FM-053-TC-09 | FM-053-AC-09 | U03 | Recovery · L | F02 Worker 异常退出。从独立初始状态触发 | 运行中回到可恢复，观察无进展次数。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-09/` | PASS（隔离实测） |
| FM-053-TC-10 | FM-053-AC-10 | U03 | Recovery · L | F08 连续中断 5 次。从独立初始状态触发 | 查看停驻原因，经本人授权重试。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-10/` | PASS（隔离实测） |
| FM-053-TC-11 | FM-053-AC-11 | U03 | Recovery · L | F10 原生数据卷缺失。从独立初始状态触发 | 禁用执行，接回原卷后再检查。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-11/` | PASS（隔离实测） |
| FM-053-TC-12 | FM-053-AC-12 | U03 | Live · L | W09 保留原卷重建自托管容器，再用错误卷重复测试。卷 WIN-2 → 错挂 WIN-9 | 原卷 1 项 · 错卷阻断 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-12/` | PASS（隔离实测） |
| FM-053-TC-13 | FM-053-AC-13 | U03 | Live · L | M07 切换 Work 所属位置或在错误实例挂载原生目录。WIN-MAIN 误挂其他实例卷 | 身份不符 · 外发 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-13/` | PASS（隔离实测） |
| FM-053-TC-14 | FM-053-AC-14 | U03 | Live · L | D06 双模式，优雅退出和强杀分别发生在同一运行检查点。优雅退出和强制结束 | 重启增量分别 0 和 1 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-14/` | PASS（隔离实测） |
| FM-053-TC-15 | FM-053-AC-15 | U03 | Live · L | D07 双模式，预置 waiting、sleeping、completing、terminal 和重启中止标志。4 种等待与终态样本 | 依赖和到期点保留 · 终态重算 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-15/` | PASS（隔离实测） |
| FM-053-TC-16 | FM-053-AC-16 | U03 | Live · L | D08 双模式，连续中断至限制，分别重复相同检查点、提交不同状态。连续中断计数 4 → 5 | 停止自动重启 · 原进展保留 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-16/` | PASS（隔离实测） |
| FM-053-TC-17 | FM-053-AC-17 | U03 | Live · L | D09 双模式，构造 101 条提交、101 个会话与 257 个同状态任务，第 2 页放缺绑定项。101 提交 / 101 会话 / 257 任务 | 第 2 页发现 1 个缺失绑定 · 拒绝执行 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-17/` | PASS（隔离实测） |
| FM-053-TC-18 | FM-053-AC-18 | U03 | Live · L | D12 自托管，交换原生卷、去掉一张表、错版本、allocated 残留 ID、孤儿引用。格式 2 绑定误挂旧卷 | 拒绝初始化 · 覆盖 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-053-TC-18/` | PASS（隔离实测） |
| FM-053-TC-19 | FM-053-AC-06 | U03 | Recovery · L | 插入独立的 pending 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 登记原任务，不新建业务请求 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-053-TC-19/` | PASS（隔离实测） |
| FM-053-TC-20 | FM-053-AC-06 | U03 | Recovery · L | 插入独立的 running 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留原检查点，获准打开后回 pending 并核对中断计数 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-053-TC-20/` | PASS（隔离实测） |
| FM-053-TC-21 | FM-053-AC-06 | U03 | Recovery · L | 插入独立的 waiting 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留依赖与子执行真实结果，不重复委派 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-053-TC-21/` | PASS（隔离实测） |
| FM-053-TC-22 | FM-053-AC-06 | U03 | Recovery · L | 插入独立的 sleeping 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留截止时间，OFF 到期仍零唤醒 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-053-TC-22/` | PASS（隔离实测） |
| FM-053-TC-23 | FM-053-AC-06 | U03 | Recovery · L | 插入独立的 completing 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留原结果，只检查收尾与取消传播 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-053-TC-23/` | PASS（隔离实测） |
| FM-053-TC-24 | FM-053-AC-06 | U03 | Recovery · L | 插入独立的 terminal 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 复核 outcome 与回执，终态不自动算业务成功 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-053-TC-24/` | PASS（隔离实测） |
| FM-053-TC-25 | FM-053-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「只读验证卷身份」的输入，保留原调用与目标身份 | 缺卷或第二页孤儿引用拒绝初始化，无替代空库 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-053-TC-25/` | PASS（隔离实测） |
| FM-053-TC-26 | FM-053-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「按原生状态恢复」的输入，保留原调用与目标身份 | 关闭许可时不唤醒，已有结果不重新生成 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-053-TC-26/` | PASS（隔离实测） |
| FM-053-TC-27 | FM-053-AC-01 | U03 | Regression · R | 从基线入口重新驱动：Worker 校验原实例、工作区、runtime 绑定、独占写锁、format 2 与引用序列。只读检查绕开会写库的 scheduler.open。按全部分页识别六种状态及中止标志。原生 SQLite 始终位于 Linux 持久卷。 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-053-TC-27/` | PASS（隔离实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-053-AC-01 | B · TC-01、R · TC-27 | 原生卷的可核验结果。同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | `U01/FM-053-TC-01/` | PASS（隔离实测） |
| FM-053-AC-02 | T · TC-02、L · TC-25 | 缺卷或第二页孤儿引用拒绝初始化，无替代空库 | `U01/FM-053-TC-02/` | PASS（隔离实测） |
| FM-053-AC-03 | T · TC-03、L · TC-26 | 关闭许可时不唤醒，已有结果不重新生成 | `U02/FM-053-TC-03/` | PASS（隔离实测） |
| FM-053-AC-04 | T · TC-04 | 只对符合条件的样本报告停驻，不重置原记录 | `U03/FM-053-TC-04/` | PASS（隔离实测） |
| FM-053-AC-05 | T · TC-05 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | `U03/FM-053-TC-05/` | PASS（隔离实测） |
| FM-053-AC-06 | L · TC-06、L · TC-19、L · TC-20、L · TC-21、L · TC-22、L · TC-23、L · TC-24 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 原生格式 2 与依赖 1.4.0 独立。只读核验不调用 scheduler.open。running 改 pending 只允许在执行器获准启动后发生，保留 checkpoint、重启计数及取消意图。遇缺页或非原生根禁止新建。 | `U03/FM-053-TC-06/` | PASS（隔离实测） |
| FM-053-AC-07 | P · TC-07 | 在原业务约束内测量全页扫描耗时、原生写者计数与重启累计数，对比同场景基线。 | `U03/FM-053-TC-07/` | PASS（隔离实测） |
| FM-053-AC-08 | T · TC-08 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | `U01/FM-053-TC-08/` | PASS（隔离实测） |
| FM-053-AC-09 | L · TC-09 | Worker 异常退出 · 运行中回到可恢复，观察无进展次数。 | `U03/FM-053-TC-09/` | PASS（隔离实测） |
| FM-053-AC-10 | L · TC-10 | 连续中断 5 次 · 查看停驻原因，经本人授权重试。 | `U03/FM-053-TC-10/` | PASS（隔离实测） |
| FM-053-AC-11 | L · TC-11 | 原生数据卷缺失 · 禁用执行，接回原卷后再检查。 | `U03/FM-053-TC-11/` | PASS（隔离实测） |
| FM-053-AC-12 | L · TC-12 | 保留原卷重建自托管容器，再用错误卷重复测试 · 原卷 1 项 · 错卷阻断 | `U03/FM-053-TC-12/` | PASS（隔离实测） |
| FM-053-AC-13 | L · TC-13 | 切换 Work 所属位置或在错误实例挂载原生目录 · 身份不符 · 外发 0 | `U03/FM-053-TC-13/` | PASS（隔离实测） |
| FM-053-AC-14 | L · TC-14 | 双模式，优雅退出和强杀分别发生在同一运行检查点 · 重启增量分别 0 和 1 | `U03/FM-053-TC-14/` | PASS（隔离实测） |
| FM-053-AC-15 | L · TC-15 | 双模式，预置 waiting、sleeping、completing、terminal 和重启中止标志 · 依赖和到期点保留 · 终态重算 0 | `U03/FM-053-TC-15/` | PASS（隔离实测） |
| FM-053-AC-16 | L · TC-16 | 双模式，连续中断至限制，分别重复相同检查点、提交不同状态 · 停止自动重启 · 原进展保留 | `U03/FM-053-TC-16/` | PASS（隔离实测） |
| FM-053-AC-17 | L · TC-17 | 双模式，构造 101 条提交、101 个会话与 257 个同状态任务，第 2 页放缺绑定项 · 第 2 页发现 1 个缺失绑定 · 拒绝执行 | `U03/FM-053-TC-17/` | PASS（隔离实测） |
| FM-053-AC-18 | L · TC-18 | 自托管，交换原生卷、去掉一张表、错版本、allocated 残留 ID、孤儿引用 · 拒绝初始化 · 覆盖 0 | `U03/FM-053-TC-18/` | PASS（隔离实测） |

**本版回归。** OA 账本不写入 Pi 原生卷。缺卷不得创建替代根。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：原生卷。核对 `inspectNative`  的入口、失败状态及验证接缝。
- 外环触发：W2 或大功能收口。[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) 汇总，单列 `docs/verification/issue-FM-053/outer-loop/`。无 Docker 验证本地原库。再核实 PG 专库角色、原卷写者、Socket 和执行许可。旧 epoch 不能派发。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查三服务网络与凭据、存储权限、原生格式和未决动作。各凭证独立验证。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)、[FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 原生卷结果不一致 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | 禁用执行器并保留错误卷、原写锁和只读诊断。复核身份及格式后仅授权原写者接回 | 回放原输入，确认同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 |
| 上下游不兼容 | inspectNative 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

禁用执行器并保留错误卷、原写锁和只读诊断。复核身份及格式后仅授权原写者接回。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-050、051 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G9 本地与部署。
- 停止：M0 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
