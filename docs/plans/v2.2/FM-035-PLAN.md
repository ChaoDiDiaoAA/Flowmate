# PLAN — 创建研究任务并确认有版本的资料范围与计划

> 任务 ID: FM-035 | 任务规格：[FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [GitHub #70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70)（唯一 Issue） | 实施计划：[PLAN.md](./FM-035-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #166](https://github.com/ChaoDiDiaoAA/Flowmate/pull/166) · cb80f42<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L446) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane R · 研究负责人 · 随 W5 汇合（FM-037） · 验证排位 27 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 研究任务不可自动引用审批表单和受限意见。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 14。同轮隔离验证为 29。

- 目标：FM-035-AC-01 · 有授权范围的研究计划。未确认无外部采集，旧计划不能启动新一次研究。
- 不做：不引入新检索引擎、自动批准互联网访问。
- 当前实现证据：[`packages/core/src/research/workflow.ts`](../../../packages/core/src/research/workflow.ts#L5) 的 `readResearchWorkflow`（L5）。同时检查[关联引用 packages/core/src/research/repository.ts:127](../../../packages/core/src/research/repository.ts#L127)。 前端用计划版本和本地材料预览。正式采集必须以获准范围和明确确认的计划为准。
- 已确定方案：复用研究问题、范围、资料选择、调整顺序及确认步骤。选择资料时核对版本与角色。修改来源、顺序或公开搜索开关后重新核对计划版本。
- 受理与结果：`confirmPlan(researchId:Id, planId:Id, revision:Rev) → {runId:Id}`。拟议端口，非已实现声明。由研究工作流固化原问题、材料版本与公开搜索选项。改动任一来源或步骤后旧确认失效，研究员以外只读获准摘要。
- 边界：空范围、撤权材料和旧版确认拒绝。未经确认不得发出网页请求。经办人只具备获准研究能力，不能看到团队隐藏材料。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“两张票、演示制度、禁用公开检索和并发编辑的计划”复核 confirmPlan 能否满足原规格。计划版本与确认记录绑定。材料变化使旧确认失效。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-035 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-035-AC-01 | [原文 L28](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L28) | 有授权范围的研究计划。未确认无外部采集，旧计划不能启动新一次研究。 | U01、U02、U03 | TC-01、TC-23 |
| FM-035-AC-02 | [原文 L28](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L28) | 来源变化使旧确认失效，未审批采集数为零 | U01 | TC-02、TC-21 |
| FM-035-AC-03 | [原文 L30](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L30) | 重复确认不启动第二份采集，越权申请无运行号 | U02 | TC-03、TC-22 |
| FM-035-AC-04 | [原文 L95](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L95) | 另一窗口变更后原确认提示刷新，不偷偷开始检索 | U03 | TC-04 |
| FM-035-AC-05 | [原文 L98](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L98) | 在另一终端移除来源后提交旧计划确认。检查代理未开始采集，没有新增公开搜索调用。 | U03 | TC-05 |
| FM-035-AC-06 | [原文 L97](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L97) | 未确认无外部采集，旧计划不能启动新一次研究。 计划版本与确认记录绑定。材料变化使旧确认失效。 | U03 | TC-06 |
| FM-035-AC-07 | [原文 L82](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L82) | 在原业务约束内测量重排步骤到预览刷新延迟及确认前外发次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-035-AC-08 | [原文 L31](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L31) | 未确认和陈旧计划均无网络采集，新版确认仅一次启动。 | U01、U02、U03 | TC-08、TC-19、TC-20 |
| FM-035-AC-09 | [原文 L85](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L85) | 旧计划无法启动采集，个人端仅看获准内容 | U02、U03 | TC-09、TC-10 |
| FM-035-AC-10 | [原文 L48](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L48) | 创建研究。至少一份获准材料。未确认不采集 | U02、U03 | TC-11、TC-12 |
| FM-035-AC-11 | [原文 L49](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L49) | 计划详情。按原资料版本展示 | U02、U03 | TC-13、TC-14 |
| FM-035-AC-12 | [原文 L50](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L50) | 编辑计划。步骤与材料非空，废止旧确认 | U02、U03 | TC-15、TC-16 |
| FM-035-AC-13 | [原文 L51](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L51) | 批准计划。匹配当前计划及修订。禁止重复采集 | U02、U03 | TC-17、TC-18 |

**前端交接 · 桌面、B 端、C 端、手机 · 研究范围与计划确认**

- 组件化。拟用 `ResearchPlan(planId:Id, revision:Rev, steps:Text[], confirmPlan)`。编辑页持有次序与授权来源，修改使旧确认失效。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/research.tsx、apps/web/src/research-plan/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-035.01、FM-035.02、FM-035.03、FM-035.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。重排长步骤表，统计不相关来源渲染次数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/research/research-confirmation.integration.test.ts` 中断言旧计划无法启动采集，个人端仅看获准内容。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md#L46)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-035.01 创建研究 | `POST /api/v1/research` | 研究员 · K | `question:Prompt documents:Doc[] web:Bool` | `201 researchId:Id planId:Id revision:Rev` |
| FM-035.02 计划详情 | `GET /api/v1/research/{researchId}/plan` | 研究员 · — | `-` | `200 planId:Id revision:Rev steps:Text[] documents:Doc[] web:Bool` |
| FM-035.03 编辑计划 | `PATCH /api/v1/research/{researchId}/plan` | 研究员 · K+V | `steps:Text[] documents:Doc[] web:Bool` | `200 planId:Id revision:Rev` |
| FM-035.04 批准计划 | `POST /api/v1/research/{researchId}/plan/confirm` | 研究员 · K+V | `planId:Id` | `202 runId:Id planId:Id` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) · [FM-014 计划](./FM-014-PLAN.md) | 按版本重开原件和处理历史 | 同一引用切换页面后位置不变，失权后原文不可见。 | `docs/verification/issue-FM-014/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 记录可确认计划 | [FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) | W5 | FM-014 | F01、F06 | 01、02、07、08 | 1 |
| U02 · 检查确认请求 | [FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) | W5 | U01 | F04、F03、F06 | 01、03、07、08、09、10、11、12、13 | 2 |
| U03 · 呈现确认差异 | [FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) | W5 | U02 | F02、F05、F06 | 01、04、05、06、07、08、09、10、11、12、13 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 14"]:::gate
  U01["U01 记录可确认计划"]:::a
  G --> U01
  U02["U02 检查确认请求"]:::a
  U01 --> U02
  U03["U03 呈现确认差异"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验记录可确认计划，缺 来源变化使旧确认失效，未审批采集数为零 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：14 证据、31 历史 → 35–37 计划、采集和引文 → 49。单独研究快照和搜索预算。不复用个人记忆库。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：记录可确认计划 → 检查确认请求 → 呈现确认差异。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/research/workflow.ts`](../../../packages/core/src/research/workflow.ts#L5) | `readResearchWorkflow` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/research.tsx`](../../../apps/desktop/renderer/src/research.tsx#L47) | `ResearchPage` · U03 |
| F03 | 拟新增目录 | `apps/web/src/research-plan/` | `ResearchPlan` · U02 |
| F04 | 拟新增目录 | `apps/web-api/src/research-plans/` | `confirmPlan` · U02 |
| F05 | 拟新增目录 | `packages/ui/src/research-plan/` | `ResearchPlan` · U03 |
| F06 | 拟新增文件 | `tests/research/research-confirmation.integration.test.ts` | `FM-035 行为用例` · U01、U02、U03 |

2 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 记录可确认计划

- Depends on: 核对 FM-014 和本章准入，留存 B 的原始退出码。
- AC: FM-035-AC-01、FM-035-AC-02、FM-035-AC-07、FM-035-AC-08。
- Files: F01、F06 · `packages/core/src/research/workflow.ts`、`tests/research/research-confirmation.integration.test.ts`。核对 `readResearchWorkflow` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察记录可确认计划。前端用计划版本和本地材料预览。正式采集必须以获准范围和明确确认的计划为准。
- [x] Build：在问题、材料版本、顺序或公开检索变化后递增计划修订。核对 `confirmPlan` 的现有与拟议字段，先加失败断言。
- [x] Observable result：来源变化使旧确认失效，未审批采集数为零。
- [x] Unit：FM-035-TC-02，按 T 使用 `tests/research/research-confirmation.integration.test.ts`。来源变化使旧确认失效，未审批采集数为零。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-035-TC-21。从「记录可确认计划」触发一次并观察「来源变化使旧确认失效，未审批采集数为零」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测重排步骤到预览刷新延迟及确认前外发次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，空范围、撤权材料和旧版确认拒绝。未经确认不得发出网页请求。经办人只具备获准研究能力，不能看到团队隐藏材料。 检查 U01/after。
- [x] Commit/PR：FM-035-U01「记录可确认计划」关联 FM-035，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 检查确认请求

- Depends on: FM-035-U01 的 来源变化使旧确认失效，未审批采集数为零。
- AC: FM-035-AC-01、FM-035-AC-03、FM-035-AC-07、FM-035-AC-08、FM-035-AC-09、FM-035-AC-10、FM-035-AC-11、FM-035-AC-12、FM-035-AC-13。
- Files: F04、F03、F06 · `apps/web-api/src/research-plans/`、`apps/web/src/research-plan/`、`tests/research/research-confirmation.integration.test.ts`。按 `ResearchPlan` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察检查确认请求。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：核验研究员权限及当前版本，成功受理后绑定唯一运行。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：重复确认不启动第二份采集，越权申请无运行号。
- [x] Unit：FM-035-TC-03，按 T 使用 `tests/research/research-confirmation.integration.test.ts`。重复确认不启动第二份采集，越权申请无运行号。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-035-TC-22。从「检查确认请求」触发一次并观察「重复确认不启动第二份采集，越权申请无运行号」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测重排步骤到预览刷新延迟及确认前外发次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，计划版本与确认记录绑定。材料变化使旧确认失效。 检查 U02/after。
- [x] Commit/PR：FM-035-U02「检查确认请求」关联 FM-035，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 呈现确认差异

- Depends on: FM-035-U02 的 重复确认不启动第二份采集，越权申请无运行号。
- AC: FM-035-AC-01、FM-035-AC-04、FM-035-AC-05、FM-035-AC-06、FM-035-AC-07、FM-035-AC-08、FM-035-AC-09、FM-035-AC-10、FM-035-AC-11、FM-035-AC-12、FM-035-AC-13。
- Files: F02、F05、F06 · `apps/desktop/renderer/src/research.tsx`、`packages/ui/src/research-plan/`、`tests/research/research-confirmation.integration.test.ts`。核对 `ResearchPage` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察呈现确认差异。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：展示来源和重排结果，取消保留输入，手机仅展示允许摘要。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：另一窗口变更后原确认提示刷新，不偷偷开始检索。
- [x] Unit：FM-035-TC-04，按 T 使用 `tests/research/research-confirmation.integration.test.ts`。另一窗口变更后原确认提示刷新，不偷偷开始检索。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-035-TC-06。从两票和一份制度材料起草研究，先取消再调整顺序，旧计划在另一窗口确认应失败。确认新版前检查无采集。成功后只受理一个获准版本。经办人越界直达返回拒绝。在手机只打开已获准的研究摘要，检查无越权发起入口。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测重排步骤到预览刷新延迟及确认前外发次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在另一终端移除来源后提交旧计划确认。检查代理未开始采集，没有新增公开搜索调用。 检查 U03/after。
- [x] Commit/PR：FM-035-U03「呈现确认差异」关联 FM-035，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/research/planning.integration.test.ts`。核对 [`tests/core/research/planning.integration.test.ts`](../../../tests/core/research/planning.integration.test.ts#L18) 的 `plans through real SDK tools, releases occupancy, and confirms the exact version once through the input ledger`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/research/research-confirmation.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/research/research-confirmation.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 从两票和一份制度材料起草研究，先取消再调整顺序，旧计划在另一窗口确认应失败。确认新版前检查无采集。成功后只受理一个获准版本。经办人越界直达返回拒绝。在手机只打开已获准的研究摘要，检查无越权发起入口。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察重排步骤到预览刷新延迟及确认前外发次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/research/planning.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两张票、演示制度、禁用公开检索和并发编辑的计划。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-035/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-035/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-035-TC-01 | FM-035-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「plans through real SDK tools, releases occupancy, and confirms the exact version once through the input ledger」与当前入口，记录输入与原始结果 | 现象可归到 readResearchWorkflow 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-035-TC-01/` | 隔离验证，见记录 |
| FM-035-TC-02 | FM-035-AC-02 | U01 | Unit · T | 在问题、材料版本、顺序或公开检索变化后递增计划修订 | 来源变化使旧确认失效，未审批采集数为零 | 核对记录可确认计划前后的输入、输出和对象数量 | `U01/FM-035-TC-02/` | 隔离验证，见记录 |
| FM-035-TC-03 | FM-035-AC-03 | U02 | Integration · T | 核验研究员权限及当前版本，成功受理后绑定唯一运行 | 重复确认不启动第二份采集，越权申请无运行号 | 核对检查确认请求前后的输入、输出和对象数量 | `U02/FM-035-TC-03/` | 隔离验证，见记录 |
| FM-035-TC-04 | FM-035-AC-04 | U03 | Integration · T | 展示来源和重排结果，取消保留输入，手机仅展示允许摘要 | 另一窗口变更后原确认提示刷新，不偷偷开始检索 | 核对呈现确认差异前后的输入、输出和对象数量 | `U03/FM-035-TC-04/` | 隔离验证，见记录 |
| FM-035-TC-05 | FM-035-AC-05 | U03 | Regression · T | 在另一终端移除来源后提交旧计划确认。检查代理未开始采集，没有新增公开搜索调用。 | 空范围、撤权材料和旧版确认拒绝。未经确认不得发出网页请求。经办人只具备获准研究能力，不能看到团队隐藏材料。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-035-TC-05/` | 隔离验证，见记录 |
| FM-035-TC-06 | FM-035-AC-06 | U03 | Live · L | 从两票和一份制度材料起草研究，先取消再调整顺序，旧计划在另一窗口确认应失败。确认新版前检查无采集。成功后只受理一个获准版本。经办人越界直达返回拒绝。在手机只打开已获准的研究摘要，检查无越权发起入口。 | 未确认无外部采集，旧计划不能启动新一次研究。 | 在另一终端移除来源后提交旧计划确认。检查代理未开始采集，没有新增公开搜索调用。 | `U03/FM-035-TC-06/` | 隔离验证，见记录 |
| FM-035-TC-07 | FM-035-AC-07 | U03 | Performance · P | 重排步骤到预览刷新延迟及确认前外发次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-035-TC-07/` | 已测候选，对照待验 |
| FM-035-TC-08 | FM-035-AC-08 | U01 | Contract · T | 核对 confirmPlan(researchId:Id, planId:Id, revision:Rev) → {runId:Id} 的输入类型与响应分支。未确认和陈旧计划均无网络采集，新版确认仅一次启动。 | 计划版本与确认记录绑定。材料变化使旧确认失效。 | 错误不能绕过 研究负责人 的写入边界 | `U01/FM-035-TC-08/` | 隔离验证，见记录 |
| FM-035-TC-09 | FM-035-AC-09 | U02 | UI · T | 研究范围与计划确认：confirmPlan，另触发取消或失权 | 旧计划无法启动采集，个人端仅看获准内容 | 编辑页持有次序与授权来源，修改使旧确认失效 | `U02/FM-035-TC-09/` | 隔离验证，见记录 |
| FM-035-TC-10 | FM-035-AC-09 | U03 | Live · L | 用真实终端复核 ResearchPlan，记录对照变体、焦点、回退和重连 | FM-035.01、FM-035.02、FM-035.03、FM-035.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-035-TC-10/` | 隔离验证，见记录 |
| FM-035-TC-11 | FM-035-AC-10 | U02 | Contract · T | FM-035.01 POST /api/v1/research。按原规格样例发送，角色为研究员，原请求键 K | 201 researchId:Id planId:Id revision:Rev。至少一份获准材料。未确认不采集 | 只允许受理该次意图 | `U02/FM-035-TC-11/` | 隔离验证，见记录 |
| FM-035-TC-12 | FM-035-AC-10 | U03 | Integration · L | FM-035.01 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-035-TC-12/` | 隔离验证，见记录 |
| FM-035-TC-13 | FM-035-AC-11 | U02 | Contract · T | FM-035.02 GET /api/v1/research/{researchId}/plan。按原规格样例发送，角色为研究员，按登录或只读条件 | 200 planId:Id revision:Rev steps:Text[] documents:Doc[] web:Bool。按原资料版本展示 | 读取不新增业务记录 | `U02/FM-035-TC-13/` | 隔离验证，见记录 |
| FM-035-TC-14 | FM-035-AC-11 | U03 | Integration · L | FM-035.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-035-TC-14/` | 隔离验证，见记录 |
| FM-035-TC-15 | FM-035-AC-12 | U02 | Contract · T | FM-035.03 PATCH /api/v1/research/{researchId}/plan。按原规格样例发送，角色为研究员，原请求键 K、当前版本 V | 200 planId:Id revision:Rev。步骤与材料非空，废止旧确认 | 只允许受理该次意图 | `U02/FM-035-TC-15/` | 隔离验证，见记录 |
| FM-035-TC-16 | FM-035-AC-12 | U03 | Integration · L | FM-035.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-035-TC-16/` | 隔离验证，见记录 |
| FM-035-TC-17 | FM-035-AC-13 | U02 | Contract · T | FM-035.04 POST /api/v1/research/{researchId}/plan/confirm。按原规格样例发送，角色为研究员，原请求键 K、当前版本 V | 202 runId:Id planId:Id。匹配当前计划及修订。禁止重复采集 | 只允许受理该次意图 | `U02/FM-035-TC-17/` | 隔离验证，见记录 |
| FM-035-TC-18 | FM-035-AC-13 | U03 | Integration · L | FM-035.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-035-TC-18/` | 隔离验证，见记录 |
| FM-035-TC-19 | FM-035-AC-08 | U03 | Contract · T | 由 window.flowmate.createResearchTask 走 flowmate:create-research-task，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 研究计划 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-035-TC-19/` | 隔离验证，见记录 |
| FM-035-TC-20 | FM-035-AC-08 | U03 | Contract · T | 由 window.flowmate.queryResearchPlan 走 flowmate:query-research-plan，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 研究计划 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-035-TC-20/` | 隔离验证，见记录 |
| FM-035-TC-21 | FM-035-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「记录可确认计划」的输入，保留原调用与目标身份 | 来源变化使旧确认失效，未审批采集数为零 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-035-TC-21/` | 隔离验证，见记录 |
| FM-035-TC-22 | FM-035-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「检查确认请求」的输入，保留原调用与目标身份 | 重复确认不启动第二份采集，越权申请无运行号 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-035-TC-22/` | 隔离验证，见记录 |
| FM-035-TC-23 | FM-035-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用研究问题、范围、资料选择、调整顺序及确认步骤。选择资料时核对版本与角色。修改来源、顺序或公开搜索开关后重新核对计划版本。 | 未确认无外部采集，旧计划不能启动新一次研究。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-035-TC-23/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-035-AC-01 | B · TC-01、R · TC-23 | 有授权范围的研究计划。未确认无外部采集，旧计划不能启动新一次研究。 | `U01/FM-035-TC-01/` | 隔离验证，见记录 |
| FM-035-AC-02 | T · TC-02、L · TC-21 | 来源变化使旧确认失效，未审批采集数为零 | `U01/FM-035-TC-02/` | 隔离验证，见记录 |
| FM-035-AC-03 | T · TC-03、L · TC-22 | 重复确认不启动第二份采集，越权申请无运行号 | `U02/FM-035-TC-03/` | 隔离验证，见记录 |
| FM-035-AC-04 | T · TC-04 | 另一窗口变更后原确认提示刷新，不偷偷开始检索 | `U03/FM-035-TC-04/` | 隔离验证，见记录 |
| FM-035-AC-05 | T · TC-05 | 在另一终端移除来源后提交旧计划确认。检查代理未开始采集，没有新增公开搜索调用。 | `U03/FM-035-TC-05/` | 隔离验证，见记录 |
| FM-035-AC-06 | L · TC-06 | 未确认无外部采集，旧计划不能启动新一次研究。 计划版本与确认记录绑定。材料变化使旧确认失效。 | `U03/FM-035-TC-06/` | 隔离验证，见记录 |
| FM-035-AC-07 | P · TC-07 | 在原业务约束内测量重排步骤到预览刷新延迟及确认前外发次数，对比同场景基线。 | `U03/FM-035-TC-07/` | 已测候选，对照待验 |
| FM-035-AC-08 | T · TC-08、T · TC-19、T · TC-20 | 未确认和陈旧计划均无网络采集，新版确认仅一次启动。 | `U01/FM-035-TC-08/` | 隔离验证，见记录 |
| FM-035-AC-09 | T · TC-09、L · TC-10 | 旧计划无法启动采集，个人端仅看获准内容 | `U02/FM-035-TC-09/` | 隔离验证，见记录 |
| FM-035-AC-10 | T · TC-11、L · TC-12 | 创建研究。至少一份获准材料。未确认不采集 | `U02/FM-035-TC-11/` | 隔离验证，见记录 |
| FM-035-AC-11 | T · TC-13、L · TC-14 | 计划详情。按原资料版本展示 | `U02/FM-035-TC-13/` | 隔离验证，见记录 |
| FM-035-AC-12 | T · TC-15、L · TC-16 | 编辑计划。步骤与材料非空，废止旧确认 | `U02/FM-035-TC-15/` | 隔离验证，见记录 |
| FM-035-AC-13 | T · TC-17、L · TC-18 | 批准计划。匹配当前计划及修订。禁止重复采集 | `U02/FM-035-TC-17/` | 隔离验证，见记录 |

**本版回归。** 研究任务不可自动引用审批表单和受限意见。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：研究范围与计划确认。核对 `confirmPlan` 及 FM-035.01、FM-035.02、FM-035.03、FM-035.04 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-035/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 研究计划结果不一致 | 在另一终端移除来源后提交旧计划确认。检查代理未开始采集，没有新增公开搜索调用。 | 撤销本轮未受理草稿，保留已确认版本及已发请求号，旧确认不得复用 | 回放原输入，确认未确认无外部采集，旧计划不能启动新一次研究。 |
| 上下游不兼容 | confirmPlan 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 研究范围与计划确认交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 旧计划无法启动采集，个人端仅看获准内容 |

撤销本轮未受理草稿，保留已确认版本及已发请求号，旧确认不得复用。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W5 汇合（FM-037）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
