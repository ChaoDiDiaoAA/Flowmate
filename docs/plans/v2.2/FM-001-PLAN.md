# PLAN — 建立四端隔离验证入口并核实启动与清理

> 任务 ID: FM-001 | 任务规格：[FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [GitHub #36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)（唯一 Issue） | 实施计划：[PLAN.md](./FM-001-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #112](https://github.com/ChaoDiDiaoAA/Flowmate/pull/112) · c6560de<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L403) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（隔离入口实测中）<br>
> M0 / W0 / Lane V · 验证协调者 · G0 基线 · 验证排位 1 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 扩展现有桌面配方。四端、OA 夹具、测试企业和端口分开。重复清理不得触及真实实例。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 无。同轮隔离验证为 03。

- 目标：FM-001-AC-01 · 可重复启动的测试环境。第二次清理后无遗留进程，已有文件不变。
- 不做：不安装全局钩子、复制用户级 pstack、实现尚不存在的 Web 服务。
- 当前实现证据：[`scripts/dev.ts`](../../../scripts/dev.ts#L11) 的 `runDev`（L11）。 仓库已有启动与分层测试，现有 verify-flowmate 只覆盖部分桌面路径，桌面、静态站和正式服务容易混用数据根。
- 已确定方案：从现有 dev 与测试入口读取环境。为产品数据、评测试验、合成原件分配独立目录，输出端点、版本、进程归属和可用能力。验证入口要区分静态与正式模式。
- 受理与结果：`verifyEnvironment(action: launch/doctor/cleanup, root: Path, run: Key) → {pid:Id~, port:Id~, state:ready/blocked/clean}`。拟议端口，非已实现声明。验证协调者启动隔离目录，端口冲突时不接管进程。以 0 表示完成、1 断言失败、2 缺环境。保留环境清单和回收结果。
- 边界：缺依赖、凭据、可写目录或端点被占用时，明确阻塞对应检查。禁止回退用户默认库，清理只处理本次启动的进程与数据。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：已有桌面验证入口，仍缺四端与 OA 覆盖。先用已有启动器手动演练，再按 create-verification-skill 补项目 Skill。先检查运行环境与根目录，若会写用户默认库则停在隔离修正。02 可复用已核定的环境输出，不能预设静态站就是服务。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已获本轮实施授权。验收编号在本文件内建立，表中的 U、TC 均以 FM-001 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-001-AC-01 | [原文 L28](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L28) | 可重复启动的测试环境。第二次清理后无遗留进程，已有文件不变。 | U01、U02、U03 | TC-01、TC-11 |
| FM-001-AC-02 | [原文 L28](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L28) | 两轮根不同且不能写入另一轮 | U01 | TC-02、TC-09 |
| FM-001-AC-03 | [原文 L30](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L30) | 正常为 0、断言失败为 1、资源阻塞为 2 | U02 | TC-03、TC-10 |
| FM-001-AC-04 | [原文 L48](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L48) | 清理两次后仍能打开证据，外部监听器存活 | U03 | TC-04 |
| FM-001-AC-05 | [原文 L51](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L51) | 让外部进程占用端口，并在同级目录放入保留文件。执行清理后，端口仍由外部进程持有，保留文件可读。 | U03 | TC-05 |
| FM-001-AC-06 | [原文 L50](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L50) | 第二次清理后无遗留进程，已有文件不变。 同一根目录不可同时被两个写入者占用。保留可访问的清理记录。 | U03 | TC-06 |
| FM-001-AC-07 | [原文 L48](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L48) | 在原业务约束内测量启动至 doctor 返回的毫秒数、残余 PID 与端口数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-001-AC-08 | [原文 L31](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md#L31) | 用选定测试根启动两次，第二次须受阻，清理两次均不能误删外部文件。 | U01、U03 | TC-08 |

## 2. 任务依赖与交付顺序

[W0 · 验证基线](../../architecture/DEVELOP.md#L319)。01 交出可清理环境后启动 02。03 的四例须复验，M0 明确已知失败及影响。 本项前置为 无。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

无外部实施前置。仍须批准本计划及隔离环境，不允许仅凭起点身份开工。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 隔离身份与资源 | [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) | W0 | 无外部 Issue | F03、F04、F05、F06 | 01、02、07、08 | 1 |
| U02 · 区分失败和缺环境 | [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) | W0 | U01 | F02、F06 | 01、03、07 | 2 |
| U03 · 手动验证后自举 | [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) | W0 | U02 | F01、F06 | 01、04、05、06、07、08 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["从基线开始"]:::gate
  U01["U01 隔离身份与资源"]:::a
  G --> U01
  U02["U02 区分失败和缺环境"]:::a
  U01 --> U02
  U03["U03 手动验证后自举"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验隔离身份与资源，缺 两轮根不同且不能写入另一轮 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。。独立进程、证据和测试副本。禁止为过验修改产品。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：隔离身份与资源 → 区分失败和缺环境 → 手动验证后自举。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 修改已有文件 | `.agents/skills/verify-flowmate/SKILL.md` | `verifyEnvironment` · U03 |
| F02 | 拟新增文件 | `scripts/verification/doctor.ts` | `verifyEnvironment` · U02 |
| F03 | 拟新增文件 | `tests/support/verification-environment.ts` | `本项隔离场景与输入构造` · U01 |
| F04 | 拟新增文件 | `tests/support/verification-actors.ts` | `本项隔离场景与输入构造` · U01 |
| F05 | 拟新增文件 | `tests/support/isolated-service.ts` | `本项隔离场景与输入构造` · U01 |
| F06 | 拟新增文件 | `tests/verification/isolation-doctor.integration.test.ts` | `FM-001 行为用例` · U01、U02、U03 |

1 项已存在，5 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 隔离身份与资源

- Depends on: 无外部 Issue 前置，核实本章准入，留存 B 的原始退出码。
- AC: FM-001-AC-01、FM-001-AC-02、FM-001-AC-07、FM-001-AC-08。
- Files: F03、F04、F05、F06 · `tests/support/verification-environment.ts`、`tests/support/verification-actors.ts`、`tests/support/isolated-service.ts`、`tests/verification/isolation-doctor.integration.test.ts`。以 `verifyEnvironment` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察隔离身份与资源。仓库已有启动与分层测试，现有 verify-flowmate 只覆盖部分桌面路径，桌面、静态站和正式服务容易混用数据根。
- [x] Build：给每轮分配临时根与合成角色，登记本轮拥有的端口、服务和 PID。核对 `verifyEnvironment` 的现有与拟议字段，先加失败断言。
- [x] Observable result：两轮根不同且不能写入另一轮。
- [x] Unit：FM-001-TC-02，按 T 使用 `tests/verification/isolation-doctor.integration.test.ts`。两轮根不同且不能写入另一轮。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-001-TC-09。从「隔离身份与资源」触发一次并观察「两轮根不同且不能写入另一轮」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测启动至 doctor 返回的毫秒数、残余 PID 与端口数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，缺依赖、凭据、可写目录或端点被占用时，明确阻塞对应检查。禁止回退用户默认库，清理只处理本次启动的进程与数据。 检查 U01/after。
- [x] Commit/PR：FM-001-U01「隔离身份与资源」关联 FM-001，常规，建议第 1 顺位。已通过 PR #112 合并至 main，提交 c6560de。远程 CI 未执行。

### U02 — 区分失败和缺环境

- Depends on: FM-001-U01 的 两轮根不同且不能写入另一轮。
- AC: FM-001-AC-01、FM-001-AC-03、FM-001-AC-07。
- Files: F02、F06 · `scripts/verification/doctor.ts`、`tests/verification/isolation-doctor.integration.test.ts`。以 `verifyEnvironment` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察区分失败和缺环境。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：先启动占位监听器，再让 doctor 检查占用与根归属，分别编码退出状态。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：正常为 0、断言失败为 1、资源阻塞为 2。
- [x] Unit：FM-001-TC-03，按 T 使用 `tests/verification/isolation-doctor.integration.test.ts`。正常为 0、断言失败为 1、资源阻塞为 2。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-001-TC-10。从「区分失败和缺环境」触发一次并观察「正常为 0、断言失败为 1、资源阻塞为 2」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测启动至 doctor 返回的毫秒数、残余 PID 与端口数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同一根目录不可同时被两个写入者占用。保留可访问的清理记录。 检查 U02/after。
- [x] Commit/PR：FM-001-U02「区分失败和缺环境」关联 FM-001，常规，建议第 2 顺位。已通过 PR #112 合并至 main，提交 c6560de。远程 CI 未执行。

### U03 — 手动验证后自举

- Depends on: FM-001-U02 的 正常为 0、断言失败为 1、资源阻塞为 2。
- AC: FM-001-AC-01、FM-001-AC-04、FM-001-AC-05、FM-001-AC-06、FM-001-AC-07、FM-001-AC-08。
- Files: F01、F06 · `.agents/skills/verify-flowmate/SKILL.md`、`tests/verification/isolation-doctor.integration.test.ts`。以 `verifyEnvironment` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察手动验证后自举。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：把已走通的启动、探测、单入口驱动和逆序清理录入项目 Skill，再按说明重放。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：清理两次后仍能打开证据，外部监听器存活。
- [x] Unit：FM-001-TC-04，按 T 使用 `tests/verification/isolation-doctor.integration.test.ts`。清理两次后仍能打开证据，外部监听器存活。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-001-TC-06。在干净 Windows 测试账户启动 Electron 和静态站，记录各自根目录与 PID。占用测试端口再启动，应报告冲突。中断后执行清理，外部进程和已有文件仍在，重复清理不报误删。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测启动至 doctor 返回的毫秒数、残余 PID 与端口数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，让外部进程占用端口，并在同级目录放入保留文件。执行清理后，端口仍由外部进程持有，保留文件可读。 检查 U03/after。
- [x] Commit/PR：FM-001-U03「手动验证后自举」关联 FM-001，常规，建议第 3 顺位。已通过 PR #112 合并至 main，提交 c6560de。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮实测见关联证据。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/dev.integration.test.ts`。核对 [`tests/desktop/dev.integration.test.ts`](../../../tests/desktop/dev.integration.test.ts#L9) 的 `dev rejects ${failure} and releases its launcher resources`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/verification/isolation-doctor.integration.test.ts`。目标测试文件尚未全部落地，补齐后再运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows 隔离账户与浏览器。手动核对启动、探测和清理步骤后再固化为项目验证入口。标清原型、夹具与正式服务的边界。 在干净 Windows 测试账户启动 Electron 和静态站，记录各自根目录与 PID。占用测试端口再启动，应报告冲突。中断后执行清理，外部进程和已有文件仍在，重复清理不报误删。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察启动至 doctor 返回的毫秒数、残余 PID 与端口数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/dev.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。先手动运行 bun run dev 和受控原型副本，核对进程与根目录。先读现有 Skill，仅补缺失能力。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两个隔离根、占用端口的外部 PID 和预置保留文件。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：[本轮运行记录](../../verification/issue-FM-001/baseline/windows-20261226/results.md)列出实际环境和逐项观察。用户于 2026-12-26 认可本轮应用隔离实测。未切换 Windows 登录用户，未做生产验证。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-001/baseline/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-001-TC-01 | FM-001-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「dev rejects ${failure} and releases its launcher resources」与当前入口，记录输入与原始结果 | 现象可归到 runDev 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-TC-02 | FM-001-AC-02 | U01 | Unit · T | 给每轮分配临时根与合成角色，登记本轮拥有的端口、服务和 PID | 两轮根不同且不能写入另一轮 | 核对隔离身份与资源前后的输入、输出和对象数量 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-TC-03 | FM-001-AC-03 | U02 | Integration · T | 先启动占位监听器，再让 doctor 检查占用与根归属，分别编码退出状态 | 正常为 0、断言失败为 1、资源阻塞为 2 | 核对区分失败和缺环境前后的输入、输出和对象数量 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-TC-04 | FM-001-AC-04 | U03 | Integration · T | 把已走通的启动、探测、单入口驱动和逆序清理录入项目 Skill，再按说明重放 | 清理两次后仍能打开证据，外部监听器存活 | 核对手动验证后自举前后的输入、输出和对象数量 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-TC-05 | FM-001-AC-05 | U03 | Regression · T | 让外部进程占用端口，并在同级目录放入保留文件。执行清理后，端口仍由外部进程持有，保留文件可读。 | 缺依赖、凭据、可写目录或端点被占用时，明确阻塞对应检查。禁止回退用户默认库，清理只处理本次启动的进程与数据。 | 禁止把未确认的效果当作可重试失败 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-TC-06 | FM-001-AC-06 | U03 | Live · L | 在干净 Windows 测试账户启动 Electron 和静态站，记录各自根目录与 PID。占用测试端口再启动，应报告冲突。中断后执行清理，外部进程和已有文件仍在，重复清理不报误删。 | 第二次清理后无遗留进程，已有文件不变。 | 让外部进程占用端口，并在同级目录放入保留文件。执行清理后，端口仍由外部进程持有，保留文件可读。 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS（应用隔离） |
| FM-001-TC-07 | FM-001-AC-07 | U03 | Performance · P | 启动至 doctor 返回的毫秒数、残余 PID 与端口数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-TC-08 | FM-001-AC-08 | U01 | Contract · T | 核对 verifyEnvironment(action: launch/doctor/cleanup, root: Path, run: Key) → {pid:Id~, port:Id~, state:ready/blocked/clean} 的输入类型与响应分支。用选定测试根启动两次，第二次须受阻，清理两次均不能误删外部文件。 | 同一根目录不可同时被两个写入者占用。保留可访问的清理记录。 | 错误不能绕过 验证协调者 的写入边界 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-TC-09 | FM-001-AC-02 | U01 | Live · L | 在Windows 隔离账户与浏览器只驱动「隔离身份与资源」的输入，保留原调用与目标身份 | 两轮根不同且不能写入另一轮 | 未接入正式入口时不得用桩结果放行实机 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS（应用隔离） |
| FM-001-TC-10 | FM-001-AC-03 | U02 | Live · L | 在Windows 隔离账户与浏览器只驱动「区分失败和缺环境」的输入，保留原调用与目标身份 | 正常为 0、断言失败为 1、资源阻塞为 2 | 未接入正式入口时不得用桩结果放行实机 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS（应用隔离） |
| FM-001-TC-11 | FM-001-AC-01 | U03 | Regression · R | 从基线入口重新驱动：从现有 dev 与测试入口读取环境。为产品数据、评测试验、合成原件分配独立目录，输出端点、版本、进程归属和可用能力。验证入口要区分静态与正式模式。 | 第二次清理后无遗留进程，已有文件不变。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-001-AC-01 | B · TC-01、R · TC-11 | 可重复启动的测试环境。第二次清理后无遗留进程，已有文件不变。 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-AC-02 | T · TC-02、L · TC-09 | 两轮根不同且不能写入另一轮 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS（应用隔离） |
| FM-001-AC-03 | T · TC-03、L · TC-10 | 正常为 0、断言失败为 1、资源阻塞为 2 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS（应用隔离） |
| FM-001-AC-04 | T · TC-04 | 清理两次后仍能打开证据，外部监听器存活 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-AC-05 | T · TC-05 | 让外部进程占用端口，并在同级目录放入保留文件。执行清理后，端口仍由外部进程持有，保留文件可读。 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-AC-06 | L · TC-06 | 第二次清理后无遗留进程，已有文件不变。 同一根目录不可同时被两个写入者占用。保留可访问的清理记录。 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS（应用隔离） |
| FM-001-AC-07 | P · TC-07 | 在原业务约束内测量启动至 doctor 返回的毫秒数、残余 PID 与端口数，对比同场景基线。 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |
| FM-001-AC-08 | T · TC-08 | 用选定测试根启动两次，第二次须受阻，清理两次均不能误删外部文件。 | [本轮证据](../../verification/issue-FM-001/baseline/windows-20261226/results.md) | PASS |

**本版回归。** 扩展现有桌面配方。四端、OA 夹具、测试企业和端口分开。重复清理不得触及真实实例。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：隔离入口。核对 `verifyEnvironment`  的入口、失败状态及验证接缝。
- 外环触发：W0 或大功能收口。[FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) 汇总，单列 `docs/verification/issue-FM-001/outer-loop/`。隔离启动、端口冲突、重复清理，核对原 49 入口、四端 OA、97 样例与技能四例。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查功能地图能定位原始操作。缺失能力逐项登记，M0 通过才允许正式接入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37)、[FM-004](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39)、[FM-012](../../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)、[FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)、[FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地等价检查、实机验证和 OCR，PR 已自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 隔离入口结果不一致 | 让外部进程占用端口，并在同级目录放入保留文件。执行清理后，端口仍由外部进程持有，保留文件可读。 | 中止本次引导，按登记的 PID 与根路径回收，回到手动启动。重查外部文件原样可读 | 回放原输入，确认第二次清理后无遗留进程，已有文件不变。 |
| 上下游不兼容 | verifyEnvironment 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

中止本次引导，按登记的 PID 与根路径回收，回到手动启动。重查外部文件原样可读。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。无外部任务前置，已核对临时数据根与原测试。
- 执行授权：2026-12-26 用户授权全量研发，已认领 #36。G0 基线。
- 停止：先核实隔离环境。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、缺少本项所需的原始样本或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
