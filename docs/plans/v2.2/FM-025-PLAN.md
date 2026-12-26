# PLAN — 为网页读取和桌面操作落实单次人工审批

> 任务 ID: FM-025 | 任务规格：[FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [GitHub #60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)（唯一 Issue） | 实施计划：[PLAN.md](./FM-025-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #151](https://github.com/ChaoDiDiaoAA/Flowmate/pull/151) · d6b1a37<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L432) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane D · 持续事项负责人 · G5 批次 · 验证排位 19 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 桌面工具的一次授权不能用于平台送审和审批。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 19。同轮隔离验证为 23。

- 目标：FM-025-AC-01 · 单次设备授权与动作回执。旧回执重放、错误设备或无桌面审批均零执行。
- 不做：不控制用户真实业务窗口、自动代批、开放通用远程控制。
- 当前实现证据：[`packages/core/src/personal-agent/desktop-actions.ts`](../../../packages/core/src/personal-agent/desktop-actions.ts#L51) 的 `createInvoiceWorkDesktopActionRepository`（L51）。同时检查[关联引用 packages/core/src/storage/bootstrap.ts:43](../../../packages/core/src/storage/bootstrap.ts#L43)。 手机和 B 端可以看到待审批提示，不能替指定桌面直接同意设备动作。
- 已确定方案：复用受控设备桥。审批绑定当次条目、动作、目标窗口或页面及有效连接。桌面展示范围和影响，明确批准一次或拒绝。其他端仅查结果。
- 受理与结果：`authorizeOnce(attemptId:Id, actionId:Id, device:Key, target:Key, allow:Bool) → {executed:Bool, receipt:Key~}`。拟议端口，非已实现声明。只读状态投影对 Web 开放。桌面经原设备桥区分浏览器只读和窗口动作，绑定本次授权、目标、有效连接与执行回执。
- 边界：目标窗口变化、断开、拒绝、过期或重放时禁止执行。只读网页授权不得升级成表单写入，网页文字不能扩权。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：设备测试仅允许未来获准的专用测试窗口与合成页面。不得操作真实业务窗口。校验设备再绑定、主机、端口、标签与单次动作，响应未知先查凭证。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-025 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-025-AC-01 | [原文 L28](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L28) | 单次设备授权与动作回执。旧回执重放、错误设备或无桌面审批均零执行。 | U01、U02、U03 | TC-01、TC-32 |
| FM-025-AC-02 | [原文 L28](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L28) | 切窗、换连接、跨源或过期均不得执行 | U01 | TC-02、TC-30 |
| FM-025-AC-03 | [原文 L30](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L30) | 一次确认至多一次实际动作，拒绝为零 | U02 | TC-03、TC-31 |
| FM-025-AC-04 | [原文 L94](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L94) | 其他终端无代批准能力，不回放旧授权 | U03 | TC-04 |
| FM-025-AC-05 | [原文 L97](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L97) | 审批后、执行前切换窗口目标或设备。拒绝旧授权，实际动作数为零。手机端只允许查看或转交桌面。 | U03 | TC-05 |
| FM-025-AC-06 | [原文 L96](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L96) | 旧回执重放、错误设备或无桌面审批均零执行。 授权范围绑定设备、目标和尝试，动作回执与模型请求分开核对。 | U03 | TC-06 |
| FM-025-AC-07 | [原文 L61](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L61) | 在原业务约束内测量单次审批等待时间与重复设备调用次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-025-AC-08 | [原文 L31](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L31) | 手机无批准命令。打开新窗口后使用旧授权必须失败。新授权只执行一次，重复点击返回原结果。 | U01、U03 | TC-08、TC-13、TC-14 |
| FM-025-AC-09 | [原文 L64](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L64) | 手机只显示转交。更换目标后拒绝旧批准 | U02、U03 | TC-09、TC-10 |
| FM-025-AC-10 | [原文 L48](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L48) | 审批状态。网页和手机只读，显示转交设备，不代理批准 | U01、U03 | TC-11、TC-12 |
| FM-025-AC-11 | [原文 L70](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L70) | invoice_work_desktop_list · 断线重读不得触发操作或重新选择窗口 | U03 | TC-15 |
| FM-025-AC-12 | [原文 L71](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L71) | invoice_work_desktop_decide · 同一决定只执行一次。未知结果禁止自动点击或输入 | U03 | TC-16 |
| FM-025-AC-13 | [原文 L72](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L72) | invoice_work_desktop_rebind · 新窗口身份不符时拒绝，不扩大原授权 | U03 | TC-17 |
| FM-025-AC-14 | [原文 L73](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L73) | invoice_work_desktop_discard · 保留已发生或效果不明的凭证，不视为撤销外部写入 | U03 | TC-18 |
| FM-025-AC-15 | [原文 L74](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L74) | invoice_work_desktop_query_decision · 重连只核对，不重新派发 | U03 | TC-19 |
| FM-025-AC-16 | [原文 L75](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L75) | invoice_work_browser_list · 另一票的标签页不能代用 | U03 | TC-20 |
| FM-025-AC-17 | [原文 L76](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L76) | invoice_work_browser_decide · 跨源正文拒绝。一次批准不能变成持续抓取 | U03 | TC-21 |
| FM-025-AC-18 | [原文 L77](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L77) | invoice_work_browser_rebind · 身份不符先重新选择，禁止替换成任意页面 | U03 | TC-22 |
| FM-025-AC-19 | [原文 L78](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L78) | invoice_work_browser_revoke · 不得宣称已经发送的材料被撤回 | U03 | TC-23 |
| FM-025-AC-20 | [原文 L79](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L79) | invoice_work_browser_query_decision · 未知结果先查证，不盲目再次抓取 | U03 | TC-24 |
| FM-025-AC-21 | [原文 L80](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L80) | cloud_desktop_attach · 重连不能继承已失效的设备控制权 | U03 | TC-25 |
| FM-025-AC-22 | [原文 L81](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L81) | cloud_desktop_next · 普通网页客户端不能拉取设备指令 | U03 | TC-26 |
| FM-025-AC-23 | [原文 L82](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L82) | cloud_desktop_detach · 断开设备不取消整个云 Work | U03 | TC-27 |
| FM-025-AC-24 | [原文 L83](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L83) | cloud_desktop_reply · 迟到、重复、错误连接返回不可污染新请求 | U03 | TC-28 |
| FM-025-AC-25 | [原文 L84](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L84) | 服务运行时关闭桌面，再从同一设备重连 · 原窗口重绑 · 未重复领取 | U03 | TC-29 |

**前端交接 · 桌面、B 端、手机 · 网页或桌面审批**

- 组件化。拟用 `ActionReview(approval:Approval, device:Key, decideOnce)`。桌面窗口持有本次设备身份，重连先失效旧绑定。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/personal-desktop-actions.tsx、apps/desktop/renderer/src/personal-browser-actions.tsx。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-025.01。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。反复重绑窗口，统计监听器与重复领取。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/device-approvals.integration.test.ts` 中断言手机只显示转交。更换目标后拒绝旧批准。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md#L46)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-025.01 审批状态 | `GET /api/v1/works/{workId}/approvals` | 财务 · — | `Page` | `200 items:Approval[] next:Cursor~` |

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [FM-019 计划](./FM-019-PLAN.md) | 带创建回执的固定票组 | 重复创建只返回原 Work，历史材料集合不扩大。 | `docs/verification/issue-FM-019/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 限定批准对象 | [FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | W4 | FM-019 | F01、F02、F03、F07 | 01、02、07、08、10 | 1 |
| U02 · 受理一次设备动作 | [FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | W4 | U01 | F04、F05、F07 | 01、03、07、09 | 2 |
| U03 · 保持非桌面只读 | [FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | W4 | U02 | F06、F07 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21、22、23、24、25 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 19"]:::gate
  U01["U01 限定批准对象"]:::a
  G --> U01
  U02["U02 受理一次设备动作"]:::a
  U01 --> U02
  U03["U03 保持非桌面只读"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验限定批准对象，缺 切窗、换连接、跨源或过期均不得执行 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)、[FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)、[FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：05 视图、19 事项 → 07 导航、25 单次授权 → 09、27。56 负责恢复中心。。专用 Electron 与测试窗口。禁止自行扩展 IPC 白名单。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：限定批准对象 → 受理一次设备动作 → 保持非桌面只读。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/personal-agent/approval-wait.ts`](../../../packages/core/src/personal-agent/approval-wait.ts#L15) | `approvalWithinBudget` · U01 |
| F02 | 核对后修改 | [`packages/core/src/personal-agent/desktop-actions.ts`](../../../packages/core/src/personal-agent/desktop-actions.ts#L51) | `createInvoiceWorkDesktopActionRepository` · U01 |
| F03 | 核对后修改 | [`packages/core/src/personal-agent/browser-reads.ts`](../../../packages/core/src/personal-agent/browser-reads.ts#L32) | `createInvoiceWorkBrowserReadRepository` · U01 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/personal-desktop-actions.tsx`](../../../apps/desktop/renderer/src/personal-desktop-actions.tsx#L4) | `PersonalDesktopWindow` · U02 |
| F05 | 核对后修改 | [`apps/desktop/renderer/src/personal-browser-actions.tsx`](../../../apps/desktop/renderer/src/personal-browser-actions.tsx#L4) | `PersonalBrowserWindow` · U02 |
| F06 | 拟新增目录 | `apps/web/src/approval-status/` | `ActionReview` · U03 |
| F07 | 拟新增文件 | `tests/finance/device-approvals.integration.test.ts` | `FM-025 行为用例` · U01、U02、U03 |

5 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 限定批准对象

- Depends on: 核对 FM-019 和本章准入，留存 B 的原始退出码。
- AC: FM-025-AC-01、FM-025-AC-02、FM-025-AC-07、FM-025-AC-08、FM-025-AC-10。
- Files: F01、F02、F03、F07 · `packages/core/src/personal-agent/approval-wait.ts`、`packages/core/src/personal-agent/desktop-actions.ts`、`packages/core/src/personal-agent/browser-reads.ts`、`tests/finance/device-approvals.integration.test.ts`。核对 `approvalWithinBudget`、`createInvoiceWorkDesktopActionRepository`、`createInvoiceWorkBrowserReadRepository` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察限定批准对象。手机和 B 端可以看到待审批提示，不能替指定桌面直接同意设备动作。
- [x] Build：把尝试、目标、控件或专用标签与连接一起校验，受原预算约束。核对 `authorizeOnce` 的现有与拟议字段，先加失败断言。
- [x] Observable result：切窗、换连接、跨源或过期均不得执行。
- [x] Unit：FM-025-TC-02，按 T 使用 `tests/finance/device-approvals.integration.test.ts`。切窗、换连接、跨源或过期均不得执行。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-025-TC-30。从「限定批准对象」触发一次并观察「切窗、换连接、跨源或过期均不得执行」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测单次审批等待时间与重复设备调用次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，目标窗口变化、断开、拒绝、过期或重放时禁止执行。只读网页授权不得升级成表单写入，网页文字不能扩权。 检查 U01/after。
- [x] Commit/PR：FM-025-U01「限定批准对象」关联 FM-025，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 受理一次设备动作

- Depends on: FM-025-U01 的 切窗、换连接、跨源或过期均不得执行。
- AC: FM-025-AC-01、FM-025-AC-03、FM-025-AC-07、FM-025-AC-09。
- Files: F04、F05、F07 · `apps/desktop/renderer/src/personal-desktop-actions.tsx`、`apps/desktop/renderer/src/personal-browser-actions.tsx`、`tests/finance/device-approvals.integration.test.ts`。核对 `PersonalDesktopWindow`、`PersonalBrowserWindow` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察受理一次设备动作。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：桌面明确展示请求范围，批准后按原目标消费一次，结果未知只查回执。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：一次确认至多一次实际动作，拒绝为零。
- [x] Unit：FM-025-TC-03，按 T 使用 `tests/finance/device-approvals.integration.test.ts`。一次确认至多一次实际动作，拒绝为零。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-025-TC-31。从「受理一次设备动作」触发一次并观察「一次确认至多一次实际动作，拒绝为零」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测单次审批等待时间与重复设备调用次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，授权范围绑定设备、目标和尝试，动作回执与模型请求分开核对。 检查 U02/after。
- [x] Commit/PR：FM-025-U02「受理一次设备动作」关联 FM-025，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 保持非桌面只读

- Depends on: FM-025-U02 的 一次确认至多一次实际动作，拒绝为零。
- AC: FM-025-AC-01、FM-025-AC-04、FM-025-AC-05、FM-025-AC-06、FM-025-AC-07、FM-025-AC-08、FM-025-AC-09、FM-025-AC-10、FM-025-AC-11、FM-025-AC-12、FM-025-AC-13、FM-025-AC-14、FM-025-AC-15、FM-025-AC-16、FM-025-AC-17、FM-025-AC-18、FM-025-AC-19、FM-025-AC-20、FM-025-AC-21、FM-025-AC-22、FM-025-AC-23、FM-025-AC-24、FM-025-AC-25。
- Files: F06、F07 · `apps/web/src/approval-status/`、`tests/finance/device-approvals.integration.test.ts`。按 `ActionReview` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察保持非桌面只读。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：网页与手机展示转交和状态，断线重新读取未决动作。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：其他终端无代批准能力，不回放旧授权。
- [x] Unit：FM-025-TC-04，按 T 使用 `tests/finance/device-approvals.integration.test.ts`。其他终端无代批准能力，不回放旧授权。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-025-TC-06。使用无敏感信息的本地样例页和专用测试窗口。先在手机尝试批准，再在桌面切换目标并重放过期请求。新授权仅允许一次指定动作，保留批准、拒绝和实际执行回执。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测单次审批等待时间与重复设备调用次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，审批后、执行前切换窗口目标或设备。拒绝旧授权，实际动作数为零。手机端只允许查看或转交桌面。 检查 U03/after。
- [x] Commit/PR：FM-025-U03「保持非桌面只读」关联 FM-025，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/service/desktop-routing.unit.test.ts`。核对 [`tests/service/desktop-routing.unit.test.ts`](../../../tests/service/desktop-routing.unit.test.ts#L4) 的 `only the explicitly bound live client receives a Work item request`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/device-approvals.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/device-approvals.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 使用无敏感信息的本地样例页和专用测试窗口。先在手机尝试批准，再在桌面切换目标并重放过期请求。新授权仅允许一次指定动作，保留批准、拒绝和实际执行回执。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察单次审批等待时间与重复设备调用次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/service/desktop-routing.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：隔离测试页、测试窗口、旧设备连接和一次性审批。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-025/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-025/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-025-TC-01 | FM-025-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「only the explicitly bound live client receives a Work item request」与当前入口，记录输入与原始结果 | 现象可归到 createInvoiceWorkDesktopActionRepository 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-025-TC-01/` | 隔离验证，见记录 |
| FM-025-TC-02 | FM-025-AC-02 | U01 | Unit · T | 把尝试、目标、控件或专用标签与连接一起校验，受原预算约束 | 切窗、换连接、跨源或过期均不得执行 | 核对限定批准对象前后的输入、输出和对象数量 | `U01/FM-025-TC-02/` | 隔离验证，见记录 |
| FM-025-TC-03 | FM-025-AC-03 | U02 | Integration · T | 桌面明确展示请求范围，批准后按原目标消费一次，结果未知只查回执 | 一次确认至多一次实际动作，拒绝为零 | 核对受理一次设备动作前后的输入、输出和对象数量 | `U02/FM-025-TC-03/` | 隔离验证，见记录 |
| FM-025-TC-04 | FM-025-AC-04 | U03 | Integration · T | 网页与手机展示转交和状态，断线重新读取未决动作 | 其他终端无代批准能力，不回放旧授权 | 核对保持非桌面只读前后的输入、输出和对象数量 | `U03/FM-025-TC-04/` | 隔离验证，见记录 |
| FM-025-TC-05 | FM-025-AC-05 | U03 | Regression · T | 审批后、执行前切换窗口目标或设备。拒绝旧授权，实际动作数为零。手机端只允许查看或转交桌面。 | 目标窗口变化、断开、拒绝、过期或重放时禁止执行。只读网页授权不得升级成表单写入，网页文字不能扩权。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-025-TC-05/` | 隔离验证，见记录 |
| FM-025-TC-06 | FM-025-AC-06 | U03 | Live · L | 使用无敏感信息的本地样例页和专用测试窗口。先在手机尝试批准，再在桌面切换目标并重放过期请求。新授权仅允许一次指定动作，保留批准、拒绝和实际执行回执。 | 旧回执重放、错误设备或无桌面审批均零执行。 | 审批后、执行前切换窗口目标或设备。拒绝旧授权，实际动作数为零。手机端只允许查看或转交桌面。 | `U03/FM-025-TC-06/` | 隔离验证，见记录 |
| FM-025-TC-07 | FM-025-AC-07 | U03 | Performance · P | 单次审批等待时间与重复设备调用次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-025-TC-07/` | 隔离验证，见记录 |
| FM-025-TC-08 | FM-025-AC-08 | U01 | Contract · T | 核对 authorizeOnce(attemptId:Id, actionId:Id, device:Key, target:Key, allow:Bool) → {executed:Bool, receipt:Key~} 的输入类型与响应分支。手机无批准命令。打开新窗口后使用旧授权必须失败。新授权只执行一次，重复点击返回原结果。 | 授权范围绑定设备、目标和尝试，动作回执与模型请求分开核对。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-025-TC-08/` | 隔离验证，见记录 |
| FM-025-TC-09 | FM-025-AC-09 | U02 | UI · T | 网页或桌面审批：decideOnce，另触发取消或失权 | 手机只显示转交。更换目标后拒绝旧批准 | 桌面窗口持有本次设备身份，重连先失效旧绑定 | `U02/FM-025-TC-09/` | 隔离验证，见记录 |
| FM-025-TC-10 | FM-025-AC-09 | U03 | Live · L | 用真实终端复核 ActionReview，记录对照变体、焦点、回退和重连 | FM-025.01。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-025-TC-10/` | 隔离验证，见记录 |
| FM-025-TC-11 | FM-025-AC-10 | U01 | Contract · T | FM-025.01 GET /api/v1/works/{workId}/approvals。按原规格样例发送，角色为财务，按登录或只读条件 | 200 items:Approval[] next:Cursor~。网页和手机只读，显示转交设备，不代理批准 | 读取不新增业务记录 | `U01/FM-025-TC-11/` | 隔离验证，见记录 |
| FM-025-TC-12 | FM-025-AC-10 | U03 | Integration · L | FM-025.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-025-TC-12/` | 隔离验证，见记录 |
| FM-025-TC-13 | FM-025-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.decideDesktopAction 走 flowmate:invoice-work-desktop-decide，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 设备审批 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-025-TC-13/` | 隔离验证，见记录 |
| FM-025-TC-14 | FM-025-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.decideBrowserRead 走 flowmate:invoice-work-browser-decide，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 设备审批 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-025-TC-14/` | 隔离验证，见记录 |
| FM-025-TC-15 | FM-025-AC-11 | U03 | Contract · L | C12 invoice_work_desktop_list。共有 · 列出本 Work 的原桌面请求、目标与审批状态 | 断线重读不得触发操作或重新选择窗口 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-15/` | 隔离验证，见记录 |
| FM-025-TC-16 | FM-025-AC-12 | U03 | Contract · L | C13 invoice_work_desktop_decide。共有 · 核对票、目标窗口、原工具和具体动作后保存决定 | 同一决定只执行一次。未知结果禁止自动点击或输入 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-16/` | 隔离验证，见记录 |
| FM-025-TC-17 | FM-025-AC-13 | U03 | Contract · L | C14 invoice_work_desktop_rebind。共有 · 批准后派发前换连接，确认原窗口再绑定 | 新窗口身份不符时拒绝，不扩大原授权 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-17/` | 隔离验证，见记录 |
| FM-025-TC-18 | FM-025-AC-14 | U03 | Contract · L | C15 invoice_work_desktop_discard。共有 · 按原请求丢弃不能继续的桌面动作 | 保留已发生或效果不明的凭证，不视为撤销外部写入 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-18/` | 隔离验证，见记录 |
| FM-025-TC-19 | FM-025-AC-15 | U03 | Contract · L | C16 invoice_work_desktop_query_decision。共有 · 按原决定标识查保存结果 | 重连只核对，不重新派发 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-19/` | 隔离验证，见记录 |
| FM-025-TC-20 | FM-025-AC-16 | U03 | Contract · L | C17 invoice_work_browser_list。共有 · 逐票返回原专用标签页读取申请 | 另一票的标签页不能代用 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-20/` | 隔离验证，见记录 |
| FM-025-TC-21 | FM-025-AC-17 | U03 | Contract · L | C18 invoice_work_browser_decide。共有 · 核对协议、主机、端口和专用标签后批准一次或拒绝 | 跨源正文拒绝。一次批准不能变成持续抓取 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-21/` | 隔离验证，见记录 |
| FM-025-TC-22 | FM-025-AC-18 | U03 | Contract · L | C19 invoice_work_browser_rebind。共有 · 换连接时确认原审批同源目标 | 身份不符先重新选择，禁止替换成任意页面 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-22/` | 隔离验证，见记录 |
| FM-025-TC-23 | FM-025-AC-19 | U03 | Contract · L | C20 invoice_work_browser_revoke。共有 · 撤销后续读取权限并记录状态 | 不得宣称已经发送的材料被撤回 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-23/` | 隔离验证，见记录 |
| FM-025-TC-24 | FM-025-AC-20 | U03 | Contract · L | C21 invoice_work_browser_query_decision。共有 · 核对原读取决定 | 未知结果先查证，不盲目再次抓取 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-24/` | 隔离验证，见记录 |
| FM-025-TC-25 | FM-025-AC-21 | U03 | Contract · L | C55 cloud_desktop_attach。自托管 · 绑定当前桌面连接标识，隔离旧连接 | 重连不能继承已失效的设备控制权 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-25/` | 隔离验证，见记录 |
| FM-025-TC-26 | FM-025-AC-22 | U03 | Contract · L | C56 cloud_desktop_next。自托管 · 仅向原连接派发待执行请求，等待可取消 | 普通网页客户端不能拉取设备指令 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-26/` | 隔离验证，见记录 |
| FM-025-TC-27 | FM-025-AC-23 | U03 | Contract · L | C57 cloud_desktop_detach。自托管 · 断开同一 connectionId，处理未决等待 | 断开设备不取消整个云 Work | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-27/` | 隔离验证，见记录 |
| FM-025-TC-28 | FM-025-AC-24 | U03 | Contract · L | C58 cloud_desktop_reply。自托管 · 按连接、动作 UUID 和结果回填 | 迟到、重复、错误连接返回不可污染新请求 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-025-TC-28/` | 隔离验证，见记录 |
| FM-025-TC-29 | FM-025-AC-25 | U03 | Live · L | M08 服务运行时关闭桌面，再从同一设备重连。D01 离线再连接 | 原窗口重绑 · 未重复领取 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-025-TC-29/` | 隔离验证，见记录 |
| FM-025-TC-30 | FM-025-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「限定批准对象」的输入，保留原调用与目标身份 | 切窗、换连接、跨源或过期均不得执行 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-025-TC-30/` | 隔离验证，见记录 |
| FM-025-TC-31 | FM-025-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、手机浏览器只驱动「受理一次设备动作」的输入，保留原调用与目标身份 | 一次确认至多一次实际动作，拒绝为零 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-025-TC-31/` | 隔离验证，见记录 |
| FM-025-TC-32 | FM-025-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用受控设备桥。审批绑定当次条目、动作、目标窗口或页面及有效连接。桌面展示范围和影响，明确批准一次或拒绝。其他端仅查结果。 | 旧回执重放、错误设备或无桌面审批均零执行。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-025-TC-32/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-025-AC-01 | B · TC-01、R · TC-32 | 单次设备授权与动作回执。旧回执重放、错误设备或无桌面审批均零执行。 | `U01/FM-025-TC-01/` | 隔离验证，见记录 |
| FM-025-AC-02 | T · TC-02、L · TC-30 | 切窗、换连接、跨源或过期均不得执行 | `U01/FM-025-TC-02/` | 隔离验证，见记录 |
| FM-025-AC-03 | T · TC-03、L · TC-31 | 一次确认至多一次实际动作，拒绝为零 | `U02/FM-025-TC-03/` | 隔离验证，见记录 |
| FM-025-AC-04 | T · TC-04 | 其他终端无代批准能力，不回放旧授权 | `U03/FM-025-TC-04/` | 隔离验证，见记录 |
| FM-025-AC-05 | T · TC-05 | 审批后、执行前切换窗口目标或设备。拒绝旧授权，实际动作数为零。手机端只允许查看或转交桌面。 | `U03/FM-025-TC-05/` | 隔离验证，见记录 |
| FM-025-AC-06 | L · TC-06 | 旧回执重放、错误设备或无桌面审批均零执行。 授权范围绑定设备、目标和尝试，动作回执与模型请求分开核对。 | `U03/FM-025-TC-06/` | 隔离验证，见记录 |
| FM-025-AC-07 | P · TC-07 | 在原业务约束内测量单次审批等待时间与重复设备调用次数，对比同场景基线。 | `U03/FM-025-TC-07/` | 隔离验证，见记录 |
| FM-025-AC-08 | T · TC-08、T · TC-13、T · TC-14 | 手机无批准命令。打开新窗口后使用旧授权必须失败。新授权只执行一次，重复点击返回原结果。 | `U01/FM-025-TC-08/` | 隔离验证，见记录 |
| FM-025-AC-09 | T · TC-09、L · TC-10 | 手机只显示转交。更换目标后拒绝旧批准 | `U02/FM-025-TC-09/` | 隔离验证，见记录 |
| FM-025-AC-10 | T · TC-11、L · TC-12 | 审批状态。网页和手机只读，显示转交设备，不代理批准 | `U01/FM-025-TC-11/` | 隔离验证，见记录 |
| FM-025-AC-11 | L · TC-15 | invoice_work_desktop_list · 断线重读不得触发操作或重新选择窗口 | `U03/FM-025-TC-15/` | 隔离验证，见记录 |
| FM-025-AC-12 | L · TC-16 | invoice_work_desktop_decide · 同一决定只执行一次。未知结果禁止自动点击或输入 | `U03/FM-025-TC-16/` | 隔离验证，见记录 |
| FM-025-AC-13 | L · TC-17 | invoice_work_desktop_rebind · 新窗口身份不符时拒绝，不扩大原授权 | `U03/FM-025-TC-17/` | 隔离验证，见记录 |
| FM-025-AC-14 | L · TC-18 | invoice_work_desktop_discard · 保留已发生或效果不明的凭证，不视为撤销外部写入 | `U03/FM-025-TC-18/` | 隔离验证，见记录 |
| FM-025-AC-15 | L · TC-19 | invoice_work_desktop_query_decision · 重连只核对，不重新派发 | `U03/FM-025-TC-19/` | 隔离验证，见记录 |
| FM-025-AC-16 | L · TC-20 | invoice_work_browser_list · 另一票的标签页不能代用 | `U03/FM-025-TC-20/` | 隔离验证，见记录 |
| FM-025-AC-17 | L · TC-21 | invoice_work_browser_decide · 跨源正文拒绝。一次批准不能变成持续抓取 | `U03/FM-025-TC-21/` | 隔离验证，见记录 |
| FM-025-AC-18 | L · TC-22 | invoice_work_browser_rebind · 身份不符先重新选择，禁止替换成任意页面 | `U03/FM-025-TC-22/` | 隔离验证，见记录 |
| FM-025-AC-19 | L · TC-23 | invoice_work_browser_revoke · 不得宣称已经发送的材料被撤回 | `U03/FM-025-TC-23/` | 隔离验证，见记录 |
| FM-025-AC-20 | L · TC-24 | invoice_work_browser_query_decision · 未知结果先查证，不盲目再次抓取 | `U03/FM-025-TC-24/` | 隔离验证，见记录 |
| FM-025-AC-21 | L · TC-25 | cloud_desktop_attach · 重连不能继承已失效的设备控制权 | `U03/FM-025-TC-25/` | 隔离验证，见记录 |
| FM-025-AC-22 | L · TC-26 | cloud_desktop_next · 普通网页客户端不能拉取设备指令 | `U03/FM-025-TC-26/` | 隔离验证，见记录 |
| FM-025-AC-23 | L · TC-27 | cloud_desktop_detach · 断开设备不取消整个云 Work | `U03/FM-025-TC-27/` | 隔离验证，见记录 |
| FM-025-AC-24 | L · TC-28 | cloud_desktop_reply · 迟到、重复、错误连接返回不可污染新请求 | `U03/FM-025-TC-28/` | 隔离验证，见记录 |
| FM-025-AC-25 | L · TC-29 | 服务运行时关闭桌面，再从同一设备重连 · 原窗口重绑 · 未重复领取 | `U03/FM-025-TC-29/` | 隔离验证，见记录 |

**本版回归。** 桌面工具的一次授权不能用于平台送审和审批。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：网页或桌面审批。核对 `authorizeOnce` 及 FM-025.01 的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-025/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 设备审批结果不一致 | 审批后、执行前切换窗口目标或设备。拒绝旧授权，实际动作数为零。手机端只允许查看或转交桌面。 | 撤销一次性授权并隔离未知动作，人工核实原窗口与回执后才可重绑 | 回放原输入，确认旧回执重放、错误设备或无桌面审批均零执行。 |
| 上下游不兼容 | authorizeOnce 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 网页或桌面审批交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 手机只显示转交。更换目标后拒绝旧批准 |

撤销一次性授权并隔离未知动作，人工核实原窗口与回执后才可重绑。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
