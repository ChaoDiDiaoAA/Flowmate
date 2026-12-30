# PLAN — 对齐四端主题变量与主要次要操作变体

> 任务 ID: FM-086 | 任务规格：[FM-086](../../issue/FM-086-对齐四端主题变量与主要次要操作变体.md) [#228](https://github.com/ChaoDiDiaoAA/Flowmate/issues/228)（唯一 Issue） | 实施计划：[FM-086-PLAN.md](./FM-086-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done · [PR #266](https://github.com/ChaoDiDiaoAA/Flowmate/pull/266) · a1b1814
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | [验收证据](../../verification/issue-FM-086/surface-themes/windows-20261228/results.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W12 · M2 · W12-T · 设计系统负责人 · R57 · G19 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-086-AC-01。复用 panels.css 和 ConfirmAction。按作用域引入配色、字号、字重、焦点环和间距，保留桌面与 Web 的差异。
- 失败与恢复：FM-086-AC-02。加载时连按鼠标、空格和触控，不得产生第二回调。禁用时能读到原因，深色下警告、选中和焦点仍可区分。
- 不做：不发布团队组件库，不引入新的 UI 框架。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`packages/ui/src/primitives/confirm-action.tsx:3`](../../../packages/ui/src/primitives/confirm-action.tsx#L3) `ConfirmAction`。原型包含三组双主题按钮，现有共享样式与分端前景色不能直接互换。以第三节基线复现为准，本次未执行。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：组件输入为主题、主要或次要操作、默认、悬停、选中、禁用或加载状态。输出为有可访问名称的控件与一次确认回调。前景、边框、背景从当前主题读取。
- 权限与状态：以当前版本、角色和唯一业务对象定位。读取不得引发写入，重复操作不得产生第二次业务效果。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[DT-01 新建对话 · 桌面端 · 31:45](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45)、[B-01 工作台 · 企业工作台 · 24:45](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45)、[C-01 个人偏好 · 25:39](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39)、[M-15 我的 · 移动端 · 24:242](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-085](./FM-085-PLAN.md) [#227](https://github.com/ChaoDiDiaoAA/Flowmate/issues/227)。按总控回查合并记录与可复验证据。 本波入口为 G18。后继为 [FM-087](./FM-087-PLAN.md) [#229](https://github.com/ChaoDiDiaoAA/Flowmate/issues/229)、[FM-088](./FM-088-PLAN.md) [#230](https://github.com/ChaoDiDiaoAA/Flowmate/issues/230)、[FM-089](./FM-089-PLAN.md) [#231](https://github.com/ChaoDiDiaoAA/Flowmate/issues/231)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 核对主题与控件输入 | [FM-086](../../issue/FM-086-对齐四端主题变量与主要次要操作变体.md) [#228](https://github.com/ChaoDiDiaoAA/Flowmate/issues/228) | W12 | FM-085 | F1、F3 | FM-086-AC-01 | 1 · 先交可复测结果 |
| U02 · 验证十个变体和单次触发 | [FM-086](../../issue/FM-086-对齐四端主题变量与主要次要操作变体.md) [#228](https://github.com/ChaoDiDiaoAA/Flowmate/issues/228) | W12 | U01 交证 | F2、F3 | FM-086-AC-01、FM-086-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G18 · 批准与基线"] --> B["U01 · 核对主题与控件输入"]
  B --> C["U02 · 验证十个变体和单次触发"]
  C --> D["G19 · 交给 FM-090"]
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
  class A gate;
  class B a;
  class C b;
  class D verify;
```

- 阻断步骤：核对 Issue、独立 PLAN 批准、所有前置、运行实例与输入样本。G18 → G19 · FM-090。共享控件双主题、焦点、错误、禁用、加载及长文案通过。
- 并行工作流：候选兄弟为 无。本轮单独验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：串行。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“核对主题与控件输入”，U02 复用结果并验证“验证十个变体和单次触发”。U01、U02 在同一任务分支顺序验收，计划提交一个关联 [#228](https://github.com/ChaoDiDiaoAA/Flowmate/issues/228) 的 PR。未创建 PR。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | [`packages/ui/src/theme/`](../../../packages/ui/src/theme/) | 限定目录内相关组件或配方 | U01 |
| F2 | [`packages/ui/src/primitives/`](../../../packages/ui/src/primitives/) | 限定目录内相关组件或配方 | U02 |
| F3 | `tests/verification/theme-controls.integration.test.ts` | 拟新增 | U01 → U02 |

仅允许改动表中与本项直接相关的内容。其他源码、回归入口及设计稿只读。依赖交付后先复核文件是否已存在。共享导出、注册或迁移超出表内范围时停止并交接。

## 3. 可验证实施单元（每个 U/PR 复制一份）

以下命令在仓库根目录按阶段执行。先用 `git status --short --branch`、`git rev-parse HEAD`、`bun --version` 和 `node --version` 记录实际版本。使用本机默认 Bun。编制基线与实施时 main 有差异时先复核受影响契约。

**基线命令**　先运行已有回归，记录原行为及失败。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts
```

**候选验证命令**　仅在责任单元内补齐拟新增测试。以下为 U02 的完整检查，U01 仅运行自己已具备条件的检查。逐条检查退出码，失败即停。共享构建、窗口和全套检查由协调员串行执行。

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/theme-controls.integration.test.ts ./tests/web/web-navigation.integration.test.ts
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts desktop
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
```

### U01 — 核对主题与控件输入

- Depends on: [FM-085](./FM-085-PLAN.md) [#227](https://github.com/ChaoDiDiaoAA/Flowmate/issues/227)。核对前置证据、输入角色及可复现版本。
- AC: FM-086-AC-01
- Files: F1、F3。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。原型包含三组双主题按钮，现有共享样式与分端前景色不能直接互换。将原始输出存入 `U01/baseline/`。
- [x] Build：从现有主题定义提取作用域内的颜色、字重、间距和焦点样式。比较同一操作在桌面与 Web 的计算样式。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/verification/theme-controls.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。断言浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。从现有主题定义提取作用域内的颜色、字重、间距和焦点样式。比较同一操作在桌面与 Web 的计算样式。 检查 FM-086-TC-01，证据存 `U01/FM-086-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。用 React Profiler 与事件计数比较主题切换提交次数和重绘时间。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若加载中新增回调次数大于 0 或主要触控边小于 44 CSS px，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不发布团队组件库，不引入新的 UI 框架。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 验证十个变体和单次触发

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-086-AC-01、FM-086-AC-02
- Files: F2、F3。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/verification/theme-controls.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。复验 U01。浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。将原始输出存入 `U02/baseline/`。
- [x] Build：让 ConfirmAction 明确区分主次、禁用和加载，逐个测试鼠标、键盘与触控混合输入。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：加载时连按鼠标、空格和触控，不得产生第二回调。禁用时能读到原因，深色下警告、选中和焦点仍可区分。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/verification/theme-controls.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。逐一断言 FM-086-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。在真实桌面窗口和三个 Web 入口切换浅深主题，逐组核对十个变体。键盘可见焦点，移动主要热区至少 44×44 CSS px。 随后逐一注入 FM-086-AC-02 所列故障，每次还原同一初始状态。 检查 FM-086-TC-02，证据存 `U02/FM-086-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。用 React Profiler 与事件计数比较主题切换提交次数和重绘时间。若加载中新增回调次数大于 0 或主要触控边小于 44 CSS px，判失败。按 FM-086-TC-03 留存两组结果。
- [x] Regression：还原合法输入再重走原路径。浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。 提交给 [FM-090](./FM-090-PLAN.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232)。局部验证不放行 G19。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。交互按全量 Goal 由 Agent 实机核对，未作人工签认。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-086/surface-themes/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-086-AC-01 | 在真实桌面窗口和三个 Web 入口切换浅深主题，逐组核对十个变体。键盘可见焦点，移动主要热区至少 44×44 CSS px。 | 浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。 | `U02/FM-086-TC-01/`、`U02/FM-086-TC-04/` | 通过 |
| FM-086-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 加载时连按鼠标、空格和触控，不得产生第二回调。禁用时能读到原因，深色下警告、选中和焦点仍可区分。 | `U02/FM-086-TC-02/` | 通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-086-TC-01 | FM-086-AC-01 | U01 → U02 | 定向测试与正向实机 | 在真实桌面窗口和三个 Web 入口切换浅深主题，逐组核对十个变体。键盘可见焦点，移动主要热区至少 44×44 CSS px。 | 浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-086-TC-01/`、`U02/FM-086-TC-01/` | 通过 |
| FM-086-TC-02 | FM-086-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 加载时连按鼠标、空格和触控，不得产生第二回调。禁用时能读到原因，深色下警告、选中和焦点仍可区分。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-086-TC-02/` | 通过 |
| FM-086-TC-03 | FM-086-AC-01 | U01 → U02 | 性能对照 | 用 React Profiler 与事件计数比较主题切换提交次数和重绘时间。按 U01 的样本分组。 | 失败条件为加载中新增回调次数大于 0 或主要触控边小于 44 CSS px。 | 候选和 main 分目录，不混用版本。 | `U01/FM-086-TC-03/`、`U02/FM-086-TC-03/` | 通过 |
| FM-086-TC-04 | FM-086-AC-01、FM-086-AC-02 | U02 | 恢复与回归 | 还原合法输入再重走原路径。浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。 | 恢复后按原对象和版本核对，状态符合 FM-086-AC-01，无越权与重复副作用。 | 记录清理后复查结果与未测项。 | `U02/FM-086-TC-04/` | 通过 |

- 隔离环境与 fixture：隔离服务与相关终端。用 FM-086 专属临时根、随机回环端口、隔离身份与合成业务对象。用批准的隔离服务和真实终端驱动。区分组件夹具、正式构建与业务处理器。先核对测试根、角色、版本和响应类型。
- 组件先在隔离宿主验证。缺少共享导出时交给 FM-090 统一接线，再复测真实消费端。不得改写其他泳道的宿主。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：已按全量 Goal 核对，未验范围见实测记录。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/web-and-access.md)，核查“对齐四端主题变量与主要次要操作变体”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W12 · M2 收口或对应大功能完成后，由 [FM-090](./FM-090-PLAN.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。提交给 [FM-090](./FM-090-PLAN.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232)。局部验证不放行 G19。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：同一套控件复验双主题、焦点、禁用、长文案与错误恢复。会话不重放，申请人与财务分别验证九种状态。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-090/outer-loop/`。
- Triage：逐一核对组件变体、主题和交互配方。共享导出变动后复跑消费端。未核实的结果不得显示为通过。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] 按全量 Goal 以本机验证交付，审查范围见实测记录，未执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 加载时连按鼠标、空格和触控，不得产生第二回调。禁用时能读到原因，深色下警告、选中和焦点仍可区分。 | 恢复上版语义变量与控件绑定，复验两套主题和禁用原因。 | 浅深主题切换后语义和可访问名称保持一致，桌面专属样式不外溢。复跑 FM-086-TC-02。 |
| 性能或资源回退 | 加载中新增回调次数大于 0 或主要触控边小于 44 CSS px。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-086-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-086-TC-04 核对 G19 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue、PLAN 和 DAG 已批准。
- [x] 前置依赖、环境与验证基线就绪。需核对 G18 和全部直接前置的有效证据。
- 执行授权：2026-12-28 用户下达全量 Goal。[PR #266](https://github.com/ChaoDiDiaoAA/Flowmate/pull/266) · a1b1814 · 主线 12 项、400 断言通过，四端主题和控件临时挂载复验，业务接线由后续任务验收。#228 已关闭，未执行远程 CI。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。局部完成后向 FM-090 移交本项证据与缺口。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
