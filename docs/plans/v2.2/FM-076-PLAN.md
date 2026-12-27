# PLAN — 核对在途申请并演练停写撤权与恢复

> 任务 ID: FM-076 | 任务规格：[FM-076](../../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [GitHub #111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)（唯一 Issue） | 实施计划：[FM-076-PLAN.md](./FM-076-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #207](https://github.com/ChaoDiDiaoAA/Flowmate/pull/207) · b7b2922
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W8 / Lane Z · 部署与迁移负责人 · G8 总验、G16 试点与停写 · 验证排位 48 · 企业 OA · FM22-08

## 1. 实施目标与边界

- 目标：FM-076-AC-01。断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯。
- 不做：本项不自动撤单，不删除申请或恢复外发许可。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。停掉进程无法撤销已发送的请求或平台在途实例。
- 已确定方案：按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警。`verifyStop(tenant,connection,cutoff) → OutstandingClaims` 对应 FM-064.03、FM-067.01、FM-069.01。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-076-AC-01 | 按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警 | 断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯 | U01 | FM-076-TC-01、FM-076-TC-04 |
| FM-076-AC-02 | 未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作 | 核对拒绝原因、原版本和操作计数。未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作 | U02 | FM-076-TC-02 |
| FM-076-AC-03 | 回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权 | 恢复后回查业务记录和外发计数。回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权 | U02 | FM-076-TC-03、FM-076-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-075](../../issue/FM-075-按平台核实低额试点许可与原生办理证据.md) [#110](https://github.com/ChaoDiDiaoAA/Flowmate/issues/110) · [计划](./FM-075-PLAN.md) | 授权试点 | 记录本人确认、Worker 实际创建、原生人员办理、事件或查询、PG 回写和四端回执。两个平台分别判定。 |
| [FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) · [计划](./FM-059-PLAN.md) | 存量迁移 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-076](../../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111) | W8 | 75、59 | 部署与迁移负责人 | FM-076-AC-01 | 1 |
| U02 | [FM-076](../../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111) | W8 | U01 | 部署与迁移负责人 | FM-076-AC-02、FM-076-AC-03 | 2 |

```mermaid
flowchart TD
 U01["检查撤权与告警副作用"] --> U02["演练只读恢复和程序回退"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：无。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 检查撤权与告警副作用，再做 演练只读恢复和程序回退。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 检查撤权与告警副作用
- Depends on: 核对 FM-075、FM-059 合并与实机证据，核实 G8 总验、G16 试点与停写 的本项输入。
- AC: FM-076-AC-01。
- Files: `tests/journeys/oa-shutdown/`、`tests/oa/recovery.integration.test.ts`。先写最小失败用例。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/recovery.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警。 核对 FM-064.03、FM-067.01、FM-069.01。运行 `bun run typecheck`。
- [ ] Observable result：按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警。断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/recovery.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。测试卷、未决申请和断网窗口，断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯。 记录在 `docs/verification/issue-FM-076/oa/U01/`。
- [ ] Perf：在途清单回读耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-076 第 1 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 演练只读恢复和程序回退
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-076-AC-02、FM-076-AC-03。
- Files: `docs/operations/oa-recovery.md`、`tests/oa/recovery.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/recovery.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权。 核对 FM-064.03、FM-067.01、FM-069.01。运行 `bun run typecheck`。
- [ ] Observable result：未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作。核对拒绝原因、原版本和操作计数。未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/recovery.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。测试卷、未决申请和断网窗口，未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作。 记录在 `docs/verification/issue-FM-076/oa/U02/`。
- [ ] Perf：在途清单回读耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-076 第 2 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-076/oa/`。使用 测试卷、未决申请和断网窗口。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/recovery.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-076-TC-01 | FM-076-AC-01 | U01 | 实机与集成 | 按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警 | 断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯 | 无额外外发或跨区读取 | `U01/FM-076-TC-01/` | 见分项实测，企业待验 |
| FM-076-TC-02 | FM-076-AC-02 | U02 | 实机与集成 | 未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作 | 核对拒绝原因、原版本和操作计数。未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作 | 无额外外发或跨区读取 | `U02/FM-076-TC-02/` | 见分项实测，企业待验 |
| FM-076-TC-03 | FM-076-AC-03 | U02 | 实机与集成 | 回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权 | 恢复后回查业务记录和外发计数。回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权 | 无额外外发或跨区读取 | `U02/FM-076-TC-03/` | 见分项实测，企业待验 |
| FM-076-TC-04 | FM-076-AC-01 | U01 | Contract | 用失权身份重放 verifyStop(tenant,connection,cutoff) → OutstandingClaims | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-076-TC-04/` | 见分项实测，企业待验 |
| FM-076-TC-05 | FM-076-AC-03 | U02 | Regression | 回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权。 | 未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作。 | 无额外外发或跨区读取 | `U02/FM-076-TC-05/` | 见分项实测，企业待验 |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-076-AC-01 | 按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警 | 断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯 | `U01/FM-076-TC-01/` | 见分项实测，企业待验 |
| FM-076-AC-02 | 未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作 | 核对拒绝原因、原版本和操作计数。未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作 | `U02/FM-076-TC-02/` | 见分项实测，企业待验 |
| FM-076-AC-03 | 回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权 | 恢复后回查业务记录和外发计数。回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权 | `U02/FM-076-TC-03/` | 见分项实测，企业待验 |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：隔离检查已执行，见实测记录。真实平台创建、正式审批和受控试点须单独授权。

## 5. Outer Loop 与交付

- Feature Map 影响：停写恢复。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 停写恢复 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G8 总验、G16 试点与停写，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [x] 将结果、证据与剩余风险同步到 [FM-076](../../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111) 和 [总控](../../architecture/DEVELOP.md)，核对下游 49 的解锁条件。
- [x] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 停写恢复 | 未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作。 | 停写并保留原回执，回查原版本 | 回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核实前置依赖与隔离环境，新增入口原先无测试。
- 执行授权：已按全量研发 Goal 授权实施与交付。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
