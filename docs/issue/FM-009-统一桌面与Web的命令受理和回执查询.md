# [Wave-1] 统一桌面与 Web 的命令受理和回执查询

## 依赖与并行编排
- **前置依赖**：[FM-008](./FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)（登录成员已由 #122 交付）、[FM-007](./FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)（桌面导航已由 #121 交付）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-012](./FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)**（对方 `tests/experiments/material-intake.integration.test.ts`） 分别验证。本项 `apps/composition.ts` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-010](./FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)、[FM-011](./FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)、[FM-054](./FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) 提供同义受理与查回执通道，仍需满足其余门禁。
- **独占修改边界**：契约协调者（A）独占 `apps/composition.ts`、`apps/host/dispatch.ts`、`apps/desktop/main/index.ts`、`apps/desktop/preload/index.ts`、`packages/core/src/application.ts`、`packages/core/src/index.ts`、`packages/contracts/src/index.ts`、`apps/cloud-authority-service.ts`、`apps/cloud-desktop-gateway.ts`、`packages/contracts/src/operation-envelope.ts`、`apps/web-api/src/entry.ts`、`apps/web-api/src/dispatch.ts`、`apps/web/src/transport/`、`tests/contracts/command-receipts.integration.test.ts`、`apps/host/command-registration/`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-009 · v2.2.8 · 主线复验通过 · 已交付 · M1 / W1 / A · 推荐第 7 轮** · [GitHub #44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)（Closed） · [PR #123](https://github.com/ChaoDiDiaoAA/Flowmate/pull/123) · 6d6d893。现有 IPC 与原输入查询有持久标识，浏览器尚无可核验的同义受理和查回执路径。

1. **同义受理与查回执通道**：
   - 同一意图只有一笔回执，旧连接不触发新提交。
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。核对主仓 [`apps/host/dispatch.ts`](../../apps/host/dispatch.ts)、[`packages/core/src/application.ts`](../../packages/core/src/application.ts)、[`packages/contracts/src/session-inputs.ts`](../../packages/contracts/src/session-inputs.ts)。
   - 本地 / 自托管按授权区分。原型与正式服务的结果分开记录。

### 🚫 明确不做（Non-Goals）
- 不统一重写所有业务接口、创建通用消息总线、直接访问本机库。
- 公共入口由本项串行注册，迁移由存储负责人统一编号，公共导航和样式由前端协调者收口。未列入独占边界的文件只读。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：复用 Application 和既有业务命令。协调者统一维护公共类型导出、IPC 白名单、HTTP 路由根和事件接入。区分请求标识、预期版本、受理标识与最终决定。接入经验证的宿主，明确后续模块自己的注册位置。
2. **边界与异常处理**：同标识同意图查原结果，改变意图拒绝。提交后响应丢失只重查，不换宿主补写。脱敏流事件只唤醒原主体查询，过期连接不更新新视图。
3. **状态与数据一致性**：主键随原业务对象和作用域保存，版本冲突与重复意图分别处理。公共接入只负责注册与分发。
4. **接口提供与消费**：FM-009 负责 HTTP 适配，使用方为 各端受理适配器。交接给 [FM-010](./FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)、[FM-011](./FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)、[FM-013](./FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-016](./FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)、[FM-019](./FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-022](./FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57)、[FM-024](./FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)、[FM-030](./FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65)、[FM-054](./FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)。
   - 输入依据为 [FM-007](./FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)、[FM-008](./FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`apps/host/dispatch.ts`](../../apps/host/dispatch.ts#L105)。拟议签名不代表已实现。
5. **HTTP 适配契约**（拟议端口，非已实现声明）
   - `lookupOperation(principal:Principal, requestId:Key) → Operation`
   - 按原主体、请求号和操作类型回查。01 的进程号及桌面连接号都不是身份。公共受理记录与领域决定同事务提交或有明确可恢复投递记录。
   - HTTP 受理后区分 requestId、operationId 与业务 ID。桌面 submitInput 通道经 Main 组装 submit_session_input，返回受理不代表执行完成。
   - **既有 IPC 接点**。逐项核对来源、原对象与调用回执。
     - [`window.flowmate.submitInput`](../../apps/desktop/preload/index.ts#L340) → `flowmate:submit-input`
     - [`window.flowmate.querySessionInput`](../../apps/desktop/preload/index.ts#L368) → `flowmate:query-session-input`

6. **Web API 目标定义**（待确认，未部署）

K 为 `Idempotency-Key`，V 为 `If-Match`。除身份流程外须带有效会话。路径、投影及错误按[公共契约](../architecture/ARCHITECTURE_AND_PLAN.md#L194)校验。

| 操作 / 提供方编号 | Method 与完整路径 | 能力 / 头 | 输入 | HTTP 与成功输出 | 行为约束 |
|---|---|---|---|---|---|
| FM-009.01 通用写入查证 | `GET /api/v1/operations/{requestId}` | 原调用者 · — | 无 | `200 operation:Operation` | 按组织、主体和原请求号读状态。已知结果仅返回类型及获准的对象定位。事项具体结果按 22 查询 |
| FM-009.02 订阅操作变化 | `GET /api/v1/operations/{requestId}/events` | 原调用者 · — | Query `after?:Rev` | `200 event:Notice` | SSE 每帧 data 为该结构，id 为序号。丢帧、断流或过期都按请求号回查 |

**FM-009.01 · 通用写入查证样例**

- `GET /api/v1/operations/sup-71`。
- 200 `{"operation":{"requestId":"sup-71","operationId":"op-71","state":"committed","resourceId":"71","code":null}}`。
- 404 `{"code":"not_found","message":"无法读取目标","retryable":false,"requestId":null}`。

**FM-009.02 · 订阅操作变化样例**

- `GET /api/v1/operations/sup-71/events`。
- 200 SSE 单帧 data `{"sequence":1,"requestId":"sup-71","operationId":"op-71","state":"committed"}`。
- 404 `{"code":"not_found","message":"无法读取目标","retryable":false,"requestId":null}`。

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与统一受理集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/host-protocol.unit.test.ts`。补齐本项用例后执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/command-receipts.integration.test.ts`。通过标准为命令成功、目标用例无跳过，既有失败与新增回归分别列明。
   - 固定同一输入，逐项覆盖第二节的失败条件。断言返回状态、授权范围及持久结果，核对同义受理与查回执通道。
   - **契约断言**：重放原键检查仅一次写入，改输入得冲突。断线重订从最后确认位置查漏，不重发写请求。
   - **双方核验**：逐行校验请求与响应样例，消费端验证未授权、旧版本、未知结果及回执恢复。按实际操作核对新增写入次数。
2. **实机服务联调举证（Electron IPC 与 Web API，证据存 `docs/verification/issue-FM-009/contracts/`）**：
   - **Inner Loop · launch → doctor**：通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。
   - **drive**：用已有测试命令分别走受控 IPC 和浏览器入口。提交后断开返回通道，恢复后查到同一结果。以同标识改变输入并注入旧连接事件，验证无重复副作用、无跨目标刷新。对照原操作和错误码。
   - **反例**：对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：[实验记录](../verification/issue-FM-009/contracts/windows-20261226/results.md)区分隔离实测与正式服务。缺条件标受阻，独立记录本地、CI、合并和关闭。
   - **停止条件**：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。
   - **Outer Loop**：Wave 或大功能收口时按 Source Wave → Live Pass → Triage 复核同义受理与查回执通道。文档漂移和验证工具缺口分别处理，产品缺陷另起 Issue。

### 版本核对与验收编号

**v2.2.8 修订。** 保留原操作路由。统一注册新增 v2 工作区 API 及事件流，不把平台凭据传给 Renderer。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-009-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-009-AC-01 | 同义受理与查回执通道。同一意图只有一笔回执，旧连接不触发新提交。 | U01、U02、U03、U04 · TC-01、TC-19 |
| FM-009-AC-02 | 同键改输入返回冲突，旧修订重放能查原结果 | U01 · TC-02、TC-16 |
| FM-009-AC-03 | 未知命令不进入 Application，合法命令映射到原业务对象 | U02 · TC-03、TC-17 |
| FM-009-AC-04 | 重复帧与过期连接不能触发第二次业务提交 | U03 · TC-04、TC-18 |
| FM-009-AC-05 | 跨端查回同一受理结果，错误投影无内部凭据 | U04 · TC-05 |
| FM-009-AC-06 | 对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。 | U04 · TC-06 |
| FM-009-AC-07 | 同一意图只有一笔回执，旧连接不触发新提交。 主键随原业务对象和作用域保存，版本冲突与重复意图分别处理。公共接入只负责注册与分发。 | U04 · TC-07 |
| FM-009-AC-08 | 在原业务约束内测量受理和回查 p95、每个业务键的提交次数，对比同场景基线。 | U01、U02、U03、U04 · TC-08 |
| FM-009-AC-09 | 重放原键检查仅一次写入，改输入得冲突。断线重订从最后确认位置查漏，不重发写请求。 | U01、U04 · TC-09、TC-14、TC-15 |
| FM-009-AC-10 | 通用写入查证。按组织、主体和原请求号读状态。已知结果仅返回类型及获准的对象定位。事项具体结果按 22 查询 | U01、U04 · TC-10、TC-11 |
| FM-009-AC-11 | 订阅操作变化。SSE 每帧 data 为该结构，id 为序号。丢帧、断流或过期都按请求号回查 | U01、U04 · TC-12、TC-13 |
