# PLAN — 接入移动助手偏好并验收全部 Web 路由

> 任务 ID: FM-104 | 任务规格：[FM-104](../../issue/FM-104-接入移动助手偏好并验收全部%20Web%20路由.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)（唯一 Issue） | 实施计划：[FM-104-PLAN.md](./FM-104-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done · de2369c
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W14 · M4 · W14-G21 · 个人端负责人和集成协调员分段 · R68 · G21 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-104-AC-01。个人泳道完成 M-08 至 M-15。B 和个人两泳道停写后由协调员按三个区域统一挂载页面，处理窄屏会话返回和双角色投影。未确认的团队功能只保留有依据的入口。
- 失败与恢复：FM-104-AC-02。同一主体兼具 finance 与 applicant 时，C、手机的列表、详情、事件、数量及原件均不得泄露 S10235。回退缓存不恢复失权资料。G21 要求所有已确认入口有实际内容。
- 不做：不从查询串或设备宽度授予权限。可信访问范围不可判定时停在受限态。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`apps/web/src/layout/workspace.tsx:21`](../../../apps/web/src/layout/workspace.tsx#L21) `Workspace`、[`apps/web-api/src/oa/history.ts:18`](../../../apps/web-api/src/oa/history.ts#L18) `historyRoute`。统一 Web 当前有 26 条占位，窄屏 C 可能导航至未注册的 assistant。双角色的个人端数据隔离还要由服务端验证。以第三节基线复现为准，本次未执行。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。主责入口为 M-08、M-09、M-10、M-11、M-12、M-13、M-14、M-15。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：W 表示 `/api/v2/workspaces/{workspaceId}`，O 表示 `W/oa`。resolveEntry(surface,roles,route) 只决定布局。GET O/claims 和 O/claims/{id}/events 在受信访问上下文中复验组织、成员、本人范围。GET /api/v1/me/results 和会话路径按原用户过滤。
- 权限与状态：业务写入校验同源、CSRF、主体和原幂等键。版本写入带加双引号的 `If-Match`，有正文修订时两者一致。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[M-08 工作区 · 移动端 · 24:163](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163)、[M-14 助手 · 移动端 · 24:239](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239)、[M-09 深度研究 · 移动端 · 24:194](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194)、[M-10 运行透视 · 移动端 · 24:207](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207)、[M-11 结果 · 移动端 · 24:212](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212)、[M-13 技能 · 移动端 · 24:230](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230)、[M-12 长期记忆 · 移动端 · 24:215](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215)、[M-15 我的 · 移动端 · 24:242](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242)、[B-04 事项指派 · 24:110](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110)、[C-01 当前访问权限已失效 · 25:51](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-51)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-099](./FM-099-PLAN.md) [#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241)、[FM-103](./FM-103-PLAN.md) [#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245)。按总控回查合并记录与可复验证据。 本波入口为 G19。后继为 [FM-105](./FM-105-PLAN.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247)、[FM-106](./FM-106-PLAN.md) [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248)、[FM-107](./FM-107-PLAN.md) [#249](https://github.com/ChaoDiDiaoAA/Flowmate/issues/249)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 交付移动工作区并停止写入 | [FM-104](../../issue/FM-104-接入移动助手偏好并验收全部%20Web%20路由.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) | W14 | FM-099、FM-103 | F1、F2、F3、F4 | FM-104-AC-01 | 1 · 先交可复测结果 |
| U02 · 串行注册三端并校验服务端投影 | [FM-104](../../issue/FM-104-接入移动助手偏好并验收全部%20Web%20路由.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) | W14 | U01 交证 | F5、F6、F7、F8、F9、F10、F11、F12、F13、F14、F15 | FM-104-AC-01、FM-104-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G19 · 批准与基线"] --> B["U01 · 交付移动工作区并停止写入"]
  B --> C["U02 · 串行注册三端并校验服务端投影"]
  C --> D["G21 · 外环收口"]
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
- 并行工作流：候选兄弟为 [FM-091](./FM-091-PLAN.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233)、[FM-092](./FM-092-PLAN.md) [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234)、[FM-093](./FM-093-PLAN.md) [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235)、[FM-094](./FM-094-PLAN.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236)、[FM-095](./FM-095-PLAN.md) [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237)、[FM-096](./FM-096-PLAN.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238)。本轮单独验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：Web 出口。FM-081 结束写入后向 FM-104 移交 apps/web-api/src/entry.ts。FM-082 结束写入后向 FM-104 移交 tests/web/web-navigation.integration.test.ts。FM-087 结束写入后向 FM-104 移交 apps/web/src/navigation/entries.ts。个人端先交付页面，B 与个人端停止写入后，协调员唯一修改共享外壳、路由和服务端投影。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“交付移动工作区并停止写入”，U02 复用结果并验证“串行注册三端并校验服务端投影”。U01、U02 在同一任务分支顺序验收，计划提交一个关联 [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) 的 PR。未创建 PR。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | `apps/web/src/routes/mobile/workspace/` | 拟新增 | U01 |
| F2 | [`apps/web/src/skills/`](../../../apps/web/src/skills/) | 限定目录内相关组件或配方 | U01 |
| F3 | [`apps/web/src/account/`](../../../apps/web/src/account/) | 限定目录内相关组件或配方 | U01 |
| F4 | [`apps/web/src/assistant/`](../../../apps/web/src/assistant/) | 限定目录内相关组件或配方 | U01 |
| F5 | [`apps/web/src/navigation/entries.ts`](../../../apps/web/src/navigation/entries.ts) | 已有，按需修改 | U02 |
| F6 | [`apps/web/src/layout/`](../../../apps/web/src/layout/) | 限定目录内相关组件或配方 | U02 |
| F7 | [`apps/web/src/folders/`](../../../apps/web/src/folders/) | 限定目录内相关组件或配方 | U02 |
| F8 | [`apps/web/src/session-directory/`](../../../apps/web/src/session-directory/) | 限定目录内相关组件或配方 | U02 |
| F9 | [`apps/web/src/sessions/`](../../../apps/web/src/sessions/) | 限定目录内相关组件或配方 | U02 |
| F10 | [`apps/web/src/preferences/`](../../../apps/web/src/preferences/) | 限定目录内相关组件或配方 | U02 |
| F11 | [`apps/web/src/folder-removal/`](../../../apps/web/src/folder-removal/) | 限定目录内相关组件或配方 | U02 |
| F12 | [`apps/web-api/src/oa/history.ts`](../../../apps/web-api/src/oa/history.ts) | 已有，按需修改 | U02 |
| F13 | [`tests/web/web-navigation.integration.test.ts`](../../../tests/web/web-navigation.integration.test.ts) | 已有，按需修改 | U02 |
| F14 | [`apps/web-api/src/access/visible.ts`](../../../apps/web-api/src/access/visible.ts) | 已有，按需修改 | U02 |
| F15 | [`apps/web-api/src/entry.ts`](../../../apps/web-api/src/entry.ts) | 已有，按需修改 | U02 |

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
bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts
bun --no-env-file run --cwd apps/web build
```

### U01 — 交付移动工作区并停止写入

- Depends on: [FM-099](./FM-099-PLAN.md) [#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241)、[FM-103](./FM-103-PLAN.md) [#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245)。核对前置证据、输入角色及可复现版本。
- AC: FM-104-AC-01
- Files: F1、F2、F3、F4。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。统一 Web 当前有 26 条占位，窄屏 C 可能导航至未注册的 assistant。双角色的个人端数据隔离还要由服务端验证。将原始输出存入 `U01/baseline/`。
- [x] Build：个人端先接入 M-08～M-15，沿原会话打开助手与个人偏好。用受控入口验证返回，提交供集成的页面清单。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：同一会话能从工作区进入助手后返回，个人偏好与业务角色分离。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。断言同一会话能从工作区进入助手后返回，个人偏好与业务角色分离。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。个人端先接入 M-08～M-15，沿原会话打开助手与个人偏好。用受控入口验证返回，提交供集成的页面清单。 检查 FM-104-TC-01，证据存 `U01/FM-104-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。首屏和深链分别采集路由请求数、恢复耗时及越权响应数。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若42 条路径中任一已批准入口仍为空，或个人端出现 1 条团队数据，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不从查询串或设备宽度授予权限。可信访问范围不可判定时停在受限态。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 串行注册三端并校验服务端投影

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-104-AC-01、FM-104-AC-02
- Files: F5、F6、F7、F8、F9、F10、F11、F12、F13、F14、F15。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。复验 U01。同一会话能从工作区进入助手后返回，个人偏好与业务角色分离。将原始输出存入 `U02/baseline/`。
- [x] Build：B 与个人泳道停写后，协调员接手共享路由、外壳、导航测试及服务入口。将本人过滤落实到列表、事件、详情及计数。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：同一主体兼具 finance 与 applicant 时，C、手机的列表、详情、事件、数量及原件均不得泄露 S10235。回退缓存不恢复失权资料。G21 要求所有已确认入口有实际内容。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。逐一断言 FM-104-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。用一个 Vite 构建核对 39 个主入口和 3 个合并路由，支持深链、刷新和返回。M-08 打开 M-14 再回原会话，C 窄屏不跳无效地址。 随后逐一注入 FM-104-AC-02 所列故障，每次还原同一初始状态。 检查 FM-104-TC-02，证据存 `U02/FM-104-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。首屏和深链分别采集路由请求数、恢复耗时及越权响应数。若42 条路径中任一已批准入口仍为空，或个人端出现 1 条团队数据，判失败。按 FM-104-TC-03 留存两组结果。
- [x] Regression：用单一正式构建核对 39 个主入口和 3 个合并路由。B 与个人数据分开，手机验证补件、弱网恢复及返回原会话。 按本波所有前置逐项比对同版证据，再检查 G21。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。按本轮授权，以实际交互验证记录为准。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-104/web-integration/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-104-AC-01 | 用一个 Vite 构建核对 39 个主入口和 3 个合并路由，支持深链、刷新和返回。M-08 打开 M-14 再回原会话，C 窄屏不跳无效地址。 | 同一会话能从工作区进入助手后返回，个人偏好与业务角色分离。 | `U02/FM-104-TC-01/`、`U02/FM-104-TC-04/` | 已通过 |
| FM-104-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 同一主体兼具 finance 与 applicant 时，C、手机的列表、详情、事件、数量及原件均不得泄露 S10235。回退缓存不恢复失权资料。G21 要求所有已确认入口有实际内容。 | `U02/FM-104-TC-02/` | 已通过 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-104-TC-01 | FM-104-AC-01 | U01 → U02 | 定向测试与正向实机 | 用一个 Vite 构建核对 39 个主入口和 3 个合并路由，支持深链、刷新和返回。M-08 打开 M-14 再回原会话，C 窄屏不跳无效地址。 | 同一会话能从工作区进入助手后返回，个人偏好与业务角色分离。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-104-TC-01/`、`U02/FM-104-TC-01/` | 已通过 |
| FM-104-TC-02 | FM-104-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 同一主体兼具 finance 与 applicant 时，C、手机的列表、详情、事件、数量及原件均不得泄露 S10235。回退缓存不恢复失权资料。G21 要求所有已确认入口有实际内容。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-104-TC-02/` | 已通过 |
| FM-104-TC-03 | FM-104-AC-01 | U01 → U02 | 性能对照 | 首屏和深链分别采集路由请求数、恢复耗时及越权响应数。按 U01 的样本分组。 | 失败条件为42 条路径中任一已批准入口仍为空，或个人端出现 1 条团队数据。 | 候选和 main 分目录，不混用版本。 | `U01/FM-104-TC-03/`、`U02/FM-104-TC-03/` | 已通过 |
| FM-104-TC-04 | FM-104-AC-01、FM-104-AC-02 | U02 | 集成与门禁 | 用单一正式构建核对 39 个主入口和 3 个合并路由。B 与个人数据分开，手机验证补件、弱网恢复及返回原会话。 | 三端三十九个主入口与三个合并路由核验，个人和团队隔离。 | 记录清理后复查结果与未测项。 | `U02/FM-104-TC-04/` | 已通过 |

- 隔离环境与 fixture：Chrome 设备模拟模式。用 FM-104 专属临时根、随机回环端口、隔离身份与合成业务对象。从隔离的正式 Web 构建进入同源测试服务。先验 /api/v1/me 的内容类型、有效期及访问范围。用独立浏览器上下文分别加载获准角色和失权角色。
- 使用隔离 PostgreSQL、合成企业、受控飞书与钉钉响应。平台出站保持关闭。按 DRAFT、QUEUED、SENDING、PENDING、UNKNOWN、HOLD、APPROVED、REJECTED、CANCELED 区分展示和授权动作。
- 按用户最新授权，以 Chrome 设备模拟模式验收。实体手机的相机、文件选择、输入法和后台切换移至生产上线前补测，不阻塞 #244、#245、G21 或 G23。
- U01 由个人端负责人执行，只读运行已有导航测试。F13 只由集成协调员在 U02 改动。U02 必须取得 B 与个人端停写及 FM-081、082、087 的交接证据。协调员独占共享入口。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：本次仅编制计划。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/web-and-access.md)，核查“接入移动助手偏好并验收全部 Web 路由”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W14 · M4 收口或对应大功能完成后，由 [FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。按本波所有前置逐项比对同版证据，再检查 G21。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：用单一正式构建核对 39 个主入口和 3 个合并路由。B 与个人数据分开，手机验证补件、弱网恢复及返回原会话。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-104/outer-loop/`。
- Triage：对照深链、刷新、撤权及触控配方。记录合并路由归宿，模拟视口与实体设备分列。仅阻断 G21 所需后继。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] 本轮 Goal 明确授权自动合并。本地验证和 OCR 通过后核对 PR 版本并合并，远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 同一主体兼具 finance 与 applicant 时，C、手机的列表、详情、事件、数量及原件均不得泄露 S10235。回退缓存不恢复失权资料。G21 要求所有已确认入口有实际内容。 | 按区域撤回错误注册并恢复受限投影，检查跨角色缓存不复现旧内容。 | 同一会话能从工作区进入助手后返回，个人偏好与业务角色分离。复跑 FM-104-TC-02。 |
| 性能或资源回退 | 42 条路径中任一已批准入口仍为空，或个人端出现 1 条团队数据。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-104-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-104-TC-04 核对 G21 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue 或 SPEC.md 已批准，PLAN.md 与 DAG 已确认。用户已确认 Issue、PLAN 和总控。
- [x] 前置依赖、环境与验证基线就绪。需核对 G19 和全部直接前置的有效证据。
- 执行授权：按本轮授权自动交付。[PR #289](https://github.com/ChaoDiDiaoAA/Flowmate/pull/289) 已合并，#246 已关闭。[分项证据](../../verification/issue-FM-104/web-integration/windows-20261229-104/results.md)。主线 12 项通过，远程 CI 未执行。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。完成本波全部交证及外环复查才可判定 G21。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
