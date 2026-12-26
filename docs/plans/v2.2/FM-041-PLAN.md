# PLAN — 按扩展依赖和实例状态控制启用停用与释放

> 任务 ID: FM-041 | 任务规格：[FM-041](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [GitHub #76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76)（唯一 Issue） | 实施计划：[PLAN.md](./FM-041-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #155](https://github.com/ChaoDiDiaoAA/Flowmate/pull/155) · 91ba364<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L436) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane K · 资源与执行负责人 · 随 W4 汇合（FM-027） · 验证排位 21 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留扩展实例的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 40。同轮隔离验证为 38。

- 目标：FM-041-AC-01 · 区分新配置和旧实例的扩展管理。依赖检查可复现，未确认停止的实例不会提前消失。
- 不做：不新增通用插件市场、绕过技能依赖。
- 当前实现证据：[`packages/core/src/extensions/service.ts`](../../../packages/core/src/extensions/service.ts#L14) 的 `createExtensionService`（L14）。同时检查[关联引用 apps/composition.ts:289](../../../apps/composition.ts#L289)。 演示可切换开关，正式系统必须区分后续装配与当前实例是否实际停止。
- 已确定方案：复用扩展清单，先查依赖技能与实际权限。启停影响后续请求，当前实例按请求停止、核验停止、释放依次处理。展示目标版本与处理结果。
- 受理与结果：`disposeExtension(instanceId:Key, rev:Rev) → {state:stopping/released}`。拟议端口，非已实现声明。区分选择配置和已运行实例。停用前检查引用技能，释放请求只发给原实例并等待停止回执。
- 边界：存在必需依赖时拒绝停用并列出阻塞技能。未确认停止时不释放，不以卸载页面充当停机。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“含强依赖的扩展、一个已启动实例、一次丢失的释放回执”复核 disposeExtension 能否满足原规格。配置修改不代替停止回执。保留旧实例身份到释放确认。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-041 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-041-AC-01 | [原文 L30](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L30) | 区分新配置和旧实例的扩展管理。依赖检查可复现，未确认停止的实例不会提前消失。 | U01、U02 | TC-01、TC-21 |
| FM-041-AC-02 | [原文 L30](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L30) | 仍有依赖时拒绝停用，解除后新请求不再装配 | U01 | TC-02、TC-20 |
| FM-041-AC-03 | [原文 L90](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L90) | 收到确认前仍显示占用，重复释放不产生第二个实例 | U02 | TC-03 |
| FM-041-AC-04 | [原文 L93](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L93) | 保留依赖该扩展的已授权技能并申请停用。应说明阻塞关系。断开停止回执后不得提前释放实例。 | U02 | TC-04 |
| FM-041-AC-05 | [原文 L92](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L92) | 依赖检查可复现，未确认停止的实例不会提前消失。 配置修改不代替停止回执。保留旧实例身份到释放确认。 | U02 | TC-05 |
| FM-041-AC-06 | [原文 L77](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L77) | 在原业务约束内测量配置切换延迟、停止到确认时间与残存实例数，对比同场景基线。 | U01、U02 | TC-06 |
| FM-041-AC-07 | [原文 L33](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L33) | 保留活动依赖时停用拒绝。断开回执后显示停止待查，实例未消失。 | U01、U02 | TC-07、TC-16、TC-17、TC-18 |
| FM-041-AC-08 | [原文 L80](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L80) | 丢失停止回执时不得提前显示已释放 | U02 | TC-08、TC-09 |
| FM-041-AC-09 | [原文 L50](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L50) | 扩展实例。同时展示已配置版本和在用实例 | U01、U02 | TC-10、TC-11 |
| FM-041-AC-10 | [原文 L51](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L51) | 调整启用。仍被强依赖时拒绝，旧实例不提前释放 | U01、U02 | TC-12、TC-13 |
| FM-041-AC-11 | [原文 L52](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L52) | 请求释放。按原实例查终态，丢回执不得重复释放 | U01、U02 | TC-14、TC-15 |
| FM-041-AC-12 | [原文 L18](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L18) | S16 · 停用不消除在途实例，强依赖可查 | U02 | TC-19 |

**前端交接 · 桌面、B 端 · 扩展实例管理**

- 组件化。拟用 `ExtensionStatus(items:Extension[], busy:boolean, disposeInstance)`。实例列表区分配置和实际状态，释放后停止订阅。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/extensions.tsx、apps/desktop/renderer/src/extensions.css。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-041.01、FM-041.02、FM-041.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。启停往返检查实例行和订阅数量。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/resources/extension-lifecycle.integration.test.ts` 中断言丢失停止回执时不得提前显示已释放。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md#L48)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-041.01 扩展实例 | `GET /api/v1/extensions` | 配置员 · — | `Page` | `200 items:Extension[] next:Cursor~` |
| FM-041.02 调整启用 | `PATCH /api/v1/extensions/{extensionId}` | 配置员 · K+V | `enabled:Bool` | `200 enabled:Bool rev:Rev` |
| FM-041.03 请求释放 | `POST /api/v1/extensions/{extensionId}/instances/{instanceId}/dispose` | 配置员 · K+V | `-` | `202 state:stopping/released` |

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-040](../../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-040](../../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) · [FM-040 计划](./FM-040-PLAN.md) | 按技能版本匹配的试用能力 | 17 个 ID 均有真实映射或明确缺口，缺口未解决不得验收。 | `docs/verification/issue-FM-040/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 分开选择与运行 | [FM-041](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) | W4 | FM-040 | F01、F05、F06 | 01、02、06、07、09、10、11 | 1 |
| U02 · 按实例确认释放 | [FM-041](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) | W4 | U01 | F02、F03、F04、F06 | 01、03、04、05、06、07、08、09、10、11、12 | 2 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 40"]:::gate
  U01["U01 分开选择与运行"]:::a
  G --> U01
  U02["U02 按实例确认释放"]:::verify
  U01 --> U02
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验分开选择与运行，缺 仍有依赖时拒绝停用，解除后新请求不再装配 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-038](../../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：03 可选工具回归、10 权限 → 40–42 技能、扩展与委派 → 49。独立工具清单及设备预算，不改公共注册入口。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：分开选择与运行 → 按实例确认释放。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/extensions/service.ts`](../../../packages/core/src/extensions/service.ts#L14) | `createExtensionService` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/extensions.tsx`](../../../apps/desktop/renderer/src/extensions.tsx#L14) | `ExtensionsPage` · U02 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/extensions.css`](../../../apps/desktop/renderer/src/extensions.css#L1) | `.extensions-workbench` · U02 |
| F04 | 拟新增目录 | `apps/web/src/extensions/` | `ExtensionStatus` · U02 |
| F05 | 拟新增目录 | `apps/web-api/src/extensions/` | `disposeExtension` · U01 |
| F06 | 拟新增文件 | `tests/resources/extension-lifecycle.integration.test.ts` | `FM-041 行为用例` · U01、U02 |

3 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 分开选择与运行

- Depends on: 核对 FM-040 和本章准入，留存 B 的原始退出码。
- AC: FM-041-AC-01、FM-041-AC-02、FM-041-AC-06、FM-041-AC-07、FM-041-AC-09、FM-041-AC-10、FM-041-AC-11。
- Files: F01、F05、F06 · `packages/core/src/extensions/service.ts`、`apps/web-api/src/extensions/`、`tests/resources/extension-lifecycle.integration.test.ts`。核对 `createExtensionService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察分开选择与运行。演示可切换开关，正式系统必须区分后续装配与当前实例是否实际停止。
- [x] Build：检查当前技能的强依赖，按版本更新选择，不代替旧实例停止。核对 `disposeExtension` 的现有与拟议字段，先加失败断言。
- [x] Observable result：仍有依赖时拒绝停用，解除后新请求不再装配。
- [x] Unit：FM-041-TC-02，按 T 使用 `tests/resources/extension-lifecycle.integration.test.ts`。仍有依赖时拒绝停用，解除后新请求不再装配。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-041-TC-20。从「分开选择与运行」触发一次并观察「仍有依赖时拒绝停用，解除后新请求不再装配」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测配置切换延迟、停止到确认时间与残存实例数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，存在必需依赖时拒绝停用并列出阻塞技能。未确认停止时不释放，不以卸载页面充当停机。 检查 U01/after。
- [x] Commit/PR：FM-041-U01「分开选择与运行」关联 FM-041，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 按实例确认释放

- Depends on: FM-041-U01 的 仍有依赖时拒绝停用，解除后新请求不再装配。
- AC: FM-041-AC-01、FM-041-AC-03、FM-041-AC-04、FM-041-AC-05、FM-041-AC-06、FM-041-AC-07、FM-041-AC-08、FM-041-AC-09、FM-041-AC-10、FM-041-AC-11、FM-041-AC-12。
- Files: F02、F03、F04、F06 · `apps/desktop/renderer/src/extensions.tsx`、`apps/desktop/renderer/src/extensions.css`、`apps/web/src/extensions/`、`tests/resources/extension-lifecycle.integration.test.ts`。核对 `ExtensionsPage`、`.extensions-workbench` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察按实例确认释放。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：原实例请求停止后断线并重读，分别显示配置与实例状态。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：收到确认前仍显示占用，重复释放不产生第二个实例。
- [x] Unit：FM-041-TC-03，按 T 使用 `tests/resources/extension-lifecycle.integration.test.ts`。收到确认前仍显示占用，重复释放不产生第二个实例。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-041-TC-05。在测试会话加载发票核对扩展，尝试带依赖停用。解除依赖后确认新请求不再装配。旧实例停止时中断连接，查回停止结果前不得显示已释放。 记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测配置切换延迟、停止到确认时间与残存实例数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，保留依赖该扩展的已授权技能并申请停用。应说明阻塞关系。断开停止回执后不得提前释放实例。 检查 U02/after。
- [x] Commit/PR：FM-041-U02「按实例确认释放」关联 FM-041，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/extensions/extensions.integration.test.ts`。核对 [`tests/core/extensions/extensions.integration.test.ts`](../../../tests/core/extensions/extensions.integration.test.ts#L38) 的 `requires actual invoice extension selection and eligibility for an evaluation Hook profile`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/resources/extension-lifecycle.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/resources/extension-lifecycle.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在测试会话加载发票核对扩展，尝试带依赖停用。解除依赖后确认新请求不再装配。旧实例停止时中断连接，查回停止结果前不得显示已释放。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察配置切换延迟、停止到确认时间与残存实例数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/extensions/extensions.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：含强依赖的扩展、一个已启动实例、一次丢失的释放回执。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-041/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-041/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-041-TC-01 | FM-041-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「requires actual invoice extension selection and eligibility for an evaluation Hook profile」与当前入口，记录输入与原始结果 | 现象可归到 createExtensionService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-041-TC-01/` | 隔离验证，见记录 |
| FM-041-TC-02 | FM-041-AC-02 | U01 | Unit · T | 检查当前技能的强依赖，按版本更新选择，不代替旧实例停止 | 仍有依赖时拒绝停用，解除后新请求不再装配 | 核对分开选择与运行前后的输入、输出和对象数量 | `U01/FM-041-TC-02/` | 隔离验证，见记录 |
| FM-041-TC-03 | FM-041-AC-03 | U02 | Integration · T | 原实例请求停止后断线并重读，分别显示配置与实例状态 | 收到确认前仍显示占用，重复释放不产生第二个实例 | 核对按实例确认释放前后的输入、输出和对象数量 | `U02/FM-041-TC-03/` | 隔离验证，见记录 |
| FM-041-TC-04 | FM-041-AC-04 | U02 | Regression · T | 保留依赖该扩展的已授权技能并申请停用。应说明阻塞关系。断开停止回执后不得提前释放实例。 | 存在必需依赖时拒绝停用并列出阻塞技能。未确认停止时不释放，不以卸载页面充当停机。 | 禁止把未确认的效果当作可重试失败 | `U02/FM-041-TC-04/` | 隔离验证，见记录 |
| FM-041-TC-05 | FM-041-AC-05 | U02 | Live · L | 在测试会话加载发票核对扩展，尝试带依赖停用。解除依赖后确认新请求不再装配。旧实例停止时中断连接，查回停止结果前不得显示已释放。 | 依赖检查可复现，未确认停止的实例不会提前消失。 | 保留依赖该扩展的已授权技能并申请停用。应说明阻塞关系。断开停止回执后不得提前释放实例。 | `U02/FM-041-TC-05/` | 隔离验证，见记录 |
| FM-041-TC-06 | FM-041-AC-06 | U02 | Performance · P | 配置切换延迟、停止到确认时间与残存实例数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U02/FM-041-TC-06/` | 隔离验证，见记录 |
| FM-041-TC-07 | FM-041-AC-07 | U01 | Contract · T | 核对 disposeExtension(instanceId:Key, rev:Rev) → {state:stopping/released} 的输入类型与响应分支。保留活动依赖时停用拒绝。断开回执后显示停止待查，实例未消失。 | 配置修改不代替停止回执。保留旧实例身份到释放确认。 | 错误不能绕过 资源与执行负责人 的写入边界 | `U01/FM-041-TC-07/` | 隔离验证，见记录 |
| FM-041-TC-08 | FM-041-AC-08 | U02 | UI · T | 扩展实例管理：disposeInstance，另触发取消或失权 | 丢失停止回执时不得提前显示已释放 | 实例列表区分配置和实际状态，释放后停止订阅 | `U02/FM-041-TC-08/` | 隔离验证，见记录 |
| FM-041-TC-09 | FM-041-AC-08 | U02 | Live · L | 用真实终端复核 ExtensionStatus，记录对照变体、焦点、回退和重连 | FM-041.01、FM-041.02、FM-041.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U02/FM-041-TC-09/` | 隔离验证，见记录 |
| FM-041-TC-10 | FM-041-AC-09 | U01 | Contract · T | FM-041.01 GET /api/v1/extensions。按原规格样例发送，角色为配置员，按登录或只读条件 | 200 items:Extension[] next:Cursor~。同时展示已配置版本和在用实例 | 读取不新增业务记录 | `U01/FM-041-TC-10/` | 隔离验证，见记录 |
| FM-041-TC-11 | FM-041-AC-09 | U02 | Integration · L | FM-041.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U02/FM-041-TC-11/` | 隔离验证，见记录 |
| FM-041-TC-12 | FM-041-AC-10 | U01 | Contract · T | FM-041.02 PATCH /api/v1/extensions/{extensionId}。按原规格样例发送，角色为配置员，原请求键 K、当前版本 V | 200 enabled:Bool rev:Rev。仍被强依赖时拒绝，旧实例不提前释放 | 只允许受理该次意图 | `U01/FM-041-TC-12/` | 隔离验证，见记录 |
| FM-041-TC-13 | FM-041-AC-10 | U02 | Integration · L | FM-041.02 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U02/FM-041-TC-13/` | 隔离验证，见记录 |
| FM-041-TC-14 | FM-041-AC-11 | U01 | Contract · T | FM-041.03 POST /api/v1/extensions/{extensionId}/instances/{instanceId}/dispose。按原规格样例发送，角色为配置员，原请求键 K、当前版本 V | 202 state:stopping/released。按原实例查终态，丢回执不得重复释放 | 只允许受理该次意图 | `U01/FM-041-TC-14/` | 隔离验证，见记录 |
| FM-041-TC-15 | FM-041-AC-11 | U02 | Integration · L | FM-041.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U02/FM-041-TC-15/` | 隔离验证，见记录 |
| FM-041-TC-16 | FM-041-AC-07 | U02 | Contract · T | 由 window.flowmate.listExtensions 走 flowmate:list-extensions，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 扩展实例 的实际结果 | 禁止把旧连接回包注入新目标 | `U02/FM-041-TC-16/` | 隔离验证，见记录 |
| FM-041-TC-17 | FM-041-AC-07 | U02 | Contract · T | 由 window.flowmate.updateExtensionSelection 走 flowmate:update-extension-selection，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 扩展实例 的实际结果 | 禁止把旧连接回包注入新目标 | `U02/FM-041-TC-17/` | 隔离验证，见记录 |
| FM-041-TC-18 | FM-041-AC-07 | U02 | Contract · T | 由 window.flowmate.disposeSessionExtensions 走 flowmate:dispose-session-extensions，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 扩展实例 的实际结果 | 禁止把旧连接回包注入新目标 | `U02/FM-041-TC-18/` | 隔离验证，见记录 |
| FM-041-TC-19 | FM-041-AC-12 | U02 | E2E · L | S16 扩展 · 扩展变更影响单。我要停用发票核对扩展。请分别说明对已运行会话、下次请求和所依赖技能的影响，并列出安全操作顺序。 | 停用不消除在途实例，强依赖可查 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U02/FM-041-TC-19/` | 隔离验证，见记录 |
| FM-041-TC-20 | FM-041-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web只驱动「分开选择与运行」的输入，保留原调用与目标身份 | 仍有依赖时拒绝停用，解除后新请求不再装配 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-041-TC-20/` | 隔离验证，见记录 |
| FM-041-TC-21 | FM-041-AC-01 | U02 | Regression · R | 从基线入口重新驱动：复用扩展清单，先查依赖技能与实际权限。启停影响后续请求，当前实例按请求停止、核验停止、释放依次处理。展示目标版本与处理结果。 | 依赖检查可复现，未确认停止的实例不会提前消失。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U02/FM-041-TC-21/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-041-AC-01 | B · TC-01、R · TC-21 | 区分新配置和旧实例的扩展管理。依赖检查可复现，未确认停止的实例不会提前消失。 | `U01/FM-041-TC-01/` | 隔离验证，见记录 |
| FM-041-AC-02 | T · TC-02、L · TC-20 | 仍有依赖时拒绝停用，解除后新请求不再装配 | `U01/FM-041-TC-02/` | 隔离验证，见记录 |
| FM-041-AC-03 | T · TC-03 | 收到确认前仍显示占用，重复释放不产生第二个实例 | `U02/FM-041-TC-03/` | 隔离验证，见记录 |
| FM-041-AC-04 | T · TC-04 | 保留依赖该扩展的已授权技能并申请停用。应说明阻塞关系。断开停止回执后不得提前释放实例。 | `U02/FM-041-TC-04/` | 隔离验证，见记录 |
| FM-041-AC-05 | L · TC-05 | 依赖检查可复现，未确认停止的实例不会提前消失。 配置修改不代替停止回执。保留旧实例身份到释放确认。 | `U02/FM-041-TC-05/` | 隔离验证，见记录 |
| FM-041-AC-06 | P · TC-06 | 在原业务约束内测量配置切换延迟、停止到确认时间与残存实例数，对比同场景基线。 | `U02/FM-041-TC-06/` | 隔离验证，见记录 |
| FM-041-AC-07 | T · TC-07、T · TC-16、T · TC-17、T · TC-18 | 保留活动依赖时停用拒绝。断开回执后显示停止待查，实例未消失。 | `U01/FM-041-TC-07/` | 隔离验证，见记录 |
| FM-041-AC-08 | T · TC-08、L · TC-09 | 丢失停止回执时不得提前显示已释放 | `U02/FM-041-TC-08/` | 隔离验证，见记录 |
| FM-041-AC-09 | T · TC-10、L · TC-11 | 扩展实例。同时展示已配置版本和在用实例 | `U01/FM-041-TC-10/` | 隔离验证，见记录 |
| FM-041-AC-10 | T · TC-12、L · TC-13 | 调整启用。仍被强依赖时拒绝，旧实例不提前释放 | `U01/FM-041-TC-12/` | 隔离验证，见记录 |
| FM-041-AC-11 | T · TC-14、L · TC-15 | 请求释放。按原实例查终态，丢回执不得重复释放 | `U01/FM-041-TC-14/` | 隔离验证，见记录 |
| FM-041-AC-12 | L · TC-19 | S16 · 停用不消除在途实例，强依赖可查 | `U02/FM-041-TC-19/` | 隔离验证，见记录 |

**本版回归。** 保留扩展实例的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·扩展、B 端·扩展。核对 `disposeExtension` 及 FM-041.01、FM-041.02、FM-041.03 的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-041/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 扩展实例结果不一致 | 保留依赖该扩展的已授权技能并申请停用。应说明阻塞关系。断开停止回执后不得提前释放实例。 | 阻止新装配并保留未停稳实例，按原实例号回查后再恢复授权配置 | 回放原输入，确认依赖检查可复现，未确认停止的实例不会提前消失。 |
| 上下游不兼容 | disposeExtension 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 扩展实例管理交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 丢失停止回执时不得提前显示已释放 |

阻止新装配并保留未停稳实例，按原实例号回查后再恢复授权配置。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W4 汇合（FM-027）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
