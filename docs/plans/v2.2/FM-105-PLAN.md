# PLAN — 验证四端会话连续性与私有目录撤权

> 任务 ID: FM-105 | 任务规格：[FM-105](../../issue/FM-105-验证四端会话连续性与私有目录撤权.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247)（唯一 Issue） | 实施计划：[FM-105-PLAN.md](./FM-105-PLAN.md) | 基线: `15e969b58569679651661508effa9ea3a75e8ac7` | 状态: Done · b8b99ce
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#surface-tasks) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> W15 · M5 · W15-S · 会话负责人 · R69 · G22 · [交互任务图](../../architecture/issue-dag.html)

## 1. 实施目标与边界

- 目标：FM-105-AC-01。固定同一授权工作区和两组独立主体，跨桌面与 Web 核对历史投影。分别记录客户端本地草稿和服务端持久消息。
- 失败与恢复：FM-105-AC-02。同名目录重建、成员撤权与旧消息迟到时不能串读。再次打开旧版不触发模型、工具或记忆写入。
- 不做：不把不同执行位置的同号会话当作自动同步对象。四端不新增登录设置，继续校验权限。不发起真实企业送审、支付、入账或远程 CI。
- 当前实现证据：[`tests/workspace/session-navigation.integration.test.ts:17`](../../../tests/workspace/session-navigation.integration.test.ts#L17) `test`。各端可独立显示会话，仍需证明来源、草稿、目录权限和事件游标在交接中保持一致。以第三节基线复现为准，本次未执行。
- 已确定方案：[架构与写入边界](../../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline)、[四端设计映射](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)与已确认 Issue 共同约束本项。可实验的选型先做隔离原型，比较相同输入下的正确性与成本，再推荐。
- 接口契约：POST /api/v1/me/folders/{f}/sessions/{s}/messages 传 clientMessageId、text。GET 同会话 inputs/{key} 和 runs/{run}/events?after={seq}。桌面 querySessionHistory 按原会话读取。
- 权限与状态：服务端从可信上下文取主体，逐对象鉴权。写请求校验来源、CSRF 和原操作键，版本冲突先重读。切换主体时取消在途读取并清空旧数据。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。
- 关键画框：[DT-08 原始回答与来源 · 31:236](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-236)、[B-07 管理私人目录 · 24:197](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-197)、[C-06 从这条消息创建分支？ · 25:176](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-176)、[M-08 继续接收回答 · 24:191](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-191)。完整分支按 [画框目录](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) 和本项规格逐条核对。保留 fileKey、nodeId、角色、主题与返回位置。

## 2. 任务依赖与交付顺序

直接前置为 [FM-096](./FM-096-PLAN.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238)、[FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)。按总控回查合并记录与可复验证据。 本波入口为 G20 和 G21。后继为 [FM-108](./FM-108-PLAN.md) [#250](https://github.com/ChaoDiDiaoAA/Flowmate/issues/250)。

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
| --- | --- | --- | --- | --- | --- | --- |
| U01 · 核对消息、草稿和事件序号 | [FM-105](../../issue/FM-105-验证四端会话连续性与私有目录撤权.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247) | W15 | FM-096、FM-104 | F1 | FM-105-AC-01 | 1 · 先交可复测结果 |
| U02 · 验证撤权和跨端重连 | [FM-105](../../issue/FM-105-验证四端会话连续性与私有目录撤权.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247) | W15 | U01 交证 | F2 | FM-105-AC-01、FM-105-AC-02 | 2 · 完成反例与回归后收口 |

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","clusterBkg":"#ffffff","lineColor":"#64748b"},"themeCSS":"&, svg { background-color:#ffffff !important; }"}}%%
flowchart TD
  A["G20 和 G21 · 批准与基线"] --> B["U01 · 核对消息、草稿和事件序号"]
  B --> C["U02 · 验证撤权和跨端重连"]
  C --> D["G22 · 交给 FM-108"]
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
  class A gate;
  class B a;
  class C b;
  class D verify;
```

- 阻断步骤：核对 Issue、独立 PLAN 批准、所有前置、运行实例与输入样本。G20 和 G21 → G22 · FM-108。四端版本一致，未知效果只查回，无重复交付。
- 并行工作流：候选兄弟为 [FM-106](./FM-106-PLAN.md) [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248)、[FM-107](./FM-107-PLAN.md) [#249](https://github.com/ChaoDiDiaoAA/Flowmate/issues/249)。本轮建议与 [FM-106](./FM-106-PLAN.md) [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248) 分开验证。最多两个隔离环境。同泳道与原工作区写入串行，不创建额外 worktree。排位不增加依赖。
- 共享可变状态：W15-S。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- 最小安全拆分：U01 先验证“核对消息、草稿和事件序号”，U02 复用结果并验证“验证撤权和跨端重连”。U01、U02 在同一任务分支顺序验收，计划提交一个关联 [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247) 的 PR。未创建 PR。

| 编号 | 独占路径 | 相对编制基线 | 写入顺序 |
| --- | --- | --- | --- |
| F1 | [`tests/workspace/session-navigation.integration.test.ts`](../../../tests/workspace/session-navigation.integration.test.ts) | 已有，按需修改 | U01 |
| F2 | `tests/journeys/session-continuity.e2e.test.ts` | 拟新增 | U02 |

仅允许改动表中与本项直接相关的内容。其他源码、回归入口及设计稿只读。依赖交付后先复核文件是否已存在。共享导出、注册或迁移超出表内范围时停止并交接。

## 3. 可验证实施单元（每个 U/PR 复制一份）

以下命令在仓库根目录按阶段执行。先用 `git status --short --branch`、`git rev-parse HEAD`、`bun --version` 和 `node --version` 记录实际版本。使用本机默认 Bun。编制基线与实施时 main 有差异时先复核受影响契约。

**基线命令**　先运行已有回归，记录原行为及失败。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts
```

**候选验证命令**　仅在责任单元内补齐拟新增测试。以下为 U02 的完整检查，U01 仅运行自己已具备条件的检查。逐条检查退出码，失败即停。共享构建、窗口和全套检查由协调员串行执行。

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts desktop
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
node node_modules/@playwright/test/cli.js test tests/journeys/session-continuity.e2e.test.ts --workers=1 --reporter=list
```

### U01 — 核对消息、草稿和事件序号

- Depends on: [FM-096](./FM-096-PLAN.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238)、[FM-104](./FM-104-PLAN.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)。核对前置证据、输入角色及可复现版本。
- AC: FM-105-AC-01
- Files: F1。对照第一节源码定位，只改第二节列明的归属。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts`。各端可独立显示会话，仍需证明来源、草稿、目录权限和事件游标在交接中保持一致。将原始输出存入 `U01/baseline/`。
- [x] Build：在同一主体下用两个会话保持不同草稿。记录流中断前最后一个连续序号、消息标识、引用和模型版本。按第一节输入、输出和权限契约逐字段核对。
- [x] Observable result：跨端可恢复已持久消息，本地未发草稿不外传，历史只读。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts`。断言跨端可恢复已持久消息，本地未发草稿不外传，历史只读。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。在同一主体下用两个会话保持不同草稿。记录流中断前最后一个连续序号、消息标识、引用和模型版本。 检查 FM-105-TC-01，证据存 `U01/FM-105-TC-01/`。
- [x] Perf：先在 main 用同设备、同版本样本、同网络测基线，再测候选。事件日志计时断流到补齐间隔，按消息标识统计重复追加。正常与反例各独立复测 3 次，列中位数、最慢值和原始记录。若重复追加或只读回放产生的业务调用大于 0，判失败。耗时回退先复测归因，缺可比基线记未验。
- [x] Regression：重走原入口后比较变更前后记录。不把不同执行位置的同号会话当作自动同步对象。
- [x] Commit/PR：获授权后记录 U01 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。本单元不单独放行。

### U02 — 验证撤权和跨端重连

- Depends on: U01 的基线、变更记录、定向断言和实机证据。确认交接文件已停写。
- AC: FM-105-AC-01、FM-105-AC-02
- Files: F2。按表中顺序交接同名文件，保留 U01 的断言。
- [x] Baseline：`bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts`。复验 U01。跨端可恢复已持久消息，本地未发草稿不外传，历史只读。将原始输出存入 `U02/baseline/`。
- [x] Build：按原序号补读，切换成员并重建同名目录。分别注入旧消息和来源撤权，复查工具及记忆写入。执行候选验证命令，记录实际加载的产物与服务。
- [x] Observable result：同名目录重建、成员撤权与旧消息迟到时不能串读。再次打开旧版不触发模型、工具或记忆写入。
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts`。逐一断言 FM-105-AC-02 的拒绝、恢复及副作用。目标测试非零，关键断言无跳过，退出码 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。按第四节启动和隔离。S98 输入一次，流中断后在同一授权范围重开，核对消息序号、引用版本和工具次数。S102 中写入另一草稿，切回后各自保留。 随后逐一注入 FM-105-AC-02 所列故障，每次还原同一初始状态。 检查 FM-105-TC-02，证据存 `U02/FM-105-TC-02/`。
- [x] Perf：按 U01 的基线与样本重新测量。事件日志计时断流到补齐间隔，按消息标识统计重复追加。若重复追加或只读回放产生的业务调用大于 0，判失败。按 FM-105-TC-03 留存两组结果。
- [x] Regression：还原合法输入再重走原路径。跨端可恢复已持久消息，本地未发草稿不外传，历史只读。 提交给 [FM-108](./FM-108-PLAN.md) [#250](https://github.com/ChaoDiDiaoAA/Flowmate/issues/250)。局部验证不放行 G22。
- [x] Commit/PR：获授权后记录 U02 的实际提交版本、关联 PR、审查结论和合并状态。远程 CI 记未执行。按本轮授权，以实际交互验证记录为准。

## 4. Inner Loop 实机举证

每次运行在 `docs/verification/issue-FM-105/cross-session/` 下新建独立运行目录（时间与运行号），下表路径均相对该目录。未执行项保持 Pending。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
| --- | --- | --- | --- | --- |
| FM-105-AC-01 | S98 输入一次，流中断后在同一授权范围重开，核对消息序号、引用版本和工具次数。S102 中写入另一草稿，切回后各自保留。 | 跨端可恢复已持久消息，本地未发草稿不外传，历史只读。 | `U02/FM-105-TC-01/`、`U02/FM-105-TC-04/` | 已验证 |
| FM-105-AC-02 | 重置合成对象，单独注入一个错误后恢复合法条件。 | 同名目录重建、成员撤权与旧消息迟到时不能串读。再次打开旧版不触发模型、工具或记忆写入。 | `U02/FM-105-TC-02/` | 已验证 |

### 测试计划

TC-01、TC-02 沿用 Issue 原编号。TC-03、TC-04 为 PLAN 中的性能与回归用例，复用既有 AC。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FM-105-TC-01 | FM-105-AC-01 | U01 → U02 | 定向测试与正向实机 | S98 输入一次，流中断后在同一授权范围重开，核对消息序号、引用版本和工具次数。S102 中写入另一草稿，切回后各自保留。 | 跨端可恢复已持久消息，本地未发草稿不外传，历史只读。 | U01 先验独占部分，U02 复跑完整路径并保存同号记录。 | `U01/FM-105-TC-01/`、`U02/FM-105-TC-01/` | 已验证 |
| FM-105-TC-02 | FM-105-AC-02 | U02 | 异常与恢复 | 在正常路径后逐个重置并注入反例。保留故障前后两次观测。 | 同名目录重建、成员撤权与旧消息迟到时不能串读。再次打开旧版不触发模型、工具或记忆写入。 | 比对前后对象、角色、状态和调用次数。 | `U02/FM-105-TC-02/` | 已验证 |
| FM-105-TC-03 | FM-105-AC-01 | U01 → U02 | 性能对照 | 事件日志计时断流到补齐间隔，按消息标识统计重复追加。按 U01 的样本分组。 | 失败条件为重复追加或只读回放产生的业务调用大于 0。 | 候选和 main 分目录，不混用版本。 | `U01/FM-105-TC-03/`、`U02/FM-105-TC-03/` | 已验证 |
| FM-105-TC-04 | FM-105-AC-01、FM-105-AC-02 | U02 | 恢复与回归 | 还原合法输入再重走原路径。跨端可恢复已持久消息，本地未发草稿不外传，历史只读。 | 恢复后按原对象和版本核对，状态符合 FM-105-AC-01，无越权与重复副作用。 | 记录清理后复查结果与未测项。 | `U02/FM-105-TC-04/` | 已验证 |

- 隔离环境与 fixture：隔离服务与相关终端。用 FM-105 专属临时根、随机回环端口、隔离身份与合成业务对象。用批准的隔离服务和真实终端驱动。区分组件夹具、正式构建与业务处理器。先核对测试根、角色、版本和响应类型。
- launch → doctor：执行第三节相应命令。记录运行号、PID、端口、角色、测试数据版本和返回类型。doctor 自检结束会回收自有资源，正式路径另启隔离实例。
- drive → evidence：依次执行表中用例，按 TC 保存命令、退出码、时间线、脱敏截图和前后回执。标明静态参考、Figma 结构、原型点验、组件夹具、正式产物与实机结果。禁止把静态回放当作正式服务。
- 失败尝试：每次另存失败输入、首个偏差与受影响的验收号，修复后用原输入复跑。不覆盖旧记录，不保存凭据或真实材料。
- 清理：只关闭本轮创建的窗口、连接、进程与监听，回收自有临时数据。复查端口与资源残留为零，证据在测试根外可读。
- 未验证/阻塞：本次仅编制计划。缺少授权、设备、原型权限、服务或清理证据时记录阻塞。目标用例执行数为零或有必测断言跳过时不得计通过。

## 5. Outer Loop 与交付

- Feature Map 影响：对照 [验证地图](../../../.agents/skills/verify-flowmate/features/README.md) 和 [现有配方](../../../.agents/skills/verify-flowmate/features/chat-history.md)，核查“验证四端会话连续性与私有目录撤权”的入口、角色、错误与恢复路径。本项只交证，不越界修改验证总入口。
- 外环触发：W15 · M5 收口或对应大功能完成后，由 [FM-108](./FM-108-PLAN.md) [#250](https://github.com/ChaoDiDiaoAA/Flowmate/issues/250) 按 [maintain-verification-skill](../../../.agents/skills/maintain-verification-skill/SKILL.md) 执行。提交给 [FM-108](./FM-108-PLAN.md) [#250](https://github.com/ChaoDiDiaoAA/Flowmate/issues/250)。局部验证不放行 G22。
- Source Wave：对照本项文件、接口、画框和验证配方，逐项标出新增、变更、移除及未覆盖的用户动作。
- Live Pass：同一对象跨端核金额、版本、回执与次数。两票不串单，审批不重发，Agent 用量 6/16 后重启为 OFF，显式恢复余量 10。 同版本、身份和环境均可追溯才复用。波次证据汇总到 `docs/verification/issue-FM-108/outer-loop/`。
- Triage：沿会话、单据、审批、事项查回执。超时只查原操作键。版本倒退或重复业务效果阻断 G22，不触发真实送审。 完整覆盖记 clean，验证资产有改动记 changed，缺证记 blocked 并写明恢复条件。仅 changed 可在授权后提交至多一个维护 PR。
- Doc Drift / Harness Gap：核对文档漂移。验证工具缺口交责任人修复并重跑原失败路径，不删断言。
- Product Gap：保留复现与影响范围，单独提 Bug Issue，阻断相应后继，外环不修改产品。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。分别登记本地、实机、OCR、PR、合并和关闭。
- [x] 本轮 Goal 明确授权自动合并。本地验证和 OCR 通过后核对 PR 版本并合并，远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 业务或验证结果失真 | 同名目录重建、成员撤权与旧消息迟到时不能串读。再次打开旧版不触发模型、工具或记忆写入。 | 隔离异常回放样本，重建合成身份，按原序号复核不重放。 | 跨端可恢复已持久消息，本地未发草稿不外传，历史只读。复跑 FM-105-TC-02。 |
| 性能或资源回退 | 重复追加或只读回放产生的业务调用大于 0。 | 停止放行，保留两组原始记录，撤回本项引入的差异。 | 同负载复测 FM-105-TC-03，检查残留。 |
| 交接版本失配 | 前置输入、权限、环境或文件归属与基线不同。 | 停写并交回责任人，不覆盖其他任务改动。恢复最后可核对的输入。 | 按 FM-105-TC-04 核对 G22 的受影响部分。 |

本项不授权数据库迁移、正式数据清理或平台补发。回滚仅限本项差异。已发生的外部结果先查原回执，不用重放抵消。

## 7. 执行授权与停止条件

- [x] Issue 或 SPEC.md 已批准，PLAN.md 与 DAG 已确认。用户已确认 Issue、PLAN 和总控。
- [x] 前置依赖、环境与验证基线就绪。需核对 G20 和 G21 和全部直接前置的有效证据。
- 执行授权：本轮已授权自动交付。[PR #291](https://github.com/ChaoDiDiaoAA/Flowmate/pull/291) 已合并，#247 已关闭。[验收记录](../../verification/issue-FM-105/cross-session/windows-20261229/results.md)。复测通过 10 项、305 个断言。未执行远程 CI。
- 停止：验收失败、前置缺失、权限或环境不可用、范围变化、共享路径冲突或等待人工授权时停止受影响单元，记录阻断原因及恢复条件。
- 完成：两项 AC、四项 TC、清理与相应审查均有可复验证据。局部完成后向 FM-108 移交本项证据与缺口。按获批的项目交付规则收口，未合并、未关闭和未验项目分别列明。
