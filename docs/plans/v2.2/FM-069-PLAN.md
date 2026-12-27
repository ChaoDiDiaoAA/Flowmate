# PLAN — 按当次许可发送并隔离结果未知的外部请求

> 任务 ID: FM-069 | 任务规格：[FM-069](../../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [GitHub #104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104)（唯一 Issue） | 实施计划：[FM-069-PLAN.md](./FM-069-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #196](https://github.com/ChaoDiDiaoAA/Flowmate/pull/196) · 9d18876
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W8 / Lane Q · 派发与输入负责人 · G14 受理与回写 · 验证排位 42 · 企业 OA · FM22-05

## 1. 实施目标与边界

- 目标：FM-069-AC-01。两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING。
- 不做：本项不接管 Pi 调度，不使用第二平台兜底。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。数据库领取成功无法证明原生平台已创建实例。
- 已确定方案：只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器。`claimSubmission(operationId,epoch) → SendingReceipt` 对应 FM-069.01、FM-069.02。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-069-AC-01 | 只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器 | 两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING | U01 | FM-069-TC-01、FM-069-TC-04 |
| FM-069-AC-02 | 已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发 | 核对拒绝原因、原版本和操作计数。已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发 | U02 | FM-069-TC-02 |
| FM-069-AC-03 | 在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长 | 恢复后回查业务记录和外发计数。在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长 | U02 | FM-069-TC-03、FM-069-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-068](../../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) · [计划](./FM-068-PLAN.md) | 申请确认 | 双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执。 |
| [FM-065](../../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) · [计划](./FM-065-PLAN.md) | 飞书适配 | 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致。 |
| [FM-066](../../issue/FM-066-复核钉钉创建失败并接入实例查重.md) [#101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101) · [计划](./FM-066-PLAN.md) | 钉钉适配 | 用独立测试实例验证详情内 status 与 result。模拟空列表须展示未查到，不能认定为驳回。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-069](../../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104) | W8 | 68、65、66 | 派发与输入负责人 | FM-069-AC-01 | 1 |
| U02 | [FM-069](../../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104) | W8 | U01 | 派发与输入负责人 | FM-069-AC-02、FM-069-AC-03 | 2 |

```mermaid
flowchart TD
 U01["校验唯一领取和发送资格"] --> U02["区分有效回执与结果未知"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：无。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 校验唯一领取和发送资格，再做 区分有效回执与结果未知。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 校验唯一领取和发送资格
- Depends on: 核对 FM-068、FM-065、FM-066 合并与实机证据，核实 G14 受理与回写 的本项输入。
- AC: FM-069-AC-01。
- Files: `apps/oa-connector/send-worker.ts`、`tests/oa/outbox.integration.test.ts`。先写最小失败用例。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/outbox.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器。 核对 FM-069.01、FM-069.02。运行 `bun run typecheck`。
- [x] Observable result：只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器。两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/outbox.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。两个隔离进程和受控出站端，两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING。 记录在 `docs/verification/issue-FM-069/oa/U01/`。
- [ ] Perf：领取一条意图耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-069 第 1 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 区分有效回执与结果未知
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-069-AC-02、FM-069-AC-03。
- Files: `packages/core/src/oa/outbox.ts`、`apps/web-api/src/oa/operations.ts`、`tests/oa/outbox.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/outbox.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长。 核对 FM-069.01、FM-069.02。运行 `bun run typecheck`。
- [x] Observable result：已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发。核对拒绝原因、原版本和操作计数。已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/outbox.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。两个隔离进程和受控出站端，已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发。 记录在 `docs/verification/issue-FM-069/oa/U02/`。
- [ ] Perf：领取一条意图耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-069 第 2 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-069/oa/`。使用 两个隔离进程和受控出站端。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/outbox.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-069-TC-01 | FM-069-AC-01 | U01 | 实机与集成 | 只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器 | 两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING | 无额外外发或跨区读取 | `U01/FM-069-TC-01/` | 隔离验证，见记录 |
| FM-069-TC-02 | FM-069-AC-02 | U02 | 实机与集成 | 已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发 | 核对拒绝原因、原版本和操作计数。已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发 | 无额外外发或跨区读取 | `U02/FM-069-TC-02/` | 隔离验证，见记录 |
| FM-069-TC-03 | FM-069-AC-03 | U02 | 实机与集成 | 在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长 | 恢复后回查业务记录和外发计数。在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长 | 无额外外发或跨区读取 | `U02/FM-069-TC-03/` | 隔离验证，见记录 |
| FM-069-TC-04 | FM-069-AC-01 | U01 | Contract | 用失权身份重放 claimSubmission(operationId,epoch) → SendingReceipt | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-069-TC-04/` | 隔离验证，见记录 |
| FM-069-TC-05 | FM-069-AC-03 | U02 | Regression | 在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长。 | 已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发。 | 无额外外发或跨区读取 | `U02/FM-069-TC-05/` | 隔离验证，见记录 |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-069-AC-01 | 只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器 | 两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING | `U01/FM-069-TC-01/` | 隔离验证，见记录 |
| FM-069-AC-02 | 已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发 | 核对拒绝原因、原版本和操作计数。已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发 | `U02/FM-069-TC-02/` | 隔离验证，见记录 |
| FM-069-AC-03 | 在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长 | 恢复后回查业务记录和外发计数。在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长 | `U02/FM-069-TC-03/` | 隔离验证，见记录 |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：隔离检查已执行，见实测记录。真实平台创建、正式审批和受控试点须单独授权。

## 5. Outer Loop 与交付

- Feature Map 影响：单次发送。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 单次发送 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G14 受理与回写，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [x] 将结果、证据与剩余风险同步到 [FM-069](../../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104) 和 [总控](../../architecture/DEVELOP.md)，核对下游 70 的解锁条件。
- [x] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 单次发送 | 已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发。 | 停写并保留原回执，回查原版本 | 在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核实前置依赖与隔离环境，新增入口原先无测试。
- 执行授权：已按全量研发 Goal 授权实施与交付。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
