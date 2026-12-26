# PLAN — 按原票和处置凭证核定可报销费用

> 任务 ID: FM-062 | 任务规格：[FM-062](../../issue/FM-062-按原票和处置凭证核定可报销费用.md) [GitHub #97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97)（唯一 Issue） | 实施计划：[FM-062-PLAN.md](./FM-062-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #161](https://github.com/ChaoDiDiaoAA/Flowmate/pull/161) · 2dc9f66
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M2 / W4 / Lane A · 接入与契约协调者 · G12 来源与存储 · 验证排位 24 · 企业 OA · FM22-01

## 1. 实施目标与边界

- 目标：FM-062-AC-01。已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算。
- 不做：本项不创建审批实例，不迁移旧任务。
- 当前实现证据：[packages/core/src/personal-agent/repository.ts](../../../packages/core/src/personal-agent/repository.ts#L1188) 的 `disposeItem`。原有 disposeItem 可以查到接受回执，但不能证明该费用有企业申请资格。
- 已确定方案：按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项。`resolveExpense(workId,itemId,dispositionRequestId,documentVersion) → Expense` 对应 FM-062.01、FM-062.02、FM-062.03、FM-062.04、FM-062.05。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-062-AC-01 | 按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项 | 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算 | U01 | FM-062-TC-01、FM-062-TC-04 |
| FM-062-AC-02 | 仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息 | 核对拒绝原因、原版本和操作计数。仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息 | U02 | FM-062-TC-02 |
| FM-062-AC-03 | 本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移 | 恢复后回查业务记录和外发计数。本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移 | U02 | FM-062-TC-03、FM-062-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · [计划](./FM-010-PLAN.md) | 对象授权 | 相同票号在不同主体下只返回获准字段。 |
| [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · [计划](./FM-013-PLAN.md) | 原件绑定 | 同名两版均在，失败项可定位且不会污染可处理集合。 |
| [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) · [计划](./FM-016-PLAN.md) | 人工复核 | 陈旧决定零写入，同一保存请求仅增加一个版本。 |
| [FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) · [计划](./FM-026-PLAN.md) | 逐票处置 | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 |
| [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · [计划](./FM-052-PLAN.md) | 业务专库 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-062](../../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) | W4 | 10、13、16、26、52 | 接入与契约协调者 | FM-062-AC-01 | 1 |
| U02 | [FM-062](../../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) | W4 | U01 | 接入与契约协调者 | FM-062-AC-02、FM-062-AC-03 | 2 |

```mermaid
flowchart TD
 U01["核对原票与受理回执"] --> U02["绑定权益和可信交接"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：57。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 核对原票与受理回执，再做 绑定权益和可信交接。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 核对原票与受理回执
- Depends on: 核对 FM-010、FM-013、FM-016、FM-026、FM-052 合并与实机证据，核实 G12 来源与存储 的本项输入。
- AC: FM-062-AC-01。
- Files: `packages/contracts/src/oa-source.ts`、`tests/oa/source.integration.test.ts`。先写最小失败用例。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/source.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项。 核对 FM-062.01、FM-062.02、FM-062.03、FM-062.04、FM-062.05。运行 `bun run typecheck`。
- [x] Observable result：按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项。已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/source.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。双工作区和已处置样票，已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算。 记录在 `docs/verification/issue-FM-062/oa/U01/`。
- [ ] Perf：核定资格查询耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-062 第 1 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 绑定权益和可信交接
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-062-AC-02、FM-062-AC-03。
- Files: `packages/core/src/oa/source.ts`、`apps/web-api/src/oa/invoices.ts`、`tests/oa/source.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/source.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移。 核对 FM-062.01、FM-062.02、FM-062.03、FM-062.04、FM-062.05。运行 `bun run typecheck`。
- [x] Observable result：仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息。核对拒绝原因、原版本和操作计数。仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/source.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [x] Live：launch → doctor → drive → evidence → cleanup。双工作区和已处置样票，仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息。 记录在 `docs/verification/issue-FM-062/oa/U02/`。
- [ ] Perf：核定资格查询耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-062 第 2 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-062/oa/`。使用 双工作区和已处置样票。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/source.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-062-TC-01 | FM-062-AC-01 | U01 | 实机与集成 | 按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项 | 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算 | 无额外外发或跨区读取 | `U01/FM-062-TC-01/` | 隔离验证，见记录 |
| FM-062-TC-02 | FM-062-AC-02 | U02 | 实机与集成 | 仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息 | 核对拒绝原因、原版本和操作计数。仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息 | 无额外外发或跨区读取 | `U02/FM-062-TC-02/` | 隔离验证，见记录 |
| FM-062-TC-03 | FM-062-AC-03 | U02 | 实机与集成 | 本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移 | 恢复后回查业务记录和外发计数。本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移 | 无额外外发或跨区读取 | `U02/FM-062-TC-03/` | 隔离验证，见记录 |
| FM-062-TC-04 | FM-062-AC-01 | U01 | Contract | 用失权身份重放 resolveExpense(workId,itemId,dispositionRequestId,documentVersion) → Expense | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-062-TC-04/` | 隔离验证，见记录 |
| FM-062-TC-05 | FM-062-AC-03 | U02 | Regression | 本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移。 | 按 transferId 查原回执，不重复上传。未证实接收前不能申请，原会话与 Pi 根保持不变。 | 无额外外发或跨区读取 | `U02/FM-062-TC-05/` | 隔离验证，见记录 |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-062-AC-01 | 按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项 | 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算 | `U01/FM-062-TC-01/` | 隔离验证，见记录 |
| FM-062-AC-02 | 仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息 | 核对拒绝原因、原版本和操作计数。仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息 | `U02/FM-062-TC-02/` | 隔离验证，见记录 |
| FM-062-AC-03 | 本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移 | 恢复后回查业务记录和外发计数。本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移 | `U02/FM-062-TC-03/` | 隔离验证，见记录 |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：当前未执行。真实平台创建、正式审批和受控试点须单独授权。

**v2.2.8 交接复验。** 用外部虚构样票另测 200 元未税加 18 元税额。合计 200 元时阻止确认，修正到 218 元再人工复核。复核退回只建补件，票号、销售方或金额变更后重做复核。

## 5. Outer Loop 与交付

- Feature Map 影响：来源资格。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 来源资格 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G12 来源与存储，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [x] 将结果、证据与剩余风险同步到 [FM-062](../../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) 和 [总控](../../architecture/DEVELOP.md)，核对下游 63、68 的解锁条件。
- [x] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。未来执行须按有效授权办理，不执行远程 CI。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 来源资格 | 仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息。 | 停写并保留原回执，回查原版本 | 本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核实前置依赖与隔离环境，新增入口原先无测试。
- 执行授权：已按全量研发 Goal 授权实施与交付。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
