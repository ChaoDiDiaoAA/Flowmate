# PLAN — 迁移审批账本并隔离执行与读写许可

> 任务 ID: FM-063 | 任务规格：[FM-063](../../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [GitHub #98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98)（唯一 Issue） | 实施计划：[FM-063-PLAN.md](./FM-063-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #168](https://github.com/ChaoDiDiaoAA/Flowmate/pull/168) · 2942dd8
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M2 / W5 / Lane S · 存储与目录负责人 · G12 来源与存储 · 验证排位 28 · 企业 OA · FM22-02

## 1. 实施目标与边界

- 目标：FM-063-AC-01。空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF。
- 不做：本项不复用业务账号作管理员，不改原生卷结构。
- 当前实现证据：[apps/service/owner.ts](../../../apps/service/owner.ts#L37) 的 `createServiceOwner`。原业务专库和执行代次无法表达 OA 申请版本、待核验外发及只读许可。
- 已确定方案：在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络。`openApprovalStore(tenant,connection,epoch) → Grants` 对应 62 的来源契约，64 的许可投影。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-063-AC-01 | 在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络 | 空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF | U01 | FM-063-TC-01、FM-063-TC-04 |
| FM-063-AC-02 | PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管 | 核对拒绝原因、原版本和操作计数。PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管 | U02 | FM-063-TC-02 |
| FM-063-AC-03 | 写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录 | 恢复后回查业务记录和外发计数。写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录 | U02 | FM-063-TC-03、FM-063-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-062](../../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) · [计划](./FM-062-PLAN.md) | 来源资格 | 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算。 |
| [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · [计划](./FM-054-PLAN.md) | 执行许可 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-063](../../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98) | W5 | 62、54 | 存储与目录负责人 | FM-063-AC-01 | 1 |
| U02 | [FM-063](../../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98) | W5 | U01 | 存储与目录负责人 | FM-063-AC-02、FM-063-AC-03 | 2 |

```mermaid
flowchart TD
 U01["验证增量表和唯一约束"] --> U02["验证启动许可与回退"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：30。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 验证增量表和唯一约束，再做 验证启动许可与回退。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 验证增量表和唯一约束
- Depends on: 核对 FM-062、FM-054 合并与实机证据，核实 G12 来源与存储 的本项输入。
- AC: FM-063-AC-01。
- Files: `packages/data/src/oa/migrations/`、`tests/oa/storage.integration.test.ts`。先写最小失败用例。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/storage.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络。 核对 62 的来源契约，64 的许可投影。运行 `bun run typecheck`。
- [x] Observable result：在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络。空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/storage.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。Windows 隔离 PG 副本和测试卷，空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF。 记录在 `docs/verification/issue-FM-063/oa/U01/`。
- [ ] Perf：隔离库启动耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-063 第 1 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 验证启动许可与回退
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-063-AC-02、FM-063-AC-03。
- Files: `apps/oa-connector/boot.ts`、`packages/core/src/oa/grants.ts`、`tests/oa/storage.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/storage.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录。 核对 62 的来源契约，64 的许可投影。运行 `bun run typecheck`。
- [x] Observable result：PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管。核对拒绝原因、原版本和操作计数。PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/storage.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。Windows 隔离 PG 副本和测试卷，PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管。 记录在 `docs/verification/issue-FM-063/oa/U02/`。
- [ ] Perf：隔离库启动耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-063 第 2 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-063/oa/`。使用 Windows 隔离 PG 副本和测试卷。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/storage.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-063-TC-01 | FM-063-AC-01 | U01 | 实机与集成 | 在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络 | 空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF | 无额外外发或跨区读取 | `U01/FM-063-TC-01/` | 隔离验证，见记录 |
| FM-063-TC-02 | FM-063-AC-02 | U02 | 实机与集成 | PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管 | 核对拒绝原因、原版本和操作计数。PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管 | 无额外外发或跨区读取 | `U02/FM-063-TC-02/` | 隔离验证，见记录 |
| FM-063-TC-03 | FM-063-AC-03 | U02 | 实机与集成 | 写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录 | 恢复后回查业务记录和外发计数。写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录 | 无额外外发或跨区读取 | `U02/FM-063-TC-03/` | 隔离验证，见记录 |
| FM-063-TC-04 | FM-063-AC-01 | U01 | Contract | 用失权身份重放 openApprovalStore(tenant,connection,epoch) → Grants | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-063-TC-04/` | 隔离验证，见记录 |
| FM-063-TC-05 | FM-063-AC-03 | U02 | Regression | 写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录。 | 申请、版本和意图一起回滚，回退后原有未决记录仍可读。 | 无额外外发或跨区读取 | `U02/FM-063-TC-05/` | 隔离验证，见记录 |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-063-AC-01 | 在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络 | 空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF | `U01/FM-063-TC-01/` | 隔离验证，见记录 |
| FM-063-AC-02 | PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管 | 核对拒绝原因、原版本和操作计数。PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管 | `U02/FM-063-TC-02/` | 隔离验证，见记录 |
| FM-063-AC-03 | 写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录 | 恢复后回查业务记录和外发计数。写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录 | `U02/FM-063-TC-03/` | 隔离验证，见记录 |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：当前未执行。真实平台创建、正式审批和受控试点须单独授权。

## 5. Outer Loop 与交付

- Feature Map 影响：事务与许可。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 事务与许可 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G12 来源与存储，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [x] 将结果、证据与剩余风险同步到 [FM-063](../../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98) 和 [总控](../../architecture/DEVELOP.md)，核对下游 64 的解锁条件。
- [x] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。未来执行须按有效授权办理，不执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 事务与许可 | PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管。 | 停写并保留原回执，回查原版本 | 写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录。 |

- 迁移：先用测试副本对照原单、版本及可见范围。增量迁移先备份后双跑校验。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核实前置依赖与隔离环境，新增入口原先无测试。
- 执行授权：已按全量研发 Goal 授权实施与交付。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
