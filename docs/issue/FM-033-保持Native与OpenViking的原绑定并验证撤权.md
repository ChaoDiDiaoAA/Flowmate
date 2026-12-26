# [Wave-5][Parallel-W] 保持 Native 与 OpenViking 的原绑定并验证撤权

## 依赖与并行编排
- **前置依赖**：[FM-032](./FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)（偏好确认，已合并）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-036](./FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71)**（对方 `packages/core/src/research/read-tools.ts`） 分别验证。本项 `packages/core/src/openviking/runtime.ts` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-034](./FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)、[FM-061](./FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) 提供可证明隔离的外部记忆路径，仍需满足其余门禁。
- **独占修改边界**：工作区与记忆负责人（W）独占 `packages/core/src/openviking/runtime.ts`、`packages/core/src/openviking/manager.ts`、`packages/core/src/openviking/privacy.ts`、`apps/desktop/renderer/src/openviking-management.tsx`、`apps/cloud-openviking-authority.ts`、`apps/web-api/src/memory-policy/`、`apps/web/src/memory-policy/`、`tests/workspace/memory-provider-scope.integration.test.ts`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-033 · v2.2.8 · 主线复验通过 · 已交付 · M2 / W5 / W · 推荐第 31 轮** · [GitHub #68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68)（Closed） · [PR #173](https://github.com/ChaoDiDiaoAA/Flowmate/pull/173) · f408df8。演示切换引擎只改显示。真实接入需证明本机与自托管账号隔离，旧 Session 和 Work 不随默认值切换。

1. **可证明隔离的外部记忆路径**：
   - 在撤权与断线窗口内无越权注入、无全局回退。
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。核对主仓 [`packages/core/src/openviking/runtime.ts`](../../packages/core/src/openviking/runtime.ts)、[`apps/cloud-openviking-authority.ts`](../../apps/cloud-openviking-authority.ts)。
   - 本地 / 自托管按授权区分。参照[四端演示](https://flowmate.yycai.top/)的实际交互。编译分块不作为组件源码，禁止正式应用运行时依赖演示域名。

### 🚫 明确不做（Non-Goals）
- 不共用自托管与本机密钥、默认迁移历史、部署第三方生产服务。
- 公共入口由契约协调者串行注册，迁移由存储负责人统一编号，公共导航和样式由前端协调者收口。未列入独占边界的文件只读。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：复用现有凭据与原始绑定。服务端将目录映射到受限命名空间，比较范围前置过滤与召回后复查，实际注入必须同时满足范围和最新来源授权。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。
2. **边界与异常处理**：连接不可用或无法证明隔离时停止召回，禁止全局回退。未获迁移授权不得上传旧历史。凭据只在可信宿主使用。
3. **状态与数据一致性**：原绑定保持到显式授权迁移。新配置不改变旧 Session 和 Work 的目标实例。
4. **接口提供与消费**：FM-033 负责 HTTP 适配，使用方为 桌面、B 端。交接给 [FM-034](./FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)、[FM-061](./FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)。
   - 输入依据为 [FM-032](./FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`packages/core/src/openviking/runtime.ts`](../../packages/core/src/openviking/runtime.ts#L47)。拟议签名不代表已实现。
5. **HTTP 适配契约**（隔离接口已验证）
   - `updatePolicy(folderId:Id, rev:Rev, providerForNewSessions:Engine) → {rev:Rev}`
   - Native 和 OpenViking 由可信端映射实际账号与目录命名空间。策略版本只影响有效控制和新绑定，既有运行与会话保留原引擎。
   - 代理只处理受信绑定和命名空间，不向前端暴露账号、URI 或连接密钥。召回必须同时验证目标会话与来源。
   - **既有 IPC 接点**。逐项核对来源、原对象与调用回执。
     - [`window.flowmate.memory.updatePolicy`](../../apps/desktop/preload/index.ts#L226) → `flowmate:memory-update-policy`
     - [`window.flowmate.openVikingManagement.execute`](../../apps/desktop/preload/index.ts#L219) → `flowmate:openviking-management-execute`

6. **Web API 目标定义**（隔离验证，未部署生产）

K 为 `Idempotency-Key`，V 为 `If-Match`。除身份流程外须带有效会话。路径、投影及错误按[公共契约](../architecture/ARCHITECTURE_AND_PLAN.md#L194)校验。

| 操作 / 提供方编号 | Method 与完整路径 | 能力 / 头 | 输入 | HTTP 与成功输出 | 行为约束 |
|---|---|---|---|---|---|
| FM-033.01 获取策略 | `GET /api/v1/me/folders/{folderId}/memory-policy` | 本人 · — | 无 | `200 enabled:Bool allowRecall:Bool providerForNewSessions:Engine rev:Rev` | 仅公开策略，不返回服务凭据 |
| FM-033.02 变更策略 | `PATCH /api/v1/me/folders/{folderId}/memory-policy` | 本人 · K+V | JSON `enabled?:Bool allowRecall?:Bool providerForNewSessions?:Engine` | `200 enabled:Bool allowRecall:Bool providerForNewSessions:Engine rev:Rev` | 至少一项，暂停立即阻断。旧会话引擎不变 |

**FM-033.01 · 获取策略样例**

- `GET /api/v1/me/folders/8/memory-policy`。
- 200 `{"enabled":true,"allowRecall":true,"providerForNewSessions":"native","rev":1}`。
- 404 `{"code":"not_found","message":"无法读取目标","retryable":false,"requestId":null}`。

**FM-033.02 · 变更策略样例**

- `PATCH /api/v1/me/folders/8/memory-policy` · `Idempotency-Key: req-33-2` · `If-Match: "1"`，请求体 `{"allowRecall":true}`。
- 200 `{"enabled":true,"allowRecall":true,"providerForNewSessions":"native","rev":2}`。
- 412 `{"code":"stale_revision","message":"修订已经变化","retryable":false,"requestId":"req-33-2"}`。同键同意图须查回原结果，不增加业务记录。

**四端前端交付约束 · 记忆引擎设置**

| 维度 | 本项交付与通过条件 |
|---|---|
| 组件化 | 桌面、B 端 · 记忆引擎设置。`MemoryBinding(current:Engine, revision:Rev, changeDefault: (intent) => void)` 是拟议视图边界。设置页按引擎隔离诊断，取消旧端点请求。|
| 性能优化 | 断网多次切入，核对请求超时与残留重试。相同构建、设备和样本分别记录冷启动及热操作原始值，以 Performance 或 Profiler 比较前后分布和副作用，不承诺未测收益。|
| 基础工程化 | apps/desktop/renderer/src/openviking-management.tsx、apps/web/src/memory-policy/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 复用现有 React 与类型配置。拟建入口不可算作已通过。|
| 接口信息 | FM-033.01、FM-033.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 |
| 简单测试 | `tests/workspace/memory-provider-scope.integration.test.ts`。更改默认仅作用于新绑定，故障不降级到全局空间。用最小交互断言核对实际 DOM、回调和调用次数，另验真实终端。|

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与引擎隔离集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/memory/openviking-service.integration.test.ts`。补齐本项用例后执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/memory-provider-scope.integration.test.ts`。通过标准为命令成功、目标用例无跳过，既有失败与新增回归分别列明。
   - 固定同一输入，逐项覆盖第二节的失败条件。断言返回状态、授权范围及持久结果，核对可证明隔离的外部记忆路径。
   - **契约断言**：断开外部服务后不得全局回退。新会话采用新设置，旧会话保持原绑定且不得注入已撤权来源。
   - **双方核验**：逐行校验请求与响应样例，消费端验证未授权、旧版本、未知结果及回执恢复。按实际操作核对新增写入次数。
2. **实机服务联调举证（Windows Electron、B 端财务 Web，证据存 `docs/verification/issue-FM-033/live/`）**：
   - **Inner Loop · launch → doctor**：通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。
   - **drive**：在获准的两个测试实例设置同名目录与不同偏好。切默认引擎并新建会话，检查旧绑定不变。检索后立即撤权，检查真实模型输入无旧偏好。列出各组命中、拒绝、时延与凭据脱敏结果。
   - **反例**：使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。
   - **界面对照**：在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 核对 记忆引擎设置，保存操作前后截图、测试视口与状态差异。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：见[实测记录](../verification/issue-FM-033/contracts/windows-20261227/results.md)。远程 CI 未执行。
   - **停止条件**：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。
   - **Outer Loop**：Wave 或大功能收口时按 Source Wave → Live Pass → Triage 复核可证明隔离的外部记忆路径。文档漂移和验证工具缺口分别处理，产品缺陷另起 Issue。

### 版本核对与验收编号

**v2.2.8 修订。** 外部记忆检索不得跨租户读取审批意见与员工映射。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-033-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-033-AC-01 | 可证明隔离的外部记忆路径。在撤权与断线窗口内无越权注入、无全局回退。 | U01、U02、U03 · TC-01、TC-19 |
| FM-033-AC-02 | 检索后撤权仍不能注入，不给其他命名空间结果 | U01 · TC-02、TC-17 |
| FM-033-AC-03 | 断线返回不可用，不全局回退或私自上传旧历史 | U02 · TC-03、TC-18 |
| FM-033-AC-04 | 旧会话仍查原实例，暂停后个人输入无旧偏好 | U03 · TC-04 |
| FM-033-AC-05 | 使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。 | U03 · TC-05 |
| FM-033-AC-06 | 在撤权与断线窗口内无越权注入、无全局回退。 原绑定保持到显式授权迁移。新配置不改变旧 Session 和 Work 的目标实例。 | U03 · TC-06 |
| FM-033-AC-07 | 在原业务约束内测量按引擎统计命中率、召回 p95、撤权后误注入数，对比同场景基线。 | U01、U02、U03 · TC-07 |
| FM-033-AC-08 | 断开外部服务后不得全局回退。新会话采用新设置，旧会话保持原绑定且不得注入已撤权来源。 | U01、U02、U03 · TC-08、TC-15、TC-16 |
| FM-033-AC-09 | 更改默认仅作用于新绑定，故障不降级到全局空间 | U03 · TC-09、TC-10 |
| FM-033-AC-10 | 获取策略。仅公开策略，不返回服务凭据 | U02、U03 · TC-11、TC-12 |
| FM-033-AC-11 | 变更策略。至少一项，暂停立即阻断。旧会话引擎不变 | U02、U03 · TC-13、TC-14 |
