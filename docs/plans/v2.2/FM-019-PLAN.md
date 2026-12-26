# PLAN — 固定票组并创建可独立追踪的持续事项

> 任务 ID: FM-019 | 任务规格：[FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [GitHub #54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)（唯一 Issue） | 实施计划：[PLAN.md](./FM-019-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #142](https://github.com/ChaoDiDiaoAA/Flowmate/pull/142) · f0e3f49<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L423) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane B · 持续事项负责人 · 随 W3 汇合（FM-022） · 验证排位 13 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 保留原 workId 和 itemId。申请等待不续跑旧 Agent。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 13、54。同轮隔离验证为 14。

- 目标：FM-019-AC-01 · 带创建回执的固定票组。重复创建只返回原 Work，历史材料集合不扩大。
- 不做：不设计新的调度引擎、允许静默追加票据。
- 当前实现证据：[`packages/contracts/src/personal-agent.ts`](../../../packages/contracts/src/personal-agent.ts#L83) 的 `InvoiceWorkCreateRequestSchema`（L83）。同时检查[关联引用 packages/core/src/personal-agent/invoice-work.ts:167](../../../packages/core/src/personal-agent/invoice-work.ts#L167)。 前端通过样例掩码选择两张票，正式创建需固定文档版本、目标、归属和逐票标识。
- 已确定方案：复用 InvoiceWorkCreateRequest 与创建回执。区分草稿、明确提交和开始执行，复用桌面与 B 端列表。手机仅呈现有权查看的票组与下一步。 B 端创建只登记，不自动启动。配置和许可分离，原 Work 不随新偏好改变。
- 受理与结果：`create(input:InvoiceWorkCreateRequest) → InvoiceWorkCreateReceipt`。既有服务入参与结果类型，适配待验。创建由 InvoiceWorkService 受理。requestId 取请求头，goal 与 documents 使用现有校验。个人代理修订和事项修订不互换，目标票组创建后不再扩充。 B 端新建仅登记。切换位置只换当前视图，不复制 Work。授权选取收件人后通过 21 的 access 命令独立办理。
- 边界：空目标、跨组织资料、未绑定解析或重复提交不产生额外 Work。新票另建事项，不影响已固定的集合。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：C04 创建按 personalAgentId 与请求号查证，后续写按 Work 与操作查证。B 端仅登记不自动启动。禁止将用户切换位置当作迁移或许可。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已获研发 Goal 授权。验收编号在本文件内建立，表中的 U、TC 均以 FM-019 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-019-AC-01 | [原文 L30](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L30) | 带创建回执的固定票组。重复创建只返回原 Work，历史材料集合不扩大。 | U01、U02、U03、U04 | TC-01、TC-37 |
| FM-019-AC-02 | [原文 L30](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L30) | 同一票不重复入组，草稿不创建执行 | U01 | TC-02、TC-34 |
| FM-019-AC-03 | [原文 L32](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L32) | 同键重放返回原 Work，改票组冲突 | U02 | TC-03、TC-35 |
| FM-019-AC-04 | [原文 L32](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L32) | B 端登记不自动派发，第三张票不改变历史组 | U03 | TC-04、TC-36 |
| FM-019-AC-05 | [原文 L110](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L110) | 原 Work 不改变位置，旧模型不可用时明确阻塞 | U04 | TC-05 |
| FM-019-AC-06 | [原文 L113](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L113) | 提交后改选其他票重放创建标识。应提示意图冲突，原票组、原事项目标和条目数保持不变。 | U04 | TC-06 |
| FM-019-AC-07 | [原文 L112](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L112) | 重复创建只返回原 Work，历史材料集合不扩大。 业务目标、材料版本、所属执行环境和条目不可因当前选票改变。 | U04 | TC-07 |
| FM-019-AC-08 | [原文 L84](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L84) | 在原业务约束内测量100 票选择至受理时间、同键重复创建数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-019-AC-09 | [原文 L33](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L33) | 重发同键得到同一 workId，替换任一材料版本重放应冲突。同一事项只含两张原票。 | U01、U03、U04 | TC-09、TC-20、TC-21 |
| FM-019-AC-10 | [原文 L87](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L87) | B 端确认只登记，切模式不迁移，重放键不改变已定票组 | U03、U04 | TC-10、TC-11 |
| FM-019-AC-11 | [原文 L50](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L50) | 创建固定票组。固定已授权票组与配置。B 端创建只登记不自动执行。当前许可与选定条件另验 | U03、U04 | TC-12、TC-13 |
| FM-019-AC-12 | [原文 L51](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L51) | 事项列表。只查当前获准环境 | U03、U04 | TC-14、TC-15 |
| FM-019-AC-13 | [原文 L52](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L52) | 事项快照。返回事项 ETag 与实际尝试号，后加材料不扩充原集合 | U03、U04 | TC-16、TC-17 |
| FM-019-AC-14 | [原文 L53](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L53) | 事项改名。只改名称，不改票组、位置、预算或模型 | U03、U04 | TC-18、TC-19 |
| FM-019-AC-15 | [原文 L93](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L93) | personal_agent_get · 切换工作区后不得沿用另一位置的配置 | U04 | TC-22 |
| FM-019-AC-16 | [原文 L94](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L94) | personal_agent_update · 并发旧版本拒绝，已有 Work 配置不变 | U04 | TC-23 |
| FM-019-AC-17 | [原文 L95](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L95) | personal_agent_open_conversation · 冒用另一 Work 或会话时拒绝，不重发旧输入 | U04 | TC-24 |
| FM-019-AC-18 | [原文 L96](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L96) | invoice_work_create · 同 requestId 重试只产生一个事项，关联新事项不继承旧处置 | U04 | TC-25 |
| FM-019-AC-19 | [原文 L97](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L97) | invoice_work_list · 分页重读不启动 Runtime，跨区同号不可见 | U04 | TC-26 |
| FM-019-AC-20 | [原文 L98](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L98) | invoice_work_get · 受理、运行、等待、阻断、完成分别展示 | U04 | TC-27 |
| FM-019-AC-21 | [原文 L99](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L99) | 自托管请求本地表单、非空工作目录、候选反馈、未登记模型 · 能力拒绝 · 派发 0 | U04 | TC-28 |
| FM-019-AC-22 | [原文 L100](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L100) | 双模式，先固定模型和 P1 阶段，改变默认模型、Skill 与材料授权 · 旧事项仍用 v2 · 撤权则阻断 | U04 | TC-29 |
| FM-019-AC-23 | [原文 L18](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L18) | S5 · 票组不漂移，A 缺件且 B 可独立复核 | U04 | TC-30 |
| FM-019-AC-24 | [原文 L18](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L18) | S22 · 新建只登记，重放不重复建 Work | U04 | TC-31 |
| FM-019-AC-25 | [原文 L18](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L18) | S46 · 移动端只读获准事项进度，不冒用财务控制 | U04 | TC-32 |
| FM-019-AC-26 | [原文 L18](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L18) | S84 · 按未处置票筛选。只处理 30 张符合条件的票，另外 10 张保留待办。 | U04 | TC-33 |

**前端交接 · 桌面、B 端、手机 · Personal Agent 配置与创建**

- 组件化。拟用 `WorkComposer(documents:Doc[], goal:Text, revision:Rev, confirmWork)`。表单独立保存位置草稿，显示模型、思考级别、预算、子任务上限和设备互斥。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/personal-agent.tsx、apps/web/src/works/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-019.01、FM-019.02、FM-019.03、FM-019.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。勾选百票，只更新选择与摘要。记录重复创建次数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/work-admission.integration.test.ts` 中断言B 端确认只登记，切模式不迁移，重放键不改变已定票组。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md#L48)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-019.01 创建固定票组 | `POST /api/v1/works` | 财务 · K | `personalAgentId:Id expectedAgentRevision:Rev goal:Text documents:Doc[]` | `201 workId:Id sessionId:Id revision:Rev execution:Execution` |
| FM-019.02 事项列表 | `GET /api/v1/works` | 财务 · — | `Page` | `200 items:Work[] next:Cursor~` |
| FM-019.03 事项快照 | `GET /api/v1/works/{workId}` | 财务 · — | `-` | `200 work:Work items:Item[]` |
| FM-019.04 事项改名 | `PATCH /api/v1/works/{workId}` | 财务 · K+V | `title:Title` | `200 title:Title revision:Rev` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · [FM-013 计划](./FM-013-PLAN.md) | 有版本的授权资料清单 | 同名两版均在，失败项可定位且不会污染可处理集合。 | `docs/verification/issue-FM-013/contracts/` |
| [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · [FM-054 计划](./FM-054-PLAN.md) | 本机六个控制操作与当次许可 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | `docs/verification/issue-FM-054/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 限定创建输入 | [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | W3 | FM-013、FM-054 | F04、F07 | 01、02、08、09 | 1 |
| U02 · 持久化固定集合 | [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | W3 | U01 | F01、F02、F07 | 01、03、08 | 2 |
| U03 · 约束团队登记 | [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | W3 | U02 | F06、F05、F08、F07 | 01、04、08、09、10、11、12、13、14 | 3 |
| U04 · 保持桌面位置 | [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | W3 | U03 | F03、F07 | 01、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21、22、23、24、25、26 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 13、54"]:::gate
  U01["U01 限定创建输入"]:::a
  G --> U01
  U02["U02 持久化固定集合"]:::a
  U01 --> U02
  U03["U03 约束团队登记"]:::a
  U02 --> U03
  U04["U04 保持桌面位置"]:::verify
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验限定创建输入，缺 同一票不重复入组，草稿不创建执行 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27。独立票组、待办和尝试。禁止替代人工接受。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：限定创建输入 → 持久化固定集合 → 约束团队登记 → 保持桌面位置。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/personal-agent/invoice-work.ts`](../../../packages/core/src/personal-agent/invoice-work.ts#L45) | `InvoiceWorkService` · U02 |
| F02 | 核对后修改 | [`packages/core/src/personal-agent/admission.ts`](../../../packages/core/src/personal-agent/admission.ts#L29) | `DurableInvoiceGovernor` · U02 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/personal-agent.tsx`](../../../apps/desktop/renderer/src/personal-agent.tsx#L124) | `PersonalAgentPage` · U04 |
| F04 | 核对后修改 | [`packages/contracts/src/personal-agent.ts`](../../../packages/contracts/src/personal-agent.ts#L91) | `InvoiceWorkSupplementRequestSchema` · U01 |
| F05 | 拟新增目录 | `apps/web/src/works/` | `WorkComposer` · U03 |
| F06 | 拟新增目录 | `apps/web-api/src/works/` | `create` · U03 |
| F07 | 拟新增文件 | `tests/finance/work-admission.integration.test.ts` | `FM-019 行为用例` · U01、U02、U03、U04 |
| F08 | 拟新增目录 | `apps/web/src/work-config/` | `WorkComposer` · U03 |

4 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 限定创建输入

- Depends on: 核对 FM-013、FM-054 和本章准入，留存 B 的原始退出码。
- AC: FM-019-AC-01、FM-019-AC-02、FM-019-AC-08、FM-019-AC-09。
- Files: F04、F07 · `packages/contracts/src/personal-agent.ts`、`tests/finance/work-admission.integration.test.ts`。核对 `InvoiceWorkSupplementRequestSchema` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察限定创建输入。前端通过样例掩码选择两张票，正式创建需固定文档版本、目标、归属和逐票标识。
- [x] Build：校验资料版本、重复 ID、个人代理修订与来源事项。核对 `create` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同一票不重复入组，草稿不创建执行。
- [x] Unit：FM-019-TC-02，按 T 使用 `tests/finance/work-admission.integration.test.ts`。同一票不重复入组，草稿不创建执行。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-019-TC-34。从「限定创建输入」触发一次并观察「同一票不重复入组，草稿不创建执行」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测100 票选择至受理时间、同键重复创建数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，空目标、跨组织资料、未绑定解析或重复提交不产生额外 Work。新票另建事项，不影响已固定的集合。 检查 U01/after。
- [x] Commit/PR：FM-019-U01「限定创建输入」关联 FM-019，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 持久化固定集合

- Depends on: FM-019-U01 的 同一票不重复入组，草稿不创建执行。
- AC: FM-019-AC-01、FM-019-AC-03、FM-019-AC-08。
- Files: F01、F02、F07 · `packages/core/src/personal-agent/invoice-work.ts`、`packages/core/src/personal-agent/admission.ts`、`tests/finance/work-admission.integration.test.ts`。核对 `InvoiceWorkService`、`DurableInvoiceGovernor` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察持久化固定集合。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按 personalAgentId 和请求号核对原意图，保存模型、工具、预算及创建决定。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：同键重放返回原 Work，改票组冲突。
- [x] Unit：FM-019-TC-03，按 T 使用 `tests/finance/work-admission.integration.test.ts`。同键重放返回原 Work，改票组冲突。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-019-TC-35。从「持久化固定集合」触发一次并观察「同键重放返回原 Work，改票组冲突」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测100 票选择至受理时间、同键重复创建数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，业务目标、材料版本、所属执行环境和条目不可因当前选票改变。 检查 U02/after。
- [x] Commit/PR：FM-019-U02「持久化固定集合」关联 FM-019，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 约束团队登记

- Depends on: FM-019-U02 的 同键重放返回原 Work，改票组冲突。
- AC: FM-019-AC-01、FM-019-AC-04、FM-019-AC-08、FM-019-AC-09、FM-019-AC-10、FM-019-AC-11、FM-019-AC-12、FM-019-AC-13、FM-019-AC-14。
- Files: F06、F05、F08、F07 · `apps/web-api/src/works/`、`apps/web/src/works/`、`apps/web/src/work-config/`、`tests/finance/work-admission.integration.test.ts`。按 `WorkComposer` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察约束团队登记。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分开新建和开跑，组织成员授权由 21 的接口另行处理。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：B 端登记不自动派发，第三张票不改变历史组。
- [x] Unit：FM-019-TC-04，按 T 使用 `tests/finance/work-admission.integration.test.ts`。B 端登记不自动派发，第三张票不改变历史组。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-019-TC-36。从「约束团队登记」触发一次并观察「B 端登记不自动派发，第三张票不改变历史组」。记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测100 票选择至受理时间、同键重复创建数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，业务目标、材料版本、所属执行环境和条目不可因当前选票改变。 检查 U03/after。
- [x] Commit/PR：FM-019-U03「约束团队登记」关联 FM-019，高风险，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U04 — 保持桌面位置

- Depends on: FM-019-U03 的 B 端登记不自动派发，第三张票不改变历史组。
- AC: FM-019-AC-01、FM-019-AC-05、FM-019-AC-06、FM-019-AC-07、FM-019-AC-08、FM-019-AC-09、FM-019-AC-10、FM-019-AC-11、FM-019-AC-12、FM-019-AC-13、FM-019-AC-14、FM-019-AC-15、FM-019-AC-16、FM-019-AC-17、FM-019-AC-18、FM-019-AC-19、FM-019-AC-20、FM-019-AC-21、FM-019-AC-22、FM-019-AC-23、FM-019-AC-24、FM-019-AC-25、FM-019-AC-26。
- Files: F03、F07 · `apps/desktop/renderer/src/personal-agent.tsx`、`tests/finance/work-admission.integration.test.ts`。核对 `PersonalAgentPage` 的调用与返回。
- [x] Baseline：按 B 留下 U04/before，观察保持桌面位置。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：在两种模式查看同号事项，配置切换后重新读取原版本。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：原 Work 不改变位置，旧模型不可用时明确阻塞。
- [x] Unit：FM-019-TC-05，按 T 使用 `tests/finance/work-admission.integration.test.ts`。原 Work 不改变位置，旧模型不可用时明确阻塞。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-019-TC-07。在本地和本机 Docker 授权入口各建一组隔离事项。只存草稿核对无执行，确认两票后查到一个事项与两个唯一条目。重送标识并新增第三张票，原条目和资料版本保持不变。预算不足时确认界面必须说明阻塞原因，运行数保持不变。 记录 U04/live 下的操作和前后值。
- [x] Perf：按 P 对照 U04 前后，测100 票选择至受理时间、同键重复创建数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，提交后改选其他票重放创建标识。应提示意图冲突，原票组、原事项目标和条目数保持不变。 检查 U04/after。
- [x] Commit/PR：FM-019-U04「保持桌面位置」关联 FM-019，常规，建议第 4 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/invoice-work-service.integration.test.ts`。核对 [`tests/core/application/invoice-work-service.integration.test.ts`](../../../tests/core/application/invoice-work-service.integration.test.ts#L60) 的 `new Work freezes explicit runtime defaults once and later settings or reopening cannot replace its budget`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/work-admission.integration.test.ts`。在隔离库中运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/work-admission.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在本地和本机 Docker 授权入口各建一组隔离事项。只存草稿核对无执行，确认两票后查到一个事项与两个唯一条目。重送标识并新增第三张票，原条目和资料版本保持不变。预算不足时确认界面必须说明阻塞原因，运行数保持不变。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察100 票选择至受理时间、同键重复创建数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/invoice-work-service.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两张已授权原件、第三张后加入材料及两份同名 Work。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：本轮[隔离实测记录](../../verification/issue-FM-019/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-019/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-019-TC-01 | FM-019-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「new Work freezes explicit runtime defaults once and later settings or reopening cannot replace its budget」与当前入口，记录输入与原始结果 | 现象可归到 InvoiceWorkCreateRequestSchema 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-019-TC-01/` | 隔离验证，见记录 |
| FM-019-TC-02 | FM-019-AC-02 | U01 | Unit · T | 校验资料版本、重复 ID、个人代理修订与来源事项 | 同一票不重复入组，草稿不创建执行 | 核对限定创建输入前后的输入、输出和对象数量 | `U01/FM-019-TC-02/` | 隔离验证，见记录 |
| FM-019-TC-03 | FM-019-AC-03 | U02 | Integration · T | 按 personalAgentId 和请求号核对原意图，保存模型、工具、预算及创建决定 | 同键重放返回原 Work，改票组冲突 | 核对持久化固定集合前后的输入、输出和对象数量 | `U02/FM-019-TC-03/` | 隔离验证，见记录 |
| FM-019-TC-04 | FM-019-AC-04 | U03 | Integration · T | 分开新建和开跑，组织成员授权由 21 的接口另行处理 | B 端登记不自动派发，第三张票不改变历史组 | 核对约束团队登记前后的输入、输出和对象数量 | `U03/FM-019-TC-04/` | 隔离验证，见记录 |
| FM-019-TC-05 | FM-019-AC-05 | U04 | Integration · T | 在两种模式查看同号事项，配置切换后重新读取原版本 | 原 Work 不改变位置，旧模型不可用时明确阻塞 | 核对保持桌面位置前后的输入、输出和对象数量 | `U04/FM-019-TC-05/` | 隔离验证，见记录 |
| FM-019-TC-06 | FM-019-AC-06 | U04 | Regression · T | 提交后改选其他票重放创建标识。应提示意图冲突，原票组、原事项目标和条目数保持不变。 | 空目标、跨组织资料、未绑定解析或重复提交不产生额外 Work。新票另建事项，不影响已固定的集合。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-019-TC-06/` | 隔离验证，见记录 |
| FM-019-TC-07 | FM-019-AC-07 | U04 | Live · L | 在本地和本机 Docker 授权入口各建一组隔离事项。只存草稿核对无执行，确认两票后查到一个事项与两个唯一条目。重送标识并新增第三张票，原条目和资料版本保持不变。预算不足时确认界面必须说明阻塞原因，运行数保持不变。 | 重复创建只返回原 Work，历史材料集合不扩大。 | 提交后改选其他票重放创建标识。应提示意图冲突，原票组、原事项目标和条目数保持不变。 | `U04/FM-019-TC-07/` | 隔离验证，见记录 |
| FM-019-TC-08 | FM-019-AC-08 | U04 | Performance · P | 100 票选择至受理时间、同键重复创建数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-019-TC-08/` | 隔离验证，见记录 |
| FM-019-TC-09 | FM-019-AC-09 | U01 | Contract · T | 核对 create(input:InvoiceWorkCreateRequest) → InvoiceWorkCreateReceipt 的输入类型与响应分支。重发同键得到同一 workId，替换任一材料版本重放应冲突。同一事项只含两张原票。 | 业务目标、材料版本、所属执行环境和条目不可因当前选票改变。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-019-TC-09/` | 隔离验证，见记录 |
| FM-019-TC-10 | FM-019-AC-10 | U03 | UI · T | Personal Agent 配置与创建：confirmWork，另触发取消或失权 | B 端确认只登记，切模式不迁移，重放键不改变已定票组 | 表单独立保存位置草稿，显示模型、思考级别、预算、子任务上限和设备互斥 | `U03/FM-019-TC-10/` | 隔离验证，见记录 |
| FM-019-TC-11 | FM-019-AC-10 | U04 | Live · L | 用真实终端复核 WorkComposer，记录对照变体、焦点、回退和重连 | FM-019.01、FM-019.02、FM-019.03、FM-019.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U04/FM-019-TC-11/` | 隔离验证，见记录 |
| FM-019-TC-12 | FM-019-AC-11 | U03 | Contract · T | FM-019.01 POST /api/v1/works。按原规格样例发送，角色为财务，原请求键 K | 201 workId:Id sessionId:Id revision:Rev execution:Execution。固定已授权票组与配置。B 端创建只登记不自动执行。当前许可与选定条件另验 | 只允许受理该次意图 | `U03/FM-019-TC-12/` | 隔离验证，见记录 |
| FM-019-TC-13 | FM-019-AC-11 | U04 | Integration · L | FM-019.01 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-019-TC-13/` | 隔离验证，见记录 |
| FM-019-TC-14 | FM-019-AC-12 | U03 | Contract · T | FM-019.02 GET /api/v1/works。按原规格样例发送，角色为财务，按登录或只读条件 | 200 items:Work[] next:Cursor~。只查当前获准环境 | 读取不新增业务记录 | `U03/FM-019-TC-14/` | 隔离验证，见记录 |
| FM-019-TC-15 | FM-019-AC-12 | U04 | Integration · L | FM-019.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-019-TC-15/` | 隔离验证，见记录 |
| FM-019-TC-16 | FM-019-AC-13 | U03 | Contract · T | FM-019.03 GET /api/v1/works/{workId}。按原规格样例发送，角色为财务，按登录或只读条件 | 200 work:Work items:Item[]。返回事项 ETag 与实际尝试号，后加材料不扩充原集合 | 读取不新增业务记录 | `U03/FM-019-TC-16/` | 隔离验证，见记录 |
| FM-019-TC-17 | FM-019-AC-13 | U04 | Integration · L | FM-019.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-019-TC-17/` | 隔离验证，见记录 |
| FM-019-TC-18 | FM-019-AC-14 | U03 | Contract · T | FM-019.04 PATCH /api/v1/works/{workId}。按原规格样例发送，角色为财务，原请求键 K、当前版本 V | 200 title:Title revision:Rev。只改名称，不改票组、位置、预算或模型 | 只允许受理该次意图 | `U03/FM-019-TC-18/` | 隔离验证，见记录 |
| FM-019-TC-19 | FM-019-AC-14 | U04 | Integration · L | FM-019.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-019-TC-19/` | 隔离验证，见记录 |
| FM-019-TC-20 | FM-019-AC-09 | U04 | Contract · T | 由 window.flowmate.invoiceWorks.create 走 flowmate:invoice-work-create，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 固定票组 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-019-TC-20/` | 隔离验证，见记录 |
| FM-019-TC-21 | FM-019-AC-09 | U04 | Contract · T | 由 window.flowmate.invoiceWorks.get 走 flowmate:invoice-work-get，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 固定票组 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-019-TC-21/` | 隔离验证，见记录 |
| FM-019-TC-22 | FM-019-AC-15 | U04 | Contract · L | C01 personal_agent_get。共有 · 读取当前助手配置、原模型、思考级别和资源 | 切换工作区后不得沿用另一位置的配置 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-019-TC-22/` | 隔离验证，见记录 |
| FM-019-TC-23 | FM-019-AC-16 | U04 | Contract · L | C02 personal_agent_update。共有 · 按版本保存偏好、模型和工具，自托管目录为 null，校验资源 | 并发旧版本拒绝，已有 Work 配置不变 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-019-TC-23/` | 隔离验证，见记录 |
| FM-019-TC-24 | FM-019-AC-17 | U04 | Contract · L | C03 personal_agent_open_conversation。共有 · 按 workId 返回相符的会话归属 | 冒用另一 Work 或会话时拒绝，不重发旧输入 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-019-TC-24/` | 隔离验证，见记录 |
| FM-019-TC-25 | FM-019-AC-18 | U04 | Contract · L | C04 invoice_work_create。共有 · 冻结目标、票集、模型、工具、授权与预算，支持 source 关联 | 同 requestId 重试只产生一个事项，关联新事项不继承旧处置 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-019-TC-25/` | 隔离验证，见记录 |
| FM-019-TC-26 | FM-019-AC-19 | U04 | Contract · L | C05 invoice_work_list。共有 · 按当前 Agent 与授权范围读取已存事项 | 分页重读不启动 Runtime，跨区同号不可见 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-019-TC-26/` | 隔离验证，见记录 |
| FM-019-TC-27 | FM-019-AC-20 | U04 | Contract · L | C06 invoice_work_get。共有 · 读取单项快照、逐票 Todo、处置、Attempt 和复核状态 | 受理、运行、等待、阻断、完成分别展示 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-019-TC-27/` | 隔离验证，见记录 |
| FM-019-TC-28 | FM-019-AC-21 | U04 | Live · L | M05 自托管请求本地表单、非空工作目录、候选反馈、未登记模型。自托管请求本机表单 | 能力拒绝 · 派发 0 | 单独还原夹具，不串用上一轮身份与结果 | `U04/FM-019-TC-28/` | 隔离验证，见记录 |
| FM-019-TC-29 | FM-019-AC-22 | U04 | Live · L | D03 双模式，先固定模型和 P1 阶段，改变默认模型、Skill 与材料授权。原 Skill v2 · 默认更新 v3 | 旧事项仍用 v2 · 撤权则阻断 | 单独还原夹具，不串用上一轮身份与结果 | `U04/FM-019-TC-29/` | 隔离验证，见记录 |
| FM-019-TC-30 | FM-019-AC-23 | U04 | E2E · L | S5 Personal Agent · 事项 07 · 执行交接。请按事项 07 的票组梳理执行进度。逐张说明遇到的阻塞、谁来处理，以及什么时候可以恢复，避免重复生成候选。 | 票组不漂移，A 缺件且 B 可独立复核 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-019-TC-30/` | 隔离验证，见记录 |
| FM-019-TC-31 | FM-019-AC-24 | U04 | E2E · L | S22 批量事项 · 批次 07 · 交接检查。批次 07 要在今天交接。请按每张票的进度、阻塞和下一步排出处理顺序，再核对是否已达到结项条件。 | 新建只登记，重放不重复建 Work | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-019-TC-31/` | 隔离验证，见记录 |
| FM-019-TC-32 | FM-019-AC-25 | U04 | E2E · L | S46 批量事项 · 批量事项速览。请简要列出当前票组的办理顺序，哪一张还需跟进，哪些动作要交由桌面处理？ | 移动端只读获准事项进度，不冒用财务控制 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-019-TC-32/` | Chrome 窄屏实测 |
| FM-019-TC-33 | FM-019-AC-26 | U04 | E2E · L | S84 Agent · 月末复核 · W41。创建一个包含 100 张发票的持续复核事项。 | 按未处置票筛选。只处理 30 张符合条件的票，另外 10 张保留待办。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-019-TC-33/` | 进度实测，调度交 FM-020 |
| FM-019-TC-34 | FM-019-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「限定创建输入」的输入，保留原调用与目标身份 | 同一票不重复入组，草稿不创建执行 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-019-TC-34/` | 隔离验证，见记录 |
| FM-019-TC-35 | FM-019-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「持久化固定集合」的输入，保留原调用与目标身份 | 同键重放返回原 Work，改票组冲突 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-019-TC-35/` | 隔离验证，见记录 |
| FM-019-TC-36 | FM-019-AC-04 | U03 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「约束团队登记」的输入，保留原调用与目标身份 | B 端登记不自动派发，第三张票不改变历史组 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-019-TC-36/` | 隔离验证，见记录 |
| FM-019-TC-37 | FM-019-AC-01 | U04 | Regression · R | 从基线入口重新驱动：复用 InvoiceWorkCreateRequest 与创建回执。区分草稿、明确提交和开始执行，复用桌面与 B 端列表。手机仅呈现有权查看的票组与下一步。 B 端创建只登记，不自动启动。配置和许可分离，原 Work 不随新偏好改变。 | 重复创建只返回原 Work，历史材料集合不扩大。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-019-TC-37/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-019-AC-01 | B · TC-01、R · TC-37 | 带创建回执的固定票组。重复创建只返回原 Work，历史材料集合不扩大。 | `U01/FM-019-TC-01/` | 隔离验证，见记录 |
| FM-019-AC-02 | T · TC-02、L · TC-34 | 同一票不重复入组，草稿不创建执行 | `U01/FM-019-TC-02/` | 隔离验证，见记录 |
| FM-019-AC-03 | T · TC-03、L · TC-35 | 同键重放返回原 Work，改票组冲突 | `U02/FM-019-TC-03/` | 隔离验证，见记录 |
| FM-019-AC-04 | T · TC-04、L · TC-36 | B 端登记不自动派发，第三张票不改变历史组 | `U03/FM-019-TC-04/` | 隔离验证，见记录 |
| FM-019-AC-05 | T · TC-05 | 原 Work 不改变位置，旧模型不可用时明确阻塞 | `U04/FM-019-TC-05/` | 隔离验证，见记录 |
| FM-019-AC-06 | T · TC-06 | 提交后改选其他票重放创建标识。应提示意图冲突，原票组、原事项目标和条目数保持不变。 | `U04/FM-019-TC-06/` | 隔离验证，见记录 |
| FM-019-AC-07 | L · TC-07 | 重复创建只返回原 Work，历史材料集合不扩大。 业务目标、材料版本、所属执行环境和条目不可因当前选票改变。 | `U04/FM-019-TC-07/` | 隔离验证，见记录 |
| FM-019-AC-08 | P · TC-08 | 在原业务约束内测量100 票选择至受理时间、同键重复创建数，对比同场景基线。 | `U04/FM-019-TC-08/` | 隔离验证，见记录 |
| FM-019-AC-09 | T · TC-09、T · TC-20、T · TC-21 | 重发同键得到同一 workId，替换任一材料版本重放应冲突。同一事项只含两张原票。 | `U01/FM-019-TC-09/` | 隔离验证，见记录 |
| FM-019-AC-10 | T · TC-10、L · TC-11 | B 端确认只登记，切模式不迁移，重放键不改变已定票组 | `U03/FM-019-TC-10/` | 隔离验证，见记录 |
| FM-019-AC-11 | T · TC-12、L · TC-13 | 创建固定票组。固定已授权票组与配置。B 端创建只登记不自动执行。当前许可与选定条件另验 | `U03/FM-019-TC-12/` | 隔离验证，见记录 |
| FM-019-AC-12 | T · TC-14、L · TC-15 | 事项列表。只查当前获准环境 | `U03/FM-019-TC-14/` | 隔离验证，见记录 |
| FM-019-AC-13 | T · TC-16、L · TC-17 | 事项快照。返回事项 ETag 与实际尝试号，后加材料不扩充原集合 | `U03/FM-019-TC-16/` | 隔离验证，见记录 |
| FM-019-AC-14 | T · TC-18、L · TC-19 | 事项改名。只改名称，不改票组、位置、预算或模型 | `U03/FM-019-TC-18/` | 隔离验证，见记录 |
| FM-019-AC-15 | L · TC-22 | personal_agent_get · 切换工作区后不得沿用另一位置的配置 | `U04/FM-019-TC-22/` | 隔离验证，见记录 |
| FM-019-AC-16 | L · TC-23 | personal_agent_update · 并发旧版本拒绝，已有 Work 配置不变 | `U04/FM-019-TC-23/` | 隔离验证，见记录 |
| FM-019-AC-17 | L · TC-24 | personal_agent_open_conversation · 冒用另一 Work 或会话时拒绝，不重发旧输入 | `U04/FM-019-TC-24/` | 隔离验证，见记录 |
| FM-019-AC-18 | L · TC-25 | invoice_work_create · 同 requestId 重试只产生一个事项，关联新事项不继承旧处置 | `U04/FM-019-TC-25/` | 隔离验证，见记录 |
| FM-019-AC-19 | L · TC-26 | invoice_work_list · 分页重读不启动 Runtime，跨区同号不可见 | `U04/FM-019-TC-26/` | 隔离验证，见记录 |
| FM-019-AC-20 | L · TC-27 | invoice_work_get · 受理、运行、等待、阻断、完成分别展示 | `U04/FM-019-TC-27/` | 隔离验证，见记录 |
| FM-019-AC-21 | L · TC-28 | 自托管请求本地表单、非空工作目录、候选反馈、未登记模型 · 能力拒绝 · 派发 0 | `U04/FM-019-TC-28/` | 隔离验证，见记录 |
| FM-019-AC-22 | L · TC-29 | 双模式，先固定模型和 P1 阶段，改变默认模型、Skill 与材料授权 · 旧事项仍用 v2 · 撤权则阻断 | `U04/FM-019-TC-29/` | 隔离验证，见记录 |
| FM-019-AC-23 | L · TC-30 | S5 · 票组不漂移，A 缺件且 B 可独立复核 | `U04/FM-019-TC-30/` | 隔离验证，见记录 |
| FM-019-AC-24 | L · TC-31 | S22 · 新建只登记，重放不重复建 Work | `U04/FM-019-TC-31/` | 隔离验证，见记录 |
| FM-019-AC-25 | L · TC-32 | S46 · 移动端只读获准事项进度，不冒用财务控制 | `U04/FM-019-TC-32/` | Chrome 窄屏实测 |
| FM-019-AC-26 | L · TC-33 | S84 · 按未处置票筛选。只处理 30 张符合条件的票，另外 10 张保留待办。 | `U04/FM-019-TC-33/` | 进度实测，调度交 FM-020 |

**本版回归。** 保留原 workId 和 itemId。申请等待不续跑旧 Agent。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·Personal Agent、B 端·批量事项。核对 `create` 及 FM-019.01、FM-019.02、FM-019.03、FM-019.04 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-019/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)、[FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)、[FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)、[FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)、[FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)、[FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)、[FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 固定票组结果不一致 | 提交后改选其他票重放创建标识。应提示意图冲突，原票组、原事项目标和条目数保持不变。 | 关闭新增入口，保留已创建 Work 的原资源快照和执行位置，按原键查证后再开放 | 回放原输入，确认重复创建只返回原 Work，历史材料集合不扩大。 |
| 上下游不兼容 | create 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| Personal Agent 配置与创建交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | B 端确认只登记，切模式不迁移，重放键不改变已定票组 |

关闭新增入口，保留已创建 Work 的原资源快照和执行位置，按原键查证后再开放。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] #48、#89 已合并，基线通过。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W3 汇合（FM-022）。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
