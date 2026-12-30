# PLAN — 让统一 Web 和开发代理按同源规则访问业务服务

> 任务 ID: FM-081 | 任务规格：[FM-081](../../issue/FM-081-让统一%20Web%20和开发代理按同源规则访问业务服务.md) [#223](https://github.com/ChaoDiDiaoAA/Flowmate/issues/223)（唯一 Issue） | 实施计划：[FM-081-PLAN.md](./FM-081-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done · [PR #260](https://github.com/ChaoDiDiaoAA/Flowmate/pull/260) · a614074
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | [验收证据](../../verification/issue-FM-081/same-origin-api/windows-20261228/results.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W11 · M1 · W11-G · 集成协调负责人 · R53 · G18 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-081-AC-01。沿用 createWebApi，分离页面深链回退和 API 分派。接入已有身份、通用操作、workspace、business、approvals 依赖，提供受控本地启动入口。
- 失败与恢复：FM-081-AC-02。停后端、缺失 OA 装配、伪造来源各测一次。禁止 200 HTML 充当身份、禁止跨域写入、禁止退回静态样例。
- 不做：不新增公网监听或改变容器网络。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`apps/web/vite.config.ts:4`](../../../apps/web/vite.config.ts#L4) `defineConfig`、[`apps/web-api/src/entry.ts:23`](../../../apps/web-api/src/entry.ts#L23) `createWebApi`。独立运行 Vite 时身份请求可能返回应用 HTML，真实路由也依赖未装配的业务处理器。以第三节基线复现为准，本次未执行。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：GET /api/v1/me → JSON 身份或 401。/api/v1/operations/{requestId} 与 /api/v2/workspaces/{workspaceId}/oa/* 必须进入各自处理器。未配置返回明确 404 或 503，写入校验 Origin 和 X-Flowmate-CSRF。
- 权限与状态：服务端从可信上下文取主体，逐对象鉴权。写请求校验来源、CSRF 和原操作键，版本冲突先重读。切换主体时取消在途读取并清空旧数据。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[B-01 工作台 · 企业工作台 · 24:45](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45)、[C-01 无法连接工作区 · 25:53](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-53)、[M-15 正在检查访问范围 · 24:252](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-252)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-080](./FM-080-PLAN.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)。按总控回查合并记录与可复验证据。 本波入口为 G17。后继为 [FM-082](./FM-082-PLAN.md) [#224](https://github.com/ChaoDiDiaoAA/Flowmate/issues/224)、[FM-083](./FM-083-PLAN.md) [#225](https://github.com/ChaoDiDiaoAA/Flowmate/issues/225)、[FM-084](./FM-084-PLAN.md) [#226](https://github.com/ChaoDiDiaoAA/Flowmate/issues/226)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 区分页面回退和业务分派 | [FM-081](../../issue/FM-081-让统一%20Web%20和开发代理按同源规则访问业务服务.md) [#223](https://github.com/ChaoDiDiaoAA/Flowmate/issues/223) | W11 | FM-080 | F1、F2、F3、F4 | FM-081-AC-01 | 1 · 先交可复测结果 |
| U02 · 装配业务依赖并拒绝错误来源 | [FM-081](../../issue/FM-081-让统一%20Web%20和开发代理按同源规则访问业务服务.md) [#223](https://github.com/ChaoDiDiaoAA/Flowmate/issues/223) | W11 | U01 交证 | F5、F6、F7、F8、F9、F10、F4 | FM-081-AC-01、FM-081-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G17 · 批准与基线"] --> B["U01 · 区分页面回退和业务分派"]
  B --> C["U02 · 装配业务依赖并拒绝错误来源"]
  C --> D["G18 · 交给 FM-085"]
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
  class A gate;
  class B a;
  class C b;
  class D verify;
```

- 阻断步骤：核对 Issue、独立 PLAN 批准、所有前置、运行实例与输入样本。G17 → G18 · FM-085。真实服务响应有效 JSON，四端无登录入口且撤权立即生效。
- 并行工作流：候选兄弟为 无。本轮单独验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：串行。FM-081 结束写入后向 FM-104 移交 apps/web-api/src/entry.ts。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“区分页面回退和业务分派”，U02 复用结果并验证“装配业务依赖并拒绝错误来源”。U01、U02 在同一任务分支顺序验收，计划提交一个关联 [#223](https://github.com/ChaoDiDiaoAA/Flowmate/issues/223) 的 PR。未创建 PR。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | [`apps/web/vite.config.ts`](../../../apps/web/vite.config.ts) | 已有，按需修改 | U01 |
| F2 | [`apps/web-api/src/entry.ts`](../../../apps/web-api/src/entry.ts) | 已有，按需修改 | U01 |
| F3 | `apps/web-api/src/server.ts` | 拟新增 | U01 |
| F4 | `tests/contracts/same-origin-api.integration.test.ts` | 拟新增 | U01 → U02 |
| F5 | [`apps/web-api/src/oa/drafts.ts`](../../../apps/web-api/src/oa/drafts.ts) | 已有，按需修改 | U02 |
| F6 | [`apps/web-api/src/oa/invoices.ts`](../../../apps/web-api/src/oa/invoices.ts) | 已有，按需修改 | U02 |
| F7 | [`apps/web-api/src/oa/operations.ts`](../../../apps/web-api/src/oa/operations.ts) | 已有，按需修改 | U02 |
| F8 | [`apps/web-api/src/work-handoff.ts`](../../../apps/web-api/src/work-handoff.ts) | 已有，按需修改 | U02 |
| F9 | [`apps/web-api/src/oa/reconcile.ts`](../../../apps/web-api/src/oa/reconcile.ts) | 已有，按需修改 | U02 |
| F10 | [`apps/web-api/src/oa/connections.ts`](../../../apps/web-api/src/oa/connections.ts) | 已有，按需修改 | U02 |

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
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/same-origin-api.integration.test.ts ./tests/web/web-navigation.integration.test.ts
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
```

### U01 — 区分页面回退和业务分派

- Depends on: [FM-080](./FM-080-PLAN.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)。核对前置证据、输入角色及可复现版本。
- AC: FM-081-AC-01
- Files: F1、F2、F3、F4。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。独立运行 Vite 时身份请求可能返回应用 HTML，真实路由也依赖未装配的业务处理器。将原始输出存入 `U01/baseline/`。
- [x] Build：将开发代理与隔离服务指向同一获准来源。API 前缀先交 createWebApi，只有页面导航可以回退入口 HTML。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/same-origin-api.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。断言深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。将开发代理与隔离服务指向同一获准来源。API 前缀先交 createWebApi，只有页面导航可以回退入口 HTML。 检查 FM-081-TC-01，证据存 `U01/FM-081-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。Network 对照三条深链及身份请求的耗时与返回类型。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若API 回退 HTML 次数或跨域成功写入数大于 0，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不新增公网监听或改变容器网络。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 装配业务依赖并拒绝错误来源

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-081-AC-01、FM-081-AC-02
- Files: F5、F6、F7、F8、F9、F10、F4。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/same-origin-api.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。复验 U01。深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。将原始输出存入 `U02/baseline/`。
- [x] Build：按已存在的身份、普通操作、事项及 OA 路由接线。缺失服务或来源不符时返回受限结果，记录命中的分派分支。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：停后端、缺失 OA 装配、伪造来源各测一次。禁止 200 HTML 充当身份、禁止跨域写入、禁止退回静态样例。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/same-origin-api.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。逐一断言 FM-081-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。启动真实 Web 与隔离后端，刷新 /b/oa、/c/todos、/mobile/workspace。前端返回 HTML，身份及业务请求返回 JSON。记录状态、内容类型与处理器命中。 随后逐一注入 FM-081-AC-02 所列故障，每次还原同一初始状态。 检查 FM-081-TC-02，证据存 `U02/FM-081-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。Network 对照三条深链及身份请求的耗时与返回类型。若API 回退 HTML 次数或跨域成功写入数大于 0，判失败。按 FM-081-TC-03 留存两组结果。
- [x] Regression：还原合法输入再重走原路径。深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。 提交给 [FM-085](./FM-085-PLAN.md) [#227](https://github.com/ChaoDiDiaoAA/Flowmate/issues/227)。局部验证不放行 G18。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。涉及交互须有人工体验确认。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-081/same-origin-api/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-081-AC-01 | 启动真实 Web 与隔离后端，刷新 /b/oa、/c/todos、/mobile/workspace。前端返回 HTML，身份及业务请求返回 JSON。记录状态、内容类型与处理器命中。 | 深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。 | `U02/FM-081-TC-01/`、`U02/FM-081-TC-04/` | 通过 |
| FM-081-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 停后端、缺失 OA 装配、伪造来源各测一次。禁止 200 HTML 充当身份、禁止跨域写入、禁止退回静态样例。 | `U02/FM-081-TC-02/` | 通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-081-TC-01 | FM-081-AC-01 | U01 → U02 | 定向测试与正向实机 | 启动真实 Web 与隔离后端，刷新 /b/oa、/c/todos、/mobile/workspace。前端返回 HTML，身份及业务请求返回 JSON。记录状态、内容类型与处理器命中。 | 深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-081-TC-01/`、`U02/FM-081-TC-01/` | 通过 |
| FM-081-TC-02 | FM-081-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 停后端、缺失 OA 装配、伪造来源各测一次。禁止 200 HTML 充当身份、禁止跨域写入、禁止退回静态样例。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-081-TC-02/` | 通过 |
| FM-081-TC-03 | FM-081-AC-01 | U01 → U02 | 性能对照 | Network 对照三条深链及身份请求的耗时与返回类型。按 U01 的样本分组。 | 失败条件为API 回退 HTML 次数或跨域成功写入数大于 0。 | 候选和 main 分目录，不混用版本。 | `U01/FM-081-TC-03/`、`U02/FM-081-TC-03/` | 通过 |
| FM-081-TC-04 | FM-081-AC-01、FM-081-AC-02 | U02 | 恢复与回归 | 还原合法输入再重走原路径。深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。 | 恢复后按原对象和版本核对，状态符合 FM-081-AC-01，无越权与重复副作用。 | 记录清理后复查结果与未测项。 | `U02/FM-081-TC-04/` | 通过 |

- 隔离环境与 fixture：隔离服务与相关终端。用 FM-081 专属临时根、随机回环端口、隔离身份与合成业务对象。从隔离的正式 Web 构建进入同源测试服务。先验 /api/v1/me 的内容类型、有效期及访问范围。用独立浏览器上下文分别加载获准角色和失权角色。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：已按全量 Goal 核对，未验范围见实测记录。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/web-and-access.md)，核查“让统一 Web 和开发代理按同源规则访问业务服务”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W11 · M1 收口或对应大功能完成后，由 [FM-085](./FM-085-PLAN.md) [#227](https://github.com/ChaoDiDiaoAA/Flowmate/issues/227) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。提交给 [FM-085](./FM-085-PLAN.md) [#227](https://github.com/ChaoDiDiaoAA/Flowmate/issues/227)。局部验证不放行 G18。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：核对同源访问及可信主体。四端直接打开首屏与深链。HTML 冒充 JSON、401、撤权、旧请求晚到和越权 IPC 均须被拦截。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-085/outer-loop/`。
- Triage：查直接启动与受限态配方，补齐主体切换、冲突查回和 IPC 反例。越权或回退演示数据则停。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] 按全量 Goal 以本机验证交付，审查范围见实测记录，未执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 停后端、缺失 OA 装配、伪造来源各测一次。禁止 200 HTML 充当身份、禁止跨域写入、禁止退回静态样例。 | 恢复前一组同源分派及代理配置，停用新监听，验证原读接口仍隔离。 | 深链刷新显示页面，身份查询返回 JSON 或明确的失权响应，能查到具体处理器。复跑 FM-081-TC-02。 |
| 性能或资源回退 | API 回退 HTML 次数或跨域成功写入数大于 0。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-081-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-081-TC-04 核对 G18 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue、PLAN 和 DAG 已批准。
- [x] 前置依赖、环境与验证基线就绪。需核对 G17 和全部直接前置的有效证据。
- 执行授权：2026-12-28 用户下达全量 Goal。[PR #260](https://github.com/ChaoDiDiaoAA/Flowmate/pull/260) · a614074 · 主线 27 项通过，三条深链和撤权已在 Chrome 复验，受控下游未执行企业写入。#223 已关闭，未执行远程 CI。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。局部完成后向 FM-085 移交本项证据与缺口。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
