# [Wave-11][Serial-Gate][FM-081] 让统一 Web 和开发代理按同源规则访问业务服务

## 依赖与并行编排
- **前置依赖**：[FM-080](./FM-080-核准四端场景与处理器的双向映射.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)（均待实施。需先完成前置交付并回查可复现证据）
- **可并行兄弟 Issue**：无。先交付公共入口，再开放各独占范围。
- **后续解锁**：[FM-082](./FM-082-移除登录与组织切换界面并保留可信主体隔离.md) [#224](https://github.com/ChaoDiDiaoAA/Flowmate/issues/224)、[FM-083](./FM-083-统一请求取消和三类操作的幂等查回.md) [#225](https://github.com/ChaoDiDiaoAA/Flowmate/issues/225)、[FM-084](./FM-084-限定桌面快捷指令与审批桥的可见范围.md) [#226](https://github.com/ChaoDiDiaoAA/Flowmate/issues/226)。交接本项范围、已核对断言和未完成项。
- **独占修改边界**：集成协调负责人主责。业务文件限 `apps/web/vite.config.ts`、`apps/web-api/src/entry.ts`、`apps/web-api/src/server.ts`（拟新增）、`apps/web-api/src/oa/drafts.ts`、`apps/web-api/src/oa/invoices.ts`、`apps/web-api/src/oa/operations.ts`、`apps/web-api/src/work-handoff.ts`、`apps/web-api/src/oa/reconcile.ts`、`apps/web-api/src/oa/connections.ts`。测试限 `tests/contracts/same-origin-api.integration.test.ts`（拟新增）。
- **泳道与交接**：串行。FM-081 结束写入后向 FM-104 移交 `apps/web-api/src/entry.ts`。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- **入口与出口**：先核对本项批准、独立 PLAN、前置证据和隔离资源。由 [FM-085](./FM-085-验证四端直接启动和正式服务隔离.md) [#227](https://github.com/ChaoDiDiaoAA/Flowmate/issues/227) 收口 G18，要求真实服务响应有效 JSON，四端无登录入口且撤权立即生效。局部通过不替代集成。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-081 · Flowmate v2.2.8 · M1 / W11 · Serial-Gate · 直接启动与可信接入** · [GitHub #223](https://github.com/ChaoDiDiaoAA/Flowmate/issues/223)

独立运行 Vite 时身份请求可能返回应用 HTML，真实路由也依赖未装配的业务处理器。

1. **目标行为（FM-081-AC-01）**：沿用 createWebApi，分离页面深链回退和 API 分派。接入已有身份、通用操作、workspace、business、approvals 依赖，提供受控本地启动入口。
2. **失败与恢复（FM-081-AC-02）**：停后端、缺失 OA 装配、伪造来源各测一次。禁止 200 HTML 充当身份、禁止跨域写入、禁止退回静态样例。

**设计依据**　[四端方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map) · [节点目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) · [架构基线](../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)。静态站只用于视觉与交互对照，业务能力以源码、实测和已确认需求为准。

**关键画框**　[B-01 工作台 · 企业工作台 · 24:45](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45)、[C-01 无法连接工作区 · 25:53](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-53)、[M-15 正在检查访问范围 · 24:252](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-252)。

### 🚫 明确不做（Non-Goals）
- 不新增公网监听或改变容器网络。
- 不新增登录设置，不取消授权校验。不触发真实企业送审、支付、入账或远程 CI。发布本项不代表已获编码或上线许可。

---

## 二、具体技术方案（Technical Solution）
1. **入口与调用**：从 [`apps/web/vite.config.ts`](../../apps/web/vite.config.ts)、[`apps/web-api/src/entry.ts`](../../apps/web-api/src/entry.ts) 核对现状。沿用项目 TypeScript 契约与现有组件。技术选型有争议时先用同输入的小原型比较实测数据，再给出推荐。
2. **接口与数据**：GET /api/v1/me → JSON 身份或 401。/api/v1/operations/{requestId} 与 /api/v2/workspaces/{workspaceId}/oa/* 必须进入各自处理器。未配置返回明确 404 或 503，写入校验 Origin 和 X-Flowmate-CSRF。
3. **权限与状态**：服务端从可信上下文取主体，逐对象鉴权。写请求校验来源、CSRF 和原操作键，版本冲突先重读。切换主体时取消在途读取并清空旧数据。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与集成验证**：
   - [x] 在仓库根目录使用本机默认 Bun。先补齐上列拟新增测试。运行 `bun --no-env-file run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/same-origin-api.integration.test.ts ./tests/web/web-navigation.integration.test.ts`。目标用例非零，关键断言不跳过，失败保留原始记录。
   - [x] **FM-081-TC-01**　启动真实 Web 与隔离后端，刷新 /b/oa、/c/todos、/mobile/workspace。前端返回 HTML，身份及业务请求返回 JSON。记录状态、内容类型与处理器命中。
2. **实机服务联调举证（隔离服务与相关终端，证据存 `docs/verification/issue-FM-081/same-origin-api/`）**：
   - [x] Inner Loop 依次执行 launch → doctor → drive → evidence → cleanup。协调员运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`。使用 FM-081 专属数据根、随机回环端口和隔离身份，记录版本、实际端口与窗口。
   - [x] **FM-081-TC-02**　在上述环境重走正常路径，再执行第一节第 2 项反例。对照动作前后截图、脱敏日志和原对象状态及副作用次数。关闭本轮资源，复查无遗留服务。
   - [x] **环境标注**：自检、模拟、正式产物、真实服务与实体设备分别记录。交给出口执行 Outer Loop 的 Source Wave → Live Pass → Triage。产品缺陷单独提项，不以本次模拟代替实测。

**完成记录**　[PR #260](https://github.com/ChaoDiDiaoAA/Flowmate/pull/260) · a614074 · 主线 27 项通过，三条深链和撤权已在 Chrome 复验，受控下游未执行企业写入。#223 已关闭，未执行远程 CI。 [证据](../verification/issue-FM-081/same-origin-api/windows-20261228/results.md)
