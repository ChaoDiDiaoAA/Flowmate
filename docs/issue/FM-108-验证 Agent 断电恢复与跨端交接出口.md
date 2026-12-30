# [Wave-15][Serial-Gate][FM-108] 验证 Agent 断电恢复与跨端交接出口

## 依赖与并行编排
- **前置依赖**：[FM-105](./FM-105-验证四端会话连续性与私有目录撤权.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247)、[FM-106](./FM-106-验证两票指派补料与交付金额的一致性.md) [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248)、[FM-107](./FM-107-贯通原票交接送审与平台回写的四端证据.md) [#249](https://github.com/ChaoDiDiaoAA/Flowmate/issues/249)（已核实前置合并和验收证据）
- **可并行兄弟 Issue**：无。等待全部直接前置，协调员串行执行集成验证。
- **后续解锁**：[FM-109](./FM-109-按双主题和断点完成四端视觉对照.md) [#251](https://github.com/ChaoDiDiaoAA/Flowmate/issues/251)、[FM-110](./FM-110-实测首屏交互和长列表资源消耗.md) [#252](https://github.com/ChaoDiDiaoAA/Flowmate/issues/252)。交接本项范围、已核对断言和未完成项。
- **独占修改边界**：集成协调负责人主责。只修改专项验证。测试限 `tests/journeys/agent-recovery.e2e.test.ts`（拟新增）、`tests/finance/attempt-recovery.integration.test.ts`、`tests/finance/result-redelivery.integration.test.ts`。
- **泳道与交接**：串行。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- **入口与出口**：先核对本项批准、独立 PLAN、前置证据和隔离资源。收口 G22。四端版本一致，未知效果只查回，无重复交付。记录 Source Wave、Live Pass、Triage 的 clean / changed / blocked 与后续承接，不改写原版 pstack。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-108 · Flowmate v2.2.8 · M5 / W15 · Serial-Gate · 跨端恢复** · [GitHub #250](https://github.com/ChaoDiDiaoAA/Flowmate/issues/250)

恢复时旧代次、位置切换和未决设备动作可能造成重复执行。前面三项单独通过仍缺一次联合检查。

1. **目标行为（FM-108-AC-01）**：在授权隔离环境分别验证本机与 Windows 本机 Docker。收口三个跨端场景的原对象、回执计数和资源清理。G22 只接受同版本的可复验证据。
2. **失败与恢复（FM-108-AC-02）**：过期设备授权、卷缺失、旧回执及未确认发送都不得触发新调用。未进行真实电源测试时单列为模拟，保留 #89 和 #95 的专机补测。

**设计依据**　[四端方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map) · [节点目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) · [架构基线](../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)。静态站只用于视觉与交互对照，业务能力以源码、实测和已确认需求为准。

**关键画框**　[DT-02 自托管恢复中心 · 31:104](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-104)、[DT-02 原投递已查回 · 31:106](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-106)、[DT-02 执行已停止 · 31:82](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-82)、[B-04 原设备许可已到期 · 24:124](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-124)、[C-04 当前对象已不可访问 · 25:144](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-144)、[M-15 无法连接工作区 · 24:258](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-258)。

### 🚫 明确不做（Non-Goals）
- 不关闭用户主机，不动正式数据卷，不更改部署许可。
- 不新增登录设置，不取消授权校验。不触发真实企业送审、支付、入账或远程 CI。发布本项不代表已获编码或上线许可。

---

## 二、具体技术方案（Technical Solution）
1. **入口与调用**：从 [`tests/finance/attempt-recovery.integration.test.ts`](../../tests/finance/attempt-recovery.integration.test.ts) 核对现状。沿用项目 TypeScript 契约与现有组件。技术选型有争议时先用同输入的小原型比较实测数据，再给出推荐。
2. **接口与数据**：invoiceWorks.continueWork 绑定原 workId、expectedAttemptId 与剩余许可。GET /api/v1/works/{id}/attempts/{attemptId} 核验停止。恢复核对 instanceId、workspaceId、原卷和执行代次。
3. **权限与状态**：服务端从可信上下文取主体，逐对象鉴权。写请求校验来源、CSRF 和原操作键，版本冲突先重读。切换主体时取消在途读取并清空旧数据。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与集成验证**：
   - [ ] 在仓库根目录使用本机默认 Bun。运行 `bun --no-env-file run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/attempt-recovery.integration.test.ts ./tests/finance/result-redelivery.integration.test.ts`。串行运行 `node node_modules/@playwright/test/cli.js test tests/journeys/agent-recovery.e2e.test.ts --workers=1 --reporter=list`。目标用例非零，关键断言不跳过，失败保留原始记录。
   - [x] **FM-108-TC-01**　原事项消耗 6/16 次后断开。重启先 OFF，核原卷、查回结果、显式选择，再继续，剩余 10 次。按 105～107 复核三条交接各自的副作用计数。
2. **实机服务联调举证（隔离服务与相关终端，证据存 `docs/verification/issue-FM-108/agent-recovery/`）**：
   - [ ] Inner Loop 依次执行 launch → doctor → drive → evidence → cleanup。协调员运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`。使用 FM-108 专属数据根、随机回环端口和隔离身份，记录版本、实际端口与窗口。
   - [x] **FM-108-TC-02**　在上述环境重走正常路径，再执行第一节第 2 项反例。对照动作前后截图、脱敏日志和原对象状态及副作用次数。关闭本轮资源，复查无遗留服务。
   - [ ] **环境标注**：自检、模拟、正式产物、真实服务与实体设备分别记录。本项执行 Outer Loop 并交接缺口。产品缺陷单独提项，不以本次模拟代替实测。

**完成记录**　[PR #294](https://github.com/ChaoDiDiaoAA/Flowmate/pull/294) 已合并。主线 fd92ea9 G22 主线复测 7 项通过，预算查回 5 ms，未知结果未重发。#250 已关闭。[实测记录](../verification/issue-FM-108/agent-recovery/windows-20261229/results.md)。远程 CI 未执行。
