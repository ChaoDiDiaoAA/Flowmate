# PLAN — 用同一批次验证 Web 接入与企业业务宿主边界

> 任务 ID: FM-004 | 任务规格：[FM-004](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [GitHub #39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39)（唯一 Issue） | 实施计划：[PLAN.md](./FM-004-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #117](https://github.com/ChaoDiDiaoAA/Flowmate/pull/117) · 466e549<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L406) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane A · 原型验证负责人 · G2 契约 · 验证排位 3 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留Web选型的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 01。同轮隔离验证为 12。

- 目标：FM-004-AC-01 · 可信身份传递的原型结论。两组实验都保留原数据与拒绝数，未达标就不推荐。
- 不做：不上线网关、选定外部身份供应商或默认开放桌面桥。
- 当前实现证据：[`apps/cloud-desktop-gateway.ts`](../../../apps/cloud-desktop-gateway.ts#L12) 的 `createCloudDesktopHandler`（L12）。同时检查[关联引用 apps/cloud-authority-service.ts:164](../../../apps/cloud-authority-service.ts#L164)。 现有 SSH 桥承接受控桌面请求，不能据此推断浏览器可以直接访问 Authority。身份来源和部署方式待验。
- 已确定方案：在隔离原型比较同进程受理与独立接入进程委托。两组都从可信会话取得主体，仅传递最小授权。固定同一批次、账号、负载、失败顺序与存储副本。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。
- 受理与结果：`compareIngress(mode: embedded/delegated, principal: Principal, request: Key, todoId:Id) → {denied:Rev, duplicates:Rev, elapsedMs:Rev}`。拟议端口，非已实现声明。试验双方复用 22 的补件形状作为隔离夹具，不依赖 22 已实现。分别量测身份撤销后提交、写后失联和入口重启，禁止把 SSH 设备认证当网页身份。
- 边界：伪造组织、撤销成员、重放旧请求或下游失联，均不得扩大权限、暴露凭据或产生第二份回执。未知结果须可按原请求查询。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：仅交付接入对照原型。以相同授权、两名主体和同一组超时轨迹各跑两种接法。任一错投、越权、重复提交即淘汰。结果无法区分时保留更少的进程交接，并记录可运维性限制。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-004 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-004-AC-01 | [原文 L28](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L28) | 可信身份传递的原型结论。两组实验都保留原数据与拒绝数，未达标就不推荐。 | U01、U02、U03 | TC-01、TC-11 |
| FM-004-AC-02 | [原文 L28](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L28) | 同主体可读原回执，跨组织读取被拒 | U01 | TC-02、TC-09 |
| FM-004-AC-03 | [原文 L30](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L30) | 委托失联不放宽授权且不会补写 | U02 | TC-03、TC-10 |
| FM-004-AC-04 | [原文 L48](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L48) | 对照信息不全时保留待验，不提前选型 | U03 | TC-04 |
| FM-004-AC-05 | [原文 L51](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L51) | 在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。 | U03 | TC-05 |
| FM-004-AC-06 | [原文 L50](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L50) | 两组实验都保留原数据与拒绝数，未达标就不推荐。 同一请求在两个边界只允许提交一次，以原回执裁决。 | U03 | TC-06 |
| FM-004-AC-07 | [原文 L48](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L48) | 在原业务约束内测量两组受理 p50/p95、重启到可查询时间及进程峰值，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-004-AC-08 | [原文 L31](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md#L31) | 同一测试票由两个组织访问，越权返回、重复写和投递到错误所有者的次数均为零。 | U01、U03 | TC-08 |

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) · [FM-001 计划](./FM-001-PLAN.md) | 可重复启动的测试环境 | 第二次清理后无遗留进程，已有文件不变。 | `docs/verification/issue-FM-001/baseline/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 同进程受理原型 | [FM-004](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) | W1 | FM-001 | F02、F01 | 01、02、07、08 | 1 |
| U02 · 委托路径对照 | [FM-004](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) | W1 | U01 | F02、F01 | 01、03、07 | 2 |
| U03 · 比较恢复与开销 | [FM-004](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) | W1 | U02 | F01 | 01、04、05、06、07、08 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 01"]:::gate
  U01["U01 同进程受理原型"]:::a
  G --> U01
  U02["U02 委托路径对照"]:::a
  U01 --> U02
  U03["U03 比较恢复与开销"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验同进程受理原型，缺 同主体可读原回执，跨组织读取被拒 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-012](../../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：04 部署实验 → 08 主体、09 受理与入口、10 权限 → I、S、W。两组织两客户端。禁止代写迁移。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：同进程受理原型 → 委托路径对照 → 比较恢复与开销。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `tests/experiments/web-authority.integration.test.ts` | `FM-004 行为用例` · U01、U02、U03 |
| F02 | 拟新增目录 | `tests/experiments/web-authority/` | `本项隔离场景与输入构造` · U01、U02 |

0 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 同进程受理原型

- Depends on: 核对 FM-001 和本章准入，留存 B 的原始退出码。
- AC: FM-004-AC-01、FM-004-AC-02、FM-004-AC-07、FM-004-AC-08。
- Files: F02、F01 · `tests/experiments/web-authority/`、`tests/experiments/web-authority.integration.test.ts`。以 `compareIngress` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察同进程受理原型。现有 SSH 桥承接受控桌面请求，不能据此推断浏览器可以直接访问 Authority。身份来源和部署方式待验。
- [x] Build：用可信会话派生主体，记录授权撤销前后与写后断线的结果。核对 `compareIngress` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同主体可读原回执，跨组织读取被拒。
- [x] Unit：FM-004-TC-02，按 T 使用 `tests/experiments/web-authority.integration.test.ts`。同主体可读原回执，跨组织读取被拒。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-004-TC-09。从「同进程受理原型」触发一次并观察「同主体可读原回执，跨组织读取被拒」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测两组受理 p50/p95、重启到可查询时间及进程峰值。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，伪造组织、撤销成员、重放旧请求或下游失联，均不得扩大权限、暴露凭据或产生第二份回执。未知结果须可按原请求查询。 检查 U01/after。
- [x] Commit/PR：FM-004-U01「同进程受理原型」关联 FM-004，常规，建议第 1 顺位。已通过 PR #117 合并至 main，提交 466e549。远程 CI 未执行。

### U02 — 委托路径对照

- Depends on: FM-004-U01 的 同主体可读原回执，跨组织读取被拒。
- AC: FM-004-AC-01、FM-004-AC-03、FM-004-AC-07。
- Files: F02、F01 · `tests/experiments/web-authority/`、`tests/experiments/web-authority.integration.test.ts`。以 `compareIngress` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察委托路径对照。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：用相同轨迹经独立接入进程传递最小授权上下文，撤权后复试。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：委托失联不放宽授权且不会补写。
- [x] Unit：FM-004-TC-03，按 T 使用 `tests/experiments/web-authority.integration.test.ts`。委托失联不放宽授权且不会补写。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-004-TC-10。从「委托路径对照」触发一次并观察「委托失联不放宽授权且不会补写」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测两组受理 p50/p95、重启到可查询时间及进程峰值。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同一请求在两个边界只允许提交一次，以原回执裁决。 检查 U02/after。
- [x] Commit/PR：FM-004-U02「委托路径对照」关联 FM-004，常规，建议第 2 顺位。已通过 PR #117 合并至 main，提交 466e549。远程 CI 未执行。

### U03 — 比较恢复与开销

- Depends on: FM-004-U02 的 委托失联不放宽授权且不会补写。
- AC: FM-004-AC-01、FM-004-AC-04、FM-004-AC-05、FM-004-AC-06、FM-004-AC-07、FM-004-AC-08。
- Files: F01 · `tests/experiments/web-authority.integration.test.ts`。以 `compareIngress` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察比较恢复与开销。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：逐请求关联两组错误数、进程峰值和恢复耗时，先判正确性再比较成本。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：对照信息不全时保留待验，不提前选型。
- [x] Unit：FM-004-TC-04，按 T 使用 `tests/experiments/web-authority.integration.test.ts`。对照信息不全时保留待验，不提前选型。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-004-TC-06。用两个测试组织和两个浏览器提交待办 71，在写入后切断连接并重启入口。逐组列出错误写入数、恢复时间、请求延迟分布、内存及运维步骤。交付可复跑推荐和适用条件，明确在线入口与 Authority 各自职责。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测两组受理 p50/p95、重启到可查询时间及进程峰值。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。 检查 U03/after。
- [x] Commit/PR：FM-004-U03「比较恢复与开销」关联 FM-004，常规，建议第 3 顺位。已通过 PR #117 合并至 main，提交 466e549。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-desktop-gateway.integration.test.ts`。核对 [`tests/core/application/cloud-desktop-gateway.integration.test.ts`](../../../tests/core/application/cloud-desktop-gateway.integration.test.ts#L19) 的 `cloud memory commands retain the original Work and never accept a caller owner`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/experiments/web-authority.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/experiments/web-authority.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 双浏览器与隔离业务宿主。为对照组分配独立进程和数据副本，核实测试主体。标清原型、夹具与正式服务的边界。 用两个测试组织和两个浏览器提交待办 71，在写入后切断连接并重启入口。逐组列出错误写入数、恢复时间、请求延迟分布、内存及运维步骤。交付可复跑推荐和适用条件，明确在线入口与 Authority 各自职责。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察两组受理 p50/p95、重启到可查询时间及进程峰值。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-desktop-gateway.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两个组织、同号待办 71、失联开关和相同负载轨迹。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-004/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-004/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-004-TC-01 | FM-004-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「cloud memory commands retain the original Work and never accept a caller owner」与当前入口，记录输入与原始结果 | 现象可归到 createCloudDesktopHandler 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-004-TC-01/` | PASS（隔离实验） |
| FM-004-TC-02 | FM-004-AC-02 | U01 | Integration · T | 用可信会话派生主体，记录授权撤销前后与写后断线的结果 | 同主体可读原回执，跨组织读取被拒 | 核对同进程受理原型前后的输入、输出和对象数量 | `U01/FM-004-TC-02/` | PASS（隔离实验） |
| FM-004-TC-03 | FM-004-AC-03 | U02 | Integration · T | 用相同轨迹经独立接入进程传递最小授权上下文，撤权后复试 | 委托失联不放宽授权且不会补写 | 核对委托路径对照前后的输入、输出和对象数量 | `U02/FM-004-TC-03/` | PASS（隔离实验） |
| FM-004-TC-04 | FM-004-AC-04 | U03 | Integration · T | 逐请求关联两组错误数、进程峰值和恢复耗时，先判正确性再比较成本 | 对照信息不全时保留待验，不提前选型 | 核对比较恢复与开销前后的输入、输出和对象数量 | `U03/FM-004-TC-04/` | PASS（隔离实验） |
| FM-004-TC-05 | FM-004-AC-05 | U03 | Regression · T | 在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。 | 伪造组织、撤销成员、重放旧请求或下游失联，均不得扩大权限、暴露凭据或产生第二份回执。未知结果须可按原请求查询。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-004-TC-05/` | PASS（隔离实验） |
| FM-004-TC-06 | FM-004-AC-06 | U03 | Live · L | 用两个测试组织和两个浏览器提交待办 71，在写入后切断连接并重启入口。逐组列出错误写入数、恢复时间、请求延迟分布、内存及运维步骤。交付可复跑推荐和适用条件，明确在线入口与 Authority 各自职责。 | 两组实验都保留原数据与拒绝数，未达标就不推荐。 | 在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。 | `U03/FM-004-TC-06/` | PASS（隔离实验） |
| FM-004-TC-07 | FM-004-AC-07 | U03 | Performance · P | 两组受理 p50/p95、重启到可查询时间及进程峰值。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-004-TC-07/` | PASS（隔离实验） |
| FM-004-TC-08 | FM-004-AC-08 | U01 | Contract · T | 核对 compareIngress(mode: embedded/delegated, principal: Principal, request: Key, todoId:Id) → {denied:Rev, duplicates:Rev, elapsedMs:Rev} 的输入类型与响应分支。同一测试票由两个组织访问，越权返回、重复写和投递到错误所有者的次数均为零。 | 同一请求在两个边界只允许提交一次，以原回执裁决。 | 错误不能绕过 原型验证负责人 的写入边界 | `U01/FM-004-TC-08/` | PASS（隔离实验） |
| FM-004-TC-09 | FM-004-AC-02 | U01 | Live · L | 在双浏览器与隔离业务宿主只驱动「同进程受理原型」的输入，保留原调用与目标身份 | 同主体可读原回执，跨组织读取被拒 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-004-TC-09/` | PASS（隔离实验） |
| FM-004-TC-10 | FM-004-AC-03 | U02 | Live · L | 在双浏览器与隔离业务宿主只驱动「委托路径对照」的输入，保留原调用与目标身份 | 委托失联不放宽授权且不会补写 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-004-TC-10/` | PASS（隔离实验） |
| FM-004-TC-11 | FM-004-AC-01 | U03 | Regression · R | 从基线入口重新驱动：在隔离原型比较同进程受理与独立接入进程委托。两组都从可信会话取得主体，仅传递最小授权。固定同一批次、账号、负载、失败顺序与存储副本。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。 | 两组实验都保留原数据与拒绝数，未达标就不推荐。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-004-TC-11/` | PASS（隔离实验） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-004-AC-01 | B · TC-01、R · TC-11 | 可信身份传递的原型结论。两组实验都保留原数据与拒绝数，未达标就不推荐。 | `U01/FM-004-TC-01/` | PASS（隔离实验） |
| FM-004-AC-02 | T · TC-02、L · TC-09 | 同主体可读原回执，跨组织读取被拒 | `U01/FM-004-TC-02/` | PASS（隔离实验） |
| FM-004-AC-03 | T · TC-03、L · TC-10 | 委托失联不放宽授权且不会补写 | `U02/FM-004-TC-03/` | PASS（隔离实验） |
| FM-004-AC-04 | T · TC-04 | 对照信息不全时保留待验，不提前选型 | `U03/FM-004-TC-04/` | PASS（隔离实验） |
| FM-004-AC-05 | T · TC-05 | 在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。 | `U03/FM-004-TC-05/` | PASS（隔离实验） |
| FM-004-AC-06 | L · TC-06 | 两组实验都保留原数据与拒绝数，未达标就不推荐。 同一请求在两个边界只允许提交一次，以原回执裁决。 | `U03/FM-004-TC-06/` | PASS（隔离实验） |
| FM-004-AC-07 | P · TC-07 | 在原业务约束内测量两组受理 p50/p95、重启到可查询时间及进程峰值，对比同场景基线。 | `U03/FM-004-TC-07/` | PASS（隔离实验） |
| FM-004-AC-08 | T · TC-08 | 同一测试票由两个组织访问，越权返回、重复写和投递到错误所有者的次数均为零。 | `U01/FM-004-TC-08/` | PASS（隔离实验） |

**本版回归。** 保留Web选型的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：Web选型。核对 `compareIngress`  的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-004/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| Web选型结果不一致 | 在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。 | 关闭两个试验入口并释放副本。正确性有一项失败即淘汰对应接法 | 回放原输入，确认两组实验都保留原数据与拒绝数，未达标就不推荐。 |
| 上下游不兼容 | compareIngress 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

关闭两个试验入口并释放副本。正确性有一项失败即淘汰对应接法。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。W0 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G2 契约。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
