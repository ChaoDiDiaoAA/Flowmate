# PLAN — 完成正式产品回归和验证地图外环复核

> 任务 ID: FM-112 | 任务规格：[FM-112](../../issue/FM-112-完成正式产品回归和验证地图外环复核.md) [#254](https://github.com/ChaoDiDiaoAA/Flowmate/issues/254)（唯一 Issue） | 实施计划：[FM-112-PLAN.md](./FM-112-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done · ceb6146
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W17 · M7 · W17-G24 · 集成协调负责人 · R74 · G24 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-112-AC-01。保留历史回归，按获批的新任务图派生增量场景。内环逐项核验正式入口与真实副作用。外环对照源码、Figma、验证技能和失败样例，更新项目专属地图。
- 失败与恢复：FM-112-AC-02。用旧截图、空测试集、缺失清理和错误角色各制造一次反例，均应被拒。产品缺口独立提项，实体设备、Windows 专机及生产财务签认分别记录。
- 不做：不重开旧任务，不发布产品、不付款、不触发远程 CI。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`.agents/skills/verify-flowmate/features/README.md:1`](../../../.agents/skills/verify-flowmate/features/README.md#L1) `功能验证地图`。原发布覆盖脚本按历史 76 个节点核对，不能直接证明四端新增能力和新版门禁已经完成。以第三节基线复现为准，本次未执行。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：按 issue、AC、surface、actor、version、environment、result、evidence、cleanup 建立证据关联。区分 local、live、merged、closed，未执行 CI 单列。Source Wave → Live Pass → Triage 输出 clean、changed 或 blocked。
- 权限与状态：以当前版本、角色和唯一业务对象定位。读取不得引发写入，重复操作不得产生第二次业务效果。 保留基线与失败记录，不能靠删断言放行。
- 关键画框：[DT-01 新建对话 · 桌面端 · 31:45](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45)、[B-01 工作台 · 企业工作台 · 24:45](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45)、[C-03 OA 审批 · 个人工作台 · 25:59](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59)、[M-05 新版本 · 审批中 · 32:396](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-396)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-111](./FM-111-PLAN.md) [#253](https://github.com/ChaoDiDiaoAA/Flowmate/issues/253)。按总控回查合并记录与可复验证据。 本波入口为 G23。后继为 无。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 扩展版本覆盖核对并保留历史断言 | [FM-112](../../issue/FM-112-完成正式产品回归和验证地图外环复核.md) [#254](https://github.com/ChaoDiDiaoAA/Flowmate/issues/254) | W17 | FM-111 | F3、F4、F5 | FM-112-AC-01 | 1 · 先交可复测结果 |
| U02 · 更新项目地图并复核正式产品 | [FM-112](../../issue/FM-112-完成正式产品回归和验证地图外环复核.md) [#254](https://github.com/ChaoDiDiaoAA/Flowmate/issues/254) | W17 | U01 交证 | F1、F2、F5 | FM-112-AC-01、FM-112-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G23 · 批准与基线"] --> B["U01 · 扩展版本覆盖核对并保留历史断言"]
  B --> C["U02 · 更新项目地图并复核正式产品"]
  C --> D["G24 · 外环收口"]
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
  class A gate;
  class B a;
  class C b;
  class D verify;
```

- 阻断步骤：核对 Issue、独立 PLAN 批准、所有前置、运行实例与输入样本。G23 → G24 · FM-112。验证地图与正式版本对应，原型、实机和生产证据分别判定。
- 并行工作流：候选兄弟为 无。本轮单独验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：串行。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“扩展版本覆盖核对并保留历史断言”，U02 复用结果并验证“更新项目地图并复核正式产品”。U01、U02 在同一任务分支顺序验收，计划提交一个关联 [#254](https://github.com/ChaoDiDiaoAA/Flowmate/issues/254) 的 PR。未创建 PR。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | [`.agents/skills/verify-flowmate/features/`](../../../.agents/skills/verify-flowmate/features/) | 限定目录内相关组件或配方 | U02 |
| F2 | [`.agents/skills/verify-flowmate/SKILL.md`](../../../.agents/skills/verify-flowmate/SKILL.md) | 已有，按需修改 | U02 |
| F3 | [`tests/journeys/release-coverage.e2e.test.ts`](../../../tests/journeys/release-coverage.e2e.test.ts) | 已有，按需修改 | U01 |
| F4 | [`tests/journeys/release-coverage/`](../../../tests/journeys/release-coverage/) | 限定目录内相关组件或配方 | U01 |
| F5 | `tests/verification/release-verification.integration.test.ts` | 拟新增 | U01 → U02 |

仅允许改动表中与本项直接相关的内容。其他源码、回归入口及设计稿只读。依赖交付后先复核文件是否已存在。共享导出、注册或迁移超出表内范围时停止并交接。

## 3. 可验证实施单元（每个 U/PR 复制一份）

以下命令在仓库根目录按阶段执行。先用 `git status --short --branch`、`git rev-parse HEAD`、`bun --version` 和 `node --version` 记录实际版本。使用本机默认 Bun。编制基线与实施时 main 有差异时先复核受影响契约。

**基线命令**　先运行已有回归，记录原行为及失败。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
```

**候选验证命令**　仅在责任单元内补齐拟新增测试。以下为 U02 的完整检查，U01 仅运行自己已具备条件的检查。逐条检查退出码，失败即停。共享构建、窗口和全套检查由协调员串行执行。

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/release-verification.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts desktop
bun --no-env-file run --cwd apps/web build
node --import tsx scripts/verification/doctor.ts static
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
node node_modules/@playwright/test/cli.js test tests/journeys/release-coverage.e2e.test.ts --workers=1 --reporter=list
bun --no-env-file run test
```

### U01 — 扩展版本覆盖核对并保留历史断言

- Depends on: [FM-111](./FM-111-PLAN.md) [#253](https://github.com/ChaoDiDiaoAA/Flowmate/issues/253)。核对前置证据、输入角色及可复现版本。
- AC: FM-112-AC-01
- Files: F3、F4、F5。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`。原发布覆盖脚本按历史 76 个节点核对，不能直接证明四端新增能力和新版门禁已经完成。将原始输出存入 `U01/baseline/`。
- [x] Build：将既有 76 项交付与新增 36 项分组校验。按实际获批 PLAN 读取 AC、TC 与证据，不能沿用只扫描旧记录的分母。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：历史 76 项与 161 条边可独立回查，增量 36 项与 50 条边可逐条查证，缺证不计通过。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/verification/release-verification.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts`。断言历史 76 项与 161 条边可独立回查，增量 36 项与 50 条边可逐条查证，缺证不计通过。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。将既有 76 项交付与新增 36 项分组校验。按实际获批 PLAN 读取 AC、TC 与证据，不能沿用只扫描旧记录的分母。 检查 FM-112-TC-01，证据存 `U01/FM-112-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。按场景记录整套回归耗时、有效用例数与清理后残留。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若无效证据被接受 1 次、任一必验分组执行 0 项或残留资源大于 0，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不重开旧任务，不发布产品、不付款、不触发远程 CI。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 更新项目地图并复核正式产品

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-112-AC-01、FM-112-AC-02
- Files: F1、F2、F5。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/verification/release-verification.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts`。复验 U01。历史 76 项与 161 条边可独立回查，增量 36 项与 50 条边可逐条查证，缺证不计通过。将原始输出存入 `U02/baseline/`。
- [x] Build：从正式入口反向查代码、设计、配方和失败证据。仅修改项目专属验证资产，区分原型、实机、外部签认和生产范围。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：用旧截图、空测试集、缺失清理和错误角色各制造一次反例，均应被拒。产品缺口独立提项，实体设备、Windows 专机及生产财务签认分别记录。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/verification/release-verification.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts`。逐一断言 FM-112-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。从干净隔离环境串行走通直接启动、会话、两票交接、审批修订和 Agent 恢复。核对 53 个主入口、42 条路由、26 条原占位差异和九种状态。每项可回查版本及证据。 随后逐一注入 FM-112-AC-02 所列故障，每次还原同一初始状态。 检查 FM-112-TC-02，证据存 `U02/FM-112-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。按场景记录整套回归耗时、有效用例数与清理后残留。若无效证据被接受 1 次、任一必验分组执行 0 项或残留资源大于 0，判失败。按 FM-112-TC-03 留存两组结果。
- [x] Regression：隔离环境串行复跑 53 个入口、42 条路由、26 条原占位差异及九种状态。旧截图、零用例、错误角色或缺清理记录必须被拒。 按本波所有前置逐项比对同版证据，再检查 G24。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。按本轮授权，以实际交互验证记录为准。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-112/release-verification/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-112-AC-01 | 从干净隔离环境串行走通直接启动、会话、两票交接、审批修订和 Agent 恢复。核对 53 个主入口、42 条路由、26 条原占位差异和九种状态。每项可回查版本及证据。 | 历史 76 项与 161 条边可独立回查，增量 36 项与 50 条边可逐条查证，缺证不计通过。 | `U02/FM-112-TC-01/`、`U02/FM-112-TC-04/` | 已验证 |
| FM-112-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 用旧截图、空测试集、缺失清理和错误角色各制造一次反例，均应被拒。产品缺口独立提项，实体设备、Windows 专机及生产财务签认分别记录。 | `U02/FM-112-TC-02/` | 已验证 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-112-TC-01 | FM-112-AC-01 | U01 → U02 | 定向测试与正向实机 | 从干净隔离环境串行走通直接启动、会话、两票交接、审批修订和 Agent 恢复。核对 53 个主入口、42 条路由、26 条原占位差异和九种状态。每项可回查版本及证据。 | 历史 76 项与 161 条边可独立回查，增量 36 项与 50 条边可逐条查证，缺证不计通过。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-112-TC-01/`、`U02/FM-112-TC-01/` | 已验证 |
| FM-112-TC-02 | FM-112-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 用旧截图、空测试集、缺失清理和错误角色各制造一次反例，均应被拒。产品缺口独立提项，实体设备、Windows 专机及生产财务签认分别记录。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-112-TC-02/` | 已验证 |
| FM-112-TC-03 | FM-112-AC-01 | U01 → U02 | 性能对照 | 按场景记录整套回归耗时、有效用例数与清理后残留。按 U01 的样本分组。 | 失败条件为无效证据被接受 1 次、任一必验分组执行 0 项或残留资源大于 0。 | 候选和 main 分目录，不混用版本。 | `U01/FM-112-TC-03/`、`U02/FM-112-TC-03/` | 已验证 |
| FM-112-TC-04 | FM-112-AC-01、FM-112-AC-02 | U02 | 集成与门禁 | 隔离环境串行复跑 53 个入口、42 条路由、26 条原占位差异及九种状态。旧截图、零用例、错误角色或缺清理记录必须被拒。 | 验证地图与正式版本对应，原型、实机和生产证据分别判定。 | 记录清理后复查结果与未测项。 | `U02/FM-112-TC-04/` | 已验证 |

- 隔离环境与 fixture：隔离服务与相关终端。用 FM-112 专属临时根、随机回环端口、隔离身份与合成业务对象。用批准的隔离服务和真实终端驱动。区分组件夹具、正式构建与业务处理器。先核对测试根、角色、版本和响应类型。
- 使用隔离 PostgreSQL、合成企业、受控飞书与钉钉响应。平台出站保持关闭。按 DRAFT、QUEUED、SENDING、PENDING、UNKNOWN、HOLD、APPROVED、REJECTED、CANCELED 区分展示和授权动作。
- 实体手机单独记录系统、浏览器、输入法、网络和实测结果。缺设备时标明未验，模拟器或历史 #84 豁免不能替代。
- W0～W9 的旧回归仅验证已交付批次。单独核对 112 项和 211 条边，缺少已批准的计划或证据时列出任务号，不放宽旧断言。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：按授权完成研发验证，实体手机、专机和独立财务签认单列。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md)，核查“完成正式产品回归和验证地图外环复核”的入口、角色、错误与恢复路径。本项只维护项目专属验证资产，原版 pstack 只读。
- 外环触发：W17 · M7 收口或对应大功能完成后，由 [FM-112](./FM-112-PLAN.md) [#254](https://github.com/ChaoDiDiaoAA/Flowmate/issues/254) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。按本波所有前置逐项比对同版证据，再检查 G24。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：隔离环境串行复跑 53 个入口、42 条路由、26 条原占位差异及九种状态。旧截图、零用例、错误角色或缺清理记录必须被拒。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-112/outer-loop/`。
- Triage：核对验证地图和被测版本。区分静态、原型、实机、专机与外部签认。Triage 保留缺口，G24 仅给验收结论，不发布。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] 本轮 Goal 明确授权自动合并。本地验证和 OCR 通过后核对 PR 版本并合并，远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 用旧截图、空测试集、缺失清理和错误角色各制造一次反例，均应被拒。产品缺口独立提项，实体设备、Windows 专机及生产财务签认分别记录。 | 恢复上一版项目配方及覆盖入口，保留失败数据，逐项重验后再评 G24。 | 历史 76 项与 161 条边可独立回查，增量 36 项与 50 条边可逐条查证，缺证不计通过。复跑 FM-112-TC-02。 |
| 性能或资源回退 | 无效证据被接受 1 次、任一必验分组执行 0 项或残留资源大于 0。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-112-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-112-TC-04 核对 G24 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue 或 SPEC.md 已批准，PLAN.md 与 DAG 已确认。用户已确认 Issue、PLAN 和总控。
- [x] 前置依赖、环境与验证基线就绪。需核对 G23 和全部直接前置的有效证据。
- 执行授权：本轮 Goal 已授权自动交付。[PR #302](https://github.com/ChaoDiDiaoAA/Flowmate/pull/302) 已合并到 ceb6146，主线复验通过后关闭 #254。[验收记录](../../verification/issue-FM-112/release-verification/windows-20261229/results.md)。未执行远程 CI。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。完成本波全部交证及外环复查才可判定 G24。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
