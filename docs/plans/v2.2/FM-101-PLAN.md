# PLAN — 接通个人送审修订会话研究与记忆

> 任务 ID: FM-101 | 任务规格：[FM-101](../../issue/FM-101-接通个人送审修订会话研究与记忆.md) [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243)（唯一 Issue） | 实施计划：[FM-101-PLAN.md](./FM-101-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W14 · M4 · W14-P · 个人与移动端负责人 · R64 · G21 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-101-AC-01。把已获准票据来源传给 ClaimEditor，进入已创建会话后清除临时来源。接回原会话、研究报告、本人活动和目录记忆。向手机提供同一申请模型。
- 失败与恢复：FM-101-AC-02。并发修订时旧版本收到 412，保留输入。无权限来源不能新建，普通成员不得查看意见原文或团队单。失效后清除搜索结果。
- 不做：不把平台演示意见的 200 字限制施加给正式补件。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`apps/web/src/layout/approval-workspace.tsx:10`](../../../apps/web/src/layout/approval-workspace.tsx#L10) `ApprovalWorkspace`、[`apps/web-api/src/oa/history.ts:18`](../../../apps/web-api/src/oa/history.ts#L18) `historyRoute`。申请页面只从已有 sessionId 进入，缺少可报销来源选择，工作区、研究、运行记录与偏好需要统一返回。[候选验证记录](../../verification/issue-FM-101/personal-claims/windows-20261229/results.md)。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。主责入口为 C-03、C-06、C-07、C-08、C-10。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。POST O/drafts 输入 workId、itemId、dispositionRequestId、provider、purpose，201 返回 claimId、sessionId、revision、amountMinor。POST O/claims/{id}/revise 传 expectedRevision、expectedSeq、reason。GET /api/v1/me/folders/{id}/memory-policy 仅按本人读取。
- 权限与状态：业务写入校验同源、CSRF、主体和原幂等键。版本写入带加双引号的 `If-Match`，有正文修订时两者一致。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[C-03 OA 审批 · 个人工作台 · 25:59](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59)、[C-03 新建报销申请 · 25:97](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-97)、[C-03 补充说明不能为空 · 25:79](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-79)、[C-03 修订申请已送达 · 25:89](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-89)、[C-06 工作区 · 个人工作台 · 25:156](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156)、[C-07 深度研究 · 个人工作台 · 25:187](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-187)、[C-08 运行记录 · 个人工作台 · 25:200](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-200)、[C-10 长期记忆 · 个人工作台 · 25:208](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-208)、[C-01 个人偏好 · 25:39](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-100](./FM-100-PLAN.md) [#242](https://github.com/ChaoDiDiaoAA/Flowmate/issues/242)。按总控回查合并记录与可复验证据。 本波入口为 G19。后继为 [FM-102](./FM-102-PLAN.md) [#244](https://github.com/ChaoDiDiaoAA/Flowmate/issues/244)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 按本人来源修订申请 | [FM-101](../../issue/FM-101-接通个人送审修订会话研究与记忆.md) [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243) | W14 | FM-100 | F1、F3、F9 | FM-101-AC-01 | 1 · 先交可复测结果 |
| U02 · 接回会话、研究和目录记忆 | [FM-101](../../issue/FM-101-接通个人送审修订会话研究与记忆.md) [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243) | W14 | U01 交证 | F2、F4、F5、F6、F7、F8、F9 | FM-101-AC-01、FM-101-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G19 · 批准与基线"] --> B["U01 · 按本人来源修订申请"]
  B --> C["U02 · 接回会话、研究和目录记忆"]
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
- 并行工作流：候选兄弟为 [FM-091](./FM-091-PLAN.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233)、[FM-092](./FM-092-PLAN.md) [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234)、[FM-093](./FM-093-PLAN.md) [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235)、[FM-094](./FM-094-PLAN.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236)、[FM-095](./FM-095-PLAN.md) [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237)、[FM-096](./FM-096-PLAN.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238)、[FM-097](./FM-097-PLAN.md) [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239)、[FM-098](./FM-098-PLAN.md) [#240](https://github.com/ChaoDiDiaoAA/Flowmate/issues/240)、[FM-099](./FM-099-PLAN.md) [#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241)。本轮建议与 [FM-094](./FM-094-PLAN.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236) 分开验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：W14-P。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“按本人来源修订申请”，U02 复用结果并验证“接回会话、研究和目录记忆”。U01、U02 在同一任务分支顺序验收，已通过 [PR #286](https://github.com/ChaoDiDiaoAA/Flowmate/pull/286) 交付，关联 [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243)。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | [`apps/web/src/routes/c/oa/`](../../../apps/web/src/routes/c/oa/) | 限定目录内相关组件或配方 | U01 |
| F2 | `apps/web/src/routes/c/workspace/` | 拟新增 | U02 |
| F3 | `apps/web/src/components/c/applicant/` | 拟新增 | U01 |
| F4 | [`apps/web/src/research-plan/`](../../../apps/web/src/research-plan/) | 限定目录内相关组件或配方 | U02 |
| F5 | [`apps/web/src/research-reports/`](../../../apps/web/src/research-reports/) | 限定目录内相关组件或配方 | U02 |
| F6 | [`apps/web/src/history/`](../../../apps/web/src/history/) | 限定目录内相关组件或配方 | U02 |
| F7 | [`apps/web/src/memory-policy/`](../../../apps/web/src/memory-policy/) | 限定目录内相关组件或配方 | U02 |
| F8 | [`apps/web/src/work-memory/`](../../../apps/web/src/work-memory/) | 限定目录内相关组件或配方 | U02 |
| F9 | `tests/web/personal-claims.integration.test.ts` | 拟新增 | U01 → U02 |

仅允许改动表中与本项直接相关的内容。其他源码、回归入口及设计稿只读。依赖交付后先复核文件是否已存在。共享导出、注册或迁移超出表内范围时停止并交接。

## 3. 可验证实施单元（每个 U/PR 复制一份）

以下命令在仓库根目录按阶段执行。先用 `git status --short --branch`、`git rev-parse HEAD`、`bun --version` 和 `node --version` 记录实际版本。使用本机默认 Bun。编制基线与实施时 main 有差异时先复核受影响契约。

**基线命令**　先运行已有回归，记录原行为及失败。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/oa/applicant-view.integration.test.ts
```

**候选验证命令**　仅在责任单元内补齐拟新增测试。以下为 U02 的完整检查，U01 仅运行自己已具备条件的检查。逐条检查退出码，失败即停。共享构建、窗口和全套检查由协调员串行执行。

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/web/personal-claims.integration.test.ts ./tests/oa/applicant-view.integration.test.ts
bun --no-env-file run --cwd apps/web build
```

### U01 — 按本人来源修订申请

- Depends on: [FM-100](./FM-100-PLAN.md) [#242](https://github.com/ChaoDiDiaoAA/Flowmate/issues/242)。核对前置证据、输入角色及可复现版本。
- AC: FM-101-AC-01
- Files: F1、F3、F9。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/applicant-view.integration.test.ts`。申请页面只从已有 sessionId 进入，缺少可报销来源选择，工作区、研究、运行记录与偏好需要统一返回。对照数据见运行记录。
- [x] Build：把授权来源交给 ClaimEditor，核对说明长度与版本条件。确认已进入新会话后释放临时来源。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：原 v1 只读，v2 回到 S102，旧版本冲突保留输入。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/personal-claims.integration.test.ts ./tests/oa/applicant-view.integration.test.ts`。断言原 v1 只读，v2 回到 S102，旧版本冲突保留输入。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。把授权来源交给 ClaimEditor，核对说明长度与版本条件。确认已进入新会话后释放临时来源。 检查 FM-101-TC-01，证据存 `U01/FM-101-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。记录回读历史耗时与只读页面发出的变更请求数。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若回看历史触发发送或模型执行次数大于 0，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不把平台演示意见的 200 字限制施加给正式补件。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 接回会话、研究和目录记忆

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-101-AC-01、FM-101-AC-02
- Files: F2、F4、F5、F6、F7、F8、F9。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/personal-claims.integration.test.ts ./tests/oa/applicant-view.integration.test.ts`。复验 U01。原 v1 只读，v2 回到 S102，旧版本冲突保留输入。对照数据见运行记录。
- [x] Build：按原会话恢复授权历史，撤权时清空检索结果。向手机交付本人申请模型，向 104 交接 C 端完整导航复验。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：并发修订时旧版本收到 412，保留输入。无权限来源不能新建，普通成员不得查看意见原文或团队单。失效后清除搜索结果。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/personal-claims.integration.test.ts ./tests/oa/applicant-view.integration.test.ts`。逐一断言 FM-101-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。核对 FM-240 被驳回后，空说明拒绝、201 字可保存、1001 字拒绝。查看 v2 后回读 v1 与 S102。逐一访问 C-01 至 C-10 和 /c/account，核对研究历史只读。 随后逐一注入 FM-101-AC-02 所列故障，每次还原同一初始状态。 检查 FM-101-TC-02，证据存 `U02/FM-101-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。记录回读历史耗时与只读页面发出的变更请求数。若回看历史触发发送或模型执行次数大于 0，判失败。按 FM-101-TC-03 留存两组结果。
- [x] Regression：还原合法输入再重走原路径。原 v1 只读，v2 回到 S102，旧版本冲突保留输入。 提交给 [FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)。局部验证不放行 G21。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。按本轮授权由 Agent 实机操作并核对结果。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-101/personal-claims/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-101-AC-01 | 核对 FM-240 被驳回后，空说明拒绝、201 字可保存、1001 字拒绝。查看 v2 后回读 v1 与 S102。逐一访问 C-01 至 C-10 和 /c/account，核对研究历史只读。 | 原 v1 只读，v2 回到 S102，旧版本冲突保留输入。 | `U02/FM-101-TC-01/`、`U02/FM-101-TC-04/` | 局部通过 |
| FM-101-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 并发修订时旧版本收到 412，保留输入。无权限来源不能新建，普通成员不得查看意见原文或团队单。失效后清除搜索结果。 | `U02/FM-101-TC-02/` | 局部通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-101-TC-01 | FM-101-AC-01 | U01 → U02 | 定向测试与正向实机 | 核对 FM-240 被驳回后，空说明拒绝、201 字可保存、1001 字拒绝。查看 v2 后回读 v1 与 S102。逐一访问 C-01 至 C-10 和 /c/account，核对研究历史只读。 | 原 v1 只读，v2 回到 S102，旧版本冲突保留输入。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-101-TC-01/`、`U02/FM-101-TC-01/` | 局部通过 |
| FM-101-TC-02 | FM-101-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 并发修订时旧版本收到 412，保留输入。无权限来源不能新建，普通成员不得查看意见原文或团队单。失效后清除搜索结果。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-101-TC-02/` | 局部通过 |
| FM-101-TC-03 | FM-101-AC-01 | U01 → U02 | 性能对照 | 记录回读历史耗时与只读页面发出的变更请求数。按 U01 的样本分组。 | 失败条件为回看历史触发发送或模型执行次数大于 0。 | 候选和 main 分目录，不混用版本。 | `U01/FM-101-TC-03/`、`U02/FM-101-TC-03/` | 局部通过 |
| FM-101-TC-04 | FM-101-AC-01、FM-101-AC-02 | U02 | 恢复与回归 | 还原合法输入再重走原路径。原 v1 只读，v2 回到 S102，旧版本冲突保留输入。 | 恢复后按原对象和版本核对，状态符合 FM-101-AC-01，无越权与重复副作用。 | 记录清理后复查结果与未测项。 | `U02/FM-101-TC-04/` | 局部通过 |

- 隔离环境与 fixture：Chrome 正式构建。用 FM-101 专属临时根、随机回环端口、隔离身份与合成业务对象。从隔离的正式 Web 构建进入同源测试服务。先验 /api/v1/me 的内容类型、有效期及访问范围。用独立浏览器上下文分别加载获准角色和失权角色。
- 使用隔离 PostgreSQL、合成企业、受控飞书与钉钉响应。平台出站保持关闭。按 DRAFT、QUEUED、SENDING、PENDING、UNKNOWN、HOLD、APPROVED、REJECTED、CANCELED 区分展示和授权动作。
- 本项不得抢写共享路由。在独占页面验证业务，未注册的正式深链记待集成。FM-104 完成统一挂载后按原 TC 复跑，G21 前不得计为整端通过。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：未验证范围见本次实测记录。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/web-and-access.md)，核查“接通个人送审修订会话研究与记忆”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W14 · M4 收口或对应大功能完成后，由 [FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。提交给 [FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)。局部验证不放行 G21。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：用单一正式构建核对 39 个主入口和 3 个合并路由。B 与个人数据分开，手机验证补件、弱网恢复及返回原会话。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-104/outer-loop/`。
- Triage：对照深链、刷新、撤权及触控配方。记录合并路由归宿，模拟视口与实体设备分列。仅阻断 G21 所需后继。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] [PR #286](https://github.com/ChaoDiDiaoAA/Flowmate/pull/286) · b67779d · 本人申请修订和研究来源通过，主线 4 项 112 个断言。公共投影和路由待 G21。手机仅模拟视口。#243 已关闭，远程 CI 未执行。[实测记录](../../verification/issue-FM-101/personal-claims/windows-20261229/results.md)

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 并发修订时旧版本收到 412，保留输入。无权限来源不能新建，普通成员不得查看意见原文或团队单。失效后清除搜索结果。 | 保留原申请版本及本人输入，恢复只读查询，复查旧权限不再可用。 | 原 v1 只读，v2 回到 S102，旧版本冲突保留输入。复跑 FM-101-TC-02。 |
| 性能或资源回退 | 回看历史触发发送或模型执行次数大于 0。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-101-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-101-TC-04 核对 G21 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue、PLAN 和 DAG 已确认，按本轮授权执行。
- [x] 前置依赖、环境与验证基线就绪。需核对 G19 和全部直接前置的有效证据。
- 执行授权：责任角色为个人与移动端负责人。2026-12-28 编制，用户已确认恢复 Goal，授权认领、提交、推送、合并及关闭。远程 CI 未执行。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。局部完成后向 FM-104 移交本项证据与缺口。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
