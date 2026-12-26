# PLAN — 跨功能切换时将消息草稿和迟到回复留在原会话

> 任务 ID: FM-030 | 任务规格：[FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [GitHub #65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65)（唯一 Issue） | 实施计划：[PLAN.md](./FM-030-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #167](https://github.com/ChaoDiDiaoAA/Flowmate/pull/167) · 21e6209<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L447) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane W · 工作区与记忆负责人 · 随 W5 汇合（FM-037） · 验证排位 28 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 迟到的决定按原会话和申请序号投影，禁止写当前选中会话。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 29。同轮隔离验证为 63。

- 目标：FM-030-AC-01 · 稳定的会话绑定与输入回执。切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。
- 不做：不将 S 编号用作全局键、支持跨账号草稿同步。
- 当前实现证据：[`packages/contracts/src/session-inputs.ts`](../../../packages/contracts/src/session-inputs.ts#L28) 的 `SessionInputRequestSchema`（L28）。同时检查[关联引用 apps/desktop/main/index.ts:2159](../../../apps/desktop/main/index.ts#L2159)。 演示依赖 activeConversation 和 appendTurn 防止中栏换票改投，正式异步输入还要处理迟到回包、重连和撤权。
- 已确定方案：保留右栏与手机助手的组件身份，草稿按主体、目录和会话保存。受理前检查预期会话，受理后按 inputId、sessionId 和 runId 查持久结果。事件不得直接决定业务状态。
- 受理与结果：`submitInput(raw:SessionInputRequest, control?:AgentControl) → SessionInputAccepted`。既有服务入参与结果类型，适配待验。消息入口绑定 folderId、sessionId、clientMessageId，宿主在原会话内分配稳定的正整数 clientSequence，补入已授权的 config、mode=prompt。clientMessageId 不是 inputId。超时按原序号或 inputId 查。
- 边界：过期目标不自动改投。受理后切到 S1，S2 回复不得混入 S1。撤权后拒绝旧订阅更新，超时按原 clientSequence 查询。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：按可信位置与会话将 clientMessageId 映射为持久 clientSequence。禁止直接把字符串作为原生序号。input_processing_unconfirmed 先查原会话与原编号。过期事件只允许触发原目标核对。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-030 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-030-AC-01 | [原文 L30](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L30) | 稳定的会话绑定与输入回执。切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | U01、U02、U03、U04 | TC-01、TC-26 |
| FM-030-AC-02 | [原文 L30](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L30) | 相同意图只产生一组 inputId、sessionId、runId | U01 | TC-02、TC-23 |
| FM-030-AC-03 | [原文 L32](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L32) | S2 迟到内容不会混入 S1，跨用户无残留 | U02 | TC-03、TC-24 |
| FM-030-AC-04 | [原文 L32](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L32) | 切页不重新生成，末条工具结果和按钮可达 | U03 | TC-04、TC-25 |
| FM-030-AC-05 | [原文 L91](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L91) | 陈旧发送被拒，成功样例 S2 为 4 条、S1 为 2 条、目录仍为 97 条 | U04 | TC-05 |
| FM-030-AC-06 | [原文 L94](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L94) | 在 S2 已受理时切回 S1，再交付 S2 的迟到回复。S1 消息数不变。另在受理前更换预期会话，确认没有新运行。 | U04 | TC-06 |
| FM-030-AC-07 | [原文 L93](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L93) | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 区分草稿、输入受理和运行完成。受理前变更目标拒绝，受理后按原目标查结果。 | U04 | TC-07 |
| FM-030-AC-08 | [原文 L78](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L78) | 在原业务约束内测量100 块流式输出期间的输入延迟、重订阅数和重复消息数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-030-AC-09 | [原文 L33](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L33) | 切换到 S1 再收到 S2 事件，只有 S2 增加消息。旧连接重复推送不得重复追加或改变草稿。 | U01、U04 | TC-09、TC-18、TC-19、TC-20 |
| FM-030-AC-10 | [原文 L81](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L81) | 受理后切页不得改投，返回原位置能看到末条工具结果 | U02、U04 | TC-10、TC-11 |
| FM-030-AC-11 | [原文 L51](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L51) | 受理消息。固定路径会话，消息标识与请求号一致。202 非最终回答 | U01、U04 | TC-12、TC-13 |
| FM-030-AC-12 | [原文 L52](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L52) | 查原输入。用原会话和请求号查输入映射，结果未知时不补发。无记录与未知均不可凭此改投 | U01、U04 | TC-14、TC-15 |
| FM-030-AC-13 | [原文 L53](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L53) | 消息事件。SSE 按序读取，缺口先补查。旧连接与未授权订阅停止推送 | U01、U04 | TC-16、TC-17 |
| FM-030-AC-14 | [原文 L18](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L18) | S2 · 仅 S2 从两条变四条，B-002 为 226 元，S1 不变 | U04 | TC-21 |
| FM-030-AC-15 | [原文 L18](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L18) | S55 · 回到待办、原件、补料与领取的原位置 | U04 | TC-22 |

**前端交接 · 桌面、B 端、C 端、手机 · 固定助手与手机返回**

- 组件化。拟用 `BoundComposer(sessionId:Id, pending:boolean, sendMessage)`。草稿按位置、目录和会话隔离，清除 SSE 监听，旧结果回原会话。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/message-state.ts、apps/desktop/renderer/src/workspace-state.ts。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-030.01、FM-030.02、FM-030.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。流式 100 块期间切三页，测输入延迟及重复订阅。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/workspace/bound-assistant.integration.test.ts` 中断言受理后切页不得改投，返回原位置能看到末条工具结果。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md#L49)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-030.01 受理消息 | `POST /api/v1/me/folders/{folderId}/sessions/{sessionId}/messages` | 本人 · K | `text:Prompt clientMessageId:Key` | `202 inputId:Id sessionId:Id runId:Id` |
| FM-030.02 查原输入 | `GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/inputs/{clientMessageId}` | 本人 · — | `-` | `200 accepted:Accepted~` |
| FM-030.03 消息事件 | `GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/runs/{runId}/events` | 本人 · — | `after?:Rev` | `200 event:Delta` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) · [FM-029 计划](./FM-029-PLAN.md) | 可查询的会话目录与生命周期 | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 | `docs/verification/issue-FM-029/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 固定输入身份 | [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | W5 | FM-029 | F01、F07、F08 | 01、02、08、09、11、12、13 | 1 |
| U02 · 路由迟到消息 | [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | W5 | U01 | F02、F03、F04、F08 | 01、03、08、10 | 2 |
| U03 · 保留助手状态 | [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | W5 | U01 | F05、F06、F08 | 01、04、08 | 3 |
| U04 · 复验发送时序 | [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | W5 | U02、U03 | F08 | 01、05、06、07、08、09、10、11、12、13、14、15 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 29"]:::gate
  U01["U01 固定输入身份"]:::a
  G --> U01
  U02["U02 路由迟到消息"]:::a
  U01 --> U02
  U03["U03 保留助手状态"]:::b
  U01 --> U03
  U04["U04 复验发送时序"]:::verify
  U02 --> U04
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验固定输入身份，缺 相同意图只产生一组 inputId、sessionId、runId 的证据不得进入依赖单元。
- 并行工作流：U02 和 U03 可在 U01 通过后独立比对。两者的公共测试文件由同一负责人串行收口。总控列出的隔离验证候选为 [FM-038](../../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：28 目录 → 29、30 会话、32–34 偏好与清理 → 49。双用户、隔离的 Native 库及 OpenViking 空间。不改团队原件。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：固定输入身份 → 路由迟到消息 → 保留助手状态 → 复验发送时序。中间两项在末项汇合，不要求互相等待。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/sessions/input-ledger.ts`](../../../packages/core/src/sessions/input-ledger.ts#L96) | `createSessionInputLedger` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/message-state.ts`](../../../apps/desktop/renderer/src/message-state.ts#L18) | `messageViewsForDisplay` · U02 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/workspace-state.ts`](../../../apps/desktop/renderer/src/workspace-state.ts#L4) | `readWorkspaceFocus` · U02 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/copilot-message.tsx`](../../../apps/desktop/renderer/src/copilot-message.tsx#L60) | `CopilotMarkdown` · U02 |
| F05 | 拟新增目录 | `packages/ui/src/assistant/` | `BoundComposer` · U03 |
| F06 | 拟新增目录 | `apps/web/src/assistant/` | `BoundComposer` · U03 |
| F07 | 拟新增目录 | `apps/web-api/src/messages/` | `submitInput` · U01 |
| F08 | 拟新增文件 | `tests/workspace/bound-assistant.integration.test.ts` | `FM-030 行为用例` · U01、U02、U03、U04 |

4 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 固定输入身份

- Depends on: 核对 FM-029 和本章准入，留存 B 的原始退出码。
- AC: FM-030-AC-01、FM-030-AC-02、FM-030-AC-08、FM-030-AC-09、FM-030-AC-11、FM-030-AC-12、FM-030-AC-13。
- Files: F01、F07、F08 · `packages/core/src/sessions/input-ledger.ts`、`apps/web-api/src/messages/`、`tests/workspace/bound-assistant.integration.test.ts`。核对 `createSessionInputLedger` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察固定输入身份。演示依赖 activeConversation 和 appendTurn 防止中栏换票改投，正式异步输入还要处理迟到回包、重连和撤权。
- [x] Build：把 clientMessageId 绑定原目录、会话和原生 clientSequence，先查原受理再判重复。核对 `submitInput` 的现有与拟议字段，先加失败断言。
- [x] Observable result：相同意图只产生一组 inputId、sessionId、runId。
- [x] Unit：FM-030-TC-02，按 T 使用 `tests/workspace/bound-assistant.integration.test.ts`。相同意图只产生一组 inputId、sessionId、runId。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-030-TC-23。从「固定输入身份」触发一次并观察「相同意图只产生一组 inputId、sessionId、runId」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测100 块流式输出期间的输入延迟、重订阅数和重复消息数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，过期目标不自动改投。受理后切到 S1，S2 回复不得混入 S1。撤权后拒绝旧订阅更新，超时按原 clientSequence 查询。 检查 U01/after。
- [x] Commit/PR：FM-030-U01「固定输入身份」关联 FM-030，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 路由迟到消息

- Depends on: FM-030-U01 的 相同意图只产生一组 inputId、sessionId、runId。
- AC: FM-030-AC-01、FM-030-AC-03、FM-030-AC-08、FM-030-AC-10。
- Files: F02、F03、F04、F08 · `apps/desktop/renderer/src/message-state.ts`、`apps/desktop/renderer/src/workspace-state.ts`、`apps/desktop/renderer/src/copilot-message.tsx`、`tests/workspace/bound-assistant.integration.test.ts`。核对 `messageViewsForDisplay`、`readWorkspaceFocus`、`CopilotMarkdown` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察路由迟到消息。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：保存草稿位置，按原输入号合并事件，切换时注销旧监听。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：S2 迟到内容不会混入 S1，跨用户无残留。
- [x] Unit：FM-030-TC-03，按 T 使用 `tests/workspace/bound-assistant.integration.test.ts`。S2 迟到内容不会混入 S1，跨用户无残留。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-030-TC-24。从「路由迟到消息」触发一次并观察「S2 迟到内容不会混入 S1，跨用户无残留」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测100 块流式输出期间的输入延迟、重订阅数和重复消息数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，区分草稿、输入受理和运行完成。受理前变更目标拒绝，受理后按原目标查结果。 检查 U02/after。
- [x] Commit/PR：FM-030-U02「路由迟到消息」关联 FM-030，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 保留助手状态

- Depends on: FM-030-U01 的 相同意图只产生一组 inputId、sessionId、runId。
- AC: FM-030-AC-01、FM-030-AC-04、FM-030-AC-08。
- Files: F05、F06、F08 · `packages/ui/src/assistant/`、`apps/web/src/assistant/`、`tests/workspace/bound-assistant.integration.test.ts`。按 `BoundComposer` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察保留助手状态。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：跨功能复用助手实例，手机返回保留输入与展开，遇序号缺口先查持久记录。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：切页不重新生成，末条工具结果和按钮可达。
- [x] Unit：FM-030-TC-04，按 T 使用 `tests/workspace/bound-assistant.integration.test.ts`。切页不重新生成，末条工具结果和按钮可达。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-030-TC-25。从「保留助手状态」触发一次并观察「切页不重新生成，末条工具结果和按钮可达」。记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测100 块流式输出期间的输入延迟、重订阅数和重复消息数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，区分草稿、输入受理和运行完成。受理前变更目标拒绝，受理后按原目标查结果。 检查 U03/after。
- [x] Commit/PR：FM-030-U03「保留助手状态」关联 FM-030，高风险，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U04 — 复验发送时序

- Depends on: FM-030-U02 的 S2 迟到内容不会混入 S1，跨用户无残留，FM-030-U03 的 切页不重新生成，末条工具结果和按钮可达。
- AC: FM-030-AC-01、FM-030-AC-05、FM-030-AC-06、FM-030-AC-07、FM-030-AC-08、FM-030-AC-09、FM-030-AC-10、FM-030-AC-11、FM-030-AC-12、FM-030-AC-13、FM-030-AC-14、FM-030-AC-15。
- Files: F08 · `tests/workspace/bound-assistant.integration.test.ts`。以 `submitInput` 的输入输出为约束。
- [x] Baseline：按 B 留下 U04/before，观察复验发送时序。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：比较受理前和受理后切到另一会话两条路径。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：陈旧发送被拒，成功样例 S2 为 4 条、S1 为 2 条、目录仍为 97 条。
- [x] Unit：FM-030-TC-05，按 T 使用 `tests/workspace/bound-assistant.integration.test.ts`。陈旧发送被拒，成功样例 S2 为 4 条、S1 为 2 条、目录仍为 97 条。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-030-TC-07。在合成目录打开 S2 展开核验，输入 B-002 追问，切研究发送再切技能。复查 S2 由 2 条变 4 条，S1 仍 2 条，目录 97 条。在真实测试账号用等价两会话核对持久消息、草稿隔离、手机返回和迟到目标。手机从待办进入原件和助手，切后台再返回，检查最后一条工具结果可达且仍回原待办。 记录 U04/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U04 前后，测100 块流式输出期间的输入延迟、重订阅数和重复消息数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在 S2 已受理时切回 S1，再交付 S2 的迟到回复。S1 消息数不变。另在受理前更换预期会话，确认没有新运行。 检查 U04/after。
- [x] Commit/PR：FM-030-U04「复验发送时序」关联 FM-030，常规，建议第 4 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/sessions/input-ledger.integration.test.ts`。核对 [`tests/core/sessions/input-ledger.integration.test.ts`](../../../tests/core/sessions/input-ledger.integration.test.ts#L106) 的 `idle Fill prompt input ledger`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/workspace/bound-assistant.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/bound-assistant.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在合成目录打开 S2 展开核验，输入 B-002 追问，切研究发送再切技能。复查 S2 由 2 条变 4 条，S1 仍 2 条，目录 97 条。在真实测试账号用等价两会话核对持久消息、草稿隔离、手机返回和迟到目标。手机从待办进入原件和助手，切后台再返回，检查最后一条工具结果可达且仍回原待办。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察100 块流式输出期间的输入延迟、重订阅数和重复消息数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/sessions/input-ledger.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：S1 与 S2 各两条消息、B-002 草稿及乱序事件流。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-030/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-030/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-030-TC-01 | FM-030-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「idle Fill prompt input ledger」与当前入口，记录输入与原始结果 | 现象可归到 SessionInputRequestSchema 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-030-TC-01/` | 隔离验证，见记录 |
| FM-030-TC-02 | FM-030-AC-02 | U01 | Unit · T | 把 clientMessageId 绑定原目录、会话和原生 clientSequence，先查原受理再判重复 | 相同意图只产生一组 inputId、sessionId、runId | 核对固定输入身份前后的输入、输出和对象数量 | `U01/FM-030-TC-02/` | 隔离验证，见记录 |
| FM-030-TC-03 | FM-030-AC-03 | U02 | Integration · T | 保存草稿位置，按原输入号合并事件，切换时注销旧监听 | S2 迟到内容不会混入 S1，跨用户无残留 | 核对路由迟到消息前后的输入、输出和对象数量 | `U02/FM-030-TC-03/` | 隔离验证，见记录 |
| FM-030-TC-04 | FM-030-AC-04 | U03 | Integration · T | 跨功能复用助手实例，手机返回保留输入与展开，遇序号缺口先查持久记录 | 切页不重新生成，末条工具结果和按钮可达 | 核对保留助手状态前后的输入、输出和对象数量 | `U03/FM-030-TC-04/` | 隔离验证，见记录 |
| FM-030-TC-05 | FM-030-AC-05 | U04 | Integration · T | 比较受理前和受理后切到另一会话两条路径 | 陈旧发送被拒，成功样例 S2 为 4 条、S1 为 2 条、目录仍为 97 条 | 核对复验发送时序前后的输入、输出和对象数量 | `U04/FM-030-TC-05/` | 隔离验证，见记录 |
| FM-030-TC-06 | FM-030-AC-06 | U04 | Regression · T | 在 S2 已受理时切回 S1，再交付 S2 的迟到回复。S1 消息数不变。另在受理前更换预期会话，确认没有新运行。 | 过期目标不自动改投。受理后切到 S1，S2 回复不得混入 S1。撤权后拒绝旧订阅更新，超时按原 clientSequence 查询。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-030-TC-06/` | 隔离验证，见记录 |
| FM-030-TC-07 | FM-030-AC-07 | U04 | Live · L | 在合成目录打开 S2 展开核验，输入 B-002 追问，切研究发送再切技能。复查 S2 由 2 条变 4 条，S1 仍 2 条，目录 97 条。在真实测试账号用等价两会话核对持久消息、草稿隔离、手机返回和迟到目标。手机从待办进入原件和助手，切后台再返回，检查最后一条工具结果可达且仍回原待办。 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | 在 S2 已受理时切回 S1，再交付 S2 的迟到回复。S1 消息数不变。另在受理前更换预期会话，确认没有新运行。 | `U04/FM-030-TC-07/` | 隔离验证，见记录 |
| FM-030-TC-08 | FM-030-AC-08 | U04 | Performance · P | 100 块流式输出期间的输入延迟、重订阅数和重复消息数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-030-TC-08/` | 已测候选，对照待验 |
| FM-030-TC-09 | FM-030-AC-09 | U01 | Contract · T | 核对 submitInput(raw:SessionInputRequest, control?:AgentControl) → SessionInputAccepted 的输入类型与响应分支。切换到 S1 再收到 S2 事件，只有 S2 增加消息。旧连接重复推送不得重复追加或改变草稿。 | 区分草稿、输入受理和运行完成。受理前变更目标拒绝，受理后按原目标查结果。 | 错误不能绕过 工作区与记忆负责人 的写入边界 | `U01/FM-030-TC-09/` | 隔离验证，见记录 |
| FM-030-TC-10 | FM-030-AC-10 | U02 | UI · T | 固定助手与手机返回：sendMessage，另触发取消或失权 | 受理后切页不得改投，返回原位置能看到末条工具结果 | 草稿按位置、目录和会话隔离，清除 SSE 监听，旧结果回原会话 | `U02/FM-030-TC-10/` | 隔离验证，见记录 |
| FM-030-TC-11 | FM-030-AC-10 | U04 | Live · L | 用真实终端复核 BoundComposer，记录对照变体、焦点、回退和重连 | FM-030.01、FM-030.02、FM-030.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U04/FM-030-TC-11/` | 隔离验证，见记录 |
| FM-030-TC-12 | FM-030-AC-11 | U01 | Contract · T | FM-030.01 POST /api/v1/me/folders/{folderId}/sessions/{sessionId}/messages。按原规格样例发送，角色为本人，原请求键 K | 202 inputId:Id sessionId:Id runId:Id。固定路径会话，消息标识与请求号一致。202 非最终回答 | 只允许受理该次意图 | `U01/FM-030-TC-12/` | 隔离验证，见记录 |
| FM-030-TC-13 | FM-030-AC-11 | U04 | Integration · L | FM-030.01 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-030-TC-13/` | 隔离验证，见记录 |
| FM-030-TC-14 | FM-030-AC-12 | U01 | Contract · T | FM-030.02 GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/inputs/{clientMessageId}。按原规格样例发送，角色为本人，按登录或只读条件 | 200 accepted:Accepted~。用原会话和请求号查输入映射，结果未知时不补发。无记录与未知均不可凭此改投 | 读取不新增业务记录 | `U01/FM-030-TC-14/` | 隔离验证，见记录 |
| FM-030-TC-15 | FM-030-AC-12 | U04 | Integration · L | FM-030.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-030-TC-15/` | 隔离验证，见记录 |
| FM-030-TC-16 | FM-030-AC-13 | U01 | Contract · T | FM-030.03 GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/runs/{runId}/events。按原规格样例发送，角色为本人，按登录或只读条件 | 200 event:Delta。SSE 按序读取，缺口先补查。旧连接与未授权订阅停止推送 | 读取不新增业务记录 | `U01/FM-030-TC-16/` | 隔离验证，见记录 |
| FM-030-TC-17 | FM-030-AC-13 | U04 | Integration · L | FM-030.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-030-TC-17/` | 隔离验证，见记录 |
| FM-030-TC-18 | FM-030-AC-09 | U04 | Contract · T | 由 window.flowmate.submitInput 走 flowmate:submit-input，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 跨页保持 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-030-TC-18/` | 隔离验证，见记录 |
| FM-030-TC-19 | FM-030-AC-09 | U04 | Contract · T | 由 window.flowmate.querySessionInput 走 flowmate:query-session-input，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 跨页保持 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-030-TC-19/` | 隔离验证，见记录 |
| FM-030-TC-20 | FM-030-AC-09 | U04 | Contract · T | 由 window.flowmate.subscribeRuntimeEvents 走 flowmate:subscribe-runtime-events，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 跨页保持 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-030-TC-20/` | 隔离验证，见记录 |
| FM-030-TC-21 | FM-030-AC-14 | U04 | E2E · L | S2 耗材采购核对。复算含税金额。 | 仅 S2 从两条变四条，B-002 为 226 元，S1 不变 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-030-TC-21/` | 隔离验证，见记录 |
| FM-030-TC-22 | FM-030-AC-15 | U04 | E2E · L | S55 助手 · 移动交接简报。请给我一份移动工作交接清单。告诉我怎样从待办回到原件，补充材料后如何确认保存，以及在哪里领取结果。 | 回到待办、原件、补料与领取的原位置 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-030-TC-22/` | 隔离验证，见记录 |
| FM-030-TC-23 | FM-030-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「固定输入身份」的输入，保留原调用与目标身份 | 相同意图只产生一组 inputId、sessionId、runId | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-030-TC-23/` | 隔离验证，见记录 |
| FM-030-TC-24 | FM-030-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「路由迟到消息」的输入，保留原调用与目标身份 | S2 迟到内容不会混入 S1，跨用户无残留 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-030-TC-24/` | 隔离验证，见记录 |
| FM-030-TC-25 | FM-030-AC-04 | U03 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「保留助手状态」的输入，保留原调用与目标身份 | 切页不重新生成，末条工具结果和按钮可达 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-030-TC-25/` | 隔离验证，见记录 |
| FM-030-TC-26 | FM-030-AC-01 | U04 | Regression · R | 从基线入口重新驱动：保留右栏与手机助手的组件身份，草稿按主体、目录和会话保存。受理前检查预期会话，受理后按 inputId、sessionId 和 runId 查持久结果。事件不得直接决定业务状态。 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-030-TC-26/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-030-AC-01 | B · TC-01、R · TC-26 | 稳定的会话绑定与输入回执。切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | `U01/FM-030-TC-01/` | 隔离验证，见记录 |
| FM-030-AC-02 | T · TC-02、L · TC-23 | 相同意图只产生一组 inputId、sessionId、runId | `U01/FM-030-TC-02/` | 隔离验证，见记录 |
| FM-030-AC-03 | T · TC-03、L · TC-24 | S2 迟到内容不会混入 S1，跨用户无残留 | `U02/FM-030-TC-03/` | 隔离验证，见记录 |
| FM-030-AC-04 | T · TC-04、L · TC-25 | 切页不重新生成，末条工具结果和按钮可达 | `U03/FM-030-TC-04/` | 隔离验证，见记录 |
| FM-030-AC-05 | T · TC-05 | 陈旧发送被拒，成功样例 S2 为 4 条、S1 为 2 条、目录仍为 97 条 | `U04/FM-030-TC-05/` | 隔离验证，见记录 |
| FM-030-AC-06 | T · TC-06 | 在 S2 已受理时切回 S1，再交付 S2 的迟到回复。S1 消息数不变。另在受理前更换预期会话，确认没有新运行。 | `U04/FM-030-TC-06/` | 隔离验证，见记录 |
| FM-030-AC-07 | L · TC-07 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 区分草稿、输入受理和运行完成。受理前变更目标拒绝，受理后按原目标查结果。 | `U04/FM-030-TC-07/` | 隔离验证，见记录 |
| FM-030-AC-08 | P · TC-08 | 在原业务约束内测量100 块流式输出期间的输入延迟、重订阅数和重复消息数，对比同场景基线。 | `U04/FM-030-TC-08/` | 已测候选，对照待验 |
| FM-030-AC-09 | T · TC-09、T · TC-18、T · TC-19、T · TC-20 | 切换到 S1 再收到 S2 事件，只有 S2 增加消息。旧连接重复推送不得重复追加或改变草稿。 | `U01/FM-030-TC-09/` | 隔离验证，见记录 |
| FM-030-AC-10 | T · TC-10、L · TC-11 | 受理后切页不得改投，返回原位置能看到末条工具结果 | `U02/FM-030-TC-10/` | 隔离验证，见记录 |
| FM-030-AC-11 | T · TC-12、L · TC-13 | 受理消息。固定路径会话，消息标识与请求号一致。202 非最终回答 | `U01/FM-030-TC-12/` | 隔离验证，见记录 |
| FM-030-AC-12 | T · TC-14、L · TC-15 | 查原输入。用原会话和请求号查输入映射，结果未知时不补发。无记录与未知均不可凭此改投 | `U01/FM-030-TC-14/` | 隔离验证，见记录 |
| FM-030-AC-13 | T · TC-16、L · TC-17 | 消息事件。SSE 按序读取，缺口先补查。旧连接与未授权订阅停止推送 | `U01/FM-030-TC-16/` | 隔离验证，见记录 |
| FM-030-AC-14 | L · TC-21 | S2 · 仅 S2 从两条变四条，B-002 为 226 元，S1 不变 | `U04/FM-030-TC-21/` | 隔离验证，见记录 |
| FM-030-AC-15 | L · TC-22 | S55 · 回到待办、原件、补料与领取的原位置 | `U04/FM-030-TC-22/` | 隔离验证，见记录 |

**本版回归。** 迟到的决定按原会话和申请序号投影，禁止写当前选中会话。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：手机·助手。核对 `submitInput` 及 FM-030.01、FM-030.02、FM-030.03 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-030/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)、[FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)、[FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 跨页保持结果不一致 | 在 S2 已受理时切回 S1，再交付 S2 的迟到回复。S1 消息数不变。另在受理前更换预期会话，确认没有新运行。 | 暂停发送，按原会话及输入序号核对受理，释放订阅后恢复正确草稿，不补发未知请求 | 回放原输入，确认切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 |
| 上下游不兼容 | submitInput 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 固定助手与手机返回交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 受理后切页不得改投，返回原位置能看到末条工具结果 |

暂停发送，按原会话及输入序号核对受理，释放订阅后恢复正确草稿，不补发未知请求。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W5 汇合（FM-037）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
