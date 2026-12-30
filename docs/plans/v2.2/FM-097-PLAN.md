# PLAN — 接通企业工作台资料台账和批次指派

> 任务 ID: FM-097 | 任务规格：[FM-097](../../issue/FM-097-接通企业工作台资料台账和批次指派.md) [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239)（唯一 Issue） | 实施计划：[FM-097-PLAN.md](./FM-097-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W14 · M4 · W14-B · 企业端负责人 · R61 · G21 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-097-AC-01。按同一币种、批次和可见范围拉取汇总和逐票明细。接入资料登记、版本复核、逐票处置、指派与撤权。团队入口只交付已确认的事项权限。
- 失败与恢复：FM-097-AC-02。重选同一票、旧版本决定和越权指派均不得新增写入。切组织后旧游标不可用。仅有 finance 时不能获得 reviewer 权限。
- 不做：不开放全部通讯录，不把页面八行样例当作 API 分页上限。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`apps/web-api/src/ledger/handler.ts:5`](../../../apps/web-api/src/ledger/handler.ts#L5) `createLedgerRoute`、[`apps/web-api/src/assignments/handler.ts:19`](../../../apps/web-api/src/assignments/handler.ts#L19) `createAssignmentRoute`。B 端汇总、资料、台账和批次路由仍显示占位，已有组件尚未组成完整办理路径。[候选验证记录](../../verification/issue-FM-097/business-ledger/windows-20261228-2223/results.md)。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。主责入口为 B-01、B-02、B-03、B-04。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。GET /api/v1/ledger?currency=CNY 支持 workId、q、cursor。POST /api/v1/works 传 personalAgentId、expectedAgentRevision、goal、documents。PATCH /api/v1/works/{id}/items/{item}/todos/{todo} 传 assigneeId。POST W/invoices/{id}/reviews 另验 reviewer。
- 权限与状态：业务写入校验同源、CSRF、主体和原幂等键。版本写入带加双引号的 `If-Match`，有正文修订时两者一致。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[B-01 工作台 · 企业工作台 · 24:45](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45)、[B-02 资料库 · 企业工作台 · 24:64](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-64)、[B-03 发票台账 · 企业工作台 · 24:69](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-69)、[B-04 批量事项 · 企业工作台 · 24:94](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94)、[B-04 事项指派 · 24:110](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-090](./FM-090-PLAN.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232)。按总控回查合并记录与可复验证据。 本波入口为 G19。后继为 [FM-098](./FM-098-PLAN.md) [#240](https://github.com/ChaoDiDiaoAA/Flowmate/issues/240)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 核对同币种批次与逐票来源 | [FM-097](../../issue/FM-097-接通企业工作台资料台账和批次指派.md) [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239) | W14 | FM-090 | F1、F2、F3、F4、F8 | FM-097-AC-01 | 1 · 先交可复测结果 |
| U02 · 接入逐票决定和指派 | [FM-097](../../issue/FM-097-接通企业工作台资料台账和批次指派.md) [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239) | W14 | U01 交证 | F5、F6、F7、F8 | FM-097-AC-01、FM-097-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G19 · 批准与基线"] --> B["U01 · 核对同币种批次与逐票来源"]
  B --> C["U02 · 接入逐票决定和指派"]
  C --> D["G21 · 交给 FM-104"]
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
  class A gate;
  class B a;
  class C b;
  class D verify;
```

- 阻断步骤：核对 Issue、独立 PLAN 批准、所有前置、运行实例与输入样本。G19 → G21 · FM-104。三端三十九个主入口与三个合并路由核验，个人和团队隔离。
- 并行工作流：候选兄弟为 [FM-091](./FM-091-PLAN.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233)、[FM-092](./FM-092-PLAN.md) [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234)、[FM-093](./FM-093-PLAN.md) [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235)、[FM-094](./FM-094-PLAN.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236)、[FM-095](./FM-095-PLAN.md) [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237)、[FM-096](./FM-096-PLAN.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238)、[FM-100](./FM-100-PLAN.md) [#242](https://github.com/ChaoDiDiaoAA/Flowmate/issues/242)、[FM-101](./FM-101-PLAN.md) [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243)、[FM-102](./FM-102-PLAN.md) [#244](https://github.com/ChaoDiDiaoAA/Flowmate/issues/244)、[FM-103](./FM-103-PLAN.md) [#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245)。本轮建议与 [FM-091](./FM-091-PLAN.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233) 分开验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：W14-B。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“核对同币种批次与逐票来源”，U02 复用结果并验证“接入逐票决定和指派”。U01、U02 在同一任务分支顺序验收，已通过 [PR #280](https://github.com/ChaoDiDiaoAA/Flowmate/pull/280) 交付，关联 [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239)。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | `apps/web/src/routes/b/ledger/` | 拟新增 | U01 |
| F2 | `apps/web/src/components/b/intake/` | 拟新增 | U01 |
| F3 | [`apps/web/src/ledger/`](../../../apps/web/src/ledger/) | 限定目录内相关组件或配方 | U01 |
| F4 | [`apps/web/src/materials/`](../../../apps/web/src/materials/) | 限定目录内相关组件或配方 | U01 |
| F5 | [`apps/web/src/works/`](../../../apps/web/src/works/) | 限定目录内相关组件或配方 | U02 |
| F6 | [`apps/web/src/disposition/`](../../../apps/web/src/disposition/) | 限定目录内相关组件或配方 | U02 |
| F7 | [`apps/web/src/batch-controls/`](../../../apps/web/src/batch-controls/) | 限定目录内相关组件或配方 | U02 |
| F8 | `tests/web/business-ledger.integration.test.ts` | 拟新增 | U01 → U02 |

仅允许改动表中与本项直接相关的内容。其他源码、回归入口及设计稿只读。依赖交付后先复核文件是否已存在。共享导出、注册或迁移超出表内范围时停止并交接。

## 3. 可验证实施单元（每个 U/PR 复制一份）

以下命令在仓库根目录按阶段执行。先用 `git status --short --branch`、`git rev-parse HEAD`、`bun --version` 和 `node --version` 记录实际版本。使用本机默认 Bun。编制基线与实施时 main 有差异时先复核受影响契约。

**基线命令**　先运行已有回归，记录原行为及失败。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/finance/ledger-amounts.integration.test.ts
```

**候选验证命令**　仅在责任单元内补齐拟新增测试。以下为 U02 的完整检查，U01 仅运行自己已具备条件的检查。逐条检查退出码，失败即停。共享构建、窗口和全套检查由协调员串行执行。

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/web/business-ledger.integration.test.ts ./tests/finance/ledger-amounts.integration.test.ts
bun --no-env-file run --cwd apps/web build
```

### U01 — 核对同币种批次与逐票来源

- Depends on: [FM-090](./FM-090-PLAN.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232)。核对前置证据、输入角色及可复现版本。
- AC: FM-097-AC-01
- Files: F1、F2、F3、F4、F8。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/finance/ledger-amounts.integration.test.ts`。B 端汇总、资料、台账和批次路由仍显示占位，已有组件尚未组成完整办理路径。对照数据见运行记录。
- [x] Build：从企业台账钻取批次和票项，按币种、查询条件和当前作用域绑定游标，核对资料版本。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：切换筛选后已接受项只计一次，待补项未提前进入交付金额。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/business-ledger.integration.test.ts ./tests/finance/ledger-amounts.integration.test.ts`。断言切换筛选后已接受项只计一次，待补项未提前进入交付金额。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。从企业台账钻取批次和票项，按币种、查询条件和当前作用域绑定游标，核对资料版本。 检查 FM-097-TC-01，证据存 `U01/FM-097-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。Network 测汇总到明细耗时、页请求和重复行数。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若同一票重复计入或越权创建指派数大于 0，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不开放全部通讯录，不把页面八行样例当作 API 分页上限。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 接入逐票决定和指派

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-097-AC-01、FM-097-AC-02
- Files: F5、F6、F7、F8。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/business-ledger.integration.test.ts ./tests/finance/ledger-amounts.integration.test.ts`。复验 U01。切换筛选后已接受项只计一次，待补项未提前进入交付金额。对照数据见运行记录。
- [x] Build：将指派与复核角色分开校验。重复选择、换组织和旧版提交时核对实际写入与游标失效。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：重选同一票、旧版本决定和越权指派均不得新增写入。切组织后旧游标不可用。仅有 finance 时不能获得 reviewer 权限。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/business-ledger.integration.test.ts ./tests/finance/ledger-amounts.integration.test.ts`。逐一断言 FM-097-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。在 Chrome 创建批次 07。按新版情景核对 A-001 已接受 11300 分，B-002 待补。由汇总钻取、切筛选、指派再返回，已接受金额只计算一次。 随后逐一注入 FM-097-AC-02 所列故障，每次还原同一初始状态。 检查 FM-097-TC-02，证据存 `U02/FM-097-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。Network 测汇总到明细耗时、页请求和重复行数。若同一票重复计入或越权创建指派数大于 0，判失败。按 FM-097-TC-03 留存两组结果。
- [x] Regression：还原合法输入再重走原路径。切换筛选后已接受项只计一次，待补项未提前进入交付金额。 提交给 [FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)。局部验证不放行 G21。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。按本轮授权由 Agent 实机操作并核对结果。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-097/business-ledger/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-097-AC-01 | 在 Chrome 创建批次 07。按新版情景核对 A-001 已接受 11300 分，B-002 待补。由汇总钻取、切筛选、指派再返回，已接受金额只计算一次。 | 切换筛选后已接受项只计一次，待补项未提前进入交付金额。 | `U02/FM-097-TC-01/`、`U02/FM-097-TC-04/` | 局部通过 |
| FM-097-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 重选同一票、旧版本决定和越权指派均不得新增写入。切组织后旧游标不可用。仅有 finance 时不能获得 reviewer 权限。 | `U02/FM-097-TC-02/` | 局部通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-097-TC-01 | FM-097-AC-01 | U01 → U02 | 定向测试与正向实机 | 在 Chrome 创建批次 07。按新版情景核对 A-001 已接受 11300 分，B-002 待补。由汇总钻取、切筛选、指派再返回，已接受金额只计算一次。 | 切换筛选后已接受项只计一次，待补项未提前进入交付金额。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-097-TC-01/`、`U02/FM-097-TC-01/` | 局部通过 |
| FM-097-TC-02 | FM-097-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 重选同一票、旧版本决定和越权指派均不得新增写入。切组织后旧游标不可用。仅有 finance 时不能获得 reviewer 权限。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-097-TC-02/` | 局部通过 |
| FM-097-TC-03 | FM-097-AC-01 | U01 → U02 | 性能对照 | Network 测汇总到明细耗时、页请求和重复行数。按 U01 的样本分组。 | 失败条件为同一票重复计入或越权创建指派数大于 0。 | 候选和 main 分目录，不混用版本。 | `U01/FM-097-TC-03/`、`U02/FM-097-TC-03/` | 局部通过 |
| FM-097-TC-04 | FM-097-AC-01、FM-097-AC-02 | U02 | 恢复与回归 | 还原合法输入再重走原路径。切换筛选后已接受项只计一次，待补项未提前进入交付金额。 | 恢复后按原对象和版本核对，状态符合 FM-097-AC-01，无越权与重复副作用。 | 记录清理后复查结果与未测项。 | `U02/FM-097-TC-04/` | 局部通过 |

- 隔离环境与 fixture：Chrome 正式构建。用 FM-097 专属临时根、随机回环端口、隔离身份与合成业务对象。从隔离的正式 Web 构建进入同源测试服务。先验 /api/v1/me 的内容类型、有效期及访问范围。用独立浏览器上下文分别加载获准角色和失权角色。
- 本项不得抢写共享路由。在独占页面验证业务，未注册的正式深链记待集成。FM-104 完成统一挂载后按原 TC 复跑，G21 前不得计为整端通过。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：未验证范围见本次实测记录。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/web-and-access.md)，核查“接通企业工作台资料台账和批次指派”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W14 · M4 收口或对应大功能完成后，由 [FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。提交给 [FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)。局部验证不放行 G21。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：用单一正式构建核对 39 个主入口和 3 个合并路由。B 与个人数据分开，手机验证补件、弱网恢复及返回原会话。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-104/outer-loop/`。
- Triage：对照深链、刷新、撤权及触控配方。记录合并路由归宿，模拟视口与实体设备分列。仅阻断 G21 所需后继。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] [PR #280](https://github.com/ChaoDiDiaoAA/Flowmate/pull/280) · a3792e3 · 主线 4 项通过，54 个断言。页面独立交付，正式路由和共享样式由 G21 统一验收。#239 已关闭，远程 CI 未执行。[实测记录](../../verification/issue-FM-097/business-ledger/windows-20261228-2223/results.md)

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 重选同一票、旧版本决定和越权指派均不得新增写入。切组织后旧游标不可用。仅有 finance 时不能获得 reviewer 权限。 | 停用写入口并回到原台账，按处置凭证复读，不重放批次。 | 切换筛选后已接受项只计一次，待补项未提前进入交付金额。复跑 FM-097-TC-02。 |
| 性能或资源回退 | 同一票重复计入或越权创建指派数大于 0。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-097-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-097-TC-04 核对 G21 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue、PLAN 和 DAG 已确认，按本轮授权执行。
- [x] 前置依赖、环境与验证基线就绪。需核对 G19 和全部直接前置的有效证据。
- 执行授权：责任角色为企业端负责人。2026-12-28 编制，用户已确认恢复 Goal，授权认领、提交、推送、合并及关闭。远程 CI 未执行。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。局部完成后向 FM-104 移交本项证据与缺口。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
