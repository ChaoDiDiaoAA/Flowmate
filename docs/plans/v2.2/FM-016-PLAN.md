# PLAN — 保存人工复核版本并按原候选接受或拒绝

> 任务 ID: FM-016 | 任务规格：[FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [GitHub #51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)（唯一 Issue） | 实施计划：[PLAN.md](./FM-016-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #137](https://github.com/ChaoDiDiaoAA/Flowmate/pull/137) · 749b022<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L425) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane I · 发票业务负责人 · G4 交接 · 验证排位 15 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 向 26 交付冻结票面与接受回执。人工接受不等于已处置或已完成 OA 审批。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 15。同轮隔离验证为 20。

- 目标：FM-016-AC-01 · 可核验的人工决定。陈旧决定零写入，同一保存请求仅增加一个版本。
- 不做：不把拒绝候选当成最终拒绝事项、静默接受模型建议。
- 当前实现证据：[`packages/core/src/invoice-edit/service.ts`](../../../packages/core/src/invoice-edit/service.ts#L14) 的 `InvoiceEditService`（L14）。同时检查[关联引用 apps/composition.ts:234](../../../apps/composition.ts#L234)。 演示靠当前版本和页面状态控制复核。正式裁决须核对版本、字段、原始请求与人工决定。
- 已确定方案：复用版本切换、明细比较、差额和确认框。区分 Agent 填表回执、保存编辑、接受及拒绝。调用 save、accept、reject、queryOperation，历史版本保持只读。
- 受理与结果：`decideCandidate(jobId:Id, candidateId:Id, revision:Rev, dirty:Bool) → Candidate`。拟议端口，非已实现声明。保存时路径 ID 同时定位 basedOnCandidateId 和 expectedCandidateId。接受时构造 AcceptInvoiceCandidateRequest 并保存原操作，拒绝带 reason。由 InvoiceEditService 返回 candidate、job、workspace，Web 只投影获准字段。
- 边界：版本过期、未保存草稿、金额差异、缺税号或空拒绝原因时阻止相应操作。保存响应中断时只查原操作。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：填表、保存、接受、处置四组回执分开。以原候选 revision 构造操作，复核授权按票核验。没有原决定时不可把界面选中当作接受。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-016 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-016-AC-01 | [原文 L29](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L29) | 可核验的人工决定。陈旧决定零写入，同一保存请求仅增加一个版本。 | U01、U02、U03、U04 | TC-01、TC-41 |
| FM-016-AC-02 | [原文 L29](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L29) | 旧修订零写入，无改动不新增版本 | U01 | TC-02、TC-38 |
| FM-016-AC-03 | [原文 L31](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L31) | 未确认填写不转为已保存，脏表单不得接受 | U02 | TC-03、TC-39 |
| FM-016-AC-04 | [原文 L31](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L31) | 无权查看被拒，拒绝候选不会处置整项 | U03 | TC-04、TC-40 |
| FM-016-AC-05 | [原文 L113](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L113) | 有效决定只有一份，原候选和修改版本都能追溯 | U04 | TC-05 |
| FM-016-AC-06 | [原文 L116](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L116) | 用旧窗口对已更新版本填表并提交决定。检查冲突提示、原草稿和版本数，不能出现第二份有效决定。 | U04 | TC-06 |
| FM-016-AC-07 | [原文 L115](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L115) | 陈旧决定零写入，同一保存请求仅增加一个版本。 区分草稿、填表回执、保存版本和人工决定。发生并发冲突时保留原输入与最新版本。 | U04 | TC-07 |
| FM-016-AC-08 | [原文 L85](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L85) | 在原业务约束内测量单行修改至绘制时间、保存与决定各自写入次数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-016-AC-09 | [原文 L32](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L32) | 两个窗口同一修订先后决定，仅一份生效。dirty=true 拒绝接受，查回原 operationRef 不增加候选或决定。 | U01、U03、U04 | TC-09、TC-20、TC-21、TC-22、TC-23 |
| FM-016-AC-10 | [原文 L88](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L88) | 脏表单不得接受，陈旧修订保留输入，接受后未自动处置 | U02、U04 | TC-10、TC-11 |
| FM-016-AC-11 | [原文 L51](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L51) | 复核详情。返回编辑基线和 ETag。历史版本只读 | U03、U04 | TC-12、TC-13 |
| FM-016-AC-12 | [原文 L52](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L52) | 人工保存。基于路径候选保存，明细来源和行数一致。无改动返回 200 和原版本，只有新增返回 201 | U03、U04 | TC-14、TC-15 |
| FM-016-AC-13 | [原文 L53](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L53) | 明确接受。未保存编辑不能接受。保留原决定请求，供 26 比对 | U03、U04 | TC-16、TC-17 |
| FM-016-AC-14 | [原文 L54](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L54) | 拒绝候选。仅拒绝此候选。不得直接结项 | U03、U04 | TC-18、TC-19 |
| FM-016-AC-15 | [原文 L94](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L94) | invoice_work_feedback_get · 自托管按原授权拒绝，前端不伪造空结果 | U04 | TC-24 |
| FM-016-AC-16 | [原文 L95](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L95) | invoice_work_feedback_submit · 自托管继续拒绝，不增加公开写入口 | U04 | TC-25 |
| FM-016-AC-17 | [原文 L96](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L96) | cloud_review_candidate · 不可把另一票或旧 Job 的候选混进当前面板 | U04 | TC-26 |
| FM-016-AC-18 | [原文 L97](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L97) | cloud_review_open · 已处置、关闭、非当前候选均拒绝，不能当作普通 GET | U04 | TC-27 |
| FM-016-AC-19 | [原文 L98](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L98) | cloud_review_accept · 接受后票仍需明确关联处置，两个操作分开查询 | U04 | TC-28 |
| FM-016-AC-20 | [原文 L99](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L99) | cloud_review_query_accept · 返回原 accepted 版本，查无原操作不替用户接受 | U04 | TC-29 |
| FM-016-AC-21 | [原文 L100](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L100) | cloud_review_save · 返回 changed 与 sequence，已处置不能新增修改 | U04 | TC-30 |
| FM-016-AC-22 | [原文 L101](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L101) | cloud_review_query_save · 响应丢失不新增版本，内容不同不能复用原凭证 | U04 | TC-31 |
| FM-016-AC-23 | [原文 L102](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L102) | cloud_review_reject · 拒绝候选后票未最终拒绝，不自动关闭 Work | U04 | TC-32 |
| FM-016-AC-24 | [原文 L103](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L103) | cloud_review_query_reject · 查证期间不能再次修改当前候选 | U04 | TC-33 |
| FM-016-AC-25 | [原文 L17](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L17) | S67 · “销售方税号 未载明 → TESTSELLER001”“备注 空 → 人工按补充说明核对销方税号”，金额归入未变。 | U04 | TC-34 |
| FM-016-AC-26 | [原文 L17](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L17) | S68 · 先核对金额。 首行展示差额和来源，标点建议放次行，不用同等级警报。 | U04 | TC-35 |
| FM-016-AC-27 | [原文 L17](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L17) | S69 · “销售方税号待补 · 尚未填表”。分列可用字段与需复核字段，按真实规则展示是否阻断。 | U04 | TC-36 |
| FM-016-AC-28 | [原文 L17](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L17) | S71 · 有回执才显示“已保存 · 第 2 版 · 尚未接受”（基于第 1 版且有变更）。无变化时显示“未新增版本”。 | U04 | TC-37 |

**前端交接 · 桌面、B 端、获明确复核授权的 C 端与手机 · 候选差异与人工决定**

- 组件化。拟用 `CandidateDiff(draft:Draft, revision:Rev, dirty:boolean, decide)`。编辑容器保存草稿和修订，销毁表单时注销目标。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/invoice-form.ts、apps/web/src/candidate-decision/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-016.01、FM-016.02、FM-016.03、FM-016.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。200 行只改一项，比较输入到绘制与受影响行数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/review-decisions.integration.test.ts` 中断言脏表单不得接受，陈旧修订保留输入，接受后未自动处置。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md#L49)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-016.01 复核详情 | `GET /api/v1/jobs/{jobId}/candidates/{candidateId}` | 获授对应票据操作权的复核人 · — | `-` | `200 candidate:Candidate draft:Draft revision:Rev` |
| FM-016.02 人工保存 | `POST /api/v1/jobs/{jobId}/candidates/{candidateId}/revisions` | 获授对应票据操作权的复核人 · K+V | `draft:Draft lineOrigins?:Origin[]` | `201 candidate:Candidate revision:Rev` |
| FM-016.03 明确接受 | `POST /api/v1/jobs/{jobId}/candidates/{candidateId}/accept` | 获授对应票据操作权的复核人 · K+V | `dirty:False` | `200 candidate:Candidate revision:Rev decisionRef:Key` |
| FM-016.04 拒绝候选 | `POST /api/v1/jobs/{jobId}/candidates/{candidateId}/reject` | 获授对应票据操作权的复核人 · K+V | `reason:Reason` | `200 candidate:Candidate revision:Rev` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) · [FM-015 计划](./FM-015-PLAN.md) | 有证据的单票候选 | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。 | `docs/verification/issue-FM-015/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 校验候选版本 | [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | W3 | FM-015 | F01、F06 | 01、02、08、09 | 1 |
| U02 · 接回填表回执 | [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | W3 | U01 | F02、F03、F06 | 01、03、08、10 | 2 |
| U03 · 投影复核结果 | [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | W3 | U01 | F05、F04、F06 | 01、04、08、09、11、12、13、14 | 3 |
| U04 · 交叉回放决定 | [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | W3 | U02、U03 | F06 | 01、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21、22、23、24、25、26、27、28 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 15"]:::gate
  U01["U01 校验候选版本"]:::a
  G --> U01
  U02["U02 接回填表回执"]:::a
  U01 --> U02
  U03["U03 投影复核结果"]:::b
  U01 --> U03
  U04["U04 交叉回放决定"]:::verify
  U02 --> U04
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验校验候选版本，缺 旧修订零写入，无改动不新增版本 的证据不得进入依赖单元。
- 并行工作流：U02 和 U03 可在 U01 通过后独立比对。两者的公共测试文件由同一负责人串行收口。总控列出的隔离验证候选为 [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：12 接收实验 → 13–17 版本、证据、候选、决定、交付 → F、B。独立材料根及导出目录。不改事项协调器。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：校验候选版本 → 接回填表回执 → 投影复核结果 → 交叉回放决定。中间两项在末项汇合，不要求互相等待。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/invoice-edit/service.ts`](../../../packages/core/src/invoice-edit/service.ts#L119) | `createInvoiceEditService` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/invoice-form.ts`](../../../apps/desktop/renderer/src/invoice-form.ts#L43) | `createInvoiceFormState` · U02 |
| F03 | 核对后修改 | [`apps/desktop/main/invoice-form-bridge.ts`](../../../apps/desktop/main/invoice-form-bridge.ts#L7) | `invoiceFormInspectionSchema` · U02 |
| F04 | 拟新增目录 | `apps/web/src/candidate-decision/` | `CandidateDiff` · U03 |
| F05 | 拟新增目录 | `apps/web-api/src/candidate-decision/` | `decideCandidate` · U03 |
| F06 | 拟新增文件 | `tests/finance/review-decisions.integration.test.ts` | `FM-016 行为用例` · U01、U02、U03、U04 |

3 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 校验候选版本

- Depends on: 核对 FM-015 和本章准入，留存 B 的原始退出码。
- AC: FM-016-AC-01、FM-016-AC-02、FM-016-AC-08、FM-016-AC-09。
- Files: F01、F06 · `packages/core/src/invoice-edit/service.ts`、`tests/finance/review-decisions.integration.test.ts`。核对 `createInvoiceEditService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察校验候选版本。演示靠当前版本和页面状态控制复核。正式裁决须核对版本、字段、原始请求与人工决定。
- [x] Build：将请求键、预期候选与修订放在同一决定边界，分别记录保存和人工结果。核对 `decideCandidate` 的现有与拟议字段，先加失败断言。
- [x] Observable result：旧修订零写入，无改动不新增版本。
- [x] Unit：FM-016-TC-02，按 T 使用 `tests/finance/review-decisions.integration.test.ts`。旧修订零写入，无改动不新增版本。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-016-TC-38。从「校验候选版本」触发一次并观察「旧修订零写入，无改动不新增版本」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测单行修改至绘制时间、保存与决定各自写入次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，版本过期、未保存草稿、金额差异、缺税号或空拒绝原因时阻止相应操作。保存响应中断时只查原操作。 检查 U01/after。
- [x] Commit/PR：FM-016-U01「校验候选版本」关联 FM-016，高风险，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 接回填表回执

- Depends on: FM-016-U01 的 旧修订零写入，无改动不新增版本。
- AC: FM-016-AC-01、FM-016-AC-03、FM-016-AC-08、FM-016-AC-10。
- Files: F02、F03、F06 · `apps/desktop/renderer/src/invoice-form.ts`、`apps/desktop/main/invoice-form-bridge.ts`、`tests/finance/review-decisions.integration.test.ts`。核对 `createInvoiceFormState`、`invoiceFormInspectionSchema` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察接回填表回执。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按原表单目标确认检查及填写，先核对 dirty 和目标修订。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：未确认填写不转为已保存，脏表单不得接受。
- [x] Unit：FM-016-TC-03，按 T 使用 `tests/finance/review-decisions.integration.test.ts`。未确认填写不转为已保存，脏表单不得接受。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-016-TC-39。从「接回填表回执」触发一次并观察「未确认填写不转为已保存，脏表单不得接受」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测单行修改至绘制时间、保存与决定各自写入次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，区分草稿、填表回执、保存版本和人工决定。发生并发冲突时保留原输入与最新版本。 检查 U02/after。
- [x] Commit/PR：FM-016-U02「接回填表回执」关联 FM-016，高风险，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 投影复核结果

- Depends on: FM-016-U01 的 旧修订零写入，无改动不新增版本。
- AC: FM-016-AC-01、FM-016-AC-04、FM-016-AC-08、FM-016-AC-09、FM-016-AC-11、FM-016-AC-12、FM-016-AC-13、FM-016-AC-14。
- Files: F05、F04、F06 · `apps/web-api/src/candidate-decision/`、`apps/web/src/candidate-decision/`、`tests/finance/review-decisions.integration.test.ts`。按 `CandidateDiff` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察投影复核结果。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按逐票授权裁剪候选和返回字段，接受保留原决定引用。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：无权查看被拒，拒绝候选不会处置整项。
- [x] Unit：FM-016-TC-04，按 T 使用 `tests/finance/review-decisions.integration.test.ts`。无权查看被拒，拒绝候选不会处置整项。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-016-TC-40。从「投影复核结果」触发一次并观察「无权查看被拒，拒绝候选不会处置整项」。记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测单行修改至绘制时间、保存与决定各自写入次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，区分草稿、填表回执、保存版本和人工决定。发生并发冲突时保留原输入与最新版本。 检查 U03/after。
- [x] Commit/PR：FM-016-U03「投影复核结果」关联 FM-016，高风险，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U04 — 交叉回放决定

- Depends on: FM-016-U02 的 未确认填写不转为已保存，脏表单不得接受，FM-016-U03 的 无权查看被拒，拒绝候选不会处置整项。
- AC: FM-016-AC-01、FM-016-AC-05、FM-016-AC-06、FM-016-AC-07、FM-016-AC-08、FM-016-AC-09、FM-016-AC-10、FM-016-AC-11、FM-016-AC-12、FM-016-AC-13、FM-016-AC-14、FM-016-AC-15、FM-016-AC-16、FM-016-AC-17、FM-016-AC-18、FM-016-AC-19、FM-016-AC-20、FM-016-AC-21、FM-016-AC-22、FM-016-AC-23、FM-016-AC-24、FM-016-AC-25、FM-016-AC-26、FM-016-AC-27、FM-016-AC-28。
- Files: F06 · `tests/finance/review-decisions.integration.test.ts`。以 `decideCandidate` 的输入输出为约束。
- [x] Baseline：按 B 留下 U04/before，观察交叉回放决定。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：先提交新稿再用旧窗口接受，模拟保存回包丢失并查询旧请求。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：有效决定只有一份，原候选和修改版本都能追溯。
- [x] Unit：FM-016-TC-05，按 T 使用 `tests/finance/review-decisions.integration.test.ts`。有效决定只有一份，原候选和修改版本都能追溯。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-016-TC-07。两个窗口打开同一版本，先保存新版本再用旧窗口接受，应拒绝旧决定。模拟 Fill 未确认与保存丢响应，核对只生成一版。分别验证接受、拒绝原因与只读历史，未触发事项结项。 记录 U04/live 下的操作和前后值。
- [x] Perf：按 P 对照 U04 前后，测单行修改至绘制时间、保存与决定各自写入次数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，用旧窗口对已更新版本填表并提交决定。检查冲突提示、原草稿和版本数，不能出现第二份有效决定。 检查 U04/after。
- [x] Commit/PR：FM-016-U04「交叉回放决定」关联 FM-016，常规，建议第 4 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-edit-owner.integration.test.ts`。核对 [`tests/core/storage/invoice-edit-owner.integration.test.ts`](../../../tests/core/storage/invoice-edit-owner.integration.test.ts#L25) 的 `human acceptance waits for its owner and uses the current candidate repository`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/review-decisions.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/review-decisions.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端、被授予相应复核动作的 C 端与手机。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 两个窗口打开同一版本，先保存新版本再用旧窗口接受，应拒绝旧决定。模拟 Fill 未确认与保存丢响应，核对只生成一版。分别验证接受、拒绝原因与只读历史，未触发事项结项。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察单行修改至绘制时间、保存与决定各自写入次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-edit-owner.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一候选两窗口、脏表单及含 200 行的合成草稿。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-016/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-016/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-016-TC-01 | FM-016-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「human acceptance waits for its owner and uses the current candidate repository」与当前入口，记录输入与原始结果 | 现象可归到 InvoiceEditService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-016-TC-01/` | PASS（隔离复核实测） |
| FM-016-TC-02 | FM-016-AC-02 | U01 | Unit · T | 将请求键、预期候选与修订放在同一决定边界，分别记录保存和人工结果 | 旧修订零写入，无改动不新增版本 | 核对校验候选版本前后的输入、输出和对象数量 | `U01/FM-016-TC-02/` | PASS（隔离复核实测） |
| FM-016-TC-03 | FM-016-AC-03 | U02 | Integration · T | 按原表单目标确认检查及填写，先核对 dirty 和目标修订 | 未确认填写不转为已保存，脏表单不得接受 | 核对接回填表回执前后的输入、输出和对象数量 | `U02/FM-016-TC-03/` | PASS（隔离复核实测） |
| FM-016-TC-04 | FM-016-AC-04 | U03 | Integration · T | 按逐票授权裁剪候选和返回字段，接受保留原决定引用 | 无权查看被拒，拒绝候选不会处置整项 | 核对投影复核结果前后的输入、输出和对象数量 | `U03/FM-016-TC-04/` | PASS（隔离复核实测） |
| FM-016-TC-05 | FM-016-AC-05 | U04 | Integration · T | 先提交新稿再用旧窗口接受，模拟保存回包丢失并查询旧请求 | 有效决定只有一份，原候选和修改版本都能追溯 | 核对交叉回放决定前后的输入、输出和对象数量 | `U04/FM-016-TC-05/` | PASS（隔离复核实测） |
| FM-016-TC-06 | FM-016-AC-06 | U04 | Regression · T | 用旧窗口对已更新版本填表并提交决定。检查冲突提示、原草稿和版本数，不能出现第二份有效决定。 | 版本过期、未保存草稿、金额差异、缺税号或空拒绝原因时阻止相应操作。保存响应中断时只查原操作。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-016-TC-06/` | PASS（隔离复核实测） |
| FM-016-TC-07 | FM-016-AC-07 | U04 | Live · L | 两个窗口打开同一版本，先保存新版本再用旧窗口接受，应拒绝旧决定。模拟 Fill 未确认与保存丢响应，核对只生成一版。分别验证接受、拒绝原因与只读历史，未触发事项结项。 | 陈旧决定零写入，同一保存请求仅增加一个版本。 | 用旧窗口对已更新版本填表并提交决定。检查冲突提示、原草稿和版本数，不能出现第二份有效决定。 | `U04/FM-016-TC-07/` | PASS（隔离复核实测） |
| FM-016-TC-08 | FM-016-AC-08 | U04 | Performance · P | 单行修改至绘制时间、保存与决定各自写入次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-016-TC-08/` | PASS（隔离复核实测） |
| FM-016-TC-09 | FM-016-AC-09 | U01 | Contract · T | 核对 decideCandidate(jobId:Id, candidateId:Id, revision:Rev, dirty:Bool) → Candidate 的输入类型与响应分支。两个窗口同一修订先后决定，仅一份生效。dirty=true 拒绝接受，查回原 operationRef 不增加候选或决定。 | 区分草稿、填表回执、保存版本和人工决定。发生并发冲突时保留原输入与最新版本。 | 错误不能绕过 发票业务负责人 的写入边界 | `U01/FM-016-TC-09/` | PASS（隔离复核实测） |
| FM-016-TC-10 | FM-016-AC-10 | U02 | UI · T | 候选差异与人工决定：decide，另触发取消或失权 | 脏表单不得接受，陈旧修订保留输入，接受后未自动处置 | 编辑容器保存草稿和修订，销毁表单时注销目标 | `U02/FM-016-TC-10/` | PASS（隔离复核实测） |
| FM-016-TC-11 | FM-016-AC-10 | U04 | Live · L | 用真实终端复核 CandidateDiff，记录对照变体、焦点、回退和重连 | FM-016.01、FM-016.02、FM-016.03、FM-016.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U04/FM-016-TC-11/` | PASS（隔离复核实测） |
| FM-016-TC-12 | FM-016-AC-11 | U03 | Contract · T | FM-016.01 GET /api/v1/jobs/{jobId}/candidates/{candidateId}。按原规格样例发送，角色为获授对应票据操作权的复核人，按登录或只读条件 | 200 candidate:Candidate draft:Draft revision:Rev。返回编辑基线和 ETag。历史版本只读 | 读取不新增业务记录 | `U03/FM-016-TC-12/` | PASS（隔离复核实测） |
| FM-016-TC-13 | FM-016-AC-11 | U04 | Integration · L | FM-016.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-016-TC-13/` | PASS（隔离复核实测） |
| FM-016-TC-14 | FM-016-AC-12 | U03 | Contract · T | FM-016.02 POST /api/v1/jobs/{jobId}/candidates/{candidateId}/revisions。按原规格样例发送，角色为获授对应票据操作权的复核人，原请求键 K、当前版本 V | 201 candidate:Candidate revision:Rev。基于路径候选保存，明细来源和行数一致。无改动返回 200 和原版本，只有新增返回 201 | 只允许受理该次意图 | `U03/FM-016-TC-14/` | PASS（隔离复核实测） |
| FM-016-TC-15 | FM-016-AC-12 | U04 | Integration · L | FM-016.02 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-016-TC-15/` | PASS（隔离复核实测） |
| FM-016-TC-16 | FM-016-AC-13 | U03 | Contract · T | FM-016.03 POST /api/v1/jobs/{jobId}/candidates/{candidateId}/accept。按原规格样例发送，角色为获授对应票据操作权的复核人，原请求键 K、当前版本 V | 200 candidate:Candidate revision:Rev decisionRef:Key。未保存编辑不能接受。保留原决定请求，供 26 比对 | 只允许受理该次意图 | `U03/FM-016-TC-16/` | PASS（隔离复核实测） |
| FM-016-TC-17 | FM-016-AC-13 | U04 | Integration · L | FM-016.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-016-TC-17/` | PASS（隔离复核实测） |
| FM-016-TC-18 | FM-016-AC-14 | U03 | Contract · T | FM-016.04 POST /api/v1/jobs/{jobId}/candidates/{candidateId}/reject。按原规格样例发送，角色为获授对应票据操作权的复核人，原请求键 K、当前版本 V | 200 candidate:Candidate revision:Rev。仅拒绝此候选。不得直接结项 | 只允许受理该次意图 | `U03/FM-016-TC-18/` | PASS（隔离复核实测） |
| FM-016-TC-19 | FM-016-AC-14 | U04 | Integration · L | FM-016.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-016-TC-19/` | PASS（隔离复核实测） |
| FM-016-TC-20 | FM-016-AC-09 | U04 | Contract · T | 由 window.flowmate.saveInvoiceCandidate 走 flowmate:save-invoice-candidate，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 人工复核 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-016-TC-20/` | PASS（隔离复核实测） |
| FM-016-TC-21 | FM-016-AC-09 | U04 | Contract · T | 由 window.flowmate.acceptInvoiceCandidate 走 flowmate:accept-invoice-candidate，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 人工复核 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-016-TC-21/` | PASS（隔离复核实测） |
| FM-016-TC-22 | FM-016-AC-09 | U04 | Contract · T | 由 window.flowmate.rejectInvoiceCandidate 走 flowmate:reject-invoice-candidate，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 人工复核 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-016-TC-22/` | PASS（隔离复核实测） |
| FM-016-TC-23 | FM-016-AC-09 | U04 | Contract · T | 由 window.flowmate.queryInvoiceCandidateOperation 走 flowmate:query-invoice-candidate-operation，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 人工复核 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-016-TC-23/` | PASS（隔离复核实测） |
| FM-016-TC-24 | FM-016-AC-15 | U04 | Contract · L | C28 invoice_work_feedback_get。仅本地 · 仅本地保留候选版本反馈读取 | 自托管按原授权拒绝，前端不伪造空结果 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-24/` | PASS（隔离复核实测） |
| FM-016-TC-25 | FM-016-AC-16 | U04 | Contract · L | C29 invoice_work_feedback_submit。仅本地 · 本地保留 Helpful / Not helpful 与原执行关联 | 自托管继续拒绝，不增加公开写入口 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-25/` | PASS（隔离复核实测） |
| FM-016-TC-26 | FM-016-AC-17 | U04 | Contract · L | C47 cloud_review_candidate。自托管 · 读取指定 Job 下候选与版本 | 不可把另一票或旧 Job 的候选混进当前面板 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-26/` | PASS（隔离复核实测） |
| FM-016-TC-27 | FM-016-AC-18 | U04 | Contract · L | C48 cloud_review_open。自托管 · 写入当前工作区 Job 选择，返回候选 sequence 和 workspaceRevision | 已处置、关闭、非当前候选均拒绝，不能当作普通 GET | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-27/` | PASS（隔离复核实测） |
| FM-016-TC-28 | FM-016-AC-19 | U04 | Contract · L | C49 cloud_review_accept。自托管 · 核对批准目标、文档、Job、候选，持久化接受凭证 | 接受后票仍需明确关联处置，两个操作分开查询 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-28/` | PASS（隔离复核实测） |
| FM-016-TC-29 | FM-016-AC-20 | U04 | Contract · L | C50 cloud_review_query_accept。自托管 · 以原完整请求查询接受结果 | 返回原 accepted 版本，查无原操作不替用户接受 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-29/` | PASS（隔离复核实测） |
| FM-016-TC-30 | FM-016-AC-21 | U04 | Contract · L | C51 cloud_review_save。自托管 · 保存人工修改的候选，校验原请求与当前版本 | 返回 changed 与 sequence，已处置不能新增修改 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-30/` | PASS（隔离复核实测） |
| FM-016-TC-31 | FM-016-AC-22 | U04 | Contract · L | C52 cloud_review_query_save。自托管 · 核对原人工保存回执 | 响应丢失不新增版本，内容不同不能复用原凭证 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-31/` | PASS（隔离复核实测） |
| FM-016-TC-32 | FM-016-AC-23 | U04 | Contract · L | C53 cloud_review_reject。自托管 · 拒绝指定候选并保存原决定 | 拒绝候选后票未最终拒绝，不自动关闭 Work | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-32/` | PASS（隔离复核实测） |
| FM-016-TC-33 | FM-016-AC-24 | U04 | Contract · L | C54 cloud_review_query_reject。自托管 · 用原请求核对拒绝结果 | 查证期间不能再次修改当前候选 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-016-TC-33/` | PASS（隔离复核实测） |
| FM-016-TC-34 | FM-016-AC-25 | U04 | E2E · L | S67 候选对比 · v1。比较 A 的第 1 版和第 2 版，只列改动。 | “销售方税号 未载明 → TESTSELLER001”“备注 空 → 人工按补充说明核对销方税号”，金额归入未变。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-016-TC-34/` | PASS（隔离复核实测） |
| FM-016-TC-35 | FM-016-AC-26 | U04 | E2E · L | S68 问题分流 · v1。票面少 0.01 元，备注还少一个句号。先处理哪件事？ | 先核对金额。 首行展示差额和来源，标点建议放次行，不用同等级警报。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-016-TC-35/` | PASS（隔离复核实测） |
| FM-016-TC-36 | FM-016-AC-27 | U04 | E2E · L | S69 填表条件 · v1。候选 43 可以直接用于填表吗？只检查，不操作。 | “销售方税号待补 · 尚未填表”。分列可用字段与需复核字段，按真实规则展示是否阻断。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-016-TC-36/` | PASS（隔离复核实测） |
| FM-016-TC-37 | FM-016-AC-28 | U04 | E2E · L | S71 保存候选 · v1。请把当前核对过的候选保存一次，保存后告诉我版本，不要接受。 | 有回执才显示“已保存 · 第 2 版 · 尚未接受”（基于第 1 版且有变更）。无变化时显示“未新增版本”。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-016-TC-37/` | PASS（隔离复核实测） |
| FM-016-TC-38 | FM-016-AC-02 | U01 | Live · L | 在Windows Electron、B 端、被授予相应复核动作的 C 端与手机只驱动「校验候选版本」的输入，保留原调用与目标身份 | 旧修订零写入，无改动不新增版本 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-016-TC-38/` | PASS（隔离复核实测） |
| FM-016-TC-39 | FM-016-AC-03 | U02 | Live · L | 在Windows Electron、B 端、被授予相应复核动作的 C 端与手机只驱动「接回填表回执」的输入，保留原调用与目标身份 | 未确认填写不转为已保存，脏表单不得接受 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-016-TC-39/` | PASS（隔离复核实测） |
| FM-016-TC-40 | FM-016-AC-04 | U03 | Live · L | 在Windows Electron、B 端、被授予相应复核动作的 C 端与手机只驱动「投影复核结果」的输入，保留原调用与目标身份 | 无权查看被拒，拒绝候选不会处置整项 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-016-TC-40/` | PASS（隔离复核实测） |
| FM-016-TC-41 | FM-016-AC-01 | U04 | Regression · R | 从基线入口重新驱动：复用版本切换、明细比较、差额和确认框。区分 Agent 填表回执、保存编辑、接受及拒绝。调用 save、accept、reject、queryOperation，历史版本保持只读。 | 陈旧决定零写入，同一保存请求仅增加一个版本。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-016-TC-41/` | PASS（隔离复核实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-016-AC-01 | B · TC-01、R · TC-41 | 可核验的人工决定。陈旧决定零写入，同一保存请求仅增加一个版本。 | `U01/FM-016-TC-01/` | PASS（隔离复核实测） |
| FM-016-AC-02 | T · TC-02、L · TC-38 | 旧修订零写入，无改动不新增版本 | `U01/FM-016-TC-02/` | PASS（隔离复核实测） |
| FM-016-AC-03 | T · TC-03、L · TC-39 | 未确认填写不转为已保存，脏表单不得接受 | `U02/FM-016-TC-03/` | PASS（隔离复核实测） |
| FM-016-AC-04 | T · TC-04、L · TC-40 | 无权查看被拒，拒绝候选不会处置整项 | `U03/FM-016-TC-04/` | PASS（隔离复核实测） |
| FM-016-AC-05 | T · TC-05 | 有效决定只有一份，原候选和修改版本都能追溯 | `U04/FM-016-TC-05/` | PASS（隔离复核实测） |
| FM-016-AC-06 | T · TC-06 | 用旧窗口对已更新版本填表并提交决定。检查冲突提示、原草稿和版本数，不能出现第二份有效决定。 | `U04/FM-016-TC-06/` | PASS（隔离复核实测） |
| FM-016-AC-07 | L · TC-07 | 陈旧决定零写入，同一保存请求仅增加一个版本。 区分草稿、填表回执、保存版本和人工决定。发生并发冲突时保留原输入与最新版本。 | `U04/FM-016-TC-07/` | PASS（隔离复核实测） |
| FM-016-AC-08 | P · TC-08 | 在原业务约束内测量单行修改至绘制时间、保存与决定各自写入次数，对比同场景基线。 | `U04/FM-016-TC-08/` | PASS（隔离复核实测） |
| FM-016-AC-09 | T · TC-09、T · TC-20、T · TC-21、T · TC-22、T · TC-23 | 两个窗口同一修订先后决定，仅一份生效。dirty=true 拒绝接受，查回原 operationRef 不增加候选或决定。 | `U01/FM-016-TC-09/` | PASS（隔离复核实测） |
| FM-016-AC-10 | T · TC-10、L · TC-11 | 脏表单不得接受，陈旧修订保留输入，接受后未自动处置 | `U02/FM-016-TC-10/` | PASS（隔离复核实测） |
| FM-016-AC-11 | T · TC-12、L · TC-13 | 复核详情。返回编辑基线和 ETag。历史版本只读 | `U03/FM-016-TC-12/` | PASS（隔离复核实测） |
| FM-016-AC-12 | T · TC-14、L · TC-15 | 人工保存。基于路径候选保存，明细来源和行数一致。无改动返回 200 和原版本，只有新增返回 201 | `U03/FM-016-TC-14/` | PASS（隔离复核实测） |
| FM-016-AC-13 | T · TC-16、L · TC-17 | 明确接受。未保存编辑不能接受。保留原决定请求，供 26 比对 | `U03/FM-016-TC-16/` | PASS（隔离复核实测） |
| FM-016-AC-14 | T · TC-18、L · TC-19 | 拒绝候选。仅拒绝此候选。不得直接结项 | `U03/FM-016-TC-18/` | PASS（隔离复核实测） |
| FM-016-AC-15 | L · TC-24 | invoice_work_feedback_get · 自托管按原授权拒绝，前端不伪造空结果 | `U04/FM-016-TC-24/` | PASS（隔离复核实测） |
| FM-016-AC-16 | L · TC-25 | invoice_work_feedback_submit · 自托管继续拒绝，不增加公开写入口 | `U04/FM-016-TC-25/` | PASS（隔离复核实测） |
| FM-016-AC-17 | L · TC-26 | cloud_review_candidate · 不可把另一票或旧 Job 的候选混进当前面板 | `U04/FM-016-TC-26/` | PASS（隔离复核实测） |
| FM-016-AC-18 | L · TC-27 | cloud_review_open · 已处置、关闭、非当前候选均拒绝，不能当作普通 GET | `U04/FM-016-TC-27/` | PASS（隔离复核实测） |
| FM-016-AC-19 | L · TC-28 | cloud_review_accept · 接受后票仍需明确关联处置，两个操作分开查询 | `U04/FM-016-TC-28/` | PASS（隔离复核实测） |
| FM-016-AC-20 | L · TC-29 | cloud_review_query_accept · 返回原 accepted 版本，查无原操作不替用户接受 | `U04/FM-016-TC-29/` | PASS（隔离复核实测） |
| FM-016-AC-21 | L · TC-30 | cloud_review_save · 返回 changed 与 sequence，已处置不能新增修改 | `U04/FM-016-TC-30/` | PASS（隔离复核实测） |
| FM-016-AC-22 | L · TC-31 | cloud_review_query_save · 响应丢失不新增版本，内容不同不能复用原凭证 | `U04/FM-016-TC-31/` | PASS（隔离复核实测） |
| FM-016-AC-23 | L · TC-32 | cloud_review_reject · 拒绝候选后票未最终拒绝，不自动关闭 Work | `U04/FM-016-TC-32/` | PASS（隔离复核实测） |
| FM-016-AC-24 | L · TC-33 | cloud_review_query_reject · 查证期间不能再次修改当前候选 | `U04/FM-016-TC-33/` | PASS（隔离复核实测） |
| FM-016-AC-25 | L · TC-34 | S67 · “销售方税号 未载明 → TESTSELLER001”“备注 空 → 人工按补充说明核对销方税号”，金额归入未变。 | `U04/FM-016-TC-34/` | PASS（隔离复核实测） |
| FM-016-AC-26 | L · TC-35 | S68 · 先核对金额。 首行展示差额和来源，标点建议放次行，不用同等级警报。 | `U04/FM-016-TC-35/` | PASS（隔离复核实测） |
| FM-016-AC-27 | L · TC-36 | S69 · “销售方税号待补 · 尚未填表”。分列可用字段与需复核字段，按真实规则展示是否阻断。 | `U04/FM-016-TC-36/` | PASS（隔离复核实测） |
| FM-016-AC-28 | L · TC-37 | S71 · 有回执才显示“已保存 · 第 2 版 · 尚未接受”（基于第 1 版且有变更）。无变化时显示“未新增版本”。 | `U04/FM-016-TC-37/` | PASS（隔离复核实测） |

**本版回归。** 向 26 交付冻结票面与接受回执。人工接受不等于已处置或已完成 OA 审批。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

**v2.2.8 交接复验。** 用外部虚构样票另测 200 元未税加 18 元税额。合计 200 元时阻止确认，修正到 218 元再人工复核。复核退回只建补件，票号、销售方或金额变更后重做复核。

## 5. Outer Loop 与交付

- Feature Map 影响：候选差异与人工决定。核对 `decideCandidate` 及 FM-016.01、FM-016.02、FM-016.03、FM-016.04 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-016/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-017](../../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)、[FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53)、[FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 仅在未来获授权的研发 Goal 中，采用本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 人工复核结果不一致 | 用旧窗口对已更新版本填表并提交决定。检查冲突提示、原草稿和版本数，不能出现第二份有效决定。 | 停用冲突写入口，保留草稿和原接受凭据。以当前版本重新加载，禁止撤销审计事实 | 回放原输入，确认陈旧决定零写入，同一保存请求仅增加一个版本。 |
| 上下游不兼容 | decideCandidate 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 候选差异与人工决定交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 脏表单不得接受，陈旧修订保留输入，接受后未自动处置 |

停用冲突写入口，保留草稿和原接受凭据。以当前版本重新加载，禁止撤销审计事实。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-015 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G4 交接。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
