# PLAN — 将原生审批决定写回原票事项与同一会话

> 任务 ID: FM-071 | 任务规格：[FM-071](../../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) [GitHub #106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106)（唯一 Issue） | 实施计划：[FM-071-PLAN.md](./FM-071-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #198](https://github.com/ChaoDiDiaoAA/Flowmate/pull/198) · 08e8eec
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W8 / Lane H · 历史与事项记忆负责人 · G14 受理与回写 · 验证排位 44 · 企业 OA · FM22-06

## 1. 实施目标与边界

- 目标：FM-071-AC-01。驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定。
- 不做：本项不实现支付，不允许通过普通对话审批。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。审批详情、会话和原票分开更新会暴露不同结论。
- 已确定方案：核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览。`projectDecision(claimId,revision,instanceId,expectedSeq) → stateSeq` 对应 FM-071.01、FM-071.02、FM-071.03、FM-071.04、FM-071.05、FM-071.06。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-071-AC-01 | 核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览 | 驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定 | U01 | FM-071-TC-01、FM-071-TC-04 |
| FM-071-AC-02 | 旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警 | 核对拒绝原因、原版本和操作计数。旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警 | U02 | FM-071-TC-02 |
| FM-071-AC-03 | 断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆 | 恢复后回查业务记录和外发计数。断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆 | U02 | FM-071-TC-03、FM-071-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-070](../../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105) · [计划](./FM-070-PLAN.md) | 事件核验 | 同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中。 |
| [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) · [计划](./FM-030-PLAN.md) | 跨页保持 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 |
| [FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) · [计划](./FM-026-PLAN.md) | 逐票处置 | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 |
| [FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) · [计划](./FM-018-PLAN.md) | 台账汇总 | 339 元票面不因接受变化，交付额随有效资格变化。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-071](../../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106) | W8 | 70、30、26、18 | 历史与事项记忆负责人 | FM-071-AC-01 | 1 |
| U02 | [FM-071](../../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106) | W8 | U01 | 历史与事项记忆负责人 | FM-071-AC-02、FM-071-AC-03 | 2 |

```mermaid
flowchart TD
 U01["原子回写并发布序号"] --> U02["追溯旧版与补件修订"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：无。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 原子回写并发布序号，再做 追溯旧版与补件修订。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 原子回写并发布序号
- Depends on: 核对 FM-070、FM-030、FM-026、FM-018 合并与实机证据，核实 G14 受理与回写 的本项输入。
- AC: FM-071-AC-01。
- Files: `packages/core/src/oa/projection.ts`、`tests/oa/projection.integration.test.ts`。先写最小失败用例。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/projection.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览。 核对 FM-071.01、FM-071.02、FM-071.03、FM-071.04、FM-071.05、FM-071.06。运行 `bun run typecheck`。
- [x] Observable result：核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览。驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/projection.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。两版申请、两个会话和受限意见，驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定。 记录在 `docs/verification/issue-FM-071/oa/U01/`。
- [ ] Perf：读取会话投影耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-071 第 1 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 追溯旧版与补件修订
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-071-AC-02、FM-071-AC-03。
- Files: `apps/web-api/src/oa/history.ts`、`packages/contracts/src/oa-state.ts`、`tests/oa/projection.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/projection.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆。 核对 FM-071.01、FM-071.02、FM-071.03、FM-071.04、FM-071.05、FM-071.06。运行 `bun run typecheck`。
- [x] Observable result：旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警。核对拒绝原因、原版本和操作计数。旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/projection.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。两版申请、两个会话和受限意见，旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警。 记录在 `docs/verification/issue-FM-071/oa/U02/`。
- [ ] Perf：读取会话投影耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-071 第 2 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-071/oa/`。使用 两版申请、两个会话和受限意见。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/projection.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-071-TC-01 | FM-071-AC-01 | U01 | 实机与集成 | 核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览 | 驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定 | 无额外外发或跨区读取 | `U01/FM-071-TC-01/` | 隔离验证，见记录 |
| FM-071-TC-02 | FM-071-AC-02 | U02 | 实机与集成 | 旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警 | 核对拒绝原因、原版本和操作计数。旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警 | 无额外外发或跨区读取 | `U02/FM-071-TC-02/` | 隔离验证，见记录 |
| FM-071-TC-03 | FM-071-AC-03 | U02 | 实机与集成 | 断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆 | 恢复后回查业务记录和外发计数。断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆 | 无额外外发或跨区读取 | `U02/FM-071-TC-03/` | 隔离验证，见记录 |
| FM-071-TC-04 | FM-071-AC-01 | U01 | Contract | 用失权身份重放 projectDecision(claimId,revision,instanceId,expectedSeq) → stateSeq | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-071-TC-04/` | 隔离验证，见记录 |
| FM-071-TC-05 | FM-071-AC-03 | U02 | Regression | 断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆。 | 旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警。 | 无额外外发或跨区读取 | `U02/FM-071-TC-05/` | 隔离验证，见记录 |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-071-AC-01 | 核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览 | 驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定 | `U01/FM-071-TC-01/` | 隔离验证，见记录 |
| FM-071-AC-02 | 旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警 | 核对拒绝原因、原版本和操作计数。旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警 | `U02/FM-071-TC-02/` | 隔离验证，见记录 |
| FM-071-AC-03 | 断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆 | 恢复后回查业务记录和外发计数。断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆 | `U02/FM-071-TC-03/` | 隔离验证，见记录 |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：隔离检查已执行，见实测记录。真实平台创建、正式审批和受控试点须单独授权。

**v2.2.8 交接复验。** S98 与 S102 同为 1286 元，核对 FM-231 和 FM-240 不串单。S99 查 DT-832，S100 验重复事件，S101 验离线回查，S103 验钉钉部门。S10235 对应团队申请 FM-235，仅授权管理视图可见。全新隔离工作区中，用内置合成票核对 FP-1001、W48、113 元、FM-236、FS-836 与 S10236。预置编号只用于演示。生产按显式绑定查原票和原事项，禁止用会话号推算申请号。

## 5. Outer Loop 与交付

- Feature Map 影响：结果回写。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 结果回写 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G14 受理与回写，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [x] 将结果、证据与剩余风险同步到 [FM-071](../../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106) 和 [总控](../../architecture/DEVELOP.md)，核对下游 72、73 的解锁条件。
- [x] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 结果回写 | 旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警。 | 停写并保留原回执，回查原版本 | 断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核实前置依赖与隔离环境，新增入口原先无测试。
- 执行授权：已按全量研发 Goal 授权实施与交付。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
