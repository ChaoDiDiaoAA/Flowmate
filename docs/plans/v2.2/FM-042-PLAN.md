# PLAN — 限制子助手委派范围并核验预算与停止收口

> 任务 ID: FM-042 | 任务规格：[FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [GitHub #77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)（唯一 Issue） | 实施计划：[PLAN.md](./FM-042-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #169](https://github.com/ChaoDiDiaoAA/Flowmate/pull/169) · 1e8c001<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L449) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane K · 资源与执行负责人 · G6 四端 · 验证排位 29 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 子助手不得继承 OA 写权限、审批权限或私有令牌。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 19、41。同轮隔离验证为 43。

- 目标：FM-042-AC-01 · 可追踪的受限子执行。只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。
- 不做：不增加无限并发、允许子助手自行批准设备操作。
- 当前实现证据：[`packages/core/src/subagents.ts`](../../../packages/core/src/subagents.ts#L5) 的 `createSubagentTool`（L5）。同时检查[关联引用 apps/composition.ts:281](../../../apps/composition.ts#L281)。 桌面与团队端需区分委派请求、实际子执行和可用结果。演示中的上限不能直接决定生产配额。
- 已确定方案：沿用原运行的工具与资料范围，取授权子集并按父任务预算调度。标明子任务、票据、运行和只读能力。回收前核对子执行终态。
- 受理与结果：`delegate(parentRunId:Id, documents:Doc[], budget:Rev) → Child`。拟议端口，非已实现声明。子助手创建由运行时工具发起，Web 不可任意提高预算。父子身份、读写授权和有效资料取交集。未终结时仍占用预算。
- 边界：越权读票、未授权写入、超预算和违规嵌套均拒绝。一个子执行停止待查时不得释放其名额或标全部完成。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“四个只读取证分支、第五次委派、一个未止子执行及跨票请求”复核 delegate 能否满足原规格。按实际授权、资源与预算取交集，父任务收到可验证的终态后才回收。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-042 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-042-AC-01 | [原文 L29](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L29) | 可追踪的受限子执行。只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 | U01、U02、U03 | TC-01、TC-25 |
| FM-042-AC-02 | [原文 L29](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L29) | 越权读票和嵌套委派被拒绝，写工具不可用 | U01 | TC-02、TC-23 |
| FM-042-AC-03 | [原文 L31](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L31) | 四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停 | U02 | TC-03、TC-24 |
| FM-042-AC-04 | [原文 L89](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L89) | 已生成和已接收分别显示，违规保存次数为零 | U03 | TC-04 |
| FM-042-AC-05 | [原文 L92](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L92) | 让只读子执行请求保存候选，再请求嵌套委派。两项均应拒绝，保留原预算使用量和父任务可核对的拒绝原因。 | U03 | TC-05 |
| FM-042-AC-06 | [原文 L91](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L91) | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 按实际授权、资源与预算取交集，父任务收到可验证的终态后才回收。 | U03 | TC-06 |
| FM-042-AC-07 | [原文 L68](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L68) | 在原业务约束内测量父子运行预算占位、停止确认和报告交接耗时，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-042-AC-08 | [原文 L32](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L32) | 子助手写入和未批准嵌套委派均被拒绝，停止未确认不得归还名额。 | U01、U03 | TC-08、TC-15、TC-16 |
| FM-042-AC-09 | [原文 L71](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L71) | 生成报告不等于父任务收到，等待停止仍占名额 | U03 | TC-09、TC-10 |
| FM-042-AC-10 | [原文 L48](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L48) | 查看子执行。显示预算占用与已确认终态 | U01、U03 | TC-11、TC-12 |
| FM-042-AC-11 | [原文 L49](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L49) | 停止子执行。停止确认前不返还占用 | U01、U03 | TC-13、TC-14 |
| FM-042-AC-12 | [原文 L77](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L77) | 子代理停止未确认 · 核对停止结果先被拦截，核实子执行后再请求确认。 | U03 | TC-17 |
| FM-042-AC-13 | [原文 L78](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L78) | cloud_child_report · 报告未生成可为空，不能据此认定父任务已采纳 | U03 | TC-18 |
| FM-042-AC-14 | [原文 L79](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L79) | 双模式，父取消后子任务或工具晚停、旧 Run 为 cancelled、已有候选写入但反馈缺失 · 准入关闭 · 保留槽位 | U03 | TC-19 |
| FM-042-AC-15 | [原文 L17](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L17) | S31 · 未停稳分支仍占用名额且不可越权写入 | U03 | TC-20 |
| FM-042-AC-16 | [原文 L17](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L17) | S92 · 展开逐票记录查看每张发票引用的来源与版本。 | U03 | TC-21 |
| FM-042-AC-17 | [原文 L17](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L17) | S93 · 核对 CH-4 的原始工具结果与父任务接收时间。 | U03 | TC-22 |

**前端交接 · 桌面、B 端 · 执行树与子报告**

- 组件化。拟用 `ChildRunTree(children:Child[], budget:Rev, inspectChild)`。按父运行和调用 ID 保存展开状态，折叠不取消任务。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/subagents.tsx、apps/web/src/delegation/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-042.01、FM-042.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。反复展开四个子报告，检查树节点重绘与预算占位。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/resources/delegation-budget.integration.test.ts` 中断言生成报告不等于父任务收到，等待停止仍占名额。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md#L46)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-042.01 查看子执行 | `GET /api/v1/runs/{runId}/delegations` | 运行负责人 · — | `Page` | `200 items:Child[] next:Cursor~` |
| FM-042.02 停止子执行 | `POST /api/v1/runs/{runId}/delegations/{childId}/stop` | 运行负责人 · K+V | `-` | `202 state:stopping/stopped` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-041](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [FM-019 计划](./FM-019-PLAN.md) | 带创建回执的固定票组 | 重复创建只返回原 Work，历史材料集合不扩大。 | `docs/verification/issue-FM-019/contracts/` |
| [FM-041](../../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) · [FM-041 计划](./FM-041-PLAN.md) | 区分新配置和旧实例的扩展管理 | 依赖检查可复现，未确认停止的实例不会提前消失。 | `docs/verification/issue-FM-041/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 裁剪子任务权限 | [FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | W5 | FM-019、FM-041 | F01、F02、F06 | 01、02、07、08、10、11 | 1 |
| U02 · 等待真实终态 | [FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | W5 | U01 | F03、F06 | 01、03、07 | 2 |
| U03 · 核对执行树 | [FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | W5 | U02 | F04、F05、F06 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 19、41"]:::gate
  U01["U01 裁剪子任务权限"]:::a
  G --> U01
  U02["U02 等待真实终态"]:::a
  U01 --> U02
  U03["U03 核对执行树"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验裁剪子任务权限，缺 越权读票和嵌套委派被拒绝，写工具不可用 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：03 可选工具回归、10 权限 → 40–42 技能、扩展与委派 → 49。独立工具清单及设备预算，不改公共注册入口。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：裁剪子任务权限 → 等待真实终态 → 核对执行树。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/subagents.ts`](../../../packages/core/src/subagents.ts#L5) | `createSubagentTool` · U01 |
| F02 | 核对后修改 | [`packages/core/src/personal-agent/subagents.ts`](../../../packages/core/src/personal-agent/subagents.ts#L30) | `createDurableInvoiceSubagentService` · U01 |
| F03 | 核对后修改 | [`packages/core/src/tools/executor.ts`](../../../packages/core/src/tools/executor.ts#L100) | `createToolExecutor` · U02 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/subagents.tsx`](../../../apps/desktop/renderer/src/subagents.tsx#L10) | `Subagents` · U03 |
| F05 | 拟新增目录 | `apps/web/src/delegation/` | `ChildRunTree` · U03 |
| F06 | 拟新增文件 | `tests/resources/delegation-budget.integration.test.ts` | `FM-042 行为用例` · U01、U02、U03 |

4 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 裁剪子任务权限

- Depends on: 核对 FM-019、FM-041 和本章准入，留存 B 的原始退出码。
- AC: FM-042-AC-01、FM-042-AC-02、FM-042-AC-07、FM-042-AC-08、FM-042-AC-10、FM-042-AC-11。
- Files: F01、F02、F06 · `packages/core/src/subagents.ts`、`packages/core/src/personal-agent/subagents.ts`、`tests/resources/delegation-budget.integration.test.ts`。核对 `createSubagentTool`、`createDurableInvoiceSubagentService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察裁剪子任务权限。桌面与团队端需区分委派请求、实际子执行和可用结果。演示中的上限不能直接决定生产配额。
- [x] Build：将票据、工具和预算限制在父任务的有效子集，保留来源调用标识。核对 `delegate` 的现有与拟议字段，先加失败断言。
- [x] Observable result：越权读票和嵌套委派被拒绝，写工具不可用。
- [x] Unit：FM-042-TC-02，按 T 使用 `tests/resources/delegation-budget.integration.test.ts`。越权读票和嵌套委派被拒绝，写工具不可用。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-042-TC-23。从「裁剪子任务权限」触发一次并观察「越权读票和嵌套委派被拒绝，写工具不可用」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测父子运行预算占位、停止确认和报告交接耗时。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，越权读票、未授权写入、超预算和违规嵌套均拒绝。一个子执行停止待查时不得释放其名额或标全部完成。 检查 U01/after。
- [x] Commit/PR：FM-042-U01「裁剪子任务权限」关联 FM-042，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 等待真实终态

- Depends on: FM-042-U01 的 越权读票和嵌套委派被拒绝，写工具不可用。
- AC: FM-042-AC-01、FM-042-AC-03、FM-042-AC-07。
- Files: F03、F06 · `packages/core/src/tools/executor.ts`、`tests/resources/delegation-budget.integration.test.ts`。核对 `createToolExecutor` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察等待真实终态。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：校验父预算与并发占位，区分生成报告和父任务实际接收。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停。
- [x] Unit：FM-042-TC-03，按 T 使用 `tests/resources/delegation-budget.integration.test.ts`。四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-042-TC-24。从「等待真实终态」触发一次并观察「四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测父子运行预算占位、停止确认和报告交接耗时。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，按实际授权、资源与预算取交集，父任务收到可验证的终态后才回收。 检查 U02/after。
- [x] Commit/PR：FM-042-U02「等待真实终态」关联 FM-042，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 核对执行树

- Depends on: FM-042-U02 的 四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停。
- AC: FM-042-AC-01、FM-042-AC-04、FM-042-AC-05、FM-042-AC-06、FM-042-AC-07、FM-042-AC-08、FM-042-AC-09、FM-042-AC-10、FM-042-AC-11、FM-042-AC-12、FM-042-AC-13、FM-042-AC-14、FM-042-AC-15、FM-042-AC-16、FM-042-AC-17。
- Files: F04、F05、F06 · `apps/desktop/renderer/src/subagents.tsx`、`apps/web/src/delegation/`、`tests/resources/delegation-budget.integration.test.ts`。核对 `Subagents` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察核对执行树。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：展开子报告并停止一个分支，查看旧调用回包和父接收记录。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：已生成和已接收分别显示，违规保存次数为零。
- [x] Unit：FM-042-TC-04，按 T 使用 `tests/resources/delegation-budget.integration.test.ts`。已生成和已接收分别显示，违规保存次数为零。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-042-TC-06。用两张隔离票委派只读取证。让其中一个子执行停在等待停止，尝试新增委派并核对预算。对照父子调用、终止回执和保存记录，不能产生候选写入。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测父子运行预算占位、停止确认和报告交接耗时。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，让只读子执行请求保存候选，再请求嵌套委派。两项均应拒绝，保留原预算使用量和父任务可核对的拒绝原因。 检查 U03/after。
- [x] Commit/PR：FM-042-U03「核对执行树」关联 FM-042，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/parallel-subagents.integration.test.ts`。核对 [`tests/core/application/parallel-subagents.integration.test.ts`](../../../tests/core/application/parallel-subagents.integration.test.ts#L14) 的 `parallel SDK children: ${scenario}`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/resources/delegation-budget.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/resources/delegation-budget.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 用两张隔离票委派只读取证。让其中一个子执行停在等待停止，尝试新增委派并核对预算。对照父子调用、终止回执和保存记录，不能产生候选写入。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察父子运行预算占位、停止确认和报告交接耗时。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/parallel-subagents.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：四个只读取证分支、第五次委派、一个未止子执行及跨票请求。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-042/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-042/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-042-TC-01 | FM-042-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「parallel SDK children: ${scenario}」与当前入口，记录输入与原始结果 | 现象可归到 createSubagentTool 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-042-TC-01/` | 隔离验证，见记录 |
| FM-042-TC-02 | FM-042-AC-02 | U01 | Unit · T | 将票据、工具和预算限制在父任务的有效子集，保留来源调用标识 | 越权读票和嵌套委派被拒绝，写工具不可用 | 核对裁剪子任务权限前后的输入、输出和对象数量 | `U01/FM-042-TC-02/` | 隔离验证，见记录 |
| FM-042-TC-03 | FM-042-AC-03 | U02 | Integration · T | 校验父预算与并发占位，区分生成报告和父任务实际接收 | 四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停 | 核对等待真实终态前后的输入、输出和对象数量 | `U02/FM-042-TC-03/` | 隔离验证，见记录 |
| FM-042-TC-04 | FM-042-AC-04 | U03 | Integration · T | 展开子报告并停止一个分支，查看旧调用回包和父接收记录 | 已生成和已接收分别显示，违规保存次数为零 | 核对核对执行树前后的输入、输出和对象数量 | `U03/FM-042-TC-04/` | 隔离验证，见记录 |
| FM-042-TC-05 | FM-042-AC-05 | U03 | Regression · T | 让只读子执行请求保存候选，再请求嵌套委派。两项均应拒绝，保留原预算使用量和父任务可核对的拒绝原因。 | 越权读票、未授权写入、超预算和违规嵌套均拒绝。一个子执行停止待查时不得释放其名额或标全部完成。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-042-TC-05/` | 隔离验证，见记录 |
| FM-042-TC-06 | FM-042-AC-06 | U03 | Live · L | 用两张隔离票委派只读取证。让其中一个子执行停在等待停止，尝试新增委派并核对预算。对照父子调用、终止回执和保存记录，不能产生候选写入。 | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 | 让只读子执行请求保存候选，再请求嵌套委派。两项均应拒绝，保留原预算使用量和父任务可核对的拒绝原因。 | `U03/FM-042-TC-06/` | 隔离验证，见记录 |
| FM-042-TC-07 | FM-042-AC-07 | U03 | Performance · P | 父子运行预算占位、停止确认和报告交接耗时。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-042-TC-07/` | 已测候选，对照待验 |
| FM-042-TC-08 | FM-042-AC-08 | U01 | Contract · T | 核对 delegate(parentRunId:Id, documents:Doc[], budget:Rev) → Child 的输入类型与响应分支。子助手写入和未批准嵌套委派均被拒绝，停止未确认不得归还名额。 | 按实际授权、资源与预算取交集，父任务收到可验证的终态后才回收。 | 错误不能绕过 资源与执行负责人 的写入边界 | `U01/FM-042-TC-08/` | 隔离验证，见记录 |
| FM-042-TC-09 | FM-042-AC-09 | U03 | UI · T | 执行树与子报告：inspectChild，另触发取消或失权 | 生成报告不等于父任务收到，等待停止仍占名额 | 按父运行和调用 ID 保存展开状态，折叠不取消任务 | `U03/FM-042-TC-09/` | 隔离验证，见记录 |
| FM-042-TC-10 | FM-042-AC-09 | U03 | Live · L | 用真实终端复核 ChildRunTree，记录对照变体、焦点、回退和重连 | FM-042.01、FM-042.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-042-TC-10/` | 隔离验证，见记录 |
| FM-042-TC-11 | FM-042-AC-10 | U01 | Contract · T | FM-042.01 GET /api/v1/runs/{runId}/delegations。按原规格样例发送，角色为运行负责人，按登录或只读条件 | 200 items:Child[] next:Cursor~。显示预算占用与已确认终态 | 读取不新增业务记录 | `U01/FM-042-TC-11/` | 隔离验证，见记录 |
| FM-042-TC-12 | FM-042-AC-10 | U03 | Integration · L | FM-042.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-042-TC-12/` | 隔离验证，见记录 |
| FM-042-TC-13 | FM-042-AC-11 | U01 | Contract · T | FM-042.02 POST /api/v1/runs/{runId}/delegations/{childId}/stop。按原规格样例发送，角色为运行负责人，原请求键 K、当前版本 V | 202 state:stopping/stopped。停止确认前不返还占用 | 只允许受理该次意图 | `U01/FM-042-TC-13/` | 隔离验证，见记录 |
| FM-042-TC-14 | FM-042-AC-11 | U03 | Integration · L | FM-042.02 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-042-TC-14/` | 隔离验证，见记录 |
| FM-042-TC-15 | FM-042-AC-08 | U03 | Contract · T | 由 window.flowmate.listSubagents 走 flowmate:list-subagents，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 子助手 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-042-TC-15/` | 隔离验证，见记录 |
| FM-042-TC-16 | FM-042-AC-08 | U03 | Contract · T | 由 window.flowmate.cancelSubagent 走 flowmate:cancel-subagent，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 子助手 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-042-TC-16/` | 隔离验证，见记录 |
| FM-042-TC-17 | FM-042-AC-12 | U03 | Recovery · L | F07 子代理停止未确认。从独立初始状态触发 | 核对停止结果先被拦截，核实子执行后再请求确认。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-042-TC-17/` | 隔离验证，见记录 |
| FM-042-TC-18 | FM-042-AC-13 | U03 | Contract · L | C43 cloud_child_report。自托管 · 核对 childRunId、originToolCallId、父 Work 和尝试 | 报告未生成可为空，不能据此认定父任务已采纳 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-042-TC-18/` | 隔离验证，见记录 |
| FM-042-TC-19 | FM-042-AC-14 | U03 | Live · L | D10 双模式，父取消后子任务或工具晚停、旧 Run 为 cancelled、已有候选写入但反馈缺失。父任务 cancelled · 子 4 未停稳 | 准入关闭 · 保留槽位 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-042-TC-19/` | 隔离验证，见记录 |
| FM-042-TC-20 | FM-042-AC-15 | U03 | E2E · L | S31 扩展 · 子助手 · 委派检查。检查这次子助手委派的预算与权限。一个分支还没确认停止时，是否还能继续派发新的核验任务？ | 未停稳分支仍占用名额且不可越权写入 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-042-TC-20/` | 隔离验证，见记录 |
| FM-042-TC-21 | FM-042-AC-16 | U03 | E2E · L | S92 Agent · 执行归属 · W41。查看这个事项的完整执行树。 | 展开逐票记录查看每张发票引用的来源与版本。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-042-TC-21/` | 隔离验证，见记录 |
| FM-042-TC-22 | FM-042-AC-17 | U03 | E2E · L | S93 Agent · 子任务交付 · 四路取证。查看四个子代理的取证结果和父任务接收情况。 | 核对 CH-4 的原始工具结果与父任务接收时间。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-042-TC-22/` | 隔离验证，见记录 |
| FM-042-TC-23 | FM-042-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web只驱动「裁剪子任务权限」的输入，保留原调用与目标身份 | 越权读票和嵌套委派被拒绝，写工具不可用 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-042-TC-23/` | 隔离验证，见记录 |
| FM-042-TC-24 | FM-042-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web只驱动「等待真实终态」的输入，保留原调用与目标身份 | 四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-042-TC-24/` | 隔离验证，见记录 |
| FM-042-TC-25 | FM-042-AC-01 | U03 | Regression · R | 从基线入口重新驱动：沿用原运行的工具与资料范围，取授权子集并按父任务预算调度。标明子任务、票据、运行和只读能力。回收前核对子执行终态。 | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-042-TC-25/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-042-AC-01 | B · TC-01、R · TC-25 | 可追踪的受限子执行。只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 | `U01/FM-042-TC-01/` | 隔离验证，见记录 |
| FM-042-AC-02 | T · TC-02、L · TC-23 | 越权读票和嵌套委派被拒绝，写工具不可用 | `U01/FM-042-TC-02/` | 隔离验证，见记录 |
| FM-042-AC-03 | T · TC-03、L · TC-24 | 四个中一个未停稳时不错误释放名额，不能凭父取消认定子已停 | `U02/FM-042-TC-03/` | 隔离验证，见记录 |
| FM-042-AC-04 | T · TC-04 | 已生成和已接收分别显示，违规保存次数为零 | `U03/FM-042-TC-04/` | 隔离验证，见记录 |
| FM-042-AC-05 | T · TC-05 | 让只读子执行请求保存候选，再请求嵌套委派。两项均应拒绝，保留原预算使用量和父任务可核对的拒绝原因。 | `U03/FM-042-TC-05/` | 隔离验证，见记录 |
| FM-042-AC-06 | L · TC-06 | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 按实际授权、资源与预算取交集，父任务收到可验证的终态后才回收。 | `U03/FM-042-TC-06/` | 隔离验证，见记录 |
| FM-042-AC-07 | P · TC-07 | 在原业务约束内测量父子运行预算占位、停止确认和报告交接耗时，对比同场景基线。 | `U03/FM-042-TC-07/` | 已测候选，对照待验 |
| FM-042-AC-08 | T · TC-08、T · TC-15、T · TC-16 | 子助手写入和未批准嵌套委派均被拒绝，停止未确认不得归还名额。 | `U01/FM-042-TC-08/` | 隔离验证，见记录 |
| FM-042-AC-09 | T · TC-09、L · TC-10 | 生成报告不等于父任务收到，等待停止仍占名额 | `U03/FM-042-TC-09/` | 隔离验证，见记录 |
| FM-042-AC-10 | T · TC-11、L · TC-12 | 查看子执行。显示预算占用与已确认终态 | `U01/FM-042-TC-11/` | 隔离验证，见记录 |
| FM-042-AC-11 | T · TC-13、L · TC-14 | 停止子执行。停止确认前不返还占用 | `U01/FM-042-TC-13/` | 隔离验证，见记录 |
| FM-042-AC-12 | L · TC-17 | 子代理停止未确认 · 核对停止结果先被拦截，核实子执行后再请求确认。 | `U03/FM-042-TC-17/` | 隔离验证，见记录 |
| FM-042-AC-13 | L · TC-18 | cloud_child_report · 报告未生成可为空，不能据此认定父任务已采纳 | `U03/FM-042-TC-18/` | 隔离验证，见记录 |
| FM-042-AC-14 | L · TC-19 | 双模式，父取消后子任务或工具晚停、旧 Run 为 cancelled、已有候选写入但反馈缺失 · 准入关闭 · 保留槽位 | `U03/FM-042-TC-19/` | 隔离验证，见记录 |
| FM-042-AC-15 | L · TC-20 | S31 · 未停稳分支仍占用名额且不可越权写入 | `U03/FM-042-TC-20/` | 隔离验证，见记录 |
| FM-042-AC-16 | L · TC-21 | S92 · 展开逐票记录查看每张发票引用的来源与版本。 | `U03/FM-042-TC-21/` | 隔离验证，见记录 |
| FM-042-AC-17 | L · TC-22 | S93 · 核对 CH-4 的原始工具结果与父任务接收时间。 | `U03/FM-042-TC-22/` | 隔离验证，见记录 |

**本版回归。** 子助手不得继承 OA 写权限、审批权限或私有令牌。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：执行树与子报告。核对 `delegate` 及 FM-042.01、FM-042.02 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-042/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)、[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 子助手结果不一致 | 让只读子执行请求保存候选，再请求嵌套委派。两项均应拒绝，保留原预算使用量和父任务可核对的拒绝原因。 | 关闭新增委派，保留已有占用与父子链接，逐项查清停止及报告接收后再退回旧调度 | 回放原输入，确认只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 |
| 上下游不兼容 | delegate 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 执行树与子报告交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 生成报告不等于父任务收到，等待停止仍占名额 |

关闭新增委派，保留已有占用与父子链接，逐项查清停止及报告接收后再退回旧调度。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G6 四端。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
