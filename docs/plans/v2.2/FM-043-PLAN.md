# PLAN — 按角色展示活动历史与可追溯的运行时间线

> 任务 ID: FM-043 | 任务规格：[FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [GitHub #78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)（唯一 Issue） | 实施计划：[PLAN.md](./FM-043-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #170](https://github.com/ChaoDiDiaoAA/Flowmate/pull/170) · edda687<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L450) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane E · 活动记录负责人 · G6 四端 · 验证排位 29 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 将请求、申请版本和核验回执关联到时间线，不记录请求正文和凭据。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 19、30。同轮隔离验证为 42。

- 目标：FM-043-AC-01 · 跨终端运行事实与授权视图。重复事件不增加步骤，查询不发起执行，耗时可核对。
- 不做：不重跑历史任务、导出未脱敏日志。
- 当前实现证据：[`packages/core/src/personal-agent/timeline.ts`](../../../packages/core/src/personal-agent/timeline.ts#L251) 的 `createInvoiceWorkTimelineService`（L251）。同时检查[关联引用 packages/core/src/personal-agent/invoice-work.ts:67](../../../packages/core/src/personal-agent/invoice-work.ts#L67)。 演示用固定耗时和事件说明进度。个人办理进度、团队运行透视和工作区活动须复用真实记录并裁剪可见范围。
- 已确定方案：按提交位置查询原工作、运行、工具调用与回执。模型时间、工具时间和等待时间分别展示。事件只唤醒读取，分页与重连合并已确认记录。
- 受理与结果：`readTimeline(runId:Id, cursor?:Cursor) → Call[]`。拟议端口，非已实现声明。按原 runId、sequence 和 toolCallId 归并事件。调用用时、模型时间与等待时间分别计算。时间线查询不触发执行。
- 边界：缺失时长显示不可用，不填预设数字。重复通知、乱序和断线不得重复计数。经办人不得见他人票据、凭据或内部推理。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“待办 71、百条事件、重复位置及缺耗时的工具调用”复核 readTimeline 能否满足原规格。原事件位置和工具 ID 决定顺序与归属。缺值、零值、重试分别呈现。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-043 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-043-AC-01 | [原文 L30](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L30) | 跨终端运行事实与授权视图。重复事件不增加步骤，查询不发起执行，耗时可核对。 | U01、U02、U03 | TC-01、TC-33 |
| FM-043-AC-02 | [原文 L30](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L30) | 相同事件只计一次，未测耗时与零值不同 | U01 | TC-02、TC-31 |
| FM-043-AC-03 | [原文 L32](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L32) | 无重复记录与新模型请求，失权后不再有正文 | U02 | TC-03、TC-32 |
| FM-043-AC-04 | [原文 L95](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L95) | 个人端不泄露团队轨迹，工具汇总可按原记录复算 | U03 | TC-04 |
| FM-043-AC-05 | [原文 L98](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L98) | 重放一条旧调用结果并在翻页时撤销查看权限。不能重复计时或继续返回受限正文，缺失耗时不显示为零。 | U03 | TC-05 |
| FM-043-AC-06 | [原文 L97](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L97) | 重复事件不增加步骤，查询不发起执行，耗时可核对。 原事件位置和工具 ID 决定顺序与归属。缺值、零值、重试分别呈现。 | U03 | TC-06 |
| FM-043-AC-07 | [原文 L70](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L70) | 在原业务约束内测量事件合并与分页 p95、重复计时及未释放订阅，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-043-AC-08 | [原文 L33](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L33) | 重放事件和跨页回读后不重复计时。未采集耗时为 null，零毫秒仍保持零。 | U01、U03 | TC-08、TC-15、TC-16、TC-17 |
| FM-043-AC-09 | [原文 L73](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L73) | 模型、工具和等待时间分别核算，旧事件不重复计时 | U02、U03 | TC-09、TC-10 |
| FM-043-AC-10 | [原文 L50](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L50) | 授权活动。经办人仅本人办理进度，不泄露团队轨迹 | U01、U03 | TC-11、TC-12 |
| FM-043-AC-11 | [原文 L51](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L51) | 调用时间线。按调用号去重。缺值与零耗时分开 | U01、U03 | TC-13、TC-14 |
| FM-043-AC-12 | [原文 L79](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L79) | personal_task_list · 旧根任务与按票任务可区分，不混入另一工作区 | U03 | TC-18 |
| FM-043-AC-13 | [原文 L80](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L80) | personal_task_get · 父子任务、票据和来源引用一致 | U03 | TC-19 |
| FM-043-AC-14 | [原文 L81](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L81) | personal_task_history · 按票、子任务和 reviewer 分开，查询不触发模型 | U03 | TC-20 |
| FM-043-AC-15 | [原文 L82](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L82) | personal_task_history_entry · 多字节截断后能按返回游标拼回，不串会话 | U03 | TC-21 |
| FM-043-AC-16 | [原文 L83](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L83) | invoice_work_timeline · 观测过期不删除业务事实。不可把预览当最终答案 | U03 | TC-22 |
| FM-043-AC-17 | [原文 L84](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L84) | cloud_progress_wait · 预览代次变更或落后时丢弃碎片并重读快照 | U03 | TC-23 |
| FM-043-AC-18 | [原文 L85](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L85) | 本地与服务端，分别启动本地候选反馈、旧根历史、独立复核与子报告，模拟观测到期 · 候选反馈仍可查 · 业务回执在 | U03 | TC-24 |
| FM-043-AC-19 | [原文 L18](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L18) | S11 · 原始活动记录可核对触发者与对象 | U03 | TC-25 |
| FM-043-AC-20 | [原文 L18](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L18) | S25 · 待办 71 可回溯到发起操作和原票 | U03 | TC-26 |
| FM-043-AC-21 | [原文 L18](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L18) | S26 · 工具耗时不混入模型耗时，原调用可查 | U03 | TC-27 |
| FM-043-AC-22 | [原文 L18](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L18) | S39 · 个人进度不暴露团队轨迹 | U03 | TC-28 |
| FM-043-AC-23 | [原文 L18](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L18) | S51 · 工具耗时单位与原始调用一致 | U03 | TC-29 |
| FM-043-AC-24 | [原文 L18](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L18) | S89 · 回到原候选进行人工复核。候选已保存不表示已经接受。 | U03 | TC-30 |

**前端交接 · 桌面、B 端、C 端、手机 · 活动与工具时间线**

- 组件化。拟用 `RunTimeline(events:Activity[], calls:Call[], loadEarlier)`。时间线按事件位置有序合并，退出释放订阅。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/activity.tsx、apps/desktop/renderer/src/event-state.ts。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-043.01、FM-043.02。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。重复投递百条事件，测行数与处理耗时。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/resources/activity-timeline.integration.test.ts` 中断言模型、工具和等待时间分别核算，旧事件不重复计时。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md#L48)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-043.01 授权活动 | `GET /api/v1/activity` | 获权读者 · — | `Page todoId?:Id workId?:Id` | `200 items:Activity[] next:Cursor~` |
| FM-043.02 调用时间线 | `GET /api/v1/runs/{runId}/timeline` | 获权读者 · — | `Page` | `200 items:Call[] modelMs:Rev~ waitMs:Rev~ next:Cursor~` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [FM-019 计划](./FM-019-PLAN.md) | 带创建回执的固定票组 | 重复创建只返回原 Work，历史材料集合不扩大。 | `docs/verification/issue-FM-019/contracts/` |
| [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) · [FM-030 计划](./FM-030-PLAN.md) | 稳定的会话绑定与输入回执 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | `docs/verification/issue-FM-030/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 投影真实时间线 | [FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) | W5 | FM-019、FM-030 | F01、F06、F07 | 01、02、07、08、10、11 | 1 |
| U02 · 按位置补查 | [FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) | W5 | U01 | F02、F03、F04、F07 | 01、03、07、09 | 2 |
| U03 · 比较四端可见性 | [FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) | W5 | U02 | F05、F07 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21、22、23、24 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 19、30"]:::gate
  U01["U01 投影真实时间线"]:::a
  G --> U01
  U02["U02 按位置补查"]:::a
  U01 --> U02
  U03["U03 比较四端可见性"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验投影真实时间线，缺 相同事件只计一次，未测耗时与零值不同 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：43 运行事实、44 隔离实验 → 45 评分、46 回归基准 → 49。评测根与生产库分离，不改线上结果。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：投影真实时间线 → 按位置补查 → 比较四端可见性。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/personal-agent/timeline.ts`](../../../packages/core/src/personal-agent/timeline.ts#L251) | `createInvoiceWorkTimelineService` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/activity.tsx`](../../../apps/desktop/renderer/src/activity.tsx#L54) | `ActivityPage` · U02 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/event-state.ts`](../../../apps/desktop/renderer/src/event-state.ts#L13) | `createEventView` · U02 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/processing-history.css`](../../../apps/desktop/renderer/src/processing-history.css#L1) | `.processing-history` · U02 |
| F05 | 拟新增目录 | `apps/web/src/timeline/` | `RunTimeline` · U03 |
| F06 | 拟新增目录 | `apps/web-api/src/timeline/` | `readTimeline` · U01 |
| F07 | 拟新增文件 | `tests/resources/activity-timeline.integration.test.ts` | `FM-043 行为用例` · U01、U02、U03 |

4 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 投影真实时间线

- Depends on: 核对 FM-019、FM-030 和本章准入，留存 B 的原始退出码。
- AC: FM-043-AC-01、FM-043-AC-02、FM-043-AC-07、FM-043-AC-08、FM-043-AC-10、FM-043-AC-11。
- Files: F01、F06、F07 · `packages/core/src/personal-agent/timeline.ts`、`apps/web-api/src/timeline/`、`tests/resources/activity-timeline.integration.test.ts`。核对 `createInvoiceWorkTimelineService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察投影真实时间线。演示用固定耗时和事件说明进度。个人办理进度、团队运行透视和工作区活动须复用真实记录并裁剪可见范围。
- [x] Build：按运行、工具调用和提交位置归并，分开模型、等待与工具耗时。核对 `readTimeline` 的现有与拟议字段，先加失败断言。
- [x] Observable result：相同事件只计一次，未测耗时与零值不同。
- [x] Unit：FM-043-TC-02，按 T 使用 `tests/resources/activity-timeline.integration.test.ts`。相同事件只计一次，未测耗时与零值不同。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-043-TC-31。从「投影真实时间线」触发一次并观察「相同事件只计一次，未测耗时与零值不同」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测事件合并与分页 p95、重复计时及未释放订阅。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，缺失时长显示不可用，不填预设数字。重复通知、乱序和断线不得重复计数。经办人不得见他人票据、凭据或内部推理。 检查 U01/after。
- [x] Commit/PR：FM-043-U01「投影真实时间线」关联 FM-043，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 按位置补查

- Depends on: FM-043-U01 的 相同事件只计一次，未测耗时与零值不同。
- AC: FM-043-AC-01、FM-043-AC-03、FM-043-AC-07、FM-043-AC-09。
- Files: F02、F03、F04、F07 · `apps/desktop/renderer/src/activity.tsx`、`apps/desktop/renderer/src/event-state.ts`、`apps/desktop/renderer/src/processing-history.css`、`tests/resources/activity-timeline.integration.test.ts`。核对 `ActivityPage`、`createEventView`、`.processing-history` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察按位置补查。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：断流后从最后确认游标重读并裁剪失效权限，卸载时释放旧监听。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：无重复记录与新模型请求，失权后不再有正文。
- [x] Unit：FM-043-TC-03，按 T 使用 `tests/resources/activity-timeline.integration.test.ts`。无重复记录与新模型请求，失权后不再有正文。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-043-TC-32。从「按位置补查」触发一次并观察「无重复记录与新模型请求，失权后不再有正文」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测事件合并与分页 p95、重复计时及未释放订阅。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，原事件位置和工具 ID 决定顺序与归属。缺值、零值、重试分别呈现。 检查 U02/after。
- [x] Commit/PR：FM-043-U02「按位置补查」关联 FM-043，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 比较四端可见性

- Depends on: FM-043-U02 的 无重复记录与新模型请求，失权后不再有正文。
- AC: FM-043-AC-01、FM-043-AC-04、FM-043-AC-05、FM-043-AC-06、FM-043-AC-07、FM-043-AC-08、FM-043-AC-09、FM-043-AC-10、FM-043-AC-11、FM-043-AC-12、FM-043-AC-13、FM-043-AC-14、FM-043-AC-15、FM-043-AC-16、FM-043-AC-17、FM-043-AC-18、FM-043-AC-19、FM-043-AC-20、FM-043-AC-21、FM-043-AC-22、FM-043-AC-23、FM-043-AC-24。
- Files: F05、F07 · `apps/web/src/timeline/`、`tests/resources/activity-timeline.integration.test.ts`。按 `RunTimeline` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察比较四端可见性。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：从待办追查触发者再核对各端获准字段和耗时单位。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：个人端不泄露团队轨迹，工具汇总可按原记录复算。
- [x] Unit：FM-043-TC-04，按 T 使用 `tests/resources/activity-timeline.integration.test.ts`。个人端不泄露团队轨迹，工具汇总可按原记录复算。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-043-TC-06。由待办 71 倒查登记和触发调用，再按同一 runId 对比桌面、B 端、个人电脑和手机。重连后分页，核实无漏项、无重复、无新模型调用。抽样核对原始耗时单位。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测事件合并与分页 p95、重复计时及未释放订阅。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，重放一条旧调用结果并在翻页时撤销查看权限。不能重复计时或继续返回受限正文，缺失耗时不显示为零。 检查 U03/after。
- [x] Commit/PR：FM-043-U03「比较四端可见性」关联 FM-043，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-timeline.integration.test.ts`。核对 [`tests/core/storage/invoice-work-timeline.integration.test.ts`](../../../tests/core/storage/invoice-work-timeline.integration.test.ts#L22) 的 `timeline is read-only, paginates equal timestamps by original keys and validates its actual cursor owner`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/resources/activity-timeline.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/resources/activity-timeline.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 由待办 71 倒查登记和触发调用，再按同一 runId 对比桌面、B 端、个人电脑和手机。重连后分页，核实无漏项、无重复、无新模型调用。抽样核对原始耗时单位。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察事件合并与分页 p95、重复计时及未释放订阅。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-timeline.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：待办 71、百条事件、重复位置及缺耗时的工具调用。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-043/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-043/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-043-TC-01 | FM-043-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「timeline is read-only, paginates equal timestamps by original keys and validates its actual cursor owner」与当前入口，记录输入与原始结果 | 现象可归到 createInvoiceWorkTimelineService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-043-TC-01/` | 隔离验证，见记录 |
| FM-043-TC-02 | FM-043-AC-02 | U01 | Unit · T | 按运行、工具调用和提交位置归并，分开模型、等待与工具耗时 | 相同事件只计一次，未测耗时与零值不同 | 核对投影真实时间线前后的输入、输出和对象数量 | `U01/FM-043-TC-02/` | 隔离验证，见记录 |
| FM-043-TC-03 | FM-043-AC-03 | U02 | Integration · T | 断流后从最后确认游标重读并裁剪失效权限，卸载时释放旧监听 | 无重复记录与新模型请求，失权后不再有正文 | 核对按位置补查前后的输入、输出和对象数量 | `U02/FM-043-TC-03/` | 隔离验证，见记录 |
| FM-043-TC-04 | FM-043-AC-04 | U03 | Integration · T | 从待办追查触发者再核对各端获准字段和耗时单位 | 个人端不泄露团队轨迹，工具汇总可按原记录复算 | 核对比较四端可见性前后的输入、输出和对象数量 | `U03/FM-043-TC-04/` | 隔离验证，见记录 |
| FM-043-TC-05 | FM-043-AC-05 | U03 | Regression · T | 重放一条旧调用结果并在翻页时撤销查看权限。不能重复计时或继续返回受限正文，缺失耗时不显示为零。 | 缺失时长显示不可用，不填预设数字。重复通知、乱序和断线不得重复计数。经办人不得见他人票据、凭据或内部推理。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-043-TC-05/` | 隔离验证，见记录 |
| FM-043-TC-06 | FM-043-AC-06 | U03 | Live · L | 由待办 71 倒查登记和触发调用，再按同一 runId 对比桌面、B 端、个人电脑和手机。重连后分页，核实无漏项、无重复、无新模型调用。抽样核对原始耗时单位。 | 重复事件不增加步骤，查询不发起执行，耗时可核对。 | 重放一条旧调用结果并在翻页时撤销查看权限。不能重复计时或继续返回受限正文，缺失耗时不显示为零。 | `U03/FM-043-TC-06/` | 隔离验证，见记录 |
| FM-043-TC-07 | FM-043-AC-07 | U03 | Performance · P | 事件合并与分页 p95、重复计时及未释放订阅。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-043-TC-07/` | 已测候选，对照待验 |
| FM-043-TC-08 | FM-043-AC-08 | U01 | Contract · T | 核对 readTimeline(runId:Id, cursor?:Cursor) → Call[] 的输入类型与响应分支。重放事件和跨页回读后不重复计时。未采集耗时为 null，零毫秒仍保持零。 | 原事件位置和工具 ID 决定顺序与归属。缺值、零值、重试分别呈现。 | 错误不能绕过 活动记录负责人 的写入边界 | `U01/FM-043-TC-08/` | 隔离验证，见记录 |
| FM-043-TC-09 | FM-043-AC-09 | U02 | UI · T | 活动与工具时间线：loadEarlier，另触发取消或失权 | 模型、工具和等待时间分别核算，旧事件不重复计时 | 时间线按事件位置有序合并，退出释放订阅 | `U02/FM-043-TC-09/` | 隔离验证，见记录 |
| FM-043-TC-10 | FM-043-AC-09 | U03 | Live · L | 用真实终端复核 RunTimeline，记录对照变体、焦点、回退和重连 | FM-043.01、FM-043.02。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-043-TC-10/` | 隔离验证，见记录 |
| FM-043-TC-11 | FM-043-AC-10 | U01 | Contract · T | FM-043.01 GET /api/v1/activity。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 items:Activity[] next:Cursor~。经办人仅本人办理进度，不泄露团队轨迹 | 读取不新增业务记录 | `U01/FM-043-TC-11/` | 隔离验证，见记录 |
| FM-043-TC-12 | FM-043-AC-10 | U03 | Integration · L | FM-043.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-043-TC-12/` | 隔离验证，见记录 |
| FM-043-TC-13 | FM-043-AC-11 | U01 | Contract · T | FM-043.02 GET /api/v1/runs/{runId}/timeline。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 items:Call[] modelMs:Rev~ waitMs:Rev~ next:Cursor~。按调用号去重。缺值与零耗时分开 | 读取不新增业务记录 | `U01/FM-043-TC-13/` | 隔离验证，见记录 |
| FM-043-TC-14 | FM-043-AC-11 | U03 | Integration · L | FM-043.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-043-TC-14/` | 隔离验证，见记录 |
| FM-043-TC-15 | FM-043-AC-08 | U03 | Contract · T | 由 window.flowmate.listActivity 走 flowmate:list-activity，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 运行时间线 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-043-TC-15/` | 隔离验证，见记录 |
| FM-043-TC-16 | FM-043-AC-08 | U03 | Contract · T | 由 window.flowmate.queryRuntimeEvents 走 flowmate:query-runtime-events，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 运行时间线 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-043-TC-16/` | 隔离验证，见记录 |
| FM-043-TC-17 | FM-043-AC-08 | U03 | Contract · T | 由 window.flowmate.listRunToolCalls 走 flowmate:list-run-tool-calls，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 运行时间线 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-043-TC-17/` | 隔离验证，见记录 |
| FM-043-TC-18 | FM-043-AC-12 | U03 | Contract · L | C22 personal_task_list。共有 · 返回尝试和归属子任务列表 | 旧根任务与按票任务可区分，不混入另一工作区 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-043-TC-18/` | 隔离验证，见记录 |
| FM-043-TC-19 | FM-043-AC-13 | U03 | Contract · L | C23 personal_task_get。共有 · 按原任务查看详情与关联状态 | 父子任务、票据和来源引用一致 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-043-TC-19/` | 隔离验证，见记录 |
| FM-043-TC-20 | FM-043-AC-14 | U03 | Contract · L | C25 personal_task_history。共有 · 按授权 owner 分页读取原生记录，兼容旧根会话 | 按票、子任务和 reviewer 分开，查询不触发模型 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-043-TC-20/` | 隔离验证，见记录 |
| FM-043-TC-21 | FM-043-AC-15 | U03 | Contract · L | C26 personal_task_history_entry。共有 · 按 entryId、快照上界和 offset 读取原文 | 多字节截断后能按返回游标拼回，不串会话 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-043-TC-21/` | 隔离验证，见记录 |
| FM-043-TC-22 | FM-043-AC-16 | U03 | Contract · L | C27 invoice_work_timeline。共有 · 区分业务凭证、阶段、工具引用与模型观测 | 观测过期不删除业务事实。不可把预览当最终答案 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-043-TC-22/` | 隔离验证，见记录 |
| FM-043-TC-23 | FM-043-AC-17 | U03 | Contract · L | C44 cloud_progress_wait。自托管 · 使用 generation 和 sequence 长轮询，返回前复核授权 | 预览代次变更或落后时丢弃碎片并重读快照 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-043-TC-23/` | 隔离验证，见记录 |
| FM-043-TC-24 | FM-043-AC-18 | U03 | Live · L | D15 本地与服务端，分别启动本地候选反馈、旧根历史、独立复核与子报告，模拟观测到期。本地观察已过期 · 反馈存档 | 候选反馈仍可查 · 业务回执在 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-043-TC-24/` | 隔离验证，见记录 |
| FM-043-TC-25 | FM-043-AC-19 | U03 | E2E · L | S11 活动记录 · 上午处理记录。还原今天 09:40 到 09:43 的处理顺序。请指出哪一步触发了待办，哪一步生成了候选，以及两者是否属于同一张票。 | 原始活动记录可核对触发者与对象 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-043-TC-25/` | 隔离验证，见记录 |
| FM-043-TC-26 | FM-043-AC-20 | U03 | E2E · L | S25 活动记录 · 待办 71 · 来源追踪。请从待办 71 倒查触发过程，列出当时是谁读取资料、什么字段缺失、是否影响同批次另一张票。 | 待办 71 可回溯到发起操作和原票 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-043-TC-26/` | 隔离验证，见记录 |
| FM-043-TC-27 | FM-043-AC-21 | U03 | E2E · L | S26 运行透视 · 工具耗时分析。拆开本轮工具耗时，指出最慢的一步和占比，列出可回查的运行号与调用号。模型时间不要算到工具里。 | 工具耗时不混入模型耗时，原调用可查 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-043-TC-27/` | 隔离验证，见记录 |
| FM-043-TC-28 | FM-043-AC-22 | U03 | E2E · L | S39 运行记录 · 个人处理进度。这张票已经读取和复算过了吗？请按时间顺序说明完成到哪一步，以及我现在应该等待还是补充材料。 | 个人进度不暴露团队轨迹 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-043-TC-28/` | 隔离验证，见记录 |
| FM-043-TC-29 | FM-043-AC-23 | U03 | E2E · L | S51 运行透视 · 执行耗时速览。手机上看运行比较慢，请拆出正文读取和金额复算各用了多久，哪一步应优先排查？ | 工具耗时单位与原始调用一致 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-043-TC-29/` | 隔离验证，见记录 |
| FM-043-TC-30 | FM-043-AC-24 | U03 | E2E · L | S89 Agent · 恢复原工具反馈 · W43。工具已经保存候选，但回执丢失了怎么办？ | 回到原候选进行人工复核。候选已保存不表示已经接受。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-043-TC-30/` | 隔离验证，见记录 |
| FM-043-TC-31 | FM-043-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「投影真实时间线」的输入，保留原调用与目标身份 | 相同事件只计一次，未测耗时与零值不同 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-043-TC-31/` | 隔离验证，见记录 |
| FM-043-TC-32 | FM-043-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「按位置补查」的输入，保留原调用与目标身份 | 无重复记录与新模型请求，失权后不再有正文 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-043-TC-32/` | 隔离验证，见记录 |
| FM-043-TC-33 | FM-043-AC-01 | U03 | Regression · R | 从基线入口重新驱动：按提交位置查询原工作、运行、工具调用与回执。模型时间、工具时间和等待时间分别展示。事件只唤醒读取，分页与重连合并已确认记录。 | 重复事件不增加步骤，查询不发起执行，耗时可核对。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-043-TC-33/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-043-AC-01 | B · TC-01、R · TC-33 | 跨终端运行事实与授权视图。重复事件不增加步骤，查询不发起执行，耗时可核对。 | `U01/FM-043-TC-01/` | 隔离验证，见记录 |
| FM-043-AC-02 | T · TC-02、L · TC-31 | 相同事件只计一次，未测耗时与零值不同 | `U01/FM-043-TC-02/` | 隔离验证，见记录 |
| FM-043-AC-03 | T · TC-03、L · TC-32 | 无重复记录与新模型请求，失权后不再有正文 | `U02/FM-043-TC-03/` | 隔离验证，见记录 |
| FM-043-AC-04 | T · TC-04 | 个人端不泄露团队轨迹，工具汇总可按原记录复算 | `U03/FM-043-TC-04/` | 隔离验证，见记录 |
| FM-043-AC-05 | T · TC-05 | 重放一条旧调用结果并在翻页时撤销查看权限。不能重复计时或继续返回受限正文，缺失耗时不显示为零。 | `U03/FM-043-TC-05/` | 隔离验证，见记录 |
| FM-043-AC-06 | L · TC-06 | 重复事件不增加步骤，查询不发起执行，耗时可核对。 原事件位置和工具 ID 决定顺序与归属。缺值、零值、重试分别呈现。 | `U03/FM-043-TC-06/` | 隔离验证，见记录 |
| FM-043-AC-07 | P · TC-07 | 在原业务约束内测量事件合并与分页 p95、重复计时及未释放订阅，对比同场景基线。 | `U03/FM-043-TC-07/` | 已测候选，对照待验 |
| FM-043-AC-08 | T · TC-08、T · TC-15、T · TC-16、T · TC-17 | 重放事件和跨页回读后不重复计时。未采集耗时为 null，零毫秒仍保持零。 | `U01/FM-043-TC-08/` | 隔离验证，见记录 |
| FM-043-AC-09 | T · TC-09、L · TC-10 | 模型、工具和等待时间分别核算，旧事件不重复计时 | `U02/FM-043-TC-09/` | 隔离验证，见记录 |
| FM-043-AC-10 | T · TC-11、L · TC-12 | 授权活动。经办人仅本人办理进度，不泄露团队轨迹 | `U01/FM-043-TC-11/` | 隔离验证，见记录 |
| FM-043-AC-11 | T · TC-13、L · TC-14 | 调用时间线。按调用号去重。缺值与零耗时分开 | `U01/FM-043-TC-13/` | 隔离验证，见记录 |
| FM-043-AC-12 | L · TC-18 | personal_task_list · 旧根任务与按票任务可区分，不混入另一工作区 | `U03/FM-043-TC-18/` | 隔离验证，见记录 |
| FM-043-AC-13 | L · TC-19 | personal_task_get · 父子任务、票据和来源引用一致 | `U03/FM-043-TC-19/` | 隔离验证，见记录 |
| FM-043-AC-14 | L · TC-20 | personal_task_history · 按票、子任务和 reviewer 分开，查询不触发模型 | `U03/FM-043-TC-20/` | 隔离验证，见记录 |
| FM-043-AC-15 | L · TC-21 | personal_task_history_entry · 多字节截断后能按返回游标拼回，不串会话 | `U03/FM-043-TC-21/` | 隔离验证，见记录 |
| FM-043-AC-16 | L · TC-22 | invoice_work_timeline · 观测过期不删除业务事实。不可把预览当最终答案 | `U03/FM-043-TC-22/` | 隔离验证，见记录 |
| FM-043-AC-17 | L · TC-23 | cloud_progress_wait · 预览代次变更或落后时丢弃碎片并重读快照 | `U03/FM-043-TC-23/` | 隔离验证，见记录 |
| FM-043-AC-18 | L · TC-24 | 本地与服务端，分别启动本地候选反馈、旧根历史、独立复核与子报告，模拟观测到期 · 候选反馈仍可查 · 业务回执在 | `U03/FM-043-TC-24/` | 隔离验证，见记录 |
| FM-043-AC-19 | L · TC-25 | S11 · 原始活动记录可核对触发者与对象 | `U03/FM-043-TC-25/` | 隔离验证，见记录 |
| FM-043-AC-20 | L · TC-26 | S25 · 待办 71 可回溯到发起操作和原票 | `U03/FM-043-TC-26/` | 隔离验证，见记录 |
| FM-043-AC-21 | L · TC-27 | S26 · 工具耗时不混入模型耗时，原调用可查 | `U03/FM-043-TC-27/` | 隔离验证，见记录 |
| FM-043-AC-22 | L · TC-28 | S39 · 个人进度不暴露团队轨迹 | `U03/FM-043-TC-28/` | 隔离验证，见记录 |
| FM-043-AC-23 | L · TC-29 | S51 · 工具耗时单位与原始调用一致 | `U03/FM-043-TC-29/` | 隔离验证，见记录 |
| FM-043-AC-24 | L · TC-30 | S89 · 回到原候选进行人工复核。候选已保存不表示已经接受。 | `U03/FM-043-TC-30/` | 隔离验证，见记录 |

**本版回归。** 将请求、申请版本和核验回执关联到时间线，不记录请求正文和凭据。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：B 端·运行透视、C 端·运行记录、手机·运行透视。核对 `readTimeline` 及 FM-043.01、FM-043.02 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-043/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81)、[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 运行时间线结果不一致 | 重放一条旧调用结果并在翻页时撤销查看权限。不能重复计时或继续返回受限正文，缺失耗时不显示为零。 | 退回原只读查询，保留最后确认位置并重建授权订阅，不重放实际业务调用 | 回放原输入，确认重复事件不增加步骤，查询不发起执行，耗时可核对。 |
| 上下游不兼容 | readTimeline 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 活动与工具时间线交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 模型、工具和等待时间分别核算，旧事件不重复计时 |

退回原只读查询，保留最后确认位置并重建授权订阅，不重放实际业务调用。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G6 四端。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
