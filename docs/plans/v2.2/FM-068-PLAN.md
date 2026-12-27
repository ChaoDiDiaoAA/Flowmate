# PLAN — 按费用占用规则创建草稿并确认唯一发送意图

> 任务 ID: FM-068 | 任务规格：[FM-068](../../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [GitHub #103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103)（唯一 Issue） | 实施计划：[FM-068-PLAN.md](./FM-068-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #195](https://github.com/ChaoDiDiaoAA/Flowmate/pull/195) · a150e1c
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W8 / Lane O · 审批领域负责人 · G14 受理与回写 · 验证排位 41 · 企业 OA · FM22-05

## 1. 实施目标与边界

- 目标：FM-068-AC-01。双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执。
- 不做：本项不代替本人确认，不直接调用平台。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。两个入口同时选择不同平台可能让同一费用形成两次外发。
- 已确定方案：生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox。`confirmDraft(claimId,revision,confirmation,key) → operationId` 对应 FM-068.01、FM-068.02、FM-068.03。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-068-AC-01 | 生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox | 双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执 | U01 | FM-068-TC-01、FM-068-TC-04 |
| FM-068-AC-02 | 换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED | 核对拒绝原因、原版本和操作计数。换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED | U02 | FM-068-TC-02 |
| FM-068-AC-03 | 提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交 | 恢复后回查业务记录和外发计数。提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交 | U02 | FM-068-TC-03、FM-068-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-062](../../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) · [计划](./FM-062-PLAN.md) | 来源资格 | 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算。 |
| [FM-067](../../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) · [计划](./FM-067-PLAN.md) | 原单对账 | 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零。 |
| [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) · [计划](./FM-029-PLAN.md) | 会话目录 | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-068](../../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) | W8 | 62、67、29 | 审批领域负责人 | FM-068-AC-01 | 1 |
| U02 | [FM-068](../../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) | W8 | U01 | 审批领域负责人 | FM-068-AC-02、FM-068-AC-03 | 2 |

```mermaid
flowchart TD
 U01["核对费用和版本快照"] --> U02["原子受理并查回原回执"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：无。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 核对费用和版本快照，再做 原子受理并查回原回执。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 核对费用和版本快照
- Depends on: 核对 FM-062、FM-067、FM-029 合并与实机证据，核实 G14 受理与回写 的本项输入。
- AC: FM-068-AC-01。
- Files: `apps/web-api/src/oa/drafts.ts`、`tests/oa/claims.integration.test.ts`。先写最小失败用例。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/claims.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox。 核对 FM-068.01、FM-068.02、FM-068.03。运行 `bun run typecheck`。
- [x] Observable result：生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox。双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/claims.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。同费用双账号双标签页，双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执。 记录在 `docs/verification/issue-FM-068/oa/U01/`。
- [ ] Perf：本地确认事务耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-068 第 1 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 原子受理并查回原回执
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-068-AC-02、FM-068-AC-03。
- Files: `packages/core/src/oa/claims.ts`、`packages/contracts/src/oa-claim.ts`、`tests/oa/claims.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/claims.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交。 核对 FM-068.01、FM-068.02、FM-068.03。运行 `bun run typecheck`。
- [x] Observable result：换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED。核对拒绝原因、原版本和操作计数。换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/claims.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。同费用双账号双标签页，换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED。 记录在 `docs/verification/issue-FM-068/oa/U02/`。
- [ ] Perf：本地确认事务耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-068 第 2 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-068/oa/`。使用 同费用双账号双标签页。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/claims.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-068-TC-01 | FM-068-AC-01 | U01 | 实机与集成 | 生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox | 双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执 | 无额外外发或跨区读取 | `U01/FM-068-TC-01/` | 隔离验证，见记录 |
| FM-068-TC-02 | FM-068-AC-02 | U02 | 实机与集成 | 换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED | 核对拒绝原因、原版本和操作计数。换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED | 无额外外发或跨区读取 | `U02/FM-068-TC-02/` | 隔离验证，见记录 |
| FM-068-TC-03 | FM-068-AC-03 | U02 | 实机与集成 | 提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交 | 恢复后回查业务记录和外发计数。提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交 | 无额外外发或跨区读取 | `U02/FM-068-TC-03/` | 隔离验证，见记录 |
| FM-068-TC-04 | FM-068-AC-01 | U01 | Contract | 用失权身份重放 confirmDraft(claimId,revision,confirmation,key) → operationId | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-068-TC-04/` | 隔离验证，见记录 |
| FM-068-TC-05 | FM-068-AC-03 | U02 | Regression | 提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交。 | 换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED。 | 无额外外发或跨区读取 | `U02/FM-068-TC-05/` | 隔离验证，见记录 |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-068-AC-01 | 生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox | 双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执 | `U01/FM-068-TC-01/` | 隔离验证，见记录 |
| FM-068-AC-02 | 换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED | 核对拒绝原因、原版本和操作计数。换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED | `U02/FM-068-TC-02/` | 隔离验证，见记录 |
| FM-068-AC-03 | 提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交 | 恢复后回查业务记录和外发计数。提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交 | `U02/FM-068-TC-03/` | 隔离验证，见记录 |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：隔离检查已执行，见实测记录。真实平台创建、正式审批和受控试点须单独授权。

**v2.2.8 交接复验。** 全新隔离工作区中，用内置合成票核对 FP-1001、W48、113 元、FM-236、FS-836 与 S10236。预置编号只用于演示。生产按显式绑定查原票和原事项，禁止用会话号推算申请号。 W44 同额票不能改绑到 W48。

## 5. Outer Loop 与交付

- Feature Map 影响：申请确认。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 申请确认 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G14 受理与回写，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [x] 将结果、证据与剩余风险同步到 [FM-068](../../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) 和 [总控](../../architecture/DEVELOP.md)，核对下游 69 的解锁条件。
- [x] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 申请确认 | 换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED。 | 停写并保留原回执，回查原版本 | 提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核实前置依赖与隔离环境，新增入口原先无测试。
- 执行授权：已按全量研发 Goal 授权实施与交付。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
