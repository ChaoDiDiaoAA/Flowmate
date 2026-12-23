# PLAN — 持久化平台事件并按实例详情确认状态

> 任务 ID: FM-070 | 任务规格：[FM-070](../../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [GitHub #105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105)（唯一 Issue） | 实施计划：[FM-070-PLAN.md](./FM-070-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Approved
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W8 / Lane O · 审批领域负责人 · G14 受理与回写 · 验证排位 43 · 企业 OA · FM22-06

## 1. 实施目标与边界

- 目标：FM-070-AC-01。同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中。
- 不做：本项不开放公网入站端口，不以事件正文直接定案。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。事件可能重复、迟到或只表示某个任务结束。
- 已确定方案：飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开。`acceptEvent(connection,eventId,instanceId) → VerifyIntent` 对应 FS06、DT06 与 FM-067.01。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-070-AC-01 | 飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开 | 同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中 | U01 | FM-070-TC-01、FM-070-TC-04 |
| FM-070-AC-02 | 跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功 | 核对拒绝原因、原版本和操作计数。跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功 | U02 | FM-070-TC-02 |
| FM-070-AC-03 | 断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入 | 恢复后回查业务记录和外发计数。断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入 | U02 | FM-070-TC-03、FM-070-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-067](../../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) · [计划](./FM-067-PLAN.md) | 原单对账 | 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零。 |
| [FM-069](../../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104) · [计划](./FM-069-PLAN.md) | 单次发送 | 两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-070](../../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105) | W8 | 67、69 | 审批领域负责人 | FM-070-AC-01 | 1 |
| U02 | [FM-070](../../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105) | W8 | U01 | 审批领域负责人 | FM-070-AC-02、FM-070-AC-03 | 2 |

```mermaid
flowchart TD
 U01["收件去重并校验事件身份"] --> U02["复核平台详情与离线缺口"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：无。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 收件去重并校验事件身份，再做 复核平台详情与离线缺口。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 收件去重并校验事件身份
- Depends on: 核对 FM-067、FM-069 合并与实机证据，核实 G14 受理与回写 的本项输入。
- AC: FM-070-AC-01。
- Files: `apps/oa-connector/events/`、`tests/oa/events.integration.test.ts`。先写最小失败用例。
- [ ] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/events.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [ ] Build：飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开。 核对 FS06、DT06 与 FM-067.01。运行 `bun run typecheck`。
- [ ] Observable result：飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开。同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中
- [ ] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/events.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。长连接回放和独立 inbox，同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中。 记录在 `docs/verification/issue-FM-070/oa/U01/`。
- [ ] Perf：接收一条通知耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [ ] Regression：断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入。 检查原记录仍可追溯，额外外发为零。
- [ ] Commit/PR：FM-070 第 1 单元待执行。提交、PR、OCR、合并和关闭均无记录，远程 CI 未执行。

### U02 — 复核平台详情与离线缺口
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-070-AC-02、FM-070-AC-03。
- Files: `packages/core/src/oa/inbox.ts`、`tests/oa/events.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [ ] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/events.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [ ] Build：断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入。 核对 FS06、DT06 与 FM-067.01。运行 `bun run typecheck`。
- [ ] Observable result：跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功。核对拒绝原因、原版本和操作计数。跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功
- [ ] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/events.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。长连接回放和独立 inbox，跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功。 记录在 `docs/verification/issue-FM-070/oa/U02/`。
- [ ] Perf：接收一条通知耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [ ] Regression：跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功。 检查原记录仍可追溯，额外外发为零。
- [ ] Commit/PR：FM-070 第 2 单元待执行。提交、PR、OCR、合并和关闭均无记录，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-070/oa/`。使用 长连接回放和独立 inbox。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/events.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-070-TC-01 | FM-070-AC-01 | U01 | 实机与集成 | 飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开 | 同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中 | 无额外外发或跨区读取 | `U01/FM-070-TC-01/` | Pending |
| FM-070-TC-02 | FM-070-AC-02 | U02 | 实机与集成 | 跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功 | 核对拒绝原因、原版本和操作计数。跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功 | 无额外外发或跨区读取 | `U02/FM-070-TC-02/` | Pending |
| FM-070-TC-03 | FM-070-AC-03 | U02 | 实机与集成 | 断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入 | 恢复后回查业务记录和外发计数。断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入 | 无额外外发或跨区读取 | `U02/FM-070-TC-03/` | Pending |
| FM-070-TC-04 | FM-070-AC-01 | U01 | Contract | 用失权身份重放 acceptEvent(connection,eventId,instanceId) → VerifyIntent | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-070-TC-04/` | Pending |
| FM-070-TC-05 | FM-070-AC-03 | U02 | Regression | 断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入。 | 跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功。 | 无额外外发或跨区读取 | `U02/FM-070-TC-05/` | Pending |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-070-AC-01 | 飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开 | 同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中 | `U01/FM-070-TC-01/` | Pending |
| FM-070-AC-02 | 跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功 | 核对拒绝原因、原版本和操作计数。跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功 | `U02/FM-070-TC-02/` | Pending |
| FM-070-AC-03 | 断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入 | 恢复后回查业务记录和外发计数。断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入 | `U02/FM-070-TC-03/` | Pending |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：当前未执行。真实平台创建、正式审批和受控试点须单独授权。

## 5. Outer Loop 与交付

- Feature Map 影响：事件核验。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 事件核验 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G14 受理与回写，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [ ] 将结果、证据与剩余风险同步到 [FM-070](../../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105) 和 [总控](../../architecture/DEVELOP.md)，核对下游 71 的解锁条件。
- [ ] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。未来执行须按有效授权办理，不执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 事件核验 | 跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功。 | 停写并保留原回执，回查原版本 | 断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [ ] 前置依赖、环境、隔离资源和基线已核实。当前未解锁。
- 执行授权：未授权编码。只同步文档和 GitHub Issue。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
