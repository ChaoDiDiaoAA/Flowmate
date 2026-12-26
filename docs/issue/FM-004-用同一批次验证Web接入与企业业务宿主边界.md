# [Wave-1][Parallel-A] 用同一批次验证 Web 接入与企业业务宿主边界

## 依赖与并行编排
- **前置依赖**：[FM-001](./FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)（隔离入口已由 #112 交付）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-012](./FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)**（对方 `tests/experiments/material-intake.integration.test.ts`） 分别验证。本项 `tests/experiments/web-authority.integration.test.ts` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-008](./FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) 提供可信身份传递的原型结论，仍需满足其余门禁。
- **独占修改边界**：原型验证负责人（A）独占 `tests/experiments/web-authority.integration.test.ts`、`tests/experiments/web-authority/`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-004 · v2.2.8 · 主线复验通过 · 已交付 · M1 / W1 / A · 推荐第 3 轮** · [GitHub #39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39)（Closed） · [PR #117](https://github.com/ChaoDiDiaoAA/Flowmate/pull/117) · 466e549。现有 SSH 桥承接受控桌面请求，不能据此推断浏览器可以直接访问 Authority。身份来源和部署方式待验。

1. **可信身份传递的原型结论**：
   - 两组实验都保留原数据与拒绝数，未达标就不推荐。
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。核对主仓 [`apps/cloud-authority-service.ts`](../../apps/cloud-authority-service.ts)、[`apps/cloud-desktop-gateway.ts`](../../apps/cloud-desktop-gateway.ts)。
   - 本地 / 自托管按授权区分。原型与正式服务的结果分开记录。

### 🚫 明确不做（Non-Goals）
- 不上线网关、选定外部身份供应商或默认开放桌面桥。
- 只操作获准的隔离资源，禁止把试验结果写入生产环境。未列入独占边界的文件只读。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：在隔离原型比较同进程受理与独立接入进程委托。两组都从可信会话取得主体，仅传递最小授权。固定同一批次、账号、负载、失败顺序与存储副本。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。
2. **边界与异常处理**：伪造组织、撤销成员、重放旧请求或下游失联，均不得扩大权限、暴露凭据或产生第二份回执。未知结果须可按原请求查询。
3. **状态与数据一致性**：同一请求在两个边界只允许提交一次，以原回执裁决。
4. **接口提供与消费**：FM-004 负责 验证与原型，使用方为 身份入口评估方。交接给 [FM-008](./FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)。
   - 输入依据为 [FM-001](./FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`apps/cloud-desktop-gateway.ts`](../../apps/cloud-desktop-gateway.ts#L12)。拟议签名不代表已实现。
5. **验证与原型契约**（拟议端口，非已实现声明）
   - `compareIngress(mode: embedded/delegated, principal: Principal, request: Key, todoId:Id) → {denied:Rev, duplicates:Rev, elapsedMs:Rev}`
   - 试验双方复用 22 的补件形状作为隔离夹具，不依赖 22 已实现。分别量测身份撤销后提交、写后失联和入口重启，禁止把 SSH 设备认证当网页身份。

6. **传输边界**：不新增公开 HTTP 路由。按本项端口、原协议及已列提供方完成交接。不得把桌面能力暴露给网页。

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与Web选型集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-desktop-gateway.integration.test.ts`。补齐本项用例后执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/experiments/web-authority.integration.test.ts`。通过标准为命令成功、目标用例无跳过，既有失败与新增回归分别列明。
   - 固定同一输入，逐项覆盖第二节的失败条件。断言返回状态、授权范围及持久结果，核对可信身份传递的原型结论。
   - **契约断言**：同一测试票由两个组织访问，越权返回、重复写和投递到错误所有者的次数均为零。
   - **双方核验**：原实现与拟增端口分别验证。确认错误分支不扩大权限、不产生未授权业务副作用。
2. **实机服务联调举证（双浏览器与隔离业务宿主，证据存 `docs/verification/issue-FM-004/contracts/`）**：
   - **Inner Loop · launch → doctor**：为对照组分配独立进程和数据副本，核实测试主体。标清原型、夹具与正式服务的边界。
   - **drive**：用两个测试组织和两个浏览器提交待办 71，在写入后切断连接并重启入口。逐组列出错误写入数、恢复时间、请求延迟分布、内存及运维步骤。交付可复跑推荐和适用条件，明确在线入口与 Authority 各自职责。
   - **反例**：在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：[实验记录](../verification/issue-FM-004/contracts/windows-20261226/results.md)区分隔离实测与正式服务。缺条件标受阻，独立记录本地、CI、合并和关闭。
   - **停止条件**：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。
   - **Outer Loop**：Wave 或大功能收口时按 Source Wave → Live Pass → Triage 复核可信身份传递的原型结论。文档漂移和验证工具缺口分别处理，产品缺陷另起 Issue。

### 版本核对与验收编号

**v2.2.8 保留。** 保留Web选型的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-004-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-004-AC-01 | 可信身份传递的原型结论。两组实验都保留原数据与拒绝数，未达标就不推荐。 | U01、U02、U03 · TC-01、TC-11 |
| FM-004-AC-02 | 同主体可读原回执，跨组织读取被拒 | U01 · TC-02、TC-09 |
| FM-004-AC-03 | 委托失联不放宽授权且不会补写 | U02 · TC-03、TC-10 |
| FM-004-AC-04 | 对照信息不全时保留待验，不提前选型 | U03 · TC-04 |
| FM-004-AC-05 | 在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。 | U03 · TC-05 |
| FM-004-AC-06 | 两组实验都保留原数据与拒绝数，未达标就不推荐。 同一请求在两个边界只允许提交一次，以原回执裁决。 | U03 · TC-06 |
| FM-004-AC-07 | 在原业务约束内测量两组受理 p50/p95、重启到可查询时间及进程峰值，对比同场景基线。 | U01、U02、U03 · TC-07 |
| FM-004-AC-08 | 同一测试票由两个组织访问，越权返回、重复写和投递到错误所有者的次数均为零。 | U01、U03 · TC-08 |
