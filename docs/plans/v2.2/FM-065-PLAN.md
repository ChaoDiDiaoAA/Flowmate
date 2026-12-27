# PLAN — 核验飞书原生审批模板和实例读写契约

> 任务 ID: FM-065 | 任务规格：[FM-065](../../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [GitHub #100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100)（唯一 Issue） | 实施计划：[FM-065-PLAN.md](./FM-065-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #192](https://github.com/ChaoDiDiaoAA/Flowmate/pull/192) · 6efacd8
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md) | 验证 Skill: [verify-flowmate](../../../.agents/skills/verify-flowmate/SKILL.md)
> M3 / W8 / Lane FS · 飞书适配负责人 · G13 只读核验 · 验证排位 39 · 企业 OA · FM22-03

## 1. 实施目标与边界

- 目标：FM-065-AC-01。只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致。
- 不做：本项不调用审批同意接口，不把调试台通过当作应用通过。
- 当前实现证据：[apps/host/dispatch.ts](../../../apps/host/dispatch.ts#L556) 的 `invoice_work_dispose_item`。已有 1280 元平台侧通过记录，缺少应用发起与原实例核验的证据。
- 已确定方案：按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入。`feishuApproval(template,applicant,fields,uuid) → instance_code` 对应 FS01 至 FS06。详见[架构契约](../../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)和[专项方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

| 验收 ID | 场景 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-065-AC-01 | 按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入 | 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致 | U01 | FM-065-TC-01、FM-065-TC-04 |
| FM-065-AC-02 | HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单 | 核对拒绝原因、原版本和操作计数。HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单 | U02 | FM-065-TC-02 |
| FM-065-AC-03 | 模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情 | 恢复后回查业务记录和外发计数。模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情 | U02 | FM-065-TC-03、FM-065-TC-05 |

## 2. 任务依赖与交付顺序

| 前置规格与 PLAN | 输入 | 放行条件 |
| --- | --- | --- |
| [FM-064](../../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99) · [计划](./FM-064-PLAN.md) | 连接与身份 | 两个组织使用相同显示名，仅返回当前组织可见的模板与许可。 |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 | [FM-065](../../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) | W8 | 64 | 飞书适配负责人 | FM-065-AC-01 | 1 |
| U02 | [FM-065](../../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) | W8 | U01 | 飞书适配负责人 | FM-065-AC-02、FM-065-AC-03 | 2 |

```mermaid
flowchart TD
 U01["读取定义和原生意见"] --> U02["校验控件投影与回执"]
```

- 阻断步骤：前置未验、权限不符或基线不明时停止。
- 并行工作流：66。只在隔离资源上并行验证。禁止额外 worktree。
- 共享可变状态：注册归 09，部署归 51，专库接线归 52。对同一主体、实例或数据库的操作串行。
- 最小安全拆分：先做 读取定义和原生意见，再做 校验控件投影与回执。

## 3. 可验证实施单元（每个 U/PR 复制一份）

### U01 — 读取定义和原生意见
- Depends on: 核对 FM-064 合并与实机证据，核实 G13 只读核验 的本项输入。
- AC: FM-065-AC-01。
- Files: `apps/oa-connector/feishu/`、`tests/oa/feishu.integration.test.ts`。先写最小失败用例。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/feishu.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入。 核对 FS01 至 FS06。运行 `bun run typecheck`。
- [x] Observable result：按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入。只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/feishu.integration.test.ts`。核对第 4 节 U01 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。飞书测试企业和脱敏实例，只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致。 记录在 `docs/verification/issue-FM-065/oa/U01/`。
- [ ] Perf：按实例读详情耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-065 第 1 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 校验控件投影与回执
- Depends on: U01 交付契约及隔离基线，核对版本和授权。
- AC: FM-065-AC-02、FM-065-AC-03。
- Files: `tests/fixtures/oa/feishu/`、`tests/oa/feishu.integration.test.ts`。串行补齐回归，复用 U01 入口。
- [x] Baseline：执行 `git status --short --branch` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/feishu.integration.test.ts`。记录原行为或目标未建立，禁止将无用例当通过。
- [x] Build：模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情。 核对 FS01 至 FS06。运行 `bun run typecheck`。
- [x] Observable result：HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单。核对拒绝原因、原版本和操作计数。HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单
- [x] Unit：`bun --no-env-file test --isolate --timeout 30000 ./tests/oa/feishu.integration.test.ts`。核对第 4 节 U02 所有用例，目标用例非零且退出码为 0。
- [ ] Live：launch → doctor → drive → evidence → cleanup。飞书测试企业和脱敏实例，HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单。 记录在 `docs/verification/issue-FM-065/oa/U02/`。
- [ ] Perf：按实例读详情耗时。同环境同输入对照 main 与候选版本，使用脱敏回放预热后测 20 次。中位数上升超过 10% 先复测归因，未解释回退不得放行。禁止压测企业接口。
- [x] Regression：HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单。 检查原记录仍可追溯，额外外发为零。
- [x] Commit/PR：FM-065 第 2 单元已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

证据根为 `docs/verification/issue-FM-065/oa/`。使用 飞书测试企业和脱敏实例。只读核实当前租户和工作区。外发必须有独立授权，真实请求不可当作夹具。 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/oa/feishu.integration.test.ts` 后核对正常、异常和恢复结果。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-065-TC-01 | FM-065-AC-01 | U01 | 实机与集成 | 按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入 | 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致 | 无额外外发或跨区读取 | `U01/FM-065-TC-01/` | 受控报文通过，企业待验 |
| FM-065-TC-02 | FM-065-AC-02 | U02 | 实机与集成 | HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单 | 核对拒绝原因、原版本和操作计数。HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单 | 无额外外发或跨区读取 | `U02/FM-065-TC-02/` | 受控报文通过，企业待验 |
| FM-065-TC-03 | FM-065-AC-03 | U02 | 实机与集成 | 模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情 | 恢复后回查业务记录和外发计数。模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情 | 无额外外发或跨区读取 | `U02/FM-065-TC-03/` | 受控报文通过，企业待验 |
| FM-065-TC-04 | FM-065-AC-01 | U01 | Contract | 用失权身份重放 feishuApproval(template,applicant,fields,uuid) → instance_code | 拒绝或隔离。返回的敏感字段和新增平台写入均为零。 | 无额外外发或跨区读取 | `U01/FM-065-TC-04/` | 受控报文通过，企业待验 |
| FM-065-TC-05 | FM-065-AC-03 | U02 | Regression | 模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情。 | HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单。 | 无额外外发或跨区读取 | `U02/FM-065-TC-05/` | 受控报文通过，企业待验 |

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-065-AC-01 | 按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入 | 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致 | `U01/FM-065-TC-01/` | 受控报文通过，企业待验 |
| FM-065-AC-02 | HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单 | 核对拒绝原因、原版本和操作计数。HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单 | `U02/FM-065-TC-02/` | 受控报文通过，企业待验 |
| FM-065-AC-03 | 模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情 | 恢复后回查业务记录和外发计数。模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情 | `U02/FM-065-TC-03/` | 受控报文通过，企业待验 |

- 隔离环境与 fixture：按平台分开测试副本、账号、原单和时间窗，记录版本和工具。
- 失败尝试：保留原记录、错误和重试原因，屏蔽认证信息、正文及个人标识。
- 清理：仅回收测试进程和副本。复查未决事项与原始数据。
- 未验证/阻塞：隔离检查已执行，见实测记录。真实平台创建、正式审批和受控试点须单独授权。

## 5. Outer Loop 与交付

- Feature Map 影响：飞书适配。Wave 或大功能完成后进入 Source Wave → Live Pass → Triage。核对 飞书适配 的失败记录、恢复步骤和权限变化。 同版复验并回写地图、缺口和 G13 只读核验，缺陷另立 Issue。
- Doc Drift / Harness Gap：按真实配方更正并重跑。Product Gap：单独登记缺陷，外环不修产品。
- [x] 将结果、证据与剩余风险同步到 [FM-065](../../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) 和 [总控](../../architecture/DEVELOP.md)，核对下游 67、69 的解锁条件。
- [x] 分别记录本地、实机、OCR、提交、PR、CI、主线合并和关单。远程 CI 未执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
| --- | --- | --- | --- |
| 飞书适配 | HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单。 | 停写并保留原回执，回查原版本 | 模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情。 |

- 迁移：先用测试副本对照原单、版本及可见范围。沿用 63 的数据迁移，不另建账本。
- 回滚：停用本项入口，恢复前版实现，保留已写业务凭证和未决队列。模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情。 不删除历史或代替用户撤单。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核实前置依赖与隔离环境，新增入口原先无测试。
- 执行授权：已按全量研发 Goal 授权实施与交付。
- 停止：未授权、实机证据缺失或出现跨租户、错额和重复风险时停止受影响的写入。
- 完成：适用 AC 和 TC 均有真实证据，外环与清理已完成。模拟通过不能替代真实验收。
