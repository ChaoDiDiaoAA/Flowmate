# PLAN — 按原平台核实未决申请与离线审批

> 任务 ID: FM-067 | 任务规格：[FM-067](../../issue/FM-067-按原平台核实未决申请与离线审批.md) [GitHub #102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102)（唯一 Issue） | 实施计划：[FM-067-PLAN.md](./FM-067-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Approved
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W8 / Lane O · 审批领域负责人 · G13 只读核验 · 验证排位 40 · 企业 OA · FM22-04

## 1. 实施目标与边界

- 目标：FM-067-AC-01。关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零。
- 不做：本项不重试创建，不允许直接改为通过。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。网络中断时未收到实例号不等于平台没有创建。
- 已确定方案：已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力。`reconcile(claimId,revision,cursor) → Match` 对应 FM-067.01、FM-067.02。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-067-AC-01 | 已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力 | 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零 | U01 | FM-067-TC-01、FM-067-TC-04 |
| FM-067-AC-02 | 零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定 | 核对拒绝原因、原版本和操作计数。零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定 | U02 | FM-067-TC-02 |
| FM-067-AC-03 | 分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口 | 恢复后回查业务记录和外发计数。分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口 | U02 | FM-067-TC-03、FM-067-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-065](../../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) · [计划](./FM-065-PLAN.md) | 飞书适配 | 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致。 |
| [FM-066](../../issue/FM-066-复核钉钉创建失败并接入实例查重.md) [#101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101) · [计划](./FM-066-PLAN.md) | 钉钉适配 | 用独立测试实例验证详情内 status 与 result。模拟空列表须展示未查到，不能认定为驳回。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-067](../../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) | W8 | 65、66 | 审批领域负责人 | FM-067-AC-01 | 1 |
| U02 | [FM-067](../../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) | W8 | U01 | 审批领域负责人 | FM-067-AC-02、FM-067-AC-03 | 2 |

```mermaid
flowchart TD
 U01["查询实例并逐字段核对"] --> U02["恢复离线水位与异常队列"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：无。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 查询实例并逐字段核对，再做 恢复离线水位与异常队列。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 查询实例并逐字段核对
- Depends on: 核对 FM-065、FM-066 合并与实机证据，核实 G13 只读核验 的本项输入。
- AC: FM-067-AC-01。
- Files: `packages/core/src/oa/reconcile.ts`、`tests/oa/reconcile.integration.test.ts`。先写最小失败用例。
- [ ] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/reconcile.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [ ] Build：已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力。 核对 FM-067.01、FM-067.02。运行 `bun run typecheck`。
- [ ] Observable result：已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力。关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零
- [ ] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/reconcile.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。只读授权与跨页候选，关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零。 记录在 `docs/verification/issue-FM-067/oa/U01/`。
- [ ] Perf：跨页核验耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [ ] Regression：分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口。 检查原记录仍可追溯，额外外发为零。
- [ ] Commit/PR：FM-067 第 1 单元待执行。提交、PR、OCR、合并和关闭均无记录，远程 CI 未执行。

### U02 — 恢复离线水位与异常队列
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-067-AC-02、FM-067-AC-03。
- Files: `apps/web-api/src/oa/reconcile.ts`、`apps/oa-connector/read-worker.ts`、`tests/oa/reconcile.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [ ] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/reconcile.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [ ] Build：分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口。 核对 FM-067.01、FM-067.02。运行 `bun run typecheck`。
- [ ] Observable result：零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定。核对拒绝原因、原版本和操作计数。零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定
- [ ] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/reconcile.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。只读授权与跨页候选，零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定。 记录在 `docs/verification/issue-FM-067/oa/U02/`。
- [ ] Perf：跨页核验耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [ ] Regression：零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定。 检查原记录仍可追溯，额外外发为零。
- [ ] Commit/PR：FM-067 第 2 单元待执行。提交、PR、OCR、合并和关闭均无记录，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-067/oa/`。使用 只读授权与跨页候选。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/reconcile.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-067-TC-01 | FM-067-AC-01 | U01 | 实机与集成 | 已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力 | 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零 | 无额外外发或跨区读取 | `U01/FM-067-TC-01/` | Pending |
| FM-067-TC-02 | FM-067-AC-02 | U02 | 实机与集成 | 零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定 | 核对拒绝原因、原版本和操作计数。零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定 | 无额外外发或跨区读取 | `U02/FM-067-TC-02/` | Pending |
| FM-067-TC-03 | FM-067-AC-03 | U02 | 实机与集成 | 分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口 | 恢复后回查业务记录和外发计数。分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口 | 无额外外发或跨区读取 | `U02/FM-067-TC-03/` | Pending |
| FM-067-TC-04 | FM-067-AC-01 | U01 | Contract | 用失权身份重放 reconcile(claimId,revision,cursor) → Match | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-067-TC-04/` | Pending |
| FM-067-TC-05 | FM-067-AC-03 | U02 | Regression | 分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口。 | 零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定。 | 无额外外发或跨区读取 | `U02/FM-067-TC-05/` | Pending |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-067-AC-01 | 已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力 | 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零 | `U01/FM-067-TC-01/` | Pending |
| FM-067-AC-02 | 零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定 | 核对拒绝原因、原版本和操作计数。零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定 | `U02/FM-067-TC-02/` | Pending |
| FM-067-AC-03 | 分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口 | 恢复后回查业务记录和外发计数。分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口 | `U02/FM-067-TC-03/` | Pending |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：当前未执行。真实平台创建、正式审批和受控试点须单独授权。

## 5. Outer Loop 与交付

- Feature Map 影响：原单对账。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 原单对账 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G13 只读核验，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [ ] 将结果、证据与剩余风险同步到 [FM-067](../../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) 和 [总控](../../architecture/DEVELOP.md)，核对下游 68、70 的解锁条件。
- [ ] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。未来执行须按有效授权办理，不执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 原单对账 | 零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定。 | 停写并保留原回执，回查原版本 | 分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [ ] 前置依赖、环境、隔离资源和基线已核实。当前未解锁。
- 执行授权：未授权编码。只同步文档和 GitHub Issue。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
