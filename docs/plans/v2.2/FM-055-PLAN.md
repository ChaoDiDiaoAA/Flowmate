# PLAN — 按代次领取派发并对账原生提交

> 任务 ID: FM-055 | 任务规格：[FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [GitHub #90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)（唯一 Issue） | 实施计划：[PLAN.md](./FM-055-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #156](https://github.com/ChaoDiDiaoAA/Flowmate/pull/156) · 7f535ae<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L437) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane Q · 派发事务负责人 · G10 执行许可 · 验证排位 22 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** Agent 任务派发与 OA 外发分开领取，旧任务重放不发起审批。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 19、20、54。同轮隔离验证为 58。

- 目标：FM-055-AC-01 · 派发对账的可核验结果。两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。
- 不做：不以业务队列代替原生输入队列或宣称跨库单事务。
- 当前实现证据：[`apps/cloud-runtime-router.ts`](../../../apps/cloud-runtime-router.ts#L41) 的 `createCloudRuntimeRouter`（L41）。同时检查[关联引用 apps/cloud-runtime-service.ts:75](../../../apps/cloud-runtime-service.ts#L75)。 业务库确认和原生接收之间存在中断窗口，需要按原阶段查证。
- 已确定方案：PG 短事务锁定工作区控制行再领取合格票。提交后由 Runtime 按原 phaseRequestId 查 Pi，关联 nativeSubmissionId。外发前重验许可、原尝试、未决效果与预算。
- 受理与结果：`claim(scope:Key, epoch:Rev, dispatchId:Id, claimVersion:Rev) → {owner:Key, applied:Bool, submissionId:Key~}`。v2.2.8 沿用设计，尚未实机验收。PG 短事务锁定工作区控制行再领取合格票。提交后由 Runtime 按原 phaseRequestId 查 Pi，关联 nativeSubmissionId。外发前重验许可、原尝试、未决效果与预算。
- 边界：租约失效或条件更新零行停止推进。查不到原结果不能推断未发送，迟到证据只能对账。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：本轮 SQLite 内存原型依次提交旧代次、异主、原归属与同版重放，影响行数为 0、0、1、0。只验证顺序条件更新，PG 并发与事务隔离仍需在专库实测。业务短事务先锁工作区控制行，核对 dispatchId、owner、epoch、claimVersion、状态及有效期。RPC 在事务外执行。丢失回包时可查到原 Submission 则只补关联。不能证明未发出时不盲目再投。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-055 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-055-AC-01 | [原文 L29](../../issue/FM-055-按代次领取派发并对账原生提交.md#L29) | 派发对账的可核验结果。两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | U01、U02、U03 | TC-01、TC-17 |
| FM-055-AC-02 | [原文 L29](../../issue/FM-055-按代次领取派发并对账原生提交.md#L29) | 同一版本只领取一次，过期写影响零行 | U01 | TC-02、TC-15 |
| FM-055-AC-03 | [原文 L31](../../issue/FM-055-按代次领取派发并对账原生提交.md#L31) | 已存在提交 81 时仅补 P17 关联，未知效果保持待核验 | U02 | TC-03、TC-16 |
| FM-055-AC-04 | [原文 L58](../../issue/FM-055-按代次领取派发并对账原生提交.md#L58) | 只有尚未发送且可证明的操作能交接，旧通知不能复活执行 | U03 | TC-04 |
| FM-055-AC-05 | [原文 L61](../../issue/FM-055-按代次领取派发并对账原生提交.md#L61) | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | U03 | TC-05 |
| FM-055-AC-06 | [原文 L60](../../issue/FM-055-按代次领取派发并对账原生提交.md#L60) | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 以实例、工作区、dispatchId、owner、claimVersion、epoch、state 与有效期为领取条件，统一锁顺序，失效更新零行。PG 未确认先查旧提交，禁止改号。登录身份和客户端展示进度不得替代原执行证据。 | U03 | TC-06 |
| FM-055-AC-07 | [原文 L58](../../issue/FM-055-按代次领取派发并对账原生提交.md#L58) | 在原业务约束内测量领取锁等待、阶段关联延迟及重复原生提交数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-055-AC-08 | [原文 L32](../../issue/FM-055-按代次领取派发并对账原生提交.md#L32) | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | U01、U03 | TC-08 |
| FM-055-AC-09 | [原文 L44](../../issue/FM-055-按代次领取派发并对账原生提交.md#L44) | 候选已保存，工具回执丢失 · 查询 C 回执，已有候选仅补反馈。 | U03 | TC-09 |
| FM-055-AC-10 | [原文 L45](../../issue/FM-055-按代次领取派发并对账原生提交.md#L45) | 原生已受理，阶段关联中断 · 查原回执，补齐阶段关联，不重复提交。 | U03 | TC-10 |
| FM-055-AC-11 | [原文 L46](../../issue/FM-055-按代次领取派发并对账原生提交.md#L46) | 已到期的唤醒 · 查看原唤醒条件，在授权范围内选择继续。 | U03 | TC-11 |
| FM-055-AC-12 | [原文 L47](../../issue/FM-055-按代次领取派发并对账原生提交.md#L47) | 模型已收请求、回包未到时模拟中断 · uncertain · 重发 0 | U03 | TC-12 |
| FM-055-AC-13 | [原文 L48](../../issue/FM-055-按代次领取派发并对账原生提交.md#L48) | 双模式，冻结后中断、Pi 收到后中断、关联提交后中断 · 仅补关联 · 原生新增 0 | U03 | TC-13 |
| FM-055-AC-14 | [原文 L49](../../issue/FM-055-按代次领取派发并对账原生提交.md#L49) | 自托管，旧定时器、历史请求、过期租约、重复补投、两个 Worker 并发到达 · 派发 0 · 设备 0 | U03 | TC-14 |

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)、[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [FM-019 计划](./FM-019-PLAN.md) | 带创建回执的固定票组 | 重复创建只返回原 Work，历史材料集合不扩大。 | `docs/verification/issue-FM-019/contracts/` |
| [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) · [FM-020 计划](./FM-020-PLAN.md) | 逐票进度和真实阻塞原因 | 一个待办、一张独立候选，失败条目不阻塞另一票。 | `docs/verification/issue-FM-020/contracts/` |
| [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · [FM-054 计划](./FM-054-PLAN.md) | 本机六个控制操作与当次许可 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | `docs/verification/issue-FM-054/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 竞争领取 | [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | W4 | FM-019、FM-020、FM-054 | F01、F04 | 01、02、07、08 | 1 |
| U02 · 区分已接收与未投递 | [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | W4 | U01 | F02、F03、F04 | 01、03、07 | 2 |
| U03 · 验证三个中断点 | [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | W4 | U02 | F04 | 01、04、05、06、07、08、09、10、11、12、13、14 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 19、20、54"]:::gate
  U01["U01 竞争领取"]:::a
  G --> U01
  U02["U02 区分已接收与未投递"]:::a
  U01 --> U02
  U03["U03 验证三个中断点"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验竞争领取，缺 同一版本只领取一次，过期写影响零行 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：19、20、54 → 55 业务派发 → 57 输入队列 → 24 结果。不同原生库及工作区。队列控制不得修改结果投递。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：竞争领取 → 区分已接收与未投递 → 验证三个中断点。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增目录 | `packages/core/src/self-hosted/dispatch/` | `claim` · U01 |
| F02 | 核对后修改 | [`apps/cloud-runtime-service.ts`](../../../apps/cloud-runtime-service.ts#L17) | `createCloudRuntimeService` · U02 |
| F03 | 核对后修改 | [`apps/cloud-runtime-router.ts`](../../../apps/cloud-runtime-router.ts#L41) | `createCloudRuntimeRouter` · U02 |
| F04 | 拟新增文件 | `tests/runtime-durable/pa-dispatch.integration.test.ts` | `FM-055 行为用例` · U01、U02、U03 |

2 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 竞争领取

- Depends on: 核对 FM-019、FM-020、FM-054 和本章准入，留存 B 的原始退出码。
- AC: FM-055-AC-01、FM-055-AC-02、FM-055-AC-07、FM-055-AC-08。
- Files: F01、F04 · `packages/core/src/self-hosted/dispatch/`、`tests/runtime-durable/pa-dispatch.integration.test.ts`。以 `claim` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察竞争领取。业务库确认和原生接收之间存在中断窗口，需要按原阶段查证。
- [x] Build：固定工作区控制行的加锁顺序，按 owner、claimVersion、epoch 和有效期做条件更新。核对 `claim` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同一版本只领取一次，过期写影响零行。
- [x] Unit：FM-055-TC-02，按 T 使用 `tests/runtime-durable/pa-dispatch.integration.test.ts`。同一版本只领取一次，过期写影响零行。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-055-TC-15。从「竞争领取」触发一次并观察「同一版本只领取一次，过期写影响零行」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测领取锁等待、阶段关联延迟及重复原生提交数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，租约失效或条件更新零行停止推进。查不到原结果不能推断未发送，迟到证据只能对账。 检查 U01/after。
- [x] Commit/PR：FM-055-U01「竞争领取」关联 FM-055，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 区分已接收与未投递

- Depends on: FM-055-U01 的 同一版本只领取一次，过期写影响零行。
- AC: FM-055-AC-01、FM-055-AC-03、FM-055-AC-07。
- Files: F02、F03、F04 · `apps/cloud-runtime-service.ts`、`apps/cloud-runtime-router.ts`、`tests/runtime-durable/pa-dispatch.integration.test.ts`。核对 `createCloudRuntimeService`、`createCloudRuntimeRouter` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察区分已接收与未投递。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：事务外按 phaseRequestId 查原提交，在真正外发前复核许可、预算及选择。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：已存在提交 81 时仅补 P17 关联，未知效果保持待核验。
- [x] Unit：FM-055-TC-03，按 T 使用 `tests/runtime-durable/pa-dispatch.integration.test.ts`。已存在提交 81 时仅补 P17 关联，未知效果保持待核验。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-055-TC-16。从「区分已接收与未投递」触发一次并观察「已存在提交 81 时仅补 P17 关联，未知效果保持待核验」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测领取锁等待、阶段关联延迟及重复原生提交数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，以实例、工作区、dispatchId、owner、claimVersion、epoch、state 与有效期为领取条件，统一锁顺序，失效更新零行。PG 未确认先查旧提交，禁止改号。登录身份和客户端展示进度不得替代原执行证据。 检查 U02/after。
- [x] Commit/PR：FM-055-U02「区分已接收与未投递」关联 FM-055，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 验证三个中断点

- Depends on: FM-055-U02 的 已存在提交 81 时仅补 P17 关联，未知效果保持待核验。
- AC: FM-055-AC-01、FM-055-AC-04、FM-055-AC-05、FM-055-AC-06、FM-055-AC-07、FM-055-AC-08、FM-055-AC-09、FM-055-AC-10、FM-055-AC-11、FM-055-AC-12、FM-055-AC-13、FM-055-AC-14。
- Files: F04 · `tests/runtime-durable/pa-dispatch.integration.test.ts`。以 `claim` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察验证三个中断点。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：在派发提交、原生接收、关联保存后分别断连，再注入旧计时器。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：只有尚未发送且可证明的操作能交接，旧通知不能复活执行。
- [x] Unit：FM-055-TC-04，按 T 使用 `tests/runtime-durable/pa-dispatch.integration.test.ts`。只有尚未发送且可证明的操作能交接，旧通知不能复活执行。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-055-TC-06。在派发提交后、Pi 接收后、阶段关联后三处中断。重启只选 W41，若 Pi 已有 S81 则只补 P17 关联，新增原生提交为零。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测领取锁等待、阶段关联延迟及重复原生提交数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 检查 U03/after。
- [x] Commit/PR：FM-055-U03「验证三个中断点」关联 FM-055，高风险，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-router.integration.test.ts`。核对 [`tests/runtime-durable/cloud-router.integration.test.ts`](../../../tests/runtime-durable/cloud-router.integration.test.ts#L17) 的 `the cloud router authorizes before opening a Session and keeps one native owner per binding`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/runtime-durable/pa-dispatch.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/pa-dispatch.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 在派发提交后、Pi 接收后、阶段关联后三处中断。重启只选 W41，若 Pi 已有 S81 则只补 P17 关联，新增原生提交为零。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察领取锁等待、阶段关联延迟及重复原生提交数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-router.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。
未来操作顺序为核查只读备份与恢复演练 → 校验 PG 角色、主机身份与原卷 → 本机受信控制器启动 control → 只读检查 → 本人授权 → Worker 受限接入 → 仅选择合格事项。Bridge 候选监听 127.0.0.1:2222，Worker 无外网与 PG 凭据。核验只读密钥及 Socket 权限。停用使用 pa.stop 并查原停用号，未确认停止保留占位。实际启停及真实断电须另获授权。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一派发的两个领取者、旧代次、P17 及已受理的原生提交 81。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-055/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。Docker 引擎与 PG 尚无本版实机通过证据。
- 证据根（拟）：`docs/verification/issue-FM-055/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-055-TC-01 | FM-055-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「the cloud router authorizes before opening a Session and keeps one native owner per binding」与当前入口，记录输入与原始结果 | 现象可归到 createCloudRuntimeRouter 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-055-TC-01/` | 隔离验证，见记录 |
| FM-055-TC-02 | FM-055-AC-02 | U01 | Unit · T | 固定工作区控制行的加锁顺序，按 owner、claimVersion、epoch 和有效期做条件更新 | 同一版本只领取一次，过期写影响零行 | 核对竞争领取前后的输入、输出和对象数量 | `U01/FM-055-TC-02/` | 隔离验证，见记录 |
| FM-055-TC-03 | FM-055-AC-03 | U02 | Integration · T | 事务外按 phaseRequestId 查原提交，在真正外发前复核许可、预算及选择 | 已存在提交 81 时仅补 P17 关联，未知效果保持待核验 | 核对区分已接收与未投递前后的输入、输出和对象数量 | `U02/FM-055-TC-03/` | 隔离验证，见记录 |
| FM-055-TC-04 | FM-055-AC-04 | U03 | Integration · T | 在派发提交、原生接收、关联保存后分别断连，再注入旧计时器 | 只有尚未发送且可证明的操作能交接，旧通知不能复活执行 | 核对验证三个中断点前后的输入、输出和对象数量 | `U03/FM-055-TC-04/` | 隔离验证，见记录 |
| FM-055-TC-05 | FM-055-AC-05 | U03 | Regression · T | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | 租约失效或条件更新零行停止推进。查不到原结果不能推断未发送，迟到证据只能对账。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-055-TC-05/` | 隔离验证，见记录 |
| FM-055-TC-06 | FM-055-AC-06 | U03 | Live · L | 在派发提交后、Pi 接收后、阶段关联后三处中断。重启只选 W41，若 Pi 已有 S81 则只补 P17 关联，新增原生提交为零。 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | `U03/FM-055-TC-06/` | 隔离验证，见记录 |
| FM-055-TC-07 | FM-055-AC-07 | U03 | Performance · P | 领取锁等待、阶段关联延迟及重复原生提交数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-055-TC-07/` | 隔离验证，见记录 |
| FM-055-TC-08 | FM-055-AC-08 | U01 | Contract · T | 核对 claim(scope:Key, epoch:Rev, dispatchId:Id, claimVersion:Rev) → {owner:Key, applied:Bool, submissionId:Key~} 的输入类型与响应分支。两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | 以实例、工作区、dispatchId、owner、claimVersion、epoch、state 与有效期为领取条件，统一锁顺序，失效更新零行。PG 未确认先查旧提交，禁止改号。登录身份和客户端展示进度不得替代原执行证据。 | 错误不能绕过 派发事务负责人 的写入边界 | `U01/FM-055-TC-08/` | 隔离验证，见记录 |
| FM-055-TC-09 | FM-055-AC-09 | U03 | Recovery · L | F05 候选已保存，工具回执丢失。从独立初始状态触发 | 查询 C 回执，已有候选仅补反馈。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-055-TC-09/` | 隔离验证，见记录 |
| FM-055-TC-10 | FM-055-AC-10 | U03 | Recovery · L | F13 原生已受理，阶段关联中断。从独立初始状态触发 | 查原回执，补齐阶段关联，不重复提交。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-055-TC-10/` | 隔离验证，见记录 |
| FM-055-TC-11 | FM-055-AC-11 | U03 | Recovery · L | F15 已到期的唤醒。从独立初始状态触发 | 查看原唤醒条件，在授权范围内选择继续。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-055-TC-11/` | 隔离验证，见记录 |
| FM-055-TC-12 | FM-055-AC-12 | U03 | Live · L | W07 模型已收请求、回包未到时模拟中断。M17 已发 · 传输未知 | uncertain · 重发 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-055-TC-12/` | 隔离验证，见记录 |
| FM-055-TC-13 | FM-055-AC-13 | U03 | Live · L | D05 双模式，冻结后中断、Pi 收到后中断、关联提交后中断。S81 已存在 · P17 未关联 | 仅补关联 · 原生新增 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-055-TC-13/` | 隔离验证，见记录 |
| FM-055-TC-14 | FM-055-AC-14 | U03 | Live · L | D13 自托管，旧定时器、历史请求、过期租约、重复补投、两个 Worker 并发到达。旧计时器和两个 Worker · OFF | 派发 0 · 设备 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-055-TC-14/` | 隔离验证，见记录 |
| FM-055-TC-15 | FM-055-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「竞争领取」的输入，保留原调用与目标身份 | 同一版本只领取一次，过期写影响零行 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-055-TC-15/` | 隔离验证，见记录 |
| FM-055-TC-16 | FM-055-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「区分已接收与未投递」的输入，保留原调用与目标身份 | 已存在提交 81 时仅补 P17 关联，未知效果保持待核验 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-055-TC-16/` | 隔离验证，见记录 |
| FM-055-TC-17 | FM-055-AC-01 | U03 | Regression · R | 从基线入口重新驱动：PG 短事务锁定工作区控制行再领取合格票。提交后由 Runtime 按原 phaseRequestId 查 Pi，关联 nativeSubmissionId。外发前重验许可、原尝试、未决效果与预算。 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-055-TC-17/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-055-AC-01 | B · TC-01、R · TC-17 | 派发对账的可核验结果。两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | `U01/FM-055-TC-01/` | 隔离验证，见记录 |
| FM-055-AC-02 | T · TC-02、L · TC-15 | 同一版本只领取一次，过期写影响零行 | `U01/FM-055-TC-02/` | 隔离验证，见记录 |
| FM-055-AC-03 | T · TC-03、L · TC-16 | 已存在提交 81 时仅补 P17 关联，未知效果保持待核验 | `U02/FM-055-TC-03/` | 隔离验证，见记录 |
| FM-055-AC-04 | T · TC-04 | 只有尚未发送且可证明的操作能交接，旧通知不能复活执行 | `U03/FM-055-TC-04/` | 隔离验证，见记录 |
| FM-055-AC-05 | T · TC-05 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | `U03/FM-055-TC-05/` | 隔离验证，见记录 |
| FM-055-AC-06 | L · TC-06 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 以实例、工作区、dispatchId、owner、claimVersion、epoch、state 与有效期为领取条件，统一锁顺序，失效更新零行。PG 未确认先查旧提交，禁止改号。登录身份和客户端展示进度不得替代原执行证据。 | `U03/FM-055-TC-06/` | 隔离验证，见记录 |
| FM-055-AC-07 | P · TC-07 | 在原业务约束内测量领取锁等待、阶段关联延迟及重复原生提交数，对比同场景基线。 | `U03/FM-055-TC-07/` | 隔离验证，见记录 |
| FM-055-AC-08 | T · TC-08 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | `U01/FM-055-TC-08/` | 隔离验证，见记录 |
| FM-055-AC-09 | L · TC-09 | 候选已保存，工具回执丢失 · 查询 C 回执，已有候选仅补反馈。 | `U03/FM-055-TC-09/` | 隔离验证，见记录 |
| FM-055-AC-10 | L · TC-10 | 原生已受理，阶段关联中断 · 查原回执，补齐阶段关联，不重复提交。 | `U03/FM-055-TC-10/` | 隔离验证，见记录 |
| FM-055-AC-11 | L · TC-11 | 已到期的唤醒 · 查看原唤醒条件，在授权范围内选择继续。 | `U03/FM-055-TC-11/` | 隔离验证，见记录 |
| FM-055-AC-12 | L · TC-12 | 模型已收请求、回包未到时模拟中断 · uncertain · 重发 0 | `U03/FM-055-TC-12/` | 隔离验证，见记录 |
| FM-055-AC-13 | L · TC-13 | 双模式，冻结后中断、Pi 收到后中断、关联提交后中断 · 仅补关联 · 原生新增 0 | `U03/FM-055-TC-13/` | 隔离验证，见记录 |
| FM-055-AC-14 | L · TC-14 | 自托管，旧定时器、历史请求、过期租约、重复补投、两个 Worker 并发到达 · 派发 0 · 设备 0 | `U03/FM-055-TC-14/` | 隔离验证，见记录 |

**本版回归。** Agent 任务派发与 OA 外发分开领取，旧任务重放不发起审批。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：派发对账。核对 `claim`  的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-055/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)、[FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)、[FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 派发对账结果不一致 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | 停止新领取，保留租约和原生凭证。按旧请求核对后只补关联，不换键重投 | 回放原输入，确认两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 |
| 上下游不兼容 | claim 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

停止新领取，保留租约和原生凭证。按旧请求核对后只补关联，不换键重投。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G10 执行许可。
- 停止：M1 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
