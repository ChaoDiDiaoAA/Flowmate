# PLAN — 接入桌面配置与评测并验收十四个入口

> 任务 ID: FM-096 | 任务规格：[FM-096](../../issue/FM-096-接入桌面配置与评测并验收十四个入口.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238)（唯一 Issue） | 实施计划：[FM-096-PLAN.md](./FM-096-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W13 · M3 · W13-G20 · 桌面集成协调员 · R67 · G20 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-096-AC-01。核对模型连接、评测、提示词版本、技能范围和扩展实例。接收 91 的 App 写权后完成 92～95 挂载，逐一复核 DT-01 至 DT-14。
- 失败与恢复：FM-096-AC-02。断开供应商、取消试验、提交旧版和释放使用中实例。保留已完成样本，未评分不填零。桌面启动、记录、事项、原件与研究复验后才通过 G20。
- 不做：不引入新模型计费策略，不替 Web 端做验收。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`apps/desktop/renderer/src/evaluation.tsx:479`](../../../apps/desktop/renderer/src/evaluation.tsx#L479) `EvaluationPage`。配置页面与桌面主工作流分属不同组件，局部通过仍可能留下断开的快捷入口。[候选验证记录](../../verification/issue-FM-096/desktop-delivery/windows-20261229-0032/results.md)。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。主责入口为 DT-09、DT-10、DT-11、DT-12、DT-13。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：listModelCatalog、callProvider、saveSettings 按用途生效。previewEvaluation、startEvaluation、cancelEvaluation、exportEvaluation 分别核对试验号。调用 queryRunResources、listResources、disposeSessionExtensions 不改变旧运行绑定。
- 权限与状态：桌面只走已注册的受限 IPC。回复须属于当前窗口、宿主代次和业务对象，过期响应直接丢弃。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[DT-09 模型 · 桌面端 · 31:255](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255)、[DT-10 评测 · 桌面端 · 31:266](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-266)、[DT-11 提示词 · 桌面端 · 31:283](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-283)、[DT-12 技能 · 桌面端 · 31:294](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-294)、[DT-13 扩展 · 桌面端 · 31:303](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-303)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-091](./FM-091-PLAN.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233)、[FM-092](./FM-092-PLAN.md) [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234)、[FM-093](./FM-093-PLAN.md) [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235)、[FM-094](./FM-094-PLAN.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236)、[FM-095](./FM-095-PLAN.md) [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237)。按总控回查合并记录与可复验证据。 本波入口为 G19。后继为 [FM-105](./FM-105-PLAN.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247)、[FM-106](./FM-106-PLAN.md) [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248)、[FM-107](./FM-107-PLAN.md) [#249](https://github.com/ChaoDiDiaoAA/Flowmate/issues/249)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 核对配置、评测与资源版本 | [FM-096](../../issue/FM-096-接入桌面配置与评测并验收十四个入口.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) | W13 | FM-091、FM-092、FM-093、FM-094、FM-095 | F1、F2、F3、F4、F5、F6、F7、F8、F11 | FM-096-AC-01 | 1 · 先交可复测结果 |
| U02 · 合并桌面入口与完整窗口验证 | [FM-096](../../issue/FM-096-接入桌面配置与评测并验收十四个入口.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) | W13 | U01 交证 | F9、F10 | FM-096-AC-01、FM-096-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G19 · 批准与基线"] --> B["U01 · 核对配置、评测与资源版本"]
  B --> C["U02 · 合并桌面入口与完整窗口验证"]
  C --> D["G20 · 外环收口"]
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
  class A gate;
  class B a;
  class C b;
  class D verify;
```

- 阻断步骤：核对 Issue、独立 PLAN 批准、所有前置、运行实例与输入样本。G19 → G20 · FM-096。真实 Electron 十四入口及设备和恢复路径通过。
- 并行工作流：候选兄弟为 [FM-097](./FM-097-PLAN.md) [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239)、[FM-098](./FM-098-PLAN.md) [#240](https://github.com/ChaoDiDiaoAA/Flowmate/issues/240)、[FM-099](./FM-099-PLAN.md) [#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241)、[FM-100](./FM-100-PLAN.md) [#242](https://github.com/ChaoDiDiaoAA/Flowmate/issues/242)、[FM-101](./FM-101-PLAN.md) [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243)、[FM-102](./FM-102-PLAN.md) [#244](https://github.com/ChaoDiDiaoAA/Flowmate/issues/244)、[FM-103](./FM-103-PLAN.md) [#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245)、[FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)。本轮单独验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：桌面出口。FM-091 结束写入后向 FM-096 移交 apps/desktop/renderer/src/app.tsx。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“核对配置、评测与资源版本”，U02 复用结果并验证“合并桌面入口与完整窗口验证”。U01、U02 在同一任务分支顺序验收，已通过 [PR #282](https://github.com/ChaoDiDiaoAA/Flowmate/pull/282) 交付，关联 [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238)。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | [`apps/desktop/renderer/src/model-manager.tsx`](../../../apps/desktop/renderer/src/model-manager.tsx) | 已有，按需修改 | U01 |
| F2 | [`apps/desktop/renderer/src/evaluation.tsx`](../../../apps/desktop/renderer/src/evaluation.tsx) | 已有，按需修改 | U01 |
| F3 | [`apps/desktop/renderer/src/evaluation-loop.tsx`](../../../apps/desktop/renderer/src/evaluation-loop.tsx) | 已有，按需修改 | U01 |
| F4 | [`apps/desktop/renderer/src/evaluation-models.tsx`](../../../apps/desktop/renderer/src/evaluation-models.tsx) | 已有，按需修改 | U01 |
| F5 | [`apps/desktop/renderer/src/prompt.tsx`](../../../apps/desktop/renderer/src/prompt.tsx) | 已有，按需修改 | U01 |
| F6 | [`apps/desktop/renderer/src/prompt-optimizer.tsx`](../../../apps/desktop/renderer/src/prompt-optimizer.tsx) | 已有，按需修改 | U01 |
| F7 | [`apps/desktop/renderer/src/skills.tsx`](../../../apps/desktop/renderer/src/skills.tsx) | 已有，按需修改 | U01 |
| F8 | [`apps/desktop/renderer/src/extensions.tsx`](../../../apps/desktop/renderer/src/extensions.tsx) | 已有，按需修改 | U01 |
| F9 | [`apps/desktop/renderer/src/app.tsx`](../../../apps/desktop/renderer/src/app.tsx) | 已有，按需修改 | U02 |
| F10 | [`tests/desktop/desktop.e2e.test.ts`](../../../tests/desktop/desktop.e2e.test.ts) | 已有，按需修改 | U02 |
| F11 | `tests/desktop/desktop-delivery.integration.test.ts` | 拟新增 | U01 |

仅允许改动表中与本项直接相关的内容。其他源码、回归入口及设计稿只读。依赖交付后先复核文件是否已存在。共享导出、注册或迁移超出表内范围时停止并交接。

## 3. 可验证实施单元（每个 U/PR 复制一份）

以下命令在仓库根目录按阶段执行。先用 `git status --short --branch`、`git rev-parse HEAD`、`bun --version` 和 `node --version` 记录实际版本。使用本机默认 Bun。编制基线与实施时 main 有差异时先复核受影响契约。

**基线命令**　先运行已有回归，记录原行为及失败。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-large-records.integration.test.ts
```

**候选验证命令**　仅在责任单元内补齐拟新增测试。以下为 U02 的完整检查，U01 仅运行自己已具备条件的检查。逐条检查退出码，失败即停。共享构建、窗口和全套检查由协调员串行执行。

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-delivery.integration.test.ts ./tests/desktop/evaluation-large-records.integration.test.ts
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts desktop
node node_modules/@playwright/test/cli.js test tests/desktop/desktop.e2e.test.ts --workers=1 --reporter=list
```

### U01 — 核对配置、评测与资源版本

- Depends on: [FM-091](./FM-091-PLAN.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233)、[FM-092](./FM-092-PLAN.md) [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234)、[FM-093](./FM-093-PLAN.md) [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235)、[FM-094](./FM-094-PLAN.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236)、[FM-095](./FM-095-PLAN.md) [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237)。核对前置证据、输入角色及可复现版本。
- AC: FM-096-AC-01
- Files: F1、F2、F3、F4、F5、F6、F7、F8、F11。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/evaluation-large-records.integration.test.ts`。配置页面与桌面主工作流分属不同组件，局部通过仍可能留下断开的快捷入口。对照数据见运行记录。
- [x] Build：以受控模型依次探测、试评、预览、试用和释放。按版本保留已完成记录，未评分与得分零分开。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：模型用途和已选版本可读，取消不覆盖原实验，使用中实例不被释放。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-delivery.integration.test.ts ./tests/desktop/evaluation-large-records.integration.test.ts`。断言模型用途和已选版本可读，取消不覆盖原实验，使用中实例不被释放。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。以受控模型依次探测、试评、预览、试用和释放。按版本保留已完成记录，未评分与得分零分开。 检查 FM-096-TC-01，证据存 `U01/FM-096-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。Electron 采集冷启、切页和返回后的窗口与订阅数量。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若退出后本轮窗口或订阅残留数大于 0，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不引入新模型计费策略，不替 Web 端做验收。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 合并桌面入口与完整窗口验证

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-096-AC-01、FM-096-AC-02
- Files: F9、F10。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-delivery.integration.test.ts ./tests/desktop/evaluation-large-records.integration.test.ts`。复验 U01。模型用途和已选版本可读，取消不覆盖原实验，使用中实例不被释放。对照数据见运行记录。
- [x] Build：接收 91 的 App 文件，串行挂载 92～95 的入口。逐项记录 14 个入口从打开到返回的角色、服务和状态。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：断开供应商、取消试验、提交旧版和释放使用中实例。保留已完成样本，未评分不填零。桌面启动、记录、事项、原件与研究复验后才通过 G20。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-delivery.integration.test.ts ./tests/desktop/evaluation-large-records.integration.test.ts`。逐一断言 FM-096-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。真实 Electron 依次操作 14 个入口、双主题和快捷返回。用合成模型探测、试评、预览版本与技能、释放指定扩展，确认历史运行未改变。 随后逐一注入 FM-096-AC-02 所列故障，每次还原同一初始状态。 检查 FM-096-TC-02，证据存 `U02/FM-096-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。Electron 采集冷启、切页和返回后的窗口与订阅数量。若退出后本轮窗口或订阅残留数大于 0，判失败。按 FM-096-TC-03 留存两组结果。
- [x] Regression：用独立 userData 在真实 Electron 核对 14 个入口、快捷键、设备许可、研究来源、历史与评测。取消核验后查写入次数。 按本波所有前置逐项比对同版证据，再检查 G20。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。按本轮授权由 Agent 实机操作并核对结果。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-096/desktop-delivery/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-096-AC-01 | 真实 Electron 依次操作 14 个入口、双主题和快捷返回。用合成模型探测、试评、预览版本与技能、释放指定扩展，确认历史运行未改变。 | 模型用途和已选版本可读，取消不覆盖原实验，使用中实例不被释放。 | `U02/FM-096-TC-01/`、`U02/FM-096-TC-04/` | 分项复验通过 |
| FM-096-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 断开供应商、取消试验、提交旧版和释放使用中实例。保留已完成样本，未评分不填零。桌面启动、记录、事项、原件与研究复验后才通过 G20。 | `U02/FM-096-TC-02/` | 分项复验通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-096-TC-01 | FM-096-AC-01 | U01 → U02 | 定向测试与正向实机 | 真实 Electron 依次操作 14 个入口、双主题和快捷返回。用合成模型探测、试评、预览版本与技能、释放指定扩展，确认历史运行未改变。 | 模型用途和已选版本可读，取消不覆盖原实验，使用中实例不被释放。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-096-TC-01/`、`U02/FM-096-TC-01/` | 分项复验通过 |
| FM-096-TC-02 | FM-096-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 断开供应商、取消试验、提交旧版和释放使用中实例。保留已完成样本，未评分不填零。桌面启动、记录、事项、原件与研究复验后才通过 G20。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-096-TC-02/` | 分项复验通过 |
| FM-096-TC-03 | FM-096-AC-01 | U01 → U02 | 性能对照 | Electron 采集冷启、切页和返回后的窗口与订阅数量。按 U01 的样本分组。 | 失败条件为退出后本轮窗口或订阅残留数大于 0。 | 候选和 main 分目录，不混用版本。 | `U01/FM-096-TC-03/`、`U02/FM-096-TC-03/` | 分项复验通过 |
| FM-096-TC-04 | FM-096-AC-01、FM-096-AC-02 | U02 | 集成与门禁 | 用独立 userData 在真实 Electron 核对 14 个入口、快捷键、设备许可、研究来源、历史与评测。取消核验后查写入次数。 | 真实 Electron 十四入口及设备和恢复路径通过。 | 记录清理后复查结果与未测项。 | `U02/FM-096-TC-04/` | 分项复验通过 |

- 隔离环境与 fixture：Windows Electron 与隔离 userData。用 FM-096 专属临时根、随机回环端口、隔离身份与合成业务对象。使用 Playwright 的隔离 Electron 夹具，启动真实窗口并核对临时 userData、窗口标识、宿主代次和受限桥。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：未验证范围见本次实测记录。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md)，核查“接入桌面配置与评测并验收十四个入口”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W13 · M3 收口或对应大功能完成后，由 [FM-096](./FM-096-PLAN.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。按本波所有前置逐项比对同版证据，再检查 G20。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：用独立 userData 在真实 Electron 核对 14 个入口、快捷键、设备许可、研究来源、历史与评测。取消核验后查写入次数。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-096/outer-loop/`。
- Triage：按 14 个真实入口索引录屏与回执。区分本地和自托管，缺设备或恢复证据单列。仅阻断 G20 所需后继。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] [PR #282](https://github.com/ChaoDiDiaoAA/Flowmate/pull/282) · 683d8af · 主线定向 7 项通过。14 个桌面入口双主题、指令冲突、目录授权与停发复验通过。全套首轮 1 项集成超时、6 项端到端失败，均已分组重测通过。外环 14 项通过。#238 已关闭，远程 CI 未执行。[实测记录](../../verification/issue-FM-096/desktop-delivery/windows-20261229-0032/results.md)

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 断开供应商、取消试验、提交旧版和释放使用中实例。保留已完成样本，未评分不填零。桌面启动、记录、事项、原件与研究复验后才通过 G20。 | 逐项撤回有问题的挂载，恢复原入口分派，保留配置、历史与已完成样本。 | 模型用途和已选版本可读，取消不覆盖原实验，使用中实例不被释放。复跑 FM-096-TC-02。 |
| 性能或资源回退 | 退出后本轮窗口或订阅残留数大于 0。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-096-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-096-TC-04 核对 G20 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue、PLAN 和 DAG 已确认，按本轮授权执行。
- [x] 前置依赖、环境与验证基线就绪。需核对 G19 和全部直接前置的有效证据。
- 执行授权：责任角色为桌面集成协调员。2026-12-28 编制，用户已确认恢复 Goal，授权认领、提交、推送、合并及关闭。远程 CI 未执行。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。完成本波全部交证及外环复查才可判定 G20。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
