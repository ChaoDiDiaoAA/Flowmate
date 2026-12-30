# PLAN — 实现宽屏三栏和窄屏工作台的布局与焦点恢复

> 任务 ID: FM-087 | 任务规格：[FM-087](../../issue/FM-087-实现宽屏三栏和窄屏工作台的布局与焦点恢复.md) [#229](https://github.com/ChaoDiDiaoAA/Flowmate/issues/229)（唯一 Issue） | 实施计划：[FM-087-PLAN.md](./FM-087-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done · [PR #267](https://github.com/ChaoDiDiaoAA/Flowmate/pull/267) · c055d80
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | [验收证据](../../verification/issue-FM-087/workspace-shell/windows-20261228/results.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W12 · M2 · W12-L · 布局负责人 · R58 · G19 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-087-AC-01。复用 PanelFrame，分开保存导航、办理区和助手滚动位置。窄屏折叠为菜单与单页办理，浮层关闭时恢复触发控件。
- 失败与恢复：FM-087-AC-02。在 320 宽下测试长标签、Esc、遮罩与 Tab。允许滚动的长表之外没有全页横向溢出，切页不能重发命令。
- 不做：不决定业务路由权限，不使用 Electron 页面承载 Web。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`packages/ui/src/layout/panel-frame.tsx:8`](../../../packages/ui/src/layout/panel-frame.tsx#L8) `fitPanels`。现有 fitPanels 有 724 和 1200 两个断点，收栏可能丢失会话、焦点和列表位置。以第三节基线复现为准，本次未执行。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：fitPanels(width,preferred) → sidebar、assistant。宽度小于 724 时两侧为零。导航输入为已过滤菜单和选中键，输出只请求切页，绝不变更 roles 或 scope。
- 权限与状态：以当前版本、角色和唯一业务对象定位。读取不得引发写入，重复操作不得产生第二次业务效果。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[DT-08 工作区 · 桌面端 · 31:218](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218)、[B-04 批量事项 · 企业工作台 · 24:94](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94)、[C-01 我的待办 · 个人工作台 · 25:37](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37)、[M-01 全部功能 · 24:50](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-50)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-086](./FM-086-PLAN.md) [#228](https://github.com/ChaoDiDiaoAA/Flowmate/issues/228)。按总控回查合并记录与可复验证据。 本波入口为 G18。后继为 [FM-090](./FM-090-PLAN.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 校准三栏尺寸与断点 | [FM-087](../../issue/FM-087-实现宽屏三栏和窄屏工作台的布局与焦点恢复.md) [#229](https://github.com/ChaoDiDiaoAA/Flowmate/issues/229) | W12 | FM-086 | F1、F4 | FM-087-AC-01 | 1 · 先交可复测结果 |
| U02 · 恢复焦点并交接导航入口 | [FM-087](../../issue/FM-087-实现宽屏三栏和窄屏工作台的布局与焦点恢复.md) [#229](https://github.com/ChaoDiDiaoAA/Flowmate/issues/229) | W12 | U01 交证 | F2、F3、F5、F4 | FM-087-AC-01、FM-087-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G18 · 批准与基线"] --> B["U01 · 校准三栏尺寸与断点"]
  B --> C["U02 · 恢复焦点并交接导航入口"]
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
- 并行工作流：候选兄弟为 [FM-088](./FM-088-PLAN.md) [#230](https://github.com/ChaoDiDiaoAA/Flowmate/issues/230)、[FM-089](./FM-089-PLAN.md) [#231](https://github.com/ChaoDiDiaoAA/Flowmate/issues/231)。本轮建议与 [FM-088](./FM-088-PLAN.md) [#230](https://github.com/ChaoDiDiaoAA/Flowmate/issues/230) 分开验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：W12-L。FM-087 结束写入后向 FM-104 移交 apps/web/src/navigation/entries.ts。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“校准三栏尺寸与断点”，U02 复用结果并验证“恢复焦点并交接导航入口”。U01、U02 在同一任务分支顺序验收，计划提交一个关联 [#229](https://github.com/ChaoDiDiaoAA/Flowmate/issues/229) 的 PR。未创建 PR。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | [`packages/ui/src/layout/`](../../../packages/ui/src/layout/) | 限定目录内相关组件或配方 | U01 |
| F2 | [`packages/ui/src/entries/`](../../../packages/ui/src/entries/) | 限定目录内相关组件或配方 | U02 |
| F3 | [`apps/web/src/navigation/entry-icon.tsx`](../../../apps/web/src/navigation/entry-icon.tsx) | 已有，按需修改 | U02 |
| F4 | `tests/contracts/workspace-shell.integration.test.ts` | 拟新增 | U01 → U02 |
| F5 | [`apps/web/src/navigation/entries.ts`](../../../apps/web/src/navigation/entries.ts) | 已有，按需修改 | U02 |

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
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/workspace-shell.integration.test.ts ./tests/web/web-navigation.integration.test.ts
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts desktop
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
```

### U01 — 校准三栏尺寸与断点

- Depends on: [FM-086](./FM-086-PLAN.md) [#228](https://github.com/ChaoDiDiaoAA/Flowmate/issues/228)。核对前置证据、输入角色及可复现版本。
- AC: FM-087-AC-01
- Files: F1、F4。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。现有 fitPanels 有 724 和 1200 两个断点，收栏可能丢失会话、焦点和列表位置。将原始输出存入 `U01/baseline/`。
- [x] Build：使用 fitPanels 在断点相邻宽度重算左右栏可用宽度，保存三块区域各自的滚动和选择。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：宽屏三栏与参考对应，折叠后当前办理对象不变。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/workspace-shell.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。断言宽屏三栏与参考对应，折叠后当前办理对象不变。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。使用 fitPanels 在断点相邻宽度重算左右栏可用宽度，保存三块区域各自的滚动和选择。 检查 FM-087-TC-01，证据存 `U01/FM-087-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。Chrome Layout 记录缩放重排耗时和根节点溢出宽度。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若320 宽下整页额外横向溢出大于 0 CSS px，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不决定业务路由权限，不使用 Electron 页面承载 Web。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 恢复焦点并交接导航入口

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-087-AC-01、FM-087-AC-02
- Files: F2、F3、F5、F4。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/workspace-shell.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。复验 U01。宽屏三栏与参考对应，折叠后当前办理对象不变。将原始输出存入 `U02/baseline/`。
- [x] Build：将图标与菜单动作绑定到已有入口。记录打开浮层的控件，Esc、遮罩或选择后恢复正确焦点。交给 104 统一注册。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：在 320 宽下测试长标签、Esc、遮罩与 Tab。允许滚动的长表之外没有全页横向溢出，切页不能重发命令。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/workspace-shell.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。逐一断言 FM-087-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。在 1440×930 对照左栏 228、内容 820、右栏 368 的参考布局。跨 1199/1200、723/724 缩放，展开菜单、切票、返回并核对选中项。 随后逐一注入 FM-087-AC-02 所列故障，每次还原同一初始状态。 检查 FM-087-TC-02，证据存 `U02/FM-087-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。Chrome Layout 记录缩放重排耗时和根节点溢出宽度。若320 宽下整页额外横向溢出大于 0 CSS px，判失败。按 FM-087-TC-03 留存两组结果。
- [x] Regression：还原合法输入再重走原路径。宽屏三栏与参考对应，折叠后当前办理对象不变。 提交给 [FM-090](./FM-090-PLAN.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232)。局部验证不放行 G19。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。交互按全量 Goal 由 Agent 实机核对，未作人工签认。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-087/workspace-shell/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-087-AC-01 | 在 1440×930 对照左栏 228、内容 820、右栏 368 的参考布局。跨 1199/1200、723/724 缩放，展开菜单、切票、返回并核对选中项。 | 宽屏三栏与参考对应，折叠后当前办理对象不变。 | `U02/FM-087-TC-01/`、`U02/FM-087-TC-04/` | 通过 |
| FM-087-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 在 320 宽下测试长标签、Esc、遮罩与 Tab。允许滚动的长表之外没有全页横向溢出，切页不能重发命令。 | `U02/FM-087-TC-02/` | 通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-087-TC-01 | FM-087-AC-01 | U01 → U02 | 定向测试与正向实机 | 在 1440×930 对照左栏 228、内容 820、右栏 368 的参考布局。跨 1199/1200、723/724 缩放，展开菜单、切票、返回并核对选中项。 | 宽屏三栏与参考对应，折叠后当前办理对象不变。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-087-TC-01/`、`U02/FM-087-TC-01/` | 通过 |
| FM-087-TC-02 | FM-087-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 在 320 宽下测试长标签、Esc、遮罩与 Tab。允许滚动的长表之外没有全页横向溢出，切页不能重发命令。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-087-TC-02/` | 通过 |
| FM-087-TC-03 | FM-087-AC-01 | U01 → U02 | 性能对照 | Chrome Layout 记录缩放重排耗时和根节点溢出宽度。按 U01 的样本分组。 | 失败条件为320 宽下整页额外横向溢出大于 0 CSS px。 | 候选和 main 分目录，不混用版本。 | `U01/FM-087-TC-03/`、`U02/FM-087-TC-03/` | 通过 |
| FM-087-TC-04 | FM-087-AC-01、FM-087-AC-02 | U02 | 恢复与回归 | 还原合法输入再重走原路径。宽屏三栏与参考对应，折叠后当前办理对象不变。 | 恢复后按原对象和版本核对，状态符合 FM-087-AC-01，无越权与重复副作用。 | 记录清理后复查结果与未测项。 | `U02/FM-087-TC-04/` | 通过 |

- 隔离环境与 fixture：隔离服务与相关终端。用 FM-087 专属临时根、随机回环端口、隔离身份与合成业务对象。用批准的隔离服务和真实终端驱动。区分组件夹具、正式构建与业务处理器。先核对测试根、角色、版本和响应类型。
- 组件先在隔离宿主验证。缺少共享导出时交给 FM-090 统一接线，再复测真实消费端。不得改写其他泳道的宿主。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：已按全量 Goal 核对，未验范围见实测记录。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/web-and-access.md)，核查“实现宽屏三栏和窄屏工作台的布局与焦点恢复”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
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
| 业务或验证结果失真 | 在 320 宽下测试长标签、Esc、遮罩与 Tab。允许滚动的长表之外没有全页横向溢出，切页不能重发命令。 | 恢复原布局与菜单解析，保留选择和偏好，再复测四个断点边界。 | 宽屏三栏与参考对应，折叠后当前办理对象不变。复跑 FM-087-TC-02。 |
| 性能或资源回退 | 320 宽下整页额外横向溢出大于 0 CSS px。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-087-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-087-TC-04 核对 G19 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue、PLAN 和 DAG 已批准。
- [x] 前置依赖、环境与验证基线就绪。需核对 G18 和全部直接前置的有效证据。
- 执行授权：2026-12-28 用户下达全量 Goal。[PR #267](https://github.com/ChaoDiDiaoAA/Flowmate/pull/267) · c055d80 · 主线 12 项通过，B、C、手机入口重验无整页溢出，窄屏新菜单交给 FM-104 注册。#229 已关闭，未执行远程 CI。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。局部完成后向 FM-090 移交本项证据与缺口。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
