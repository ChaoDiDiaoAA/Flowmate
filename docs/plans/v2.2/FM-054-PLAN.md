# PLAN — 实现本机控制协议与当次执行许可

> 任务 ID: FM-054 | 任务规格：[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [GitHub #89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)（唯一 Issue） | 实施计划：[PLAN.md](./FM-054-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #140](https://github.com/ChaoDiDiaoAA/Flowmate/pull/140) · 27257aa · Windows 电源实机待补测<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L419) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W2 / Lane T · 控制协议负责人 · G10 执行许可 · 验证排位 11 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 执行许可独立于只读和送审许可。两类 OA 授权均不由 enable 推导。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 09、52、53。同轮隔离验证为 无。

- 目标：FM-054-AC-01 · 本机六个控制操作与当次许可。只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。
- 不做：不把控制接口公开为 HTTP 或让网页、模型直接访问 Docker。
- 当前实现证据：[`apps/cloud-runtime-service.ts`](../../../apps/cloud-runtime-service.ts#L17) 的 `createCloudRuntimeService`（L17）。同时检查[关联引用 apps/cloud-runtime-main.ts:25](../../../apps/cloud-runtime-main.ts#L25)。 服务在线不能代表本人同意执行。必须阻断旧代次、旧许可与未选任务。
- 已确定方案：由已认证 Windows 控制器调用六个 pa 操作。连接、服务可达与许可分离。首次外发前持久标记未正常关闭，每次启动废止旧 epoch，许可仅在进程内并限定实例及选中集。
- 受理与结果：`control(command:ControlCommand, caller:LocalController) → ControlReceipt`。v2.2.8 沿用设计，尚未实机验收。由已认证 Windows 控制器调用六个 pa 操作。连接、服务可达与许可分离。首次外发前持久标记未正常关闭，每次启动废止旧 epoch，许可仅在进程内并限定实例及选中集。
- 边界：重放 enable 返回原许可状态，不续期。休眠或时钟异常需核实原代次。DRAINING 拒绝新提交，仅允许查证与安全收尾。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：示例授权截止时间仅用于固定时钟。实机用获准的未来截止点，再以同一请求验证不延长许可，另用过期样本验证拒绝。控制协议只接受受信 Windows 本机控制器。凭据仅留进程，PG 保存代次与停用审计。旧端连接、页面刷新、服务可达和 PG 就绪均不能签发新许可。撤权后只允许必要的原回执确认。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已由全量 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-054 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-054-AC-01 | [原文 L29](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L29) | 本机六个控制操作与当次许可。只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | U01、U02、U03、U04 | TC-01、TC-28 |
| FM-054-AC-02 | [原文 L29](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L29) | 只读不改代次，同号改参拒绝且不刷新许可 | U01 | TC-02、TC-25 |
| FM-054-AC-03 | [原文 L31](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L31) | 网页无控制通道，单纯握手与刷新不发许可 | U02 | TC-03、TC-26 |
| FM-054-AC-04 | [原文 L31](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L31) | 开启不恢复旧任务，旧代次和未选事项零外发 | U03 | TC-04、TC-27 |
| FM-054-AC-05 | [原文 L78](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L78) | 未停稳时不得报告已停，也不能把 Work 批量取消 | U04 | TC-05 |
| FM-054-AC-06 | [原文 L81](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L81) | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | U04 | TC-06 |
| FM-054-AC-07 | [原文 L80](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L80) | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 PG 保存控制版本与上次非正常关闭标记，两个进程本次身份和 runPermit 不落盘。重启、挂起或时钟异常收回旧许可。ON 还需原绑定、选中集合、授权、预算、未决动作和停止检查。发送前复核一次。 | U04 | TC-07 |
| FM-054-AC-08 | [原文 L78](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L78) | 在原业务约束内测量握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-054-AC-09 | [原文 L32](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L32) | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | U01、U04 | TC-09 |
| FM-054-AC-10 | [原文 L67](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L67) | Windows 启动且 Docker 登录自启，PG 随之启动 · OFF · 模型 0 / 设备 0 | U04 | TC-10 |
| FM-054-AC-11 | [原文 L68](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L68) | 点击停止自托管执行，再正常关闭 Windows · 写入者 0 · 取消数 0 · S81 可读 | U04 | TC-11 |
| FM-054-AC-12 | [原文 L69](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L69) | 休眠后唤醒、快速启动、锁屏与合盖分别测试 · 锁屏不等于关机 · 唤醒后核验 | U04 | TC-12 |
| FM-054-AC-13 | [原文 L42](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L42) | 核对身份、协议、Pi 格式与能力。未建立信任显示 unknown，不签发许可。 | U01、U02 | TC-13、TC-14 |
| FM-054-AC-14 | [原文 L45](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L45) | 查询进程、存储、许可与最近停用结果。连不上不能推定已关闭或停稳。 | U01、U02 | TC-15、TC-16 |
| FM-054-AC-15 | [原文 L48](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L48) | 本人确认有效期，核对原卷与两进程身份。重放不续期。只签发内存许可，不恢复任何旧 Work。 | U01、U03 | TC-17、TC-18 |
| FM-054-AC-16 | [原文 L51](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L51) | 只读原始回执、原生提交和外部效果。不得打开会改写 Task 的执行入口，不派发、不补投。 | U01、U03 | TC-19、TC-20 |
| FM-054-AC-17 | [原文 L54](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L54) | 逐项检查预算、原身份与未决效果。selected 恢复原尝试。requiresContinue 等本人授权 C09。blocked/expired 分别待核验或重启许可。 | U01、U03 | TC-21、TC-22 |
| FM-054-AC-18 | [原文 L57](../../issue/FM-054-实现本机控制协议与当次执行许可.md#L57) | 先撤销新派发，再等待根、子任务、工具和写者退出。丢回包用 status.stopRequestId 查原停用记录。超时 BLOCKED，保留事项。 | U01、U04 | TC-23、TC-24 |

## 2. 任务依赖与交付顺序

[W2 · 双模式与存储](../../architecture/DEVELOP.md#L321)。50 与 51 分离主机资源。52 另需 11，53 需 50、51。54 需两库与 09，查状态不触发执行。 本项前置为 [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)、[FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)、[FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) · [FM-009 计划](./FM-009-PLAN.md) | 同义受理与查回执通道 | 同一意图只有一笔回执，旧连接不触发新提交。 | `docs/verification/issue-FM-009/contracts/` |
| [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · [FM-052 计划](./FM-052-PLAN.md) | 业务专库的可核验结果 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | `docs/verification/issue-FM-052/contracts/` |
| [FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) · [FM-053 计划](./FM-053-PLAN.md) | 原生卷的可核验结果 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | `docs/verification/issue-FM-053/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 界定控制信封 | [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | W2 | FM-009、FM-052、FM-053 | F01、F04 | 01、02、08、09、13、14、15、16、17、18 | 1 |
| U02 · 限制本机入口 | [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | W2 | U01 | F02、F04 | 01、03、08、13、14 | 2 |
| U03 · 控制当次许可 | [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | W2 | U02 | F03、F04 | 01、04、08、15、16、17 | 3 |
| U04 · 查证关停结果 | [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | W2 | U03 | F03、F04 | 01、05、06、07、08、09、10、11、12、18 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 09、52、53"]:::gate
  U01["U01 界定控制信封"]:::a
  G --> U01
  U02["U02 限制本机入口"]:::a
  U01 --> U02
  U03["U03 控制当次许可"]:::a
  U02 --> U03
  U04["U04 查证关停结果"]:::verify
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验界定控制信封，缺 只读不改代次，同号改参拒绝且不刷新许可 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。无已确认并行兄弟。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：09、52、53 → 54 控制与原许可 → 19、23、55、56、59。本机控制器独占许可和 epoch。禁止共享运行中的测试实例。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：界定控制信封 → 限制本机入口 → 控制当次许可 → 查证关停结果。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `packages/contracts/src/pa-control.ts` | `control` · U01 |
| F02 | 拟新增文件 | `apps/desktop/main/pa-control.ts` | `control` · U02 |
| F03 | 拟新增目录 | `apps/pa-control/` | `control` · U03、U04 |
| F04 | 拟新增文件 | `tests/contracts/pa-control.integration.test.ts` | `FM-054 行为用例` · U01、U02、U03、U04 |

0 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 界定控制信封

- Depends on: 核对 FM-009、FM-052、FM-053 和本章准入，留存 B 的原始退出码。
- AC: FM-054-AC-01、FM-054-AC-02、FM-054-AC-08、FM-054-AC-09、FM-054-AC-13、FM-054-AC-14、FM-054-AC-15、FM-054-AC-16、FM-054-AC-17、FM-054-AC-18。
- Files: F01、F04 · `packages/contracts/src/pa-control.ts`、`tests/contracts/pa-control.integration.test.ts`。以 `control` 的输入输出为约束。
- [ ] Baseline：按 B 留下 U01/before，观察界定控制信封。服务在线不能代表本人同意执行。必须阻断旧代次、旧许可与未选任务。
- [ ] Build：为六个操作划分只读与写入分支，保留预期版本、实例、工作区与请求号。核对 `control` 的现有与拟议字段，先加失败断言。
- [ ] Observable result：只读不改代次，同号改参拒绝且不刷新许可。
- [ ] Unit：FM-054-TC-02，按 T 使用 `tests/contracts/pa-control.integration.test.ts`。只读不改代次，同号改参拒绝且不刷新许可。同单元另查第 4 章关联用例。
- [ ] Live：launch → doctor → drive → evidence → cleanup。FM-054-TC-25。从「界定控制信封」触发一次并观察「只读不改代次，同号改参拒绝且不刷新许可」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [ ] Regression：执行 R，重放 enable 返回原许可状态，不续期。休眠或时钟异常需核实原代次。DRAINING 拒绝新提交，仅允许查证与安全收尾。 检查 U01/after。
- [x] Commit/PR：FM-054-U01「界定控制信封」关联 FM-054，高风险，建议第 1 顺位。已通过 PR #140 合并至 main，提交 27257aa。远程 CI 未执行。

### U02 — 限制本机入口

- Depends on: FM-054-U01 的 只读不改代次，同号改参拒绝且不刷新许可。
- AC: FM-054-AC-01、FM-054-AC-03、FM-054-AC-08、FM-054-AC-13、FM-054-AC-14。
- Files: F02、F04 · `apps/desktop/main/pa-control.ts`、`tests/contracts/pa-control.integration.test.ts`。以 `control` 的输入输出为约束。
- [ ] Baseline：按 B 留下 U02/before，观察限制本机入口。用前一步的可用结果复放，记录尚未覆盖的差异。
- [ ] Build：在可信桌面控制器检查身份、上下文和原工作区，连接前默认 unknown。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [ ] Observable result：网页无控制通道，单纯握手与刷新不发许可。
- [ ] Unit：FM-054-TC-03，按 T 使用 `tests/contracts/pa-control.integration.test.ts`。网页无控制通道，单纯握手与刷新不发许可。
- [ ] Live：launch → doctor → drive → evidence → cleanup。FM-054-TC-14。从「限制本机入口」触发一次并观察「网页无控制通道，单纯握手与刷新不发许可」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [ ] Regression：执行 R，PG 保存控制版本与上次非正常关闭标记，两个进程本次身份和 runPermit 不落盘。重启、挂起或时钟异常收回旧许可。ON 还需原绑定、选中集合、授权、预算、未决动作和停止检查。发送前复核一次。 检查 U02/after。
- [x] Commit/PR：FM-054-U02「限制本机入口」关联 FM-054，高风险，建议第 2 顺位。已通过 PR #140 合并至 main，提交 27257aa。远程 CI 未执行。

### U03 — 控制当次许可

- Depends on: FM-054-U02 的 网页无控制通道，单纯握手与刷新不发许可。
- AC: FM-054-AC-01、FM-054-AC-04、FM-054-AC-08、FM-054-AC-15、FM-054-AC-16、FM-054-AC-17。
- Files: F03、F04 · `apps/pa-control/`、`tests/contracts/pa-control.integration.test.ts`。以 `control` 的输入输出为约束。
- [ ] Baseline：按 B 留下 U03/before，观察控制当次许可。用前一步的可用结果复放，记录尚未覆盖的差异。
- [ ] Build：按原版本推进 OFF、ON、DRAINING 与 BLOCKED，授权只留进程内，按 Work 返回选择结果。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [ ] Observable result：开启不恢复旧任务，旧代次和未选事项零外发。
- [ ] Unit：FM-054-TC-04，按 T 使用 `tests/contracts/pa-control.integration.test.ts`。开启不恢复旧任务，旧代次和未选事项零外发。
- [ ] Live：launch → doctor → drive → evidence → cleanup。FM-054-TC-18。从「控制当次许可」触发一次并观察「开启不恢复旧任务，旧代次和未选事项零外发」。记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [ ] Regression：执行 R，PG 保存控制版本与上次非正常关闭标记，两个进程本次身份和 runPermit 不落盘。重启、挂起或时钟异常收回旧许可。ON 还需原绑定、选中集合、授权、预算、未决动作和停止检查。发送前复核一次。 检查 U03/after。
- [x] Commit/PR：FM-054-U03「控制当次许可」关联 FM-054，高风险，建议第 3 顺位。已通过 PR #140 合并至 main，提交 27257aa。远程 CI 未执行。

### U04 — 查证关停结果

- Depends on: FM-054-U03 的 开启不恢复旧任务，旧代次和未选事项零外发。
- AC: FM-054-AC-01、FM-054-AC-05、FM-054-AC-06、FM-054-AC-07、FM-054-AC-08、FM-054-AC-09、FM-054-AC-10、FM-054-AC-11、FM-054-AC-12、FM-054-AC-18。
- Files: F03、F04 · `apps/pa-control/`、`tests/contracts/pa-control.integration.test.ts`。以 `control` 的输入输出为约束。
- [ ] Baseline：按 B 留下 U04/before，观察查证关停结果。用前一步的可用结果复放，记录尚未覆盖的差异。
- [ ] Build：先撤派发权再核对根、子任务、工具和写者，响应丢失按原停用号查询。同步本项范围内的调用、导出说明、受影响注释与断言。
- [ ] Observable result：未停稳时不得报告已停，也不能把 Work 批量取消。
- [ ] Unit：FM-054-TC-05，按 T 使用 `tests/contracts/pa-control.integration.test.ts`。未停稳时不得报告已停，也不能把 Work 批量取消。同单元另查第 4 章关联用例。
- [ ] Live：launch → doctor → drive → evidence → cleanup。FM-054-TC-07。分别测试只读握手、旧版本、重复开启、过期许可、只选 W41 和重复停用。确认仅 enable 不启动存量 Work，stop 回包丢失可按原号查。 记录 U04/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U04 前后，测握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [ ] Regression：执行 R，用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 检查 U04/after。
- [x] Commit/PR：FM-054-U04「查证关停结果」关联 FM-054，高风险，建议第 4 顺位。已通过 PR #140 合并至 main，提交 27257aa。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-wake.integration.test.ts`。核对 [`tests/runtime-durable/cloud-wake.integration.test.ts`](../../../tests/runtime-durable/cloud-wake.integration.test.ts#L15) 的 `a saved wake survives Runtime restart and resumes only its original attempt`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/contracts/pa-control.integration.test.ts`。目标测试文件尚未全部落地，补齐后再运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/pa-control.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 分别测试只读握手、旧版本、重复开启、过期许可、只选 W41 和重复停用。确认仅 enable 不启动存量 Work，stop 回包丢失可按原号查。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-wake.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。
未来操作顺序为核查只读备份与恢复演练 → 校验 PG 角色、主机身份与原卷 → 本机受信控制器启动 control → 只读检查 → 本人授权 → Worker 受限接入 → 仅选择合格事项。Bridge 候选监听 127.0.0.1:2222，Worker 无外网与 PG 凭据。核验只读密钥及 Socket 权限。停用使用 pa.stop 并查原停用号，未确认停止保留占位。实际启停及真实断电须另获授权。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：WIN-MAIN、finance、revision 8、旧 epoch 3、已验证原卷及 W41/W43/W45。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本机实测与待补测项](../../verification/issue-FM-054/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。Docker 和 PG 通过隔离联验，Windows 电源实机待补测，不阻塞。
- 证据根（拟）：`docs/verification/issue-FM-054/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-054-TC-01 | FM-054-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「a saved wake survives Runtime restart and resumes only its original attempt」与当前入口，记录输入与原始结果 | 现象可归到 createCloudRuntimeService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-054-TC-01/` | 隔离验收获认可 |
| FM-054-TC-02 | FM-054-AC-02 | U01 | Unit · T | 为六个操作划分只读与写入分支，保留预期版本、实例、工作区与请求号 | 只读不改代次，同号改参拒绝且不刷新许可 | 核对界定控制信封前后的输入、输出和对象数量 | `U01/FM-054-TC-02/` | 隔离验收获认可 |
| FM-054-TC-03 | FM-054-AC-03 | U02 | Integration · T | 在可信桌面控制器检查身份、上下文和原工作区，连接前默认 unknown | 网页无控制通道，单纯握手与刷新不发许可 | 核对限制本机入口前后的输入、输出和对象数量 | `U02/FM-054-TC-03/` | 隔离验收获认可 |
| FM-054-TC-04 | FM-054-AC-04 | U03 | Integration · T | 按原版本推进 OFF、ON、DRAINING 与 BLOCKED，授权只留进程内，按 Work 返回选择结果 | 开启不恢复旧任务，旧代次和未选事项零外发 | 核对控制当次许可前后的输入、输出和对象数量 | `U03/FM-054-TC-04/` | 隔离验收获认可 |
| FM-054-TC-05 | FM-054-AC-05 | U04 | Integration · T | 先撤派发权再核对根、子任务、工具和写者，响应丢失按原停用号查询 | 未停稳时不得报告已停，也不能把 Work 批量取消 | 核对查证关停结果前后的输入、输出和对象数量 | `U04/FM-054-TC-05/` | 隔离验收获认可 |
| FM-054-TC-06 | FM-054-AC-06 | U04 | Regression · T | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | 重放 enable 返回原许可状态，不续期。休眠或时钟异常需核实原代次。DRAINING 拒绝新提交，仅允许查证与安全收尾。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-054-TC-06/` | 隔离验收获认可 |
| FM-054-TC-07 | FM-054-AC-07 | U04 | Live · L | 分别测试只读握手、旧版本、重复开启、过期许可、只选 W41 和重复停用。确认仅 enable 不启动存量 Work，stop 回包丢失可按原号查。 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | `U04/FM-054-TC-07/` | 隔离验收获认可 |
| FM-054-TC-08 | FM-054-AC-08 | U04 | Performance · P | 握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-054-TC-08/` | 隔离验收获认可 |
| FM-054-TC-09 | FM-054-AC-09 | U01 | Contract · T | 核对 control(command:ControlCommand, caller:LocalController) → ControlReceipt 的输入类型与响应分支。用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | PG 保存控制版本与上次非正常关闭标记，两个进程本次身份和 runPermit 不落盘。重启、挂起或时钟异常收回旧许可。ON 还需原绑定、选中集合、授权、预算、未决动作和停止检查。发送前复核一次。 | 错误不能绕过 控制协议负责人 的写入边界 | `U01/FM-054-TC-09/` | 隔离验收获认可 |
| FM-054-TC-10 | FM-054-AC-10 | U04 | Live · L | W01 Windows 启动且 Docker 登录自启，PG 随之启动。PG 就绪，epoch 3 已过期 | OFF · 模型 0 / 设备 0 | 单独还原夹具，不串用上一轮身份与结果 | `U04/FM-054-TC-10/` | 待补测（不阻塞） |
| FM-054-TC-11 | FM-054-AC-11 | U04 | Live · L | W04 点击停止自托管执行，再正常关闭 Windows。停止令牌 STOP-4 | 写入者 0 · 取消数 0 · S81 可读 | 单独还原夹具，不串用上一轮身份与结果 | `U04/FM-054-TC-11/` | 待补测（不阻塞） |
| FM-054-TC-12 | FM-054-AC-12 | U04 | Live · L | W08 休眠后唤醒、快速启动、锁屏与合盖分别测试。锁屏 → 挂起 → 异常唤醒 | 锁屏不等于关机 · 唤醒后核验 | 单独还原夹具，不串用上一轮身份与结果 | `U04/FM-054-TC-12/` | 待补测（不阻塞） |
| FM-054-TC-13 | FM-054-AC-13 | U01 | Contract · T | pa.describe 输入 {"instanceId":"WIN-MAIN","workspaceId":"finance","protocol":"pa/1"} | 投影对照 {"instanceId":"WIN-MAIN","workspaceId":"finance","protocol":"pa/1","storageFormat":2,"capabilities":["read"]} | 拒绝非法主体及多余凭据，保留原控制版本 | `U01/FM-054-TC-13/` | 隔离验收获认可 |
| FM-054-TC-14 | FM-054-AC-13 | U02 | Live · L | pa.describe · 未建立信任与正常连接分别读回 | 核对身份、协议、Pi 格式与能力。未建立信任显示 unknown，不签发许可。 | 执行许可、模型、设备调用增量均为零 | `U02/FM-054-TC-14/` | 隔离验收获认可 |
| FM-054-TC-15 | FM-054-AC-14 | U01 | Contract · T | pa.status 输入 {"instanceId":"WIN-MAIN","workspaceId":"finance"} | 投影对照 {"execution":"OFF","controlRevision":8,"epoch":3,"previousShutdown":"unclean","pendingEffects":1,"stores":{"business":"ready","native":"ready","materials":"ready"}} | 拒绝非法主体及多余凭据，保留原控制版本 | `U01/FM-054-TC-15/` | 隔离验收获认可 |
| FM-054-TC-16 | FM-054-AC-14 | U02 | Live · L | pa.status · 未建立信任与正常连接分别读回 | 查询进程、存储、许可与最近停用结果。连不上不能推定已关闭或停稳。 | 执行许可、模型、设备调用增量均为零 | `U02/FM-054-TC-16/` | 隔离验收获认可 |
| FM-054-TC-17 | FM-054-AC-15 | U01 | Contract · T | pa.enable 输入 {"instanceId":"WIN-MAIN","workspaceId":"finance","requestId":"enable-4","expectedControlRevision":8,"validUntil":"2026-12-23T10:10:00Z"} | 投影对照 {"epoch":4,"controlRevision":9,"validUntil":"2026-12-23T10:10:00Z","capabilities":["select"]} | 拒绝非法主体及多余凭据，保留原控制版本 | `U01/FM-054-TC-17/` | 隔离验收获认可 |
| FM-054-TC-18 | FM-054-AC-15 | U03 | Live · L | pa.enable · 重放原请求、过期版本和异工作区请求 | 本人确认有效期，核对原卷与两进程身份。重放不续期。只签发内存许可，不恢复任何旧 Work。 | 错误代次零外发，不延长原授权 | `U03/FM-054-TC-18/` | 隔离验收获认可 |
| FM-054-TC-19 | FM-054-AC-16 | U01 | Contract · T | pa.reconcile 输入 {"instanceId":"WIN-MAIN","workspaceId":"finance","workIds":[41]} | 投影对照 {"items":[{"workId":41,"revision":8,"attemptId":3,"state":"resumable","pendingEffects":0}]} | 拒绝非法主体及多余凭据，保留原控制版本 | `U01/FM-054-TC-19/` | 隔离验收获认可 |
| FM-054-TC-20 | FM-054-AC-16 | U03 | Live · L | pa.reconcile · 对原 workIds 连续查两次，再改为另一工作区 | 只读原始回执、原生提交和外部效果。不得打开会改写 Task 的执行入口，不派发、不补投。 | 控制版本不动，异主不返回受限凭证 | `U03/FM-054-TC-20/` | 隔离验收获认可 |
| FM-054-TC-21 | FM-054-AC-17 | U01 | Contract · T | pa.continueSelected 输入 {"instanceId":"WIN-MAIN","workspaceId":"finance","requestId":"pick-4","expectedControlRevision":9,"epoch":4,"items":[{"workId":41,"revision":8,"attemptId":3},{"workId":45,"revision":1,"attemptId":1}]} | 投影对照 {"controlRevision":10,"items":[{"workId":41,"state":"selected"},{"workId":45,"state":"requiresContinue"}]} | 拒绝非法主体及多余凭据，保留原控制版本 | `U01/FM-054-TC-21/` | 隔离验收获认可 |
| FM-054-TC-22 | FM-054-AC-17 | U03 | Live · L | pa.continueSelected · 重放原请求、过期版本和异工作区请求 | 逐项检查预算、原身份与未决效果。selected 恢复原尝试。requiresContinue 等本人授权 C09。blocked/expired 分别待核验或重启许可。 | 错误代次零外发，不延长原授权 | `U03/FM-054-TC-22/` | 隔离验收获认可 |
| FM-054-TC-23 | FM-054-AC-18 | U01 | Contract · T | pa.stop 输入 {"instanceId":"WIN-MAIN","workspaceId":"finance","requestId":"stop-4","expectedControlRevision":10,"epoch":4} | 投影对照 {"controlRevision":11,"execution":"DRAINING","pendingEffects":1,"stopped":false} | 拒绝非法主体及多余凭据，保留原控制版本 | `U01/FM-054-TC-23/` | 隔离验收获认可 |
| FM-054-TC-24 | FM-054-AC-18 | U04 | Live · L | pa.stop · 重放原请求、过期版本和异工作区请求 | 先撤销新派发，再等待根、子任务、工具和写者退出。丢回包用 status.stopRequestId 查原停用记录。超时 BLOCKED，保留事项。 | 错误代次零外发，不延长原授权 | `U04/FM-054-TC-24/` | 隔离验收获认可 |
| FM-054-TC-25 | FM-054-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「界定控制信封」的输入，保留原调用与目标身份 | 只读不改代次，同号改参拒绝且不刷新许可 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-054-TC-25/` | 隔离验收获认可 |
| FM-054-TC-26 | FM-054-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「限制本机入口」的输入，保留原调用与目标身份 | 网页无控制通道，单纯握手与刷新不发许可 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-054-TC-26/` | 隔离验收获认可 |
| FM-054-TC-27 | FM-054-AC-04 | U03 | Live · L | 在获准的本机 Docker 隔离环境只驱动「控制当次许可」的输入，保留原调用与目标身份 | 开启不恢复旧任务，旧代次和未选事项零外发 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-054-TC-27/` | 隔离验收获认可 |
| FM-054-TC-28 | FM-054-AC-01 | U04 | Regression · R | 从基线入口重新驱动：由已认证 Windows 控制器调用六个 pa 操作。连接、服务可达与许可分离。首次外发前持久标记未正常关闭，每次启动废止旧 epoch，许可仅在进程内并限定实例及选中集。 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-054-TC-28/` | 隔离验收获认可 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-054-AC-01 | B · TC-01、R · TC-28 | 本机六个控制操作与当次许可。只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | `U01/FM-054-TC-01/` | 隔离验收获认可 |
| FM-054-AC-02 | T · TC-02、L · TC-25 | 只读不改代次，同号改参拒绝且不刷新许可 | `U01/FM-054-TC-02/` | 隔离验收获认可 |
| FM-054-AC-03 | T · TC-03、L · TC-26 | 网页无控制通道，单纯握手与刷新不发许可 | `U02/FM-054-TC-03/` | 隔离验收获认可 |
| FM-054-AC-04 | T · TC-04、L · TC-27 | 开启不恢复旧任务，旧代次和未选事项零外发 | `U03/FM-054-TC-04/` | 隔离验收获认可 |
| FM-054-AC-05 | T · TC-05 | 未停稳时不得报告已停，也不能把 Work 批量取消 | `U04/FM-054-TC-05/` | 隔离验收获认可 |
| FM-054-AC-06 | T · TC-06 | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | `U04/FM-054-TC-06/` | 隔离验收获认可 |
| FM-054-AC-07 | L · TC-07 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 PG 保存控制版本与上次非正常关闭标记，两个进程本次身份和 runPermit 不落盘。重启、挂起或时钟异常收回旧许可。ON 还需原绑定、选中集合、授权、预算、未决动作和停止检查。发送前复核一次。 | `U04/FM-054-TC-07/` | 隔离验收获认可 |
| FM-054-AC-08 | P · TC-08 | 在原业务约束内测量握手与查证 p95、撤权至最后一次允许派发间隔、错误外发数，对比同场景基线。 | `U04/FM-054-TC-08/` | 隔离验收获认可 |
| FM-054-AC-09 | T · TC-09 | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | `U01/FM-054-TC-09/` | 隔离验收获认可 |
| FM-054-AC-10 | L · TC-10 | Windows 启动且 Docker 登录自启，PG 随之启动 · OFF · 模型 0 / 设备 0 | `U04/FM-054-TC-10/` | 待补测（不阻塞） |
| FM-054-AC-11 | L · TC-11 | 点击停止自托管执行，再正常关闭 Windows · 写入者 0 · 取消数 0 · S81 可读 | `U04/FM-054-TC-11/` | 待补测（不阻塞） |
| FM-054-AC-12 | L · TC-12 | 休眠后唤醒、快速启动、锁屏与合盖分别测试 · 锁屏不等于关机 · 唤醒后核验 | `U04/FM-054-TC-12/` | 待补测（不阻塞） |
| FM-054-AC-13 | T · TC-13、L · TC-14 | 核对身份、协议、Pi 格式与能力。未建立信任显示 unknown，不签发许可。 | `U01/FM-054-TC-13/` | 隔离验收获认可 |
| FM-054-AC-14 | T · TC-15、L · TC-16 | 查询进程、存储、许可与最近停用结果。连不上不能推定已关闭或停稳。 | `U01/FM-054-TC-15/` | 隔离验收获认可 |
| FM-054-AC-15 | T · TC-17、L · TC-18 | 本人确认有效期，核对原卷与两进程身份。重放不续期。只签发内存许可，不恢复任何旧 Work。 | `U01/FM-054-TC-17/` | 隔离验收获认可 |
| FM-054-AC-16 | T · TC-19、L · TC-20 | 只读原始回执、原生提交和外部效果。不得打开会改写 Task 的执行入口，不派发、不补投。 | `U01/FM-054-TC-19/` | 隔离验收获认可 |
| FM-054-AC-17 | T · TC-21、L · TC-22 | 逐项检查预算、原身份与未决效果。selected 恢复原尝试。requiresContinue 等本人授权 C09。blocked/expired 分别待核验或重启许可。 | `U01/FM-054-TC-21/` | 隔离验收获认可 |
| FM-054-AC-18 | T · TC-23、L · TC-24 | 先撤销新派发，再等待根、子任务、工具和写者退出。丢回包用 status.stopRequestId 查原停用记录。超时 BLOCKED，保留事项。 | `U01/FM-054-TC-23/` | 隔离验收获认可 |

**本版回归。** 执行许可独立于只读和送审许可。两类 OA 授权均不由 enable 推导。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：执行许可。核对 `control`  的入口、失败状态及验证接缝。
- 外环触发：W2 或大功能收口。[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) 汇总，单列 `docs/verification/issue-FM-054/outer-loop/`。无 Docker 验证本地原库。再核实 PG 专库角色、原卷写者、Socket 和执行许可。旧 epoch 不能派发。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查三服务网络与凭据、存储权限、原生格式和未决动作。各凭证独立验证。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)、[FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)、[FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)、[FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 执行许可结果不一致 | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 | 关闭新派发，废止当前许可并留存未决动作。查原停止请求与实际写者，不恢复任何旧进程令牌 | 回放原输入，确认只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 |
| 上下游不兼容 | control 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

关闭新派发，废止当前许可并留存未决动作。查原停止请求与实际写者，不恢复任何旧进程令牌。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] #44、#87、#88 已合并，隔离环境与验证基线就绪。
- 执行授权：研发已获授权，用户于 2026-12-26 认可 #89 的隔离实测和电源事件模拟。TC-10、TC-11、TC-12 的 Windows 实机验收单列待补测，不阻塞后续任务。该决定仅适用于本项。G10 执行许可。
- 停止：M0 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
