# PLAN — 逐条确认四十二条 Web 路由与桌面入口的实际能力

> 任务 ID: FM-078 | 任务规格：[FM-078](../../issue/FM-078-逐条确认四十二条%20Web%20路由与桌面入口的实际能力.md) [#220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220)（唯一 Issue） | 实施计划：[FM-078-PLAN.md](./FM-078-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done · [PR #256](https://github.com/ChaoDiDiaoAA/Flowmate/pull/256) · 124d552
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | [验收证据](../../verification/issue-FM-078/entry-coverage/windows-20261228/results.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W10 · M0 · W10-B · 正式入口核对负责人 · R50 · G17 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-078-AC-01。从 resolveEntry 追到 Workspace、WorkHandoff 和 ApprovalWorkspace。另从 App 追到 LocationPicker 和 approvalQuery。标出注册、挂载、真实请求和可持久查回四种证据。
- 失败与恢复：FM-078-AC-02。无角色访问 /b/team?role=finance、断开宿主再开旧快捷指令，均不得显示旧团队资料。基线发生变化要报告具体路由，不能把旧占位数量当作永久断言。
- 不做：不在盘点阶段接入占位页。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`apps/web/src/navigation/entries.ts:21`](../../../apps/web/src/navigation/entries.ts#L21) `resolveEntry`、[`apps/web/src/layout/workspace.tsx:21`](../../../apps/web/src/layout/workspace.tsx#L21) `Workspace`。注册菜单多于可办理页面，桌面原件和会话的路由名也不同。以第三节基线复现为准，本次未执行。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：GET /api/v1/me → orgId、userId、roles[]、expiresAt。带获准工作区与 CSRF 响应头后，逐路由记录主标题、占位提示、实际处理器、调用次数。
- 权限与状态：服务端从可信上下文取主体，逐对象鉴权。写请求校验来源、CSRF 和原操作键，版本冲突先重读。切换主体时取消在途读取并清空旧数据。 保留基线与失败记录，不能靠删断言放行。
- 关键画框：[DT-08 工作区 · 桌面端 · 31:218](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218)、[B-04 事项指派 · 24:110](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110)、[C-01 个人偏好 · 25:39](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39)、[M-14 助手 · 移动端 · 24:239](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-049](./FM-049-PLAN.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 已关闭。读取其[外环记录](../../verification/issue-FM-049/outer-loop/results.md)，历史引用不新增直接边。核实 W9 设备和专机补测范围。 本波入口为 W9 证据与已确认设计。后继为 [FM-080](./FM-080-PLAN.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 区分路由注册与真实挂载 | [FM-078](../../issue/FM-078-逐条确认四十二条%20Web%20路由与桌面入口的实际能力.md) [#220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220) | W10 | FM-049 历史证据 | F1 | FM-078-AC-01 | 1 · 先交可复测结果 |
| U02 · 跨端查证占位与角色隔离 | [FM-078](../../issue/FM-078-逐条确认四十二条%20Web%20路由与桌面入口的实际能力.md) [#220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220) | W10 | U01 交证 | F2 | FM-078-AC-01、FM-078-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["W9 证据与已确认设计 · 批准与基线"] --> B["U01 · 区分路由注册与真实挂载"]
  B --> C["U02 · 跨端查证占位与角色隔离"]
  C --> D["G17 · 交给 FM-080"]
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
  class A gate;
  class B a;
  class C b;
  class D verify;
```

- 阻断步骤：核对 Issue、独立 PLAN 批准、所有前置、运行实例与输入样本。W9 证据与已确认设计 → G17 · FM-080。三份清单逐项可追溯，演示写入隔离，实际覆盖缺口有人承接。
- 并行工作流：候选兄弟为 [FM-077](./FM-077-PLAN.md) [#219](https://github.com/ChaoDiDiaoAA/Flowmate/issues/219)、[FM-079](./FM-079-PLAN.md) [#221](https://github.com/ChaoDiDiaoAA/Flowmate/issues/221)。本轮建议与 [FM-077](./FM-077-PLAN.md) [#219](https://github.com/ChaoDiDiaoAA/Flowmate/issues/219) 分开验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：W10-B。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“区分路由注册与真实挂载”，U02 复用结果并验证“跨端查证占位与角色隔离”。U01、U02 在同一任务分支顺序验收，计划提交一个关联 [#220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220) 的 PR。未创建 PR。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | `tests/web/route-coverage.integration.test.ts` | 拟新增 | U01 |
| F2 | `tests/desktop/entry-coverage.integration.test.ts` | 拟新增 | U02 |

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
bun --no-env-file test --isolate --timeout 30000 ./tests/web/route-coverage.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/desktop/entry-coverage.integration.test.ts
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts desktop
bun --no-env-file run --cwd apps/web build
node --import tsx scripts/verification/doctor.ts static
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
```

### U01 — 区分路由注册与真实挂载

- Depends on: [FM-049](./FM-049-PLAN.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 已关闭。读取其[外环记录](../../verification/issue-FM-049/outer-loop/results.md)，历史引用不新增直接边。核对前置证据、输入角色及可复现版本。
- AC: FM-078-AC-01
- Files: F1。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。注册菜单多于可办理页面，桌面原件和会话的路由名也不同。将原始输出存入 `U01/baseline/`。
- [x] Build：用区域、角色和路径展开路由集合。从 resolveEntry 跟到 Workspace，再记录 WorkHandoff 或 ApprovalWorkspace 的请求与查回点。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/route-coverage.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。断言每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。用区域、角色和路径展开路由集合。从 resolveEntry 跟到 Workspace，再记录 WorkHandoff 或 ApprovalWorkspace 的请求与查回点。 检查 FM-078-TC-01，证据存 `U01/FM-078-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。Chrome Network 记录每条路径首个业务请求数及完成耗时。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若拒绝路径泄露的旧对象数大于 0，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不在盘点阶段接入占位页。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 跨端查证占位与角色隔离

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-078-AC-01、FM-078-AC-02
- Files: F2。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/route-coverage.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。复验 U01。每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。将原始输出存入 `U02/baseline/`。
- [x] Build：从桌面 App 核对 LocationPicker 和受限审批桥。逐项标记没有正式动作的占位，把无权深链和旧快捷键列为反例。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：无角色访问 /b/team?role=finance、断开宿主再开旧快捷指令，均不得显示旧团队资料。基线发生变化要报告具体路由，不能把旧占位数量当作永久断言。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/route-coverage.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/desktop/entry-coverage.integration.test.ts`。逐一断言 FM-078-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。分别用 finance、applicant 在正式 Vite 产物直达全部 42 条路径。复核当前挂载 3/6/7 和占位 13/5/8。Electron 检查工作栏 7 项、配置栏 6 项及快捷指令。 随后逐一注入 FM-078-AC-02 所列故障，每次还原同一初始状态。 检查 FM-078-TC-02，证据存 `U02/FM-078-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。Chrome Network 记录每条路径首个业务请求数及完成耗时。若拒绝路径泄露的旧对象数大于 0，判失败。按 FM-078-TC-03 留存两组结果。
- [x] Regression：还原合法输入再重走原路径。每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。 提交给 [FM-080](./FM-080-PLAN.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)。局部验证不放行 G17。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。涉及交互须有人工体验确认。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-078/entry-coverage/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-078-AC-01 | 分别用 finance、applicant 在正式 Vite 产物直达全部 42 条路径。复核当前挂载 3/6/7 和占位 13/5/8。Electron 检查工作栏 7 项、配置栏 6 项及快捷指令。 | 每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。 | `U02/FM-078-TC-01/`、`U02/FM-078-TC-04/` | 通过 |
| FM-078-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 无角色访问 /b/team?role=finance、断开宿主再开旧快捷指令，均不得显示旧团队资料。基线发生变化要报告具体路由，不能把旧占位数量当作永久断言。 | `U02/FM-078-TC-02/` | 通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-078-TC-01 | FM-078-AC-01 | U01 → U02 | 定向测试与正向实机 | 分别用 finance、applicant 在正式 Vite 产物直达全部 42 条路径。复核当前挂载 3/6/7 和占位 13/5/8。Electron 检查工作栏 7 项、配置栏 6 项及快捷指令。 | 每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-078-TC-01/`、`U02/FM-078-TC-01/` | 通过 |
| FM-078-TC-02 | FM-078-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 无角色访问 /b/team?role=finance、断开宿主再开旧快捷指令，均不得显示旧团队资料。基线发生变化要报告具体路由，不能把旧占位数量当作永久断言。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-078-TC-02/` | 通过 |
| FM-078-TC-03 | FM-078-AC-01 | U01 → U02 | 性能对照 | Chrome Network 记录每条路径首个业务请求数及完成耗时。按 U01 的样本分组。 | 失败条件为拒绝路径泄露的旧对象数大于 0。 | 候选和 main 分目录，不混用版本。 | `U01/FM-078-TC-03/`、`U02/FM-078-TC-03/` | 通过 |
| FM-078-TC-04 | FM-078-AC-01、FM-078-AC-02 | U02 | 恢复与回归 | 还原合法输入再重走原路径。每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。 | 恢复后按原对象和版本核对，状态符合 FM-078-AC-01，无越权与重复副作用。 | 记录清理后复查结果与未测项。 | `U02/FM-078-TC-04/` | 通过 |

- 隔离环境与 fixture：隔离服务与相关终端。用 FM-078 专属临时根、随机回环端口、隔离身份与合成业务对象。使用已构建页面、受控测试身份和真实 Electron 分开查证。现有服务无法提供有效身份时逐路由记录阻塞，禁止预先实现 W11。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：已按全量 Goal 核对正式入口。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/showcase.md)，核查“逐条确认四十二条 Web 路由与桌面入口的实际能力”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W10 · M0 收口或对应大功能完成后，由 [FM-080](./FM-080-PLAN.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。提交给 [FM-080](./FM-080-PLAN.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)。局部验证不放行 G17。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：核对桌面、B、C、手机各 14、14、10、15 个入口。对照 42 条 Web 路由与桌面处理器，检查原型返回、双角色和写入隔离。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-080/outer-loop/`。
- Triage：按入口双向核对组件、角色、接口、状态和画框。列出演示排除项与未点验分支。缺少真实处理器去向则阻断 G17。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] 按全量 Goal 执行本机验证，OCR 默认过滤两份测试文件，无人工签字，不执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 无角色访问 /b/team?role=finance、断开宿主再开旧快捷指令，均不得显示旧团队资料。基线发生变化要报告具体路由，不能把旧占位数量当作永久断言。 | 撤回错误覆盖结论，按新构建重新枚举路由，保留原始计数。 | 每条路径能区分已注册、已挂载、已请求、可查回，拒绝路径不显示上一主体的数据。复跑 FM-078-TC-02。 |
| 性能或资源回退 | 拒绝路径泄露的旧对象数大于 0。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-078-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-078-TC-04 核对 G17 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue、PLAN 和 DAG 已批准。
- [x] 前置依赖、环境与验证基线就绪。需核对 W9 证据与已确认设计 和全部直接前置的有效证据。
- 执行授权：2026-12-28 用户下达全量 Goal。[PR #256](https://github.com/ChaoDiDiaoAA/Flowmate/pull/256) · 124d552 · 主线 13 项及 Electron 窗口通过，#220 已关闭。Web 仅验受控 HTTP 接口。远程 CI 未执行。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。局部完成后向 FM-080 移交本项证据与缺口。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
