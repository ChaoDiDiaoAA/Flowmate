# PLAN — 按企业成员校验平台连接和模板可用范围

> 任务 ID: FM-064 | 任务规格：[FM-064](../../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [GitHub #99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99)（唯一 Issue） | 实施计划：[FM-064-PLAN.md](./FM-064-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Approved
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W7 / Lane A · 接入与契约协调者 · G13 只读核验 · 验证排位 37 · 企业 OA · FM22-03

## 1. 实施目标与边界

- 目标：FM-064-AC-01。两个组织使用相同显示名，仅返回当前组织可见的模板与许可。
- 不做：本项不新增通讯录写权限，不用手机号猜测身份。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。应用已配置仍不能证明当前成员有发起、读取或模板使用权限。
- 已确定方案：从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可。`checkConnection(connectionId,actor,revision) → Capability` 对应 FM-064.01、FM-064.02、FM-064.03、FM-064.04。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-064-AC-01 | 从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可 | 两个组织使用相同显示名，仅返回当前组织可见的模板与许可 | U01 | FM-064-TC-01、FM-064-TC-04 |
| FM-064-AC-02 | 员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员 | 核对拒绝原因、原版本和操作计数。员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员 | U02 | FM-064-TC-02 |
| FM-064-AC-03 | 模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因 | 恢复后回查业务记录和外发计数。模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因 | U02 | FM-064-TC-03、FM-064-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-063](../../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98) · [计划](./FM-063-PLAN.md) | 事务与许可 | 空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF。 |
| [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) · [计划](./FM-008-PLAN.md) | 登录成员 | 伪造身份、过期和跨组织请求无法读取受限资料。 |
| [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · [计划](./FM-010-PLAN.md) | 对象授权 | 相同票号在不同主体下只返回获准字段。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-064](../../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99) | W7 | 63、08、10 | 接入与契约协调者 | FM-064-AC-01 | 1 |
| U02 | [FM-064](../../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99) | W7 | U01 | 接入与契约协调者 | FM-064-AC-02、FM-064-AC-03 | 2 |

```mermaid
flowchart TD
 U01["核对身份与最小权限"] --> U02["验证停写和失权传播"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：45。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 核对身份与最小权限，再做 验证停写和失权传播。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 核对身份与最小权限
- Depends on: 核对 FM-063、FM-008、FM-010 合并与实机证据，核实 G13 只读核验 的本项输入。
- AC: FM-064-AC-01。
- Files: `apps/web-api/src/oa/connections.ts`、`tests/oa/identity.integration.test.ts`。先写最小失败用例。
- [ ] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/identity.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [ ] Build：从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可。 核对 FM-064.01、FM-064.02、FM-064.03、FM-064.04。运行 `bun run typecheck`。
- [ ] Observable result：从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可。两个组织使用相同显示名，仅返回当前组织可见的模板与许可
- [ ] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/identity.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。两个测试组织与两种角色，两个组织使用相同显示名，仅返回当前组织可见的模板与许可。 记录在 `docs/verification/issue-FM-064/oa/U01/`。
- [ ] Perf：读取模板权限耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [ ] Regression：模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因。 检查原记录仍可追溯，额外外发为零。
- [ ] Commit/PR：FM-064 第 1 单元待执行。提交、PR、OCR、合并和关闭均无记录，远程 CI 未执行。

### U02 — 验证停写和失权传播
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-064-AC-02、FM-064-AC-03。
- Files: `packages/core/src/oa/identity.ts`、`packages/contracts/src/oa-connection.ts`、`tests/oa/identity.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [ ] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/identity.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [ ] Build：模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因。 核对 FM-064.01、FM-064.02、FM-064.03、FM-064.04。运行 `bun run typecheck`。
- [ ] Observable result：员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员。核对拒绝原因、原版本和操作计数。员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员
- [ ] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/identity.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。两个测试组织与两种角色，员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员。 记录在 `docs/verification/issue-FM-064/oa/U02/`。
- [ ] Perf：读取模板权限耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [ ] Regression：员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员。 检查原记录仍可追溯，额外外发为零。
- [ ] Commit/PR：FM-064 第 2 单元待执行。提交、PR、OCR、合并和关闭均无记录，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-064/oa/`。使用 两个测试组织与两种角色。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/identity.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-064-TC-01 | FM-064-AC-01 | U01 | 实机与集成 | 从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可 | 两个组织使用相同显示名，仅返回当前组织可见的模板与许可 | 无额外外发或跨区读取 | `U01/FM-064-TC-01/` | Pending |
| FM-064-TC-02 | FM-064-AC-02 | U02 | 实机与集成 | 员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员 | 核对拒绝原因、原版本和操作计数。员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员 | 无额外外发或跨区读取 | `U02/FM-064-TC-02/` | Pending |
| FM-064-TC-03 | FM-064-AC-03 | U02 | 实机与集成 | 模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因 | 恢复后回查业务记录和外发计数。模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因 | 无额外外发或跨区读取 | `U02/FM-064-TC-03/` | Pending |
| FM-064-TC-04 | FM-064-AC-01 | U01 | Contract | 用失权身份重放 checkConnection(connectionId,actor,revision) → Capability | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-064-TC-04/` | Pending |
| FM-064-TC-05 | FM-064-AC-03 | U02 | Regression | 模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因。 | 员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员。 | 无额外外发或跨区读取 | `U02/FM-064-TC-05/` | Pending |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-064-AC-01 | 从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可 | 两个组织使用相同显示名，仅返回当前组织可见的模板与许可 | `U01/FM-064-TC-01/` | Pending |
| FM-064-AC-02 | 员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员 | 核对拒绝原因、原版本和操作计数。员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员 | `U02/FM-064-TC-02/` | Pending |
| FM-064-AC-03 | 模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因 | 恢复后回查业务记录和外发计数。模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因 | `U02/FM-064-TC-03/` | Pending |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：当前未执行。真实平台创建、正式审批和受控试点须单独授权。

## 5. Outer Loop 与交付

- Feature Map 影响：连接与身份。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 连接与身份 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G13 只读核验，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [ ] 将结果、证据与剩余风险同步到 [FM-064](../../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99) 和 [总控](../../architecture/DEVELOP.md)，核对下游 65、66、75 的解锁条件。
- [ ] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。未来执行须按有效授权办理，不执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 连接与身份 | 员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员。 | 停写并保留原回执，回查原版本 | 模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [ ] 前置依赖、环境、隔离资源和基线已核实。当前未解锁。
- 执行授权：未授权编码。只同步文档和 GitHub Issue。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
