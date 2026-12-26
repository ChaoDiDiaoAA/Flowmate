# PLAN — 从单票取证与金额复算生成可追溯候选

> 任务 ID: FM-015 | 任务规格：[FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [GitHub #50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)（唯一 Issue） | 实施计划：[PLAN.md](./FM-015-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #136](https://github.com/ChaoDiDiaoAA/Flowmate/pull/136) · 7ea7e3b<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L424) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane I · 发票业务负责人 · 随 W3 汇合（FM-022） · 验证排位 14 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留单票候选的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 14、03。同轮隔离验证为 无。

- 目标：FM-015-AC-01 · 有证据的单票候选。缺税号保持未知，金额能复算，保存成功才出现候选 ID。
- 不做：不正式接受、自动入账、增加模型供应商。
- 当前实现证据：[`packages/employee-invoice/src/tools/save_invoice_candidate.ts`](../../../packages/employee-invoice/src/tools/save_invoice_candidate.ts#L7) 的 `saveInvoiceCandidate`（L7）。同时检查[关联引用 packages/contracts/src/invoice.ts:559](../../../packages/contracts/src/invoice.ts#L559)。 样例能展示合计，真实候选必须对应授权资料与成功保存的工具回执。
- 已确定方案：保留主仓发票工具与 AgentSession。区分只读问答和保存候选。按原件页和字段复算，核验实际工具结果、版本与候选 ID。经办人按权限只能查看或提请复核。
- 受理与结果：`checkInvoice(jobId:Id, document:Doc, goalMode:answer/save-candidate) → Accepted`。拟议端口，非已实现声明。单票使用既有受理机制及受限会话，工具由运行时按授权装配。calculate_invoice_amounts 只复算，save_invoice_candidate 需明确保存意图并取得候选回执。
- 边界：缺销售方税号不借用购买方字段。校验通过不代表保存成功。工具中止、证据错页或重复请求时不出现虚假成功。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：calculate_invoice_amounts 只读复算，save_invoice_candidate 需要明确保存意图及工具回执。复用当前工具 Schema。问答不调用保存，未返回候选 ID 不能显示已入库。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-015 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-015-AC-01 | [原文 L29](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L29) | 有证据的单票候选。缺税号保持未知，金额能复算，保存成功才出现候选 ID。 | U01、U02、U03 | TC-01、TC-28 |
| FM-015-AC-02 | [原文 L29](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L29) | 总额为 113.00 和 226.00，A 销方税号保持未知 | U01 | TC-02、TC-26 |
| FM-015-AC-03 | [原文 L31](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L31) | 仅问答无新增候选，重复保存只保留一次 | U02 | TC-03、TC-27 |
| FM-015-AC-04 | [原文 L82](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L82) | 保存未知不显示成功，候选未接受不能导出 | U03 | TC-04 |
| FM-015-AC-05 | [原文 L85](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L85) | 给 A 只提供购买方税号，再让候选保存工具中止。销售方税号必须为空，不能显示候选已保存或新增持久版本。 | U03 | TC-05 |
| FM-015-AC-06 | [原文 L84](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L84) | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。 按任务和原调用绑定候选及证据位置。读操作和保存操作分别统计。 | U03 | TC-06 |
| FM-015-AC-07 | [原文 L69](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L69) | 在原业务约束内测量复算至候选回执耗时、每份输入的保存调用数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-015-AC-08 | [原文 L32](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L32) | 同一问题先只读再保存。核对 100＋13 和 200＋26，只有保存调用可增加候选，失败不显示已保存。 | U01、U02、U03 | TC-08、TC-15、TC-16 |
| FM-015-AC-09 | [原文 L72](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L72) | 只读问答不生成候选，保存缺回执显示待查 | U03 | TC-09、TC-10 |
| FM-015-AC-10 | [原文 L49](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L49) | 单票核查。提问者只允许 answer。按原业务会话和工具结果追踪，保存结果另查 | U02、U03 | TC-11、TC-12 |
| FM-015-AC-11 | [原文 L50](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L50) | 查候选版本。只含已保存版本，不能用模型文字补造候选 | U02、U03 | TC-13、TC-14 |
| FM-015-AC-12 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S1 · 区分购销方，缺少的销售方信息保持待核验 | U03 | TC-17 |
| FM-015-AC-13 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S74 · 100＋13 为 113 元，缺失的销方税号保持未知 | U03 | TC-18 |
| FM-015-AC-14 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S75 · 区分只读核验与明确人工接受，缺件不臆补 | U03 | TC-19 |
| FM-015-AC-15 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S76 · 销方税号未载明，不以买方字段替换 | U03 | TC-20 |
| FM-015-AC-16 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S77 · 区分原件版本和独立补充说明 | U03 | TC-21 |
| FM-015-AC-17 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S78 · 200＋26 为 226 元，实际缺项逐一核实 | U03 | TC-22 |
| FM-015-AC-18 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S79 · B 的含税金额为 226 元并能查到工具依据 | U03 | TC-23 |
| FM-015-AC-19 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S80 · 只使用 B 原件的销方栏，附原始引用 | U03 | TC-24 |
| FM-015-AC-20 | [原文 L17](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L17) | S81 · 按 B-002 原件给出销售方，不能引用 A-001 | U03 | TC-25 |

**前端交接 · 桌面、B 端、C 端、手机 · 单票问答与候选**

- 组件化。拟用 `InvoiceCheck(jobId:Id, calls:Call[], result?:Candidate, requestCheck)`。页面持有请求号，取消旧读取，已受理写命令继续按原号查。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/invoice-page.tsx、apps/web/src/invoice-check/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-015.01、FM-015.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。逐步回传 100 个结果块，检查其他票是否重绘。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/invoice-candidates.integration.test.ts` 中断言只读问答不生成候选，保存缺回执显示待查。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md#L47)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-015.01 单票核查 | `POST /api/v1/jobs/{jobId}/checks` | 财务或获准提问者 · K | `document:Doc question:Prompt goalMode:answer/save-candidate` | `202 inputId:Id sessionId:Id runId:Id` |
| FM-015.02 查候选版本 | `GET /api/v1/jobs/{jobId}/candidates` | 财务 · — | `Page` | `200 items:Candidate[] next:Cursor~` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)、[FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) · [FM-014 计划](./FM-014-PLAN.md) | 按版本重开原件和处理历史 | 同一引用切换页面后位置不变，失权后原文不可见。 | `docs/verification/issue-FM-014/contracts/` |
| [FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) · [FM-003 计划](./FM-003-PLAN.md) | 四种可选能力的可复现实验 | available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 | `docs/verification/issue-FM-003/baseline/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 校准金额与依据 | [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) | W3 | FM-014、FM-003 | F02、F06 | 01、02、07、08 | 1 |
| U02 · 限制候选写入 | [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) | W3 | U01 | F01、F05、F06 | 01、03、07、08、10、11 | 2 |
| U03 · 反馈受理与持久结果 | [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) | W3 | U02 | F03、F04、F06 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 14、03"]:::gate
  U01["U01 校准金额与依据"]:::a
  G --> U01
  U02["U02 限制候选写入"]:::a
  U01 --> U02
  U03["U03 反馈受理与持久结果"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验校准金额与依据，缺 总额为 113.00 和 226.00，A 销方税号保持未知 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：12 接收实验 → 13–17 版本、证据、候选、决定、交付 → F、B。独立材料根及导出目录。不改事项协调器。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：校准金额与依据 → 限制候选写入 → 反馈受理与持久结果。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/employee-invoice/src/tools/save_invoice_candidate.ts`](../../../packages/employee-invoice/src/tools/save_invoice_candidate.ts#L7) | `saveInvoiceCandidate` · U02 |
| F02 | 核对后修改 | [`packages/employee-invoice/src/tools/calculate_invoice_amounts.ts`](../../../packages/employee-invoice/src/tools/calculate_invoice_amounts.ts#L5) | `calculateInvoiceAmounts` · U01 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/invoice-page.tsx`](../../../apps/desktop/renderer/src/invoice-page.tsx#L96) | `InvoicesPage` · U03 |
| F04 | 拟新增目录 | `apps/web/src/invoice-check/` | `InvoiceCheck` · U03 |
| F05 | 拟新增目录 | `apps/web-api/src/invoice-check/` | `checkInvoice` · U02 |
| F06 | 拟新增文件 | `tests/finance/invoice-candidates.integration.test.ts` | `FM-015 行为用例` · U01、U02、U03 |

3 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 校准金额与依据

- Depends on: 核对 FM-014、FM-003 和本章准入，留存 B 的原始退出码。
- AC: FM-015-AC-01、FM-015-AC-02、FM-015-AC-07、FM-015-AC-08。
- Files: F02、F06 · `packages/employee-invoice/src/tools/calculate_invoice_amounts.ts`、`tests/finance/invoice-candidates.integration.test.ts`。核对 `calculateInvoiceAmounts` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察校准金额与依据。样例能展示合计，真实候选必须对应授权资料与成功保存的工具回执。
- [x] Build：按十进制输入及字段来源复算，验证页码与购销方角色。核对 `checkInvoice` 的现有与拟议字段，先加失败断言。
- [x] Observable result：总额为 113.00 和 226.00，A 销方税号保持未知。
- [x] Unit：FM-015-TC-02，按 T 使用 `tests/finance/invoice-candidates.integration.test.ts`。总额为 113.00 和 226.00，A 销方税号保持未知。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-015-TC-26。从「校准金额与依据」触发一次并观察「总额为 113.00 和 226.00，A 销方税号保持未知」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测复算至候选回执耗时、每份输入的保存调用数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，缺销售方税号不借用购买方字段。校验通过不代表保存成功。工具中止、证据错页或重复请求时不出现虚假成功。 检查 U01/after。
- [x] Commit/PR：FM-015-U01「校准金额与依据」关联 FM-015，高风险，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 限制候选写入

- Depends on: FM-015-U01 的 总额为 113.00 和 226.00，A 销方税号保持未知。
- AC: FM-015-AC-01、FM-015-AC-03、FM-015-AC-07、FM-015-AC-08、FM-015-AC-10、FM-015-AC-11。
- Files: F01、F05、F06 · `packages/employee-invoice/src/tools/save_invoice_candidate.ts`、`apps/web-api/src/invoice-check/`、`tests/finance/invoice-candidates.integration.test.ts`。核对 `saveInvoiceCandidate` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察限制候选写入。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：把 answer 与 save-candidate 分开，核对原工具调用和回执后再发布候选号。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：仅问答无新增候选，重复保存只保留一次。
- [x] Unit：FM-015-TC-03，按 T 使用 `tests/finance/invoice-candidates.integration.test.ts`。仅问答无新增候选，重复保存只保留一次。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-015-TC-27。从「限制候选写入」触发一次并观察「仅问答无新增候选，重复保存只保留一次」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测复算至候选回执耗时、每份输入的保存调用数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，按任务和原调用绑定候选及证据位置。读操作和保存操作分别统计。 检查 U02/after。
- [x] Commit/PR：FM-015-U02「限制候选写入」关联 FM-015，高风险，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 反馈受理与持久结果

- Depends on: FM-015-U02 的 仅问答无新增候选，重复保存只保留一次。
- AC: FM-015-AC-01、FM-015-AC-04、FM-015-AC-05、FM-015-AC-06、FM-015-AC-07、FM-015-AC-08、FM-015-AC-09、FM-015-AC-10、FM-015-AC-11、FM-015-AC-12、FM-015-AC-13、FM-015-AC-14、FM-015-AC-15、FM-015-AC-16、FM-015-AC-17、FM-015-AC-18、FM-015-AC-19、FM-015-AC-20。
- Files: F03、F04、F06 · `apps/desktop/renderer/src/invoice-page.tsx`、`apps/web/src/invoice-check/`、`tests/finance/invoice-candidates.integration.test.ts`。核对 `InvoicesPage` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察反馈受理与持久结果。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：区分输入已受理、工具失败和已保存，失联按原操作读取。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：保存未知不显示成功，候选未接受不能导出。
- [x] Unit：FM-015-TC-04，按 T 使用 `tests/finance/invoice-candidates.integration.test.ts`。保存未知不显示成功，候选未接受不能导出。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-015-TC-06。对 A、B 两票执行问答再发起获准的保存，核对 100＋13、200＋26、原件页和工具调用。重送同一请求，候选不重复。仅问答时无新候选，保存后仍不能直接交付。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测复算至候选回执耗时、每份输入的保存调用数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，给 A 只提供购买方税号，再让候选保存工具中止。销售方税号必须为空，不能显示候选已保存或新增持久版本。 检查 U03/after。
- [x] Commit/PR：FM-015-U03「反馈受理与持久结果」关联 FM-015，常规，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/employee-invoice/owner.integration.test.ts`。核对 [`tests/employee-invoice/owner.integration.test.ts`](../../../tests/employee-invoice/owner.integration.test.ts#L87) 的 `Invoice material reads wait for the owner and use its repository and original content`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/invoice-candidates.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/invoice-candidates.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 对 A、B 两票执行问答再发起获准的保存，核对 100＋13、200＋26、原件页和工具调用。重送同一请求，候选不重复。仅问答时无新候选，保存后仍不能直接交付。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察复算至候选回执耗时、每份输入的保存调用数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/employee-invoice/owner.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：A 仅有买方税号、B 完整，金额分别为 100＋13、200＋26。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-015/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-015/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-015-TC-01 | FM-015-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「Invoice material reads wait for the owner and use its repository and original content」与当前入口，记录输入与原始结果 | 现象可归到 saveInvoiceCandidate 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-015-TC-01/` | PASS（隔离核查实测） |
| FM-015-TC-02 | FM-015-AC-02 | U01 | Unit · T | 按十进制输入及字段来源复算，验证页码与购销方角色 | 总额为 113.00 和 226.00，A 销方税号保持未知 | 核对校准金额与依据前后的输入、输出和对象数量 | `U01/FM-015-TC-02/` | PASS（隔离核查实测） |
| FM-015-TC-03 | FM-015-AC-03 | U02 | Integration · T | 把 answer 与 save-candidate 分开，核对原工具调用和回执后再发布候选号 | 仅问答无新增候选，重复保存只保留一次 | 核对限制候选写入前后的输入、输出和对象数量 | `U02/FM-015-TC-03/` | PASS（隔离核查实测） |
| FM-015-TC-04 | FM-015-AC-04 | U03 | Integration · T | 区分输入已受理、工具失败和已保存，失联按原操作读取 | 保存未知不显示成功，候选未接受不能导出 | 核对反馈受理与持久结果前后的输入、输出和对象数量 | `U03/FM-015-TC-04/` | PASS（隔离核查实测） |
| FM-015-TC-05 | FM-015-AC-05 | U03 | Regression · T | 给 A 只提供购买方税号，再让候选保存工具中止。销售方税号必须为空，不能显示候选已保存或新增持久版本。 | 缺销售方税号不借用购买方字段。校验通过不代表保存成功。工具中止、证据错页或重复请求时不出现虚假成功。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-015-TC-05/` | PASS（隔离核查实测） |
| FM-015-TC-06 | FM-015-AC-06 | U03 | Live · L | 对 A、B 两票执行问答再发起获准的保存，核对 100＋13、200＋26、原件页和工具调用。重送同一请求，候选不重复。仅问答时无新候选，保存后仍不能直接交付。 | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。 | 给 A 只提供购买方税号，再让候选保存工具中止。销售方税号必须为空，不能显示候选已保存或新增持久版本。 | `U03/FM-015-TC-06/` | PASS（隔离核查实测） |
| FM-015-TC-07 | FM-015-AC-07 | U03 | Performance · P | 复算至候选回执耗时、每份输入的保存调用数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-015-TC-07/` | PASS（隔离核查实测） |
| FM-015-TC-08 | FM-015-AC-08 | U01 | Contract · T | 核对 checkInvoice(jobId:Id, document:Doc, goalMode:answer/save-candidate) → Accepted 的输入类型与响应分支。同一问题先只读再保存。核对 100＋13 和 200＋26，只有保存调用可增加候选，失败不显示已保存。 | 按任务和原调用绑定候选及证据位置。读操作和保存操作分别统计。 | 错误不能绕过 发票业务负责人 的写入边界 | `U01/FM-015-TC-08/` | PASS（隔离核查实测） |
| FM-015-TC-09 | FM-015-AC-09 | U03 | UI · T | 单票问答与候选：requestCheck，另触发取消或失权 | 只读问答不生成候选，保存缺回执显示待查 | 页面持有请求号，取消旧读取，已受理写命令继续按原号查 | `U03/FM-015-TC-09/` | PASS（隔离核查实测） |
| FM-015-TC-10 | FM-015-AC-09 | U03 | Live · L | 用真实终端复核 InvoiceCheck，记录对照变体、焦点、回退和重连 | FM-015.01、FM-015.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-015-TC-10/` | PASS（隔离核查实测） |
| FM-015-TC-11 | FM-015-AC-10 | U02 | Contract · T | FM-015.01 POST /api/v1/jobs/{jobId}/checks。按原规格样例发送，角色为财务或获准提问者，原请求键 K | 202 inputId:Id sessionId:Id runId:Id。提问者只允许 answer。按原业务会话和工具结果追踪，保存结果另查 | 只允许受理该次意图 | `U02/FM-015-TC-11/` | PASS（隔离核查实测） |
| FM-015-TC-12 | FM-015-AC-10 | U03 | Integration · L | FM-015.01 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-015-TC-12/` | PASS（隔离核查实测） |
| FM-015-TC-13 | FM-015-AC-11 | U02 | Contract · T | FM-015.02 GET /api/v1/jobs/{jobId}/candidates。按原规格样例发送，角色为财务，按登录或只读条件 | 200 items:Candidate[] next:Cursor~。只含已保存版本，不能用模型文字补造候选 | 读取不新增业务记录 | `U02/FM-015-TC-13/` | PASS（隔离核查实测） |
| FM-015-TC-14 | FM-015-AC-11 | U03 | Integration · L | FM-015.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-015-TC-14/` | PASS（隔离核查实测） |
| FM-015-TC-15 | FM-015-AC-08 | U03 | Contract · T | 由 window.flowmate.startTask 走 flowmate:start-task，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 单票候选 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-015-TC-15/` | PASS（隔离核查实测） |
| FM-015-TC-16 | FM-015-AC-08 | U03 | Contract · T | 由 window.flowmate.listJobCandidates 走 flowmate:list-job-candidates，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 单票候选 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-015-TC-16/` | PASS（隔离核查实测） |
| FM-015-TC-17 | FM-015-AC-12 | U03 | E2E · L | S1 财务组 · 12 月复核。核对销售方信息。 | 区分购销方，缺少的销售方信息保持待核验 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-17/` | PASS（隔离核查实测） |
| FM-015-TC-18 | FM-015-AC-13 | U03 | E2E · L | S74 A-001 · 这张票的金额相符吗？还缺什么？。这张票的金额相符吗？还缺什么？ | 100＋13 为 113 元，缺失的销方税号保持未知 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-18/` | PASS（隔离核查实测） |
| FM-015-TC-19 | FM-015-AC-14 | U03 | E2E · L | S75 A-001 · 为什么不能直接接受？。为什么不能直接接受？ | 区分只读核验与明确人工接受，缺件不臆补 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-19/` | PASS（隔离核查实测） |
| FM-015-TC-20 | FM-015-AC-15 | U03 | E2E · L | S76 A-001 · 原件中能找到销售方税号吗？。原件中能找到销售方税号吗？ | 销方税号未载明，不以买方字段替换 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-20/` | PASS（隔离核查实测） |
| FM-015-TC-21 | FM-015-AC-16 | U03 | E2E · L | S77 A-001 · 请列出原件和补充说明的区别。。请列出原件和补充说明的区别。 | 区分原件版本和独立补充说明 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-21/` | PASS（隔离核查实测） |
| FM-015-TC-22 | FM-015-AC-17 | U03 | E2E · L | S78 B-002 · 这张票的金额相符吗？还缺什么？。这张票的金额相符吗？还缺什么？ | 200＋26 为 226 元，实际缺项逐一核实 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-22/` | PASS（隔离核查实测） |
| FM-015-TC-23 | FM-015-AC-18 | U03 | E2E · L | S79 B-002 · 请复算这张票的价税合计。。请复算这张票的价税合计。 | B 的含税金额为 226 元并能查到工具依据 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-23/` | PASS（隔离核查实测） |
| FM-015-TC-24 | FM-015-AC-19 | U03 | E2E · L | S80 B-002 · 原件中能找到销售方税号吗？。原件中能找到销售方税号吗？ | 只使用 B 原件的销方栏，附原始引用 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-24/` | PASS（隔离核查实测） |
| FM-015-TC-25 | FM-015-AC-20 | U03 | E2E · L | S81 B-002 · 这张票的销售方是谁？。这张票的销售方是谁？ | 按 B-002 原件给出销售方，不能引用 A-001 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-015-TC-25/` | PASS（隔离核查实测） |
| FM-015-TC-26 | FM-015-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「校准金额与依据」的输入，保留原调用与目标身份 | 总额为 113.00 和 226.00，A 销方税号保持未知 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-015-TC-26/` | PASS（隔离核查实测） |
| FM-015-TC-27 | FM-015-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「限制候选写入」的输入，保留原调用与目标身份 | 仅问答无新增候选，重复保存只保留一次 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-015-TC-27/` | PASS（隔离核查实测） |
| FM-015-TC-28 | FM-015-AC-01 | U03 | Regression · R | 从基线入口重新驱动：保留主仓发票工具与 AgentSession。区分只读问答和保存候选。按原件页和字段复算，核验实际工具结果、版本与候选 ID。经办人按权限只能查看或提请复核。 | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-015-TC-28/` | PASS（隔离核查实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-015-AC-01 | B · TC-01、R · TC-28 | 有证据的单票候选。缺税号保持未知，金额能复算，保存成功才出现候选 ID。 | `U01/FM-015-TC-01/` | PASS（隔离核查实测） |
| FM-015-AC-02 | T · TC-02、L · TC-26 | 总额为 113.00 和 226.00，A 销方税号保持未知 | `U01/FM-015-TC-02/` | PASS（隔离核查实测） |
| FM-015-AC-03 | T · TC-03、L · TC-27 | 仅问答无新增候选，重复保存只保留一次 | `U02/FM-015-TC-03/` | PASS（隔离核查实测） |
| FM-015-AC-04 | T · TC-04 | 保存未知不显示成功，候选未接受不能导出 | `U03/FM-015-TC-04/` | PASS（隔离核查实测） |
| FM-015-AC-05 | T · TC-05 | 给 A 只提供购买方税号，再让候选保存工具中止。销售方税号必须为空，不能显示候选已保存或新增持久版本。 | `U03/FM-015-TC-05/` | PASS（隔离核查实测） |
| FM-015-AC-06 | L · TC-06 | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。 按任务和原调用绑定候选及证据位置。读操作和保存操作分别统计。 | `U03/FM-015-TC-06/` | PASS（隔离核查实测） |
| FM-015-AC-07 | P · TC-07 | 在原业务约束内测量复算至候选回执耗时、每份输入的保存调用数，对比同场景基线。 | `U03/FM-015-TC-07/` | PASS（隔离核查实测） |
| FM-015-AC-08 | T · TC-08、T · TC-15、T · TC-16 | 同一问题先只读再保存。核对 100＋13 和 200＋26，只有保存调用可增加候选，失败不显示已保存。 | `U01/FM-015-TC-08/` | PASS（隔离核查实测） |
| FM-015-AC-09 | T · TC-09、L · TC-10 | 只读问答不生成候选，保存缺回执显示待查 | `U03/FM-015-TC-09/` | PASS（隔离核查实测） |
| FM-015-AC-10 | T · TC-11、L · TC-12 | 单票核查。提问者只允许 answer。按原业务会话和工具结果追踪，保存结果另查 | `U02/FM-015-TC-11/` | PASS（隔离核查实测） |
| FM-015-AC-11 | T · TC-13、L · TC-14 | 查候选版本。只含已保存版本，不能用模型文字补造候选 | `U02/FM-015-TC-13/` | PASS（隔离核查实测） |
| FM-015-AC-12 | L · TC-17 | S1 · 区分购销方，缺少的销售方信息保持待核验 | `U03/FM-015-TC-17/` | PASS（隔离核查实测） |
| FM-015-AC-13 | L · TC-18 | S74 · 100＋13 为 113 元，缺失的销方税号保持未知 | `U03/FM-015-TC-18/` | PASS（隔离核查实测） |
| FM-015-AC-14 | L · TC-19 | S75 · 区分只读核验与明确人工接受，缺件不臆补 | `U03/FM-015-TC-19/` | PASS（隔离核查实测） |
| FM-015-AC-15 | L · TC-20 | S76 · 销方税号未载明，不以买方字段替换 | `U03/FM-015-TC-20/` | PASS（隔离核查实测） |
| FM-015-AC-16 | L · TC-21 | S77 · 区分原件版本和独立补充说明 | `U03/FM-015-TC-21/` | PASS（隔离核查实测） |
| FM-015-AC-17 | L · TC-22 | S78 · 200＋26 为 226 元，实际缺项逐一核实 | `U03/FM-015-TC-22/` | PASS（隔离核查实测） |
| FM-015-AC-18 | L · TC-23 | S79 · B 的含税金额为 226 元并能查到工具依据 | `U03/FM-015-TC-23/` | PASS（隔离核查实测） |
| FM-015-AC-19 | L · TC-24 | S80 · 只使用 B 原件的销方栏，附原始引用 | `U03/FM-015-TC-24/` | PASS（隔离核查实测） |
| FM-015-AC-20 | L · TC-25 | S81 · 按 B-002 原件给出销售方，不能引用 A-001 | `U03/FM-015-TC-25/` | PASS（隔离核查实测） |

**本版回归。** 保留单票候选的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：单票问答与候选。核对 `checkInvoice` 及 FM-015.01、FM-015.02 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-015/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)、[FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 仅在未来获授权的研发 Goal 中，采用本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 单票候选结果不一致 | 给 A 只提供购买方税号，再让候选保存工具中止。销售方税号必须为空，不能显示候选已保存或新增持久版本。 | 停止保存分支，保留已确认候选与原调用，查清未知回执后再开放写入 | 回放原输入，确认缺税号保持未知，金额能复算，保存成功才出现候选 ID。 |
| 上下游不兼容 | checkInvoice 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 单票问答与候选交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 只读问答不生成候选，保存缺回执显示待查 |

停止保存分支，保留已确认候选与原调用，查清未知回执后再开放写入。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-003、014 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。随 W3 汇合（FM-022）。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
