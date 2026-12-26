# PLAN — 按原始证据重放历史回答并隔离会话上下文

> 任务 ID: FM-031 | 任务规格：[FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [GitHub #66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)（唯一 Issue） | 实施计划：[PLAN.md](./FM-031-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #171](https://github.com/ChaoDiDiaoAA/Flowmate/pull/171) · 36c54dd<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L451) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane H · 工作区与记忆负责人 · 随 W5 汇合（FM-037） · 验证排位 30 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 回看审批意见不得重发工具、自动提交或触发记忆写入。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 30、14。同轮隔离验证为 32。

- 目标：FM-031-AC-01 · 按版本恢复的回答与证据。旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。
- 不做：不重新生成历史回答、用样例耗时补空值。
- 当前实现证据：[`packages/core/src/memory/history.ts`](../../../packages/core/src/memory/history.ts#L58) 的 `createHistoryReader`（L58）。同时检查[关联引用 packages/core/src/sessions/service.ts:77](../../../packages/core/src/sessions/service.ts#L77)。 静态站以固定样例重建回答，生产历史应保留原模型、用量、步骤、工具和引用，不能根据当前业务状态重算。
- 已确定方案：按版本和顺序还原消息块、表格、引用、脱敏工具与已许可公开步骤。沿用输入快照、分支及整理机制。区分历史查看、上下文压缩和生成新一轮。
- 受理与结果：`readMessages(folderId:Id, sessionId:Id, cursor?:Cursor) → Message[]`。拟议端口，非已实现声明。保留原版本内容、有序 blocks、公开步骤、用量、工具和已授权引用。旧模型信息缺失返回 null，禁止根据当前选择重新推理或泄露内部思考。
- 边界：旧记录缺指标显示不可用。原件失权后遮蔽内容。整理或分支不得继承无权工具记录和其他会话检查点，不展示原始内部推理。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“含表格、引用、工具和缺失用量的历史消息与一次整理分支”复核 readMessages 能否满足原规格。固定消息顺序、原运行和引用版本。当前授权只裁剪访问，不重写历史事实。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-031 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-031-AC-01 | [原文 L28](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L28) | 按版本恢复的回答与证据。旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 | U01、U02、U03 | TC-01、TC-19 |
| FM-031-AC-02 | [原文 L28](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L28) | 未知用量为 null，原文没有被当前业务状态重算 | U01 | TC-02、TC-17 |
| FM-031-AC-03 | [原文 L30](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L30) | 失权引文不能打开，其他获准内容仍可读 | U02 | TC-03、TC-18 |
| FM-031-AC-04 | [原文 L80](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L80) | 原消息顺序、用量与父会话引用不变，查看时零推理 | U03 | TC-04 |
| FM-031-AC-05 | [原文 L83](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L83) | 撤销一个来源后展开旧回答，检查正文按权限制约、失效链接不可访问，模型调用次数不增加。 | U03 | TC-05 |
| FM-031-AC-06 | [原文 L82](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L82) | 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 固定消息顺序、原运行和引用版本。当前授权只裁剪访问，不重写历史事实。 | U03 | TC-06 |
| FM-031-AC-07 | [原文 L67](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L67) | 在原业务约束内测量长历史分页读取延迟、引用展开次数和新发模型请求数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-031-AC-08 | [原文 L31](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L31) | 更改当前模型和票据后重放，正文、原版本和已有用量稳定，失效引用无法取回，额外模型调用为零。 | U01、U02、U03 | TC-08、TC-15、TC-16 |
| FM-031-AC-09 | [原文 L70](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L70) | 模型切换后原答案仍在，失权来源隐藏 | U02、U03 | TC-09、TC-10 |
| FM-031-AC-10 | [原文 L47](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L47) | 历史消息。按原顺序返回，缺旧数据标不可用，不触发模型 | U02、U03 | TC-11、TC-12 |
| FM-031-AC-11 | [原文 L48](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L48) | 历史证据。重验来源授权及原版区间，失权不返回原文 | U02、U03 | TC-13、TC-14 |

**前端交接 · 桌面、B 端、C 端、手机 · 历史回答与原始引用**

- 组件化。拟用 `MessageBlocks(messages:Message[], expanded:Key[], revealSource)`。消息容器保存展开项，卸载终止原文读取。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/session-history.tsx、apps/desktop/renderer/src/session-compaction.tsx。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-031.01、FM-031.02。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。长回答展开表格与来源，核对新增推理次数为零。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/workspace/message-replay.integration.test.ts` 中断言模型切换后原答案仍在，失权来源隐藏。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md#L45)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-031.01 历史消息 | `GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/messages` | 本人 · — | `Page` | `200 items:Message[] next:Cursor~` |
| FM-031.02 历史证据 | `GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/messages/{messageId}/sources/{sourceId}` | 本人 · — | `-` | `200 source:Citation` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65)、[FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) · [FM-030 计划](./FM-030-PLAN.md) | 稳定的会话绑定与输入回执 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | `docs/verification/issue-FM-030/live/` |
| [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) · [FM-014 计划](./FM-014-PLAN.md) | 按版本重开原件和处理历史 | 同一引用切换页面后位置不变，失权后原文不可见。 | `docs/verification/issue-FM-014/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 定义回放边界 | [FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | W5 | FM-030、FM-014 | F05、F01、F02、F09 | 01、02、07、08 | 1 |
| U02 · 复验来源 | [FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | W5 | U01 | F07、F08、F09 | 01、03、07、08、09、10、11 | 2 |
| U03 · 对齐历史组件 | [FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | W5 | U02 | F03、F04、F06、F09 | 01、04、05、06、07、08、09、10、11 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 30、14"]:::gate
  U01["U01 定义回放边界"]:::a
  G --> U01
  U02["U02 复验来源"]:::a
  U01 --> U02
  U03["U03 对齐历史组件"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验定义回放边界，缺 未知用量为 null，原文没有被当前业务状态重算 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：14 原件、30 消息 → 31 回放证据 → 37。61 维护 Work 来源和权限。。只读历史快照，禁止重跑推理。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：定义回放边界 → 复验来源 → 对齐历史组件。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/memory/history.ts`](../../../packages/core/src/memory/history.ts#L58) | `createHistoryReader` · U01 |
| F02 | 核对后修改 | [`packages/core/src/context/service.ts`](../../../packages/core/src/context/service.ts#L32) | `ContextService` · U01 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/session-history.tsx`](../../../apps/desktop/renderer/src/session-history.tsx#L37) | `SessionHistory` · U03 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/session-compaction.tsx`](../../../apps/desktop/renderer/src/session-compaction.tsx#L8) | `SessionCompaction` · U03 |
| F05 | 拟新增文件 | `packages/contracts/src/answer-blocks.ts` | `readMessages` · U01 |
| F06 | 拟新增目录 | `packages/ui/src/answer-history/` | `MessageBlocks` · U03 |
| F07 | 拟新增目录 | `apps/web-api/src/history/` | `readMessages` · U02 |
| F08 | 拟新增目录 | `apps/web/src/history/` | `MessageBlocks` · U02 |
| F09 | 拟新增文件 | `tests/workspace/message-replay.integration.test.ts` | `FM-031 行为用例` · U01、U02、U03 |

4 项已存在，5 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 定义回放边界

- Depends on: 核对 FM-030、FM-014 和本章准入，留存 B 的原始退出码。
- AC: FM-031-AC-01、FM-031-AC-02、FM-031-AC-07、FM-031-AC-08。
- Files: F05、F01、F02、F09 · `packages/contracts/src/answer-blocks.ts`、`packages/core/src/memory/history.ts`、`packages/core/src/context/service.ts`、`tests/workspace/message-replay.integration.test.ts`。核对 `createHistoryReader`、`ContextService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察定义回放边界。静态站以固定样例重建回答，生产历史应保留原模型、用量、步骤、工具和引用，不能根据当前业务状态重算。
- [x] Build：按提交顺序读取回答块和原始元数据，隔离整理上下文与历史投影。核对 `readMessages` 的现有与拟议字段，先加失败断言。
- [x] Observable result：未知用量为 null，原文没有被当前业务状态重算。
- [x] Unit：FM-031-TC-02，按 T 使用 `tests/workspace/message-replay.integration.test.ts`。未知用量为 null，原文没有被当前业务状态重算。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-031-TC-17。从「定义回放边界」触发一次并观察「未知用量为 null，原文没有被当前业务状态重算」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测长历史分页读取延迟、引用展开次数和新发模型请求数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，旧记录缺指标显示不可用。原件失权后遮蔽内容。整理或分支不得继承无权工具记录和其他会话检查点，不展示原始内部推理。 检查 U01/after。
- [x] Commit/PR：FM-031-U01「定义回放边界」关联 FM-031，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 复验来源

- Depends on: FM-031-U01 的 未知用量为 null，原文没有被当前业务状态重算。
- AC: FM-031-AC-01、FM-031-AC-03、FM-031-AC-07、FM-031-AC-08、FM-031-AC-09、FM-031-AC-10、FM-031-AC-11。
- Files: F07、F08、F09 · `apps/web-api/src/history/`、`apps/web/src/history/`、`tests/workspace/message-replay.integration.test.ts`。按 `MessageBlocks` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察复验来源。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按原版本及区间取引用，读取时重验主体与资料权限。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：失权引文不能打开，其他获准内容仍可读。
- [x] Unit：FM-031-TC-03，按 T 使用 `tests/workspace/message-replay.integration.test.ts`。失权引文不能打开，其他获准内容仍可读。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-031-TC-18。从「复验来源」触发一次并观察「失权引文不能打开，其他获准内容仍可读」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测长历史分页读取延迟、引用展开次数和新发模型请求数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，固定消息顺序、原运行和引用版本。当前授权只裁剪访问，不重写历史事实。 检查 U02/after。
- [x] Commit/PR：FM-031-U02「复验来源」关联 FM-031，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 对齐历史组件

- Depends on: FM-031-U02 的 失权引文不能打开，其他获准内容仍可读。
- AC: FM-031-AC-01、FM-031-AC-04、FM-031-AC-05、FM-031-AC-06、FM-031-AC-07、FM-031-AC-08、FM-031-AC-09、FM-031-AC-10、FM-031-AC-11。
- Files: F03、F04、F06、F09 · `apps/desktop/renderer/src/session-history.tsx`、`apps/desktop/renderer/src/session-compaction.tsx`、`packages/ui/src/answer-history/`、`tests/workspace/message-replay.integration.test.ts`。核对 `SessionHistory`、`SessionCompaction` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察对齐历史组件。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分别呈现历史、分支和压缩后的上下文，换模型后重开原回答。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：原消息顺序、用量与父会话引用不变，查看时零推理。
- [x] Unit：FM-031-TC-04，按 T 使用 `tests/workspace/message-replay.integration.test.ts`。原消息顺序、用量与父会话引用不变，查看时零推理。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-031-TC-06。保存一条可引用的回答，更换模型、修改票据显示名并重启。通过历史面板核对原版本和 token，展开证据后撤权再试，检查零额外推理。执行一次整理和分支，父会话可追溯且未被重写。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测长历史分页读取延迟、引用展开次数和新发模型请求数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，撤销一个来源后展开旧回答，检查正文按权限制约、失效链接不可访问，模型调用次数不增加。 检查 U03/after。
- [x] Commit/PR：FM-031-U03「对齐历史组件」关联 FM-031，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/memory/history.integration.test.ts`。核对 [`tests/core/memory/history.integration.test.ts`](../../../tests/core/memory/history.integration.test.ts#L42) 的 `P9 T02 commits revision once and rejects ABA and stale writers`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/workspace/message-replay.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/message-replay.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 保存一条可引用的回答，更换模型、修改票据显示名并重启。通过历史面板核对原版本和 token，展开证据后撤权再试，检查零额外推理。执行一次整理和分支，父会话可追溯且未被重写。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察长历史分页读取延迟、引用展开次数和新发模型请求数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/memory/history.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：含表格、引用、工具和缺失用量的历史消息与一次整理分支。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-031/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-031/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-031-TC-01 | FM-031-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「P9 T02 commits revision once and rejects ABA and stale writers」与当前入口，记录输入与原始结果 | 现象可归到 createHistoryReader 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-031-TC-01/` | 隔离验证，见记录 |
| FM-031-TC-02 | FM-031-AC-02 | U01 | Unit · T | 按提交顺序读取回答块和原始元数据，隔离整理上下文与历史投影 | 未知用量为 null，原文没有被当前业务状态重算 | 核对定义回放边界前后的输入、输出和对象数量 | `U01/FM-031-TC-02/` | 隔离验证，见记录 |
| FM-031-TC-03 | FM-031-AC-03 | U02 | Integration · T | 按原版本及区间取引用，读取时重验主体与资料权限 | 失权引文不能打开，其他获准内容仍可读 | 核对复验来源前后的输入、输出和对象数量 | `U02/FM-031-TC-03/` | 隔离验证，见记录 |
| FM-031-TC-04 | FM-031-AC-04 | U03 | Integration · T | 分别呈现历史、分支和压缩后的上下文，换模型后重开原回答 | 原消息顺序、用量与父会话引用不变，查看时零推理 | 核对对齐历史组件前后的输入、输出和对象数量 | `U03/FM-031-TC-04/` | 隔离验证，见记录 |
| FM-031-TC-05 | FM-031-AC-05 | U03 | Regression · T | 撤销一个来源后展开旧回答，检查正文按权限制约、失效链接不可访问，模型调用次数不增加。 | 旧记录缺指标显示不可用。原件失权后遮蔽内容。整理或分支不得继承无权工具记录和其他会话检查点，不展示原始内部推理。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-031-TC-05/` | 隔离验证，见记录 |
| FM-031-TC-06 | FM-031-AC-06 | U03 | Live · L | 保存一条可引用的回答，更换模型、修改票据显示名并重启。通过历史面板核对原版本和 token，展开证据后撤权再试，检查零额外推理。执行一次整理和分支，父会话可追溯且未被重写。 | 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 | 撤销一个来源后展开旧回答，检查正文按权限制约、失效链接不可访问，模型调用次数不增加。 | `U03/FM-031-TC-06/` | 隔离验证，见记录 |
| FM-031-TC-07 | FM-031-AC-07 | U03 | Performance · P | 长历史分页读取延迟、引用展开次数和新发模型请求数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-031-TC-07/` | 已测候选，对照待验 |
| FM-031-TC-08 | FM-031-AC-08 | U01 | Contract · T | 核对 readMessages(folderId:Id, sessionId:Id, cursor?:Cursor) → Message[] 的输入类型与响应分支。更改当前模型和票据后重放，正文、原版本和已有用量稳定，失效引用无法取回，额外模型调用为零。 | 固定消息顺序、原运行和引用版本。当前授权只裁剪访问，不重写历史事实。 | 错误不能绕过 工作区与记忆负责人 的写入边界 | `U01/FM-031-TC-08/` | 隔离验证，见记录 |
| FM-031-TC-09 | FM-031-AC-09 | U02 | UI · T | 历史回答与原始引用：revealSource，另触发取消或失权 | 模型切换后原答案仍在，失权来源隐藏 | 消息容器保存展开项，卸载终止原文读取 | `U02/FM-031-TC-09/` | 隔离验证，见记录 |
| FM-031-TC-10 | FM-031-AC-09 | U03 | Live · L | 用真实终端复核 MessageBlocks，记录对照变体、焦点、回退和重连 | FM-031.01、FM-031.02。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-031-TC-10/` | 隔离验证，见记录 |
| FM-031-TC-11 | FM-031-AC-10 | U02 | Contract · T | FM-031.01 GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/messages。按原规格样例发送，角色为本人，按登录或只读条件 | 200 items:Message[] next:Cursor~。按原顺序返回，缺旧数据标不可用，不触发模型 | 读取不新增业务记录 | `U02/FM-031-TC-11/` | 隔离验证，见记录 |
| FM-031-TC-12 | FM-031-AC-10 | U03 | Integration · L | FM-031.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-031-TC-12/` | 隔离验证，见记录 |
| FM-031-TC-13 | FM-031-AC-11 | U02 | Contract · T | FM-031.02 GET /api/v1/me/folders/{folderId}/sessions/{sessionId}/messages/{messageId}/sources/{sourceId}。按原规格样例发送，角色为本人，按登录或只读条件 | 200 source:Citation。重验来源授权及原版区间，失权不返回原文 | 读取不新增业务记录 | `U02/FM-031-TC-13/` | 隔离验证，见记录 |
| FM-031-TC-14 | FM-031-AC-11 | U03 | Integration · L | FM-031.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-031-TC-14/` | 隔离验证，见记录 |
| FM-031-TC-15 | FM-031-AC-08 | U03 | Contract · T | 由 window.flowmate.listSessionMessages 走 flowmate:list-session-messages，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 历史回放 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-031-TC-15/` | 隔离验证，见记录 |
| FM-031-TC-16 | FM-031-AC-08 | U03 | Contract · T | 由 window.flowmate.querySessionHistory 走 flowmate:query-session-history，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 历史回放 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-031-TC-16/` | 隔离验证，见记录 |
| FM-031-TC-17 | FM-031-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「定义回放边界」的输入，保留原调用与目标身份 | 未知用量为 null，原文没有被当前业务状态重算 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-031-TC-17/` | 隔离验证，见记录 |
| FM-031-TC-18 | FM-031-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「复验来源」的输入，保留原调用与目标身份 | 失权引文不能打开，其他获准内容仍可读 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-031-TC-18/` | 隔离验证，见记录 |
| FM-031-TC-19 | FM-031-AC-01 | U03 | Regression · R | 从基线入口重新驱动：按版本和顺序还原消息块、表格、引用、脱敏工具与已许可公开步骤。沿用输入快照、分支及整理机制。区分历史查看、上下文压缩和生成新一轮。 | 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-031-TC-19/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-031-AC-01 | B · TC-01、R · TC-19 | 按版本恢复的回答与证据。旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 | `U01/FM-031-TC-01/` | 隔离验证，见记录 |
| FM-031-AC-02 | T · TC-02、L · TC-17 | 未知用量为 null，原文没有被当前业务状态重算 | `U01/FM-031-TC-02/` | 隔离验证，见记录 |
| FM-031-AC-03 | T · TC-03、L · TC-18 | 失权引文不能打开，其他获准内容仍可读 | `U02/FM-031-TC-03/` | 隔离验证，见记录 |
| FM-031-AC-04 | T · TC-04 | 原消息顺序、用量与父会话引用不变，查看时零推理 | `U03/FM-031-TC-04/` | 隔离验证，见记录 |
| FM-031-AC-05 | T · TC-05 | 撤销一个来源后展开旧回答，检查正文按权限制约、失效链接不可访问，模型调用次数不增加。 | `U03/FM-031-TC-05/` | 隔离验证，见记录 |
| FM-031-AC-06 | L · TC-06 | 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 固定消息顺序、原运行和引用版本。当前授权只裁剪访问，不重写历史事实。 | `U03/FM-031-TC-06/` | 隔离验证，见记录 |
| FM-031-AC-07 | P · TC-07 | 在原业务约束内测量长历史分页读取延迟、引用展开次数和新发模型请求数，对比同场景基线。 | `U03/FM-031-TC-07/` | 已测候选，对照待验 |
| FM-031-AC-08 | T · TC-08、T · TC-15、T · TC-16 | 更改当前模型和票据后重放，正文、原版本和已有用量稳定，失效引用无法取回，额外模型调用为零。 | `U01/FM-031-TC-08/` | 隔离验证，见记录 |
| FM-031-AC-09 | T · TC-09、L · TC-10 | 模型切换后原答案仍在，失权来源隐藏 | `U02/FM-031-TC-09/` | 隔离验证，见记录 |
| FM-031-AC-10 | T · TC-11、L · TC-12 | 历史消息。按原顺序返回，缺旧数据标不可用，不触发模型 | `U02/FM-031-TC-11/` | 隔离验证，见记录 |
| FM-031-AC-11 | T · TC-13、L · TC-14 | 历史证据。重验来源授权及原版区间，失权不返回原文 | `U02/FM-031-TC-13/` | 隔离验证，见记录 |

**本版回归。** 回看审批意见不得重发工具、自动提交或触发记忆写入。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：历史回答与原始引用。核对 `readMessages` 及 FM-031.01、FM-031.02 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-031/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 历史回放结果不一致 | 撤销一个来源后展开旧回答，检查正文按权限制约、失效链接不可访问，模型调用次数不增加。 | 退回兼容读取路径，保留原消息块及版本，不用当前模型填补缺失字段 | 回放原输入，确认旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 |
| 上下游不兼容 | readMessages 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 历史回答与原始引用交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 模型切换后原答案仍在，失权来源隐藏 |

退回兼容读取路径，保留原消息块及版本，不用当前模型填补缺失字段。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W5 汇合（FM-037）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
