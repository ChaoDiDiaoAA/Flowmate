# PLAN — 关联人工决定并按逐票处置条件结项

> 任务 ID: FM-026 | 任务规格：[FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [GitHub #61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61)（唯一 Issue） | 实施计划：[PLAN.md](./FM-026-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #149](https://github.com/ChaoDiDiaoAA/Flowmate/pull/149) · 9e289ee<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L430) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane B · 持续事项负责人 · G5 批次 · 验证排位 18 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 为 62 保留可回查的 dispositionRequestId。候选拒绝不构成有效费用。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 16、20。同轮隔离验证为 18。

- 目标：FM-026-AC-01 · 可验证的最终处置与结项。错绑无写入，拒绝候选和未收口写入均不能提前结项。
- 不做：不改变接受资格、把导出副本当作最终处置。
- 当前实现证据：[`packages/contracts/src/personal-agent.ts`](../../../packages/contracts/src/personal-agent.ts#L98) 的 `InvoiceWorkDispositionDecisionSchema`（L98）。同时检查[关联引用 packages/core/src/personal-agent/repository.ts:7](../../../packages/core/src/personal-agent/repository.ts#L7)。 演示用 outcome 判断完成，主仓普通拒绝候选后该票仍待最终处置，所有票都处置也可能仍有在途写入。
- 已确定方案：复用 disposeItem，精确关联 candidateRef 与原 acceptRequest。最终拒绝和排除分别记录理由。向台账和事项列表返回逐票处置及未收口原因。
- 受理与结果：`disposeItem(input:InvoiceWorkDisposeItemRequest) → InvoiceWorkDisposeItemReceipt`。既有服务入参与结果类型，适配待验。accepted 分支由服务端按 decisionRef 还原 candidateRef 和原 acceptRequest，比对 jobId、candidateId、expectedCandidateId 及票据。rejected、excluded 仅带最终理由。
- 边界：错票、错版本、缺凭据或仅拒绝候选均不得当作已完成。重发原处置返回同一回执，在途执行未收口时禁止结项。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“A、B 分别持有不同候选和接受回执，一条在途写入”复核 disposeItem 能否满足原规格。候选决定、条目最终处置、事项完成是三组事实，重复处置核对原意图。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-026 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-026-AC-01 | [原文 L28](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L28) | 可验证的最终处置与结项。错绑无写入，拒绝候选和未收口写入均不能提前结项。 | U01、U02、U03 | TC-01、TC-19 |
| FM-026-AC-02 | [原文 L28](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L28) | 错绑无写入，拒绝候选仍可待处理 | U01 | TC-02、TC-17 |
| FM-026-AC-03 | [原文 L30](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L30) | 全部已处置但在途为一时仍不能结项 | U02 | TC-03、TC-18 |
| FM-026-AC-04 | [原文 L85](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L85) | 第一步不增加处置数，第二步为 1/2，完成后仅结项一次 | U03 | TC-04 |
| FM-026-AC-05 | [原文 L88](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L88) | 给 A 关联 B 的接受回执，并在未清空在途写入时请求结项。两次都必须失败，处置列表和完成时间不变。 | U03 | TC-05 |
| FM-026-AC-06 | [原文 L87](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L87) | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 候选决定、条目最终处置、事项完成是三组事实，重复处置核对原意图。 | U03 | TC-06 |
| FM-026-AC-07 | [原文 L66](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L66) | 在原业务约束内测量处置至结项可见时间及重复结项次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-026-AC-08 | [原文 L31](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L31) | B 的接受凭据不能处置 A。候选拒绝后条目仍未完成，在途任务未结束不得结项。 | U01、U02、U03 | TC-08、TC-15 |
| FM-026-AC-09 | [原文 L69](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L69) | 先接受再关联才计入已处置，未决效果仍阻止结项 | U03 | TC-09、TC-10 |
| FM-026-AC-10 | [原文 L46](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L46) | 逐票最终处置。接受时以 decisionRef 取回服务端原接受请求。其他分支必须填原因 | U02、U03 | TC-11、TC-12 |
| FM-026-AC-11 | [原文 L47](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L47) | 核对结项。读取已提交事实。计数未清零或执行未收口不得标为完成 | U02、U03 | TC-13、TC-14 |
| FM-026-AC-12 | [原文 L75](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L75) | invoice_work_dispose_item · 仅普通拒绝候选不能关闭该票。另一候选的凭证拒绝 | U03 | TC-16 |

**前端交接 · 桌面、B 端、手机 · 逐票最终裁决**

- 组件化。拟用 `DispositionPanel(candidate:Candidate, decisionRef:Key, submitDisposition)`。复核容器持有原接受凭据，失效时清除关联选择。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/cloud-invoice-review.tsx、apps/web/src/disposition/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-026.01、FM-026.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。连续处置两票，观察汇总更新和重复请求。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/item-disposition.integration.test.ts` 中断言先接受再关联才计入已处置，未决效果仍阻止结项。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md#L44)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-026.01 逐票最终处置 | `POST /api/v1/works/{workId}/items/{itemId}/disposition` | 复核人 · K+V | `decision:Decision` | `200 workId:Id itemId:Id revision:Rev disposition:accepted/rejected/excluded` |
| FM-026.02 核对结项 | `GET /api/v1/works/{workId}/closure` | 财务 · — | `-` | `200 unresolved:Rev pendingWrites:Rev closed:Bool` |

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)、[FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) · [FM-016 计划](./FM-016-PLAN.md) | 可核验的人工决定 | 陈旧决定零写入，同一保存请求仅增加一个版本。 | `docs/verification/issue-FM-016/contracts/` |
| [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) · [FM-020 计划](./FM-020-PLAN.md) | 逐票进度和真实阻塞原因 | 一个待办、一张独立候选，失败条目不阻塞另一票。 | `docs/verification/issue-FM-020/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 分开决定和最终处置 | [FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) | W4 | FM-016、FM-020 | F01、F06 | 01、02、07、08 | 1 |
| U02 · 核验结项读数 | [FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) | W4 | U01 | F03、F05、F06 | 01、03、07、08、10、11 | 2 |
| U03 · 呈现接受后交接 | [FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) | W4 | U02 | F02、F04、F06 | 01、04、05、06、07、08、09、10、11、12 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 16、20"]:::gate
  U01["U01 分开决定和最终处置"]:::a
  G --> U01
  U02["U02 核验结项读数"]:::a
  U01 --> U02
  U03["U03 呈现接受后交接"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验分开决定和最终处置，缺 错绑无写入，拒绝候选仍可待处理 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27。独立票组、待办和尝试。禁止替代人工接受。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：分开决定和最终处置 → 核验结项读数 → 呈现接受后交接。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/personal-agent/repository.ts`](../../../packages/core/src/personal-agent/repository.ts#L117) | `createInvoiceWorkRepository` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/cloud-invoice-review.tsx`](../../../apps/desktop/renderer/src/cloud-invoice-review.tsx#L29) | `CloudInvoiceReview` · U03 |
| F03 | 核对后修改 | [`apps/cloud-desktop-review.ts`](../../../apps/cloud-desktop-review.ts#L14) | `CloudDesktopReview` · U02 |
| F04 | 拟新增目录 | `apps/web/src/disposition/` | `DispositionPanel` · U03 |
| F05 | 拟新增目录 | `apps/web-api/src/disposition/` | `disposeItem` · U02 |
| F06 | 拟新增文件 | `tests/finance/item-disposition.integration.test.ts` | `FM-026 行为用例` · U01、U02、U03 |

3 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 分开决定和最终处置

- Depends on: 核对 FM-016、FM-020 和本章准入，留存 B 的原始退出码。
- AC: FM-026-AC-01、FM-026-AC-02、FM-026-AC-07、FM-026-AC-08。
- Files: F01、F06 · `packages/core/src/personal-agent/repository.ts`、`tests/finance/item-disposition.integration.test.ts`。核对 `createInvoiceWorkRepository` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察分开决定和最终处置。演示用 outcome 判断完成，主仓普通拒绝候选后该票仍待最终处置，所有票都处置也可能仍有在途写入。
- [x] Build：验证原候选、接受请求和当前条目，拒绝与排除要求独立理由。核对 `disposeItem` 的现有与拟议字段，先加失败断言。
- [x] Observable result：错绑无写入，拒绝候选仍可待处理。
- [x] Unit：FM-026-TC-02，按 T 使用 `tests/finance/item-disposition.integration.test.ts`。错绑无写入，拒绝候选仍可待处理。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-026-TC-17。从「分开决定和最终处置」触发一次并观察「错绑无写入，拒绝候选仍可待处理」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测处置至结项可见时间及重复结项次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，错票、错版本、缺凭据或仅拒绝候选均不得当作已完成。重发原处置返回同一回执，在途执行未收口时禁止结项。 检查 U01/after。
- [x] Commit/PR：FM-026-U01「分开决定和最终处置」关联 FM-026，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 核验结项读数

- Depends on: FM-026-U01 的 错绑无写入，拒绝候选仍可待处理。
- AC: FM-026-AC-01、FM-026-AC-03、FM-026-AC-07、FM-026-AC-08、FM-026-AC-10、FM-026-AC-11。
- Files: F03、F05、F06 · `apps/cloud-desktop-review.ts`、`apps/web-api/src/disposition/`、`tests/finance/item-disposition.integration.test.ts`。核对 `CloudDesktopReview` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察核验结项读数。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：同一版本核对未处置条目和未提交效果，重复处置回原凭据。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：全部已处置但在途为一时仍不能结项。
- [x] Unit：FM-026-TC-03，按 T 使用 `tests/finance/item-disposition.integration.test.ts`。全部已处置但在途为一时仍不能结项。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-026-TC-18。从「核验结项读数」触发一次并观察「全部已处置但在途为一时仍不能结项」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测处置至结项可见时间及重复结项次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，候选决定、条目最终处置、事项完成是三组事实，重复处置核对原意图。 检查 U02/after。
- [x] Commit/PR：FM-026-U02「核验结项读数」关联 FM-026，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 呈现接受后交接

- Depends on: FM-026-U02 的 全部已处置但在途为一时仍不能结项。
- AC: FM-026-AC-01、FM-026-AC-04、FM-026-AC-05、FM-026-AC-06、FM-026-AC-07、FM-026-AC-08、FM-026-AC-09、FM-026-AC-10、FM-026-AC-11、FM-026-AC-12。
- Files: F02、F04、F06 · `apps/desktop/renderer/src/cloud-invoice-review.tsx`、`apps/web/src/disposition/`、`tests/finance/item-disposition.integration.test.ts`。核对 `CloudInvoiceReview` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察呈现接受后交接。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：两端先接受 B 再明确关联到原票，刷新处置计数。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：第一步不增加处置数，第二步为 1/2，完成后仅结项一次。
- [x] Unit：FM-026-TC-04，按 T 使用 `tests/finance/item-disposition.integration.test.ts`。第一步不增加处置数，第二步为 1/2，完成后仅结项一次。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-026-TC-06。先拒绝一个候选并检查条目未结束。将 B 的接受记录错绑 A 应失败。正确绑定后为 A 做有理由的最终处置，保留在途提交验证仍不能结项。收口后只结项一次。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测处置至结项可见时间及重复结项次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，给 A 关联 B 的接受回执，并在未清空在途写入时请求结项。两次都必须失败，处置列表和完成时间不变。 检查 U03/after。
- [x] Commit/PR：FM-026-U03「呈现接受后交接」关联 FM-026，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-disposition.integration.test.ts`。核对 [`tests/core/storage/invoice-work-disposition.integration.test.ts`](../../../tests/core/storage/invoice-work-disposition.integration.test.ts#L63) 的 `ordinary candidate rejection leaves the fixed Work item unresolved`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/item-disposition.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/item-disposition.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 先拒绝一个候选并检查条目未结束。将 B 的接受记录错绑 A 应失败。正确绑定后为 A 做有理由的最终处置，保留在途提交验证仍不能结项。收口后只结项一次。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察处置至结项可见时间及重复结项次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-disposition.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：A、B 分别持有不同候选和接受回执，一条在途写入。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-026/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-026/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-026-TC-01 | FM-026-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「ordinary candidate rejection leaves the fixed Work item unresolved」与当前入口，记录输入与原始结果 | 现象可归到 InvoiceWorkDispositionDecisionSchema 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-026-TC-01/` | 隔离验证，见记录 |
| FM-026-TC-02 | FM-026-AC-02 | U01 | Unit · T | 验证原候选、接受请求和当前条目，拒绝与排除要求独立理由 | 错绑无写入，拒绝候选仍可待处理 | 核对分开决定和最终处置前后的输入、输出和对象数量 | `U01/FM-026-TC-02/` | 隔离验证，见记录 |
| FM-026-TC-03 | FM-026-AC-03 | U02 | Integration · T | 同一版本核对未处置条目和未提交效果，重复处置回原凭据 | 全部已处置但在途为一时仍不能结项 | 核对核验结项读数前后的输入、输出和对象数量 | `U02/FM-026-TC-03/` | 隔离验证，见记录 |
| FM-026-TC-04 | FM-026-AC-04 | U03 | Integration · T | 两端先接受 B 再明确关联到原票，刷新处置计数 | 第一步不增加处置数，第二步为 1/2，完成后仅结项一次 | 核对呈现接受后交接前后的输入、输出和对象数量 | `U03/FM-026-TC-04/` | 隔离验证，见记录 |
| FM-026-TC-05 | FM-026-AC-05 | U03 | Regression · T | 给 A 关联 B 的接受回执，并在未清空在途写入时请求结项。两次都必须失败，处置列表和完成时间不变。 | 错票、错版本、缺凭据或仅拒绝候选均不得当作已完成。重发原处置返回同一回执，在途执行未收口时禁止结项。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-026-TC-05/` | 隔离验证，见记录 |
| FM-026-TC-06 | FM-026-AC-06 | U03 | Live · L | 先拒绝一个候选并检查条目未结束。将 B 的接受记录错绑 A 应失败。正确绑定后为 A 做有理由的最终处置，保留在途提交验证仍不能结项。收口后只结项一次。 | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 | 给 A 关联 B 的接受回执，并在未清空在途写入时请求结项。两次都必须失败，处置列表和完成时间不变。 | `U03/FM-026-TC-06/` | 隔离验证，见记录 |
| FM-026-TC-07 | FM-026-AC-07 | U03 | Performance · P | 处置至结项可见时间及重复结项次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-026-TC-07/` | 隔离验证，见记录 |
| FM-026-TC-08 | FM-026-AC-08 | U01 | Contract · T | 核对 disposeItem(input:InvoiceWorkDisposeItemRequest) → InvoiceWorkDisposeItemReceipt 的输入类型与响应分支。B 的接受凭据不能处置 A。候选拒绝后条目仍未完成，在途任务未结束不得结项。 | 候选决定、条目最终处置、事项完成是三组事实，重复处置核对原意图。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-026-TC-08/` | 隔离验证，见记录 |
| FM-026-TC-09 | FM-026-AC-09 | U03 | UI · T | 逐票最终裁决：submitDisposition，另触发取消或失权 | 先接受再关联才计入已处置，未决效果仍阻止结项 | 复核容器持有原接受凭据，失效时清除关联选择 | `U03/FM-026-TC-09/` | 隔离验证，见记录 |
| FM-026-TC-10 | FM-026-AC-09 | U03 | Live · L | 用真实终端复核 DispositionPanel，记录对照变体、焦点、回退和重连 | FM-026.01、FM-026.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-026-TC-10/` | 隔离验证，见记录 |
| FM-026-TC-11 | FM-026-AC-10 | U02 | Contract · T | FM-026.01 POST /api/v1/works/{workId}/items/{itemId}/disposition。按原规格样例发送，角色为复核人，原请求键 K、当前版本 V | 200 workId:Id itemId:Id revision:Rev disposition:accepted/rejected/excluded。接受时以 decisionRef 取回服务端原接受请求。其他分支必须填原因 | 只允许受理该次意图 | `U02/FM-026-TC-11/` | 隔离验证，见记录 |
| FM-026-TC-12 | FM-026-AC-10 | U03 | Integration · L | FM-026.01 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-026-TC-12/` | 隔离验证，见记录 |
| FM-026-TC-13 | FM-026-AC-11 | U02 | Contract · T | FM-026.02 GET /api/v1/works/{workId}/closure。按原规格样例发送，角色为财务，按登录或只读条件 | 200 unresolved:Rev pendingWrites:Rev closed:Bool。读取已提交事实。计数未清零或执行未收口不得标为完成 | 读取不新增业务记录 | `U02/FM-026-TC-13/` | 隔离验证，见记录 |
| FM-026-TC-14 | FM-026-AC-11 | U03 | Integration · L | FM-026.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-026-TC-14/` | 隔离验证，见记录 |
| FM-026-TC-15 | FM-026-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.disposeItem 走 flowmate:invoice-work-dispose-item，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 逐票处置 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-026-TC-15/` | 隔离验证，见记录 |
| FM-026-TC-16 | FM-026-AC-12 | U03 | Contract · L | C08 invoice_work_dispose_item。共有 · 关联已确认接受回执，或带原因最终拒绝、排除 | 仅普通拒绝候选不能关闭该票。另一候选的凭证拒绝 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-026-TC-16/` | 隔离验证，见记录 |
| FM-026-TC-17 | FM-026-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「分开决定和最终处置」的输入，保留原调用与目标身份 | 错绑无写入，拒绝候选仍可待处理 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-026-TC-17/` | 隔离验证，见记录 |
| FM-026-TC-18 | FM-026-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「核验结项读数」的输入，保留原调用与目标身份 | 全部已处置但在途为一时仍不能结项 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-026-TC-18/` | 隔离验证，见记录 |
| FM-026-TC-19 | FM-026-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用 disposeItem，精确关联 candidateRef 与原 acceptRequest。最终拒绝和排除分别记录理由。向台账和事项列表返回逐票处置及未收口原因。 | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-026-TC-19/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-026-AC-01 | B · TC-01、R · TC-19 | 可验证的最终处置与结项。错绑无写入，拒绝候选和未收口写入均不能提前结项。 | `U01/FM-026-TC-01/` | 隔离验证，见记录 |
| FM-026-AC-02 | T · TC-02、L · TC-17 | 错绑无写入，拒绝候选仍可待处理 | `U01/FM-026-TC-02/` | 隔离验证，见记录 |
| FM-026-AC-03 | T · TC-03、L · TC-18 | 全部已处置但在途为一时仍不能结项 | `U02/FM-026-TC-03/` | 隔离验证，见记录 |
| FM-026-AC-04 | T · TC-04 | 第一步不增加处置数，第二步为 1/2，完成后仅结项一次 | `U03/FM-026-TC-04/` | 隔离验证，见记录 |
| FM-026-AC-05 | T · TC-05 | 给 A 关联 B 的接受回执，并在未清空在途写入时请求结项。两次都必须失败，处置列表和完成时间不变。 | `U03/FM-026-TC-05/` | 隔离验证，见记录 |
| FM-026-AC-06 | L · TC-06 | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 候选决定、条目最终处置、事项完成是三组事实，重复处置核对原意图。 | `U03/FM-026-TC-06/` | 隔离验证，见记录 |
| FM-026-AC-07 | P · TC-07 | 在原业务约束内测量处置至结项可见时间及重复结项次数，对比同场景基线。 | `U03/FM-026-TC-07/` | 隔离验证，见记录 |
| FM-026-AC-08 | T · TC-08、T · TC-15 | B 的接受凭据不能处置 A。候选拒绝后条目仍未完成，在途任务未结束不得结项。 | `U01/FM-026-TC-08/` | 隔离验证，见记录 |
| FM-026-AC-09 | T · TC-09、L · TC-10 | 先接受再关联才计入已处置，未决效果仍阻止结项 | `U03/FM-026-TC-09/` | 隔离验证，见记录 |
| FM-026-AC-10 | T · TC-11、L · TC-12 | 逐票最终处置。接受时以 decisionRef 取回服务端原接受请求。其他分支必须填原因 | `U02/FM-026-TC-11/` | 隔离验证，见记录 |
| FM-026-AC-11 | T · TC-13、L · TC-14 | 核对结项。读取已提交事实。计数未清零或执行未收口不得标为完成 | `U02/FM-026-TC-13/` | 隔离验证，见记录 |
| FM-026-AC-12 | L · TC-16 | invoice_work_dispose_item · 仅普通拒绝候选不能关闭该票。另一候选的凭证拒绝 | `U03/FM-026-TC-16/` | 隔离验证，见记录 |

**本版回归。** 为 62 保留可回查的 dispositionRequestId。候选拒绝不构成有效费用。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：逐票最终裁决。核对 `disposeItem` 及 FM-026.01、FM-026.02 的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-026/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 逐票处置结果不一致 | 给 A 关联 B 的接受回执，并在未清空在途写入时请求结项。两次都必须失败，处置列表和完成时间不变。 | 阻断结项，按原票、决定与处置回执重新核对。已生效的人工决定不能用快照覆盖 | 回放原输入，确认错绑无写入，拒绝候选和未收口写入均不能提前结项。 |
| 上下游不兼容 | disposeItem 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 逐票最终裁决交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 先接受再关联才计入已处置，未决效果仍阻止结项 |

阻断结项，按原票、决定与处置回执重新核对。已生效的人工决定不能用快照覆盖。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
