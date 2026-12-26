# PLAN — 让已确认偏好只在本人同一目录跨会话生效

> 任务 ID: FM-032 | 任务规格：[FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [GitHub #67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)（唯一 Issue） | 实施计划：[PLAN.md](./FM-032-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #172](https://github.com/ChaoDiDiaoAA/Flowmate/pull/172) · 6adf95a<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L452) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane W · 工作区与记忆负责人 · 随 W5 汇合（FM-037） · 验证排位 30 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 不从 OA 表单和审批意见自动提取偏好。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 30。同轮隔离验证为 31。

- 目标：FM-032-AC-01 · 确认后生效的目录偏好。同目录新会话只能得到获准偏好，检查点和原文不跨会话。
- 不做：不自动采集全部聊天、将演示最多五条写成生产上限。
- 当前实现证据：[`packages/contracts/src/openviking-memory.ts`](../../../packages/contracts/src/openviking-memory.ts#L6) 的 `MemoryProviderSchema`（L6）。 演示从当前目录筛选确认记录。主仓的 Session 和 Work 绑定不能单独证明允许跨会话共享偏好。
- 已确定方案：先接 Native。以可信目录归属验目标会话和来源，明确确认后保存来源会话、消息和时间，手动录入另标来源。支持查看、搜索、暂停、恢复、遗忘。注入前再验来源。
- 受理与结果：`remember(folderId:Id, text:Text, source:Source, confirmed:True) → Memory`。拟议端口，非已实现声明。手动项不能伪造来源。消息项必须同时校验来源会话与消息。检索前限制原目录，注入时再验授权，仅返回获准偏好。
- 边界：未确认只存当前会话。暂停、遗忘、删除来源、越界、服务不可用均不注入。新会话不可读旧消息全文。已有历史按原授权读取。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：32 先保证立即失效并交付清理操作号。真实清理查询在 34 集成，不把 34 当作 32 的实现前置。测试仅用合成偏好。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-032 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-032-AC-01 | [原文 L30](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L30) | 确认后生效的目录偏好。同目录新会话只能得到获准偏好，检查点和原文不跨会话。 | U01、U02、U03 | TC-01、TC-28 |
| FM-032-AC-02 | [原文 L30](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L30) | 未确认不保存，手动记录不伪造聊天来源 | U01 | TC-02、TC-26 |
| FM-032-AC-03 | [原文 L32](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L32) | 新会话只获准读偏好，不得到原全文、草稿或工具回执 | U02 | TC-03、TC-27 |
| FM-032-AC-04 | [原文 L98](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L98) | 异主及已遗忘项不出现在数量、引用或实际模型输入 | U03 | TC-04 |
| FM-032-AC-05 | [原文 L101](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L101) | 确认偏好后撤销来源消息的读取权。重新搜索并触发同目录召回，列表、命中数、引用和模型输入都不能泄露该项。 | U03 | TC-05 |
| FM-032-AC-06 | [原文 L100](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L100) | 同目录新会话只能得到获准偏好，检查点和原文不跨会话。 保存 consentAt、来源会话和来源消息，手动项单独标明。暂停与遗忘分别处理。 | U03 | TC-06 |
| FM-032-AC-07 | [原文 L85](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L85) | 在原业务约束内测量确认到可召回耗时、注入条数与越权命中数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-032-AC-08 | [原文 L33](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L33) | 切账号、换目录或撤销来源后，结果、计数、模型输入均不含该偏好。confirmed=false 不保存。 | U01、U02、U03 | TC-08、TC-19、TC-20、TC-21 |
| FM-032-AC-09 | [原文 L88](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L88) | 未确认偏好不可跨会话，忘记后搜索返回空 | U03 | TC-09、TC-10 |
| FM-032-AC-10 | [原文 L51](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L51) | 查看偏好。过滤失效来源，搜索与计数同范围 | U02、U03 | TC-11、TC-12 |
| FM-032-AC-11 | [原文 L52](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L52) | 确认保存偏好。手动项显式 manual。会话来源须重新验证主体和归属 | U02、U03 | TC-13、TC-14 |
| FM-032-AC-12 | [原文 L53](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L53) | 按目录召回。只读查询，暂停返回空数组与原因，禁止继承其他会话正文。手动偏好 sourceSessionId 为空 | U02、U03 | TC-15、TC-16 |
| FM-032-AC-13 | [原文 L54](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L54) | 遗忘偏好。先停止召回，再按操作号查清理状态 | U02、U03 | TC-17、TC-18 |
| FM-032-AC-14 | [原文 L18](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L18) | S17 · 明确同意才跨会话，来源可查 | U03 | TC-22 |
| FM-032-AC-15 | [原文 L18](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L18) | S32 · 组织共享票据不共享私人偏好 | U03 | TC-23 |
| FM-032-AC-16 | [原文 L18](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L18) | S41 · 确认来源与目录授权，只召回本人范围 | U03 | TC-24 |
| FM-032-AC-17 | [原文 L18](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L18) | S53 · 引擎绑定、来源和召回状态分开 | U03 | TC-25 |

**前端交接 · 桌面、B 端、C 端、手机 · 文件夹偏好**

- 组件化。拟用 `FolderPreferences(items:Memory[], enabled:boolean, confirmPreference)`。目录宿主持有确认状态，退出撤销未提交确认。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/memory.tsx、packages/ui/src/preferences/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-032.01、FM-032.02、FM-032.03、FM-032.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。输入搜索与暂停召回并发，记录过期查询数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/workspace/folder-preferences.integration.test.ts` 中断言未确认偏好不可跨会话，忘记后搜索返回空。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md#L49)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-032.01 查看偏好 | `GET /api/v1/me/folders/{folderId}/memories` | 本人 · — | `Page q?:Text` | `200 items:Memory[] next:Cursor~` |
| FM-032.02 确认保存偏好 | `POST /api/v1/me/folders/{folderId}/memories` | 本人 · K | `text:Text confirmed:True source:Source` | `201 memoryId:Id rev:Rev consentAt:Time` |
| FM-032.03 按目录召回 | `POST /api/v1/me/folders/{folderId}/sessions/{sessionId}/recall` | 本人 · — | `query:Text limit?:Limit` | `200 items:Recall[] reason:Text~` |
| FM-032.04 遗忘偏好 | `DELETE /api/v1/me/folders/{folderId}/memories/{memoryId}` | 本人 · K+V | `-` | `202 operationId:Key` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) · [FM-030 计划](./FM-030-PLAN.md) | 稳定的会话绑定与输入回执 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | `docs/verification/issue-FM-030/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 分开手动与消息来源 | [FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) | W5 | FM-030 | F02、F06 | 01、02、07、08 | 1 |
| U02 · 限制召回 | [FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) | W5 | U01 | F03、F06 | 01、03、07、08、10、11、12、13 | 2 |
| U03 · 管理偏好生命周期 | [FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) | W5 | U02 | F01、F04、F05、F06 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 30"]:::gate
  U01["U01 分开手动与消息来源"]:::a
  G --> U01
  U02["U02 限制召回"]:::a
  U01 --> U02
  U03["U03 管理偏好生命周期"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验分开手动与消息来源，缺 未确认不保存，手动记录不伪造聊天来源 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：28 目录 → 29、30 会话、32–34 偏好与清理 → 49。双用户、隔离的 Native 库及 OpenViking 空间。不改团队原件。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：分开手动与消息来源 → 限制召回 → 管理偏好生命周期。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/desktop/renderer/src/memory.tsx`](../../../apps/desktop/renderer/src/memory.tsx#L54) | `MemorySettingsPanel` · U03 |
| F02 | 拟新增文件 | `packages/core/src/memory/folder-preferences.ts` | `remember` · U01 |
| F03 | 拟新增目录 | `apps/web-api/src/folder-preferences/` | `remember` · U02 |
| F04 | 拟新增目录 | `packages/ui/src/preferences/` | `FolderPreferences` · U03 |
| F05 | 拟新增目录 | `apps/web/src/preferences/` | `FolderPreferences` · U03 |
| F06 | 拟新增文件 | `tests/workspace/folder-preferences.integration.test.ts` | `FM-032 行为用例` · U01、U02、U03 |

1 项已存在，5 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 分开手动与消息来源

- Depends on: 核对 FM-030 和本章准入，留存 B 的原始退出码。
- AC: FM-032-AC-01、FM-032-AC-02、FM-032-AC-07、FM-032-AC-08。
- Files: F02、F06 · `packages/core/src/memory/folder-preferences.ts`、`tests/workspace/folder-preferences.integration.test.ts`。以 `remember` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察分开手动与消息来源。演示从当前目录筛选确认记录。主仓的 Session 和 Work 绑定不能单独证明允许跨会话共享偏好。
- [x] Build：验证原会话和源消息，明确同意时记录来源和时间。核对 `remember` 的现有与拟议字段，先加失败断言。
- [x] Observable result：未确认不保存，手动记录不伪造聊天来源。
- [x] Unit：FM-032-TC-02，按 T 使用 `tests/workspace/folder-preferences.integration.test.ts`。未确认不保存，手动记录不伪造聊天来源。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-032-TC-26。从「分开手动与消息来源」触发一次并观察「未确认不保存，手动记录不伪造聊天来源」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测确认到可召回耗时、注入条数与越权命中数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，未确认只存当前会话。暂停、遗忘、删除来源、越界、服务不可用均不注入。新会话不可读旧消息全文。已有历史按原授权读取。 检查 U01/after。
- [x] Commit/PR：FM-032-U01「分开手动与消息来源」关联 FM-032，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 限制召回

- Depends on: FM-032-U01 的 未确认不保存，手动记录不伪造聊天来源。
- AC: FM-032-AC-01、FM-032-AC-03、FM-032-AC-07、FM-032-AC-08、FM-032-AC-10、FM-032-AC-11、FM-032-AC-12、FM-032-AC-13。
- Files: F03、F06 · `apps/web-api/src/folder-preferences/`、`tests/workspace/folder-preferences.integration.test.ts`。以 `remember` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察限制召回。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：检索与注入前分别核对目标目录和原授权，遗忘立即失效后返回进度号。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：新会话只获准读偏好，不得到原全文、草稿或工具回执。
- [x] Unit：FM-032-TC-03，按 T 使用 `tests/workspace/folder-preferences.integration.test.ts`。新会话只获准读偏好，不得到原全文、草稿或工具回执。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-032-TC-27。从「限制召回」触发一次并观察「新会话只获准读偏好，不得到原全文、草稿或工具回执」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测确认到可召回耗时、注入条数与越权命中数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，保存 consentAt、来源会话和来源消息，手动项单独标明。暂停与遗忘分别处理。 检查 U02/after。
- [x] Commit/PR：FM-032-U02「限制召回」关联 FM-032，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 管理偏好生命周期

- Depends on: FM-032-U02 的 新会话只获准读偏好，不得到原全文、草稿或工具回执。
- AC: FM-032-AC-01、FM-032-AC-04、FM-032-AC-05、FM-032-AC-06、FM-032-AC-07、FM-032-AC-08、FM-032-AC-09、FM-032-AC-10、FM-032-AC-11、FM-032-AC-12、FM-032-AC-13、FM-032-AC-14、FM-032-AC-15、FM-032-AC-16、FM-032-AC-17。
- Files: F01、F04、F05、F06 · `apps/desktop/renderer/src/memory.tsx`、`packages/ui/src/preferences/`、`apps/web/src/preferences/`、`tests/workspace/folder-preferences.integration.test.ts`。核对 `MemorySettingsPanel` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察管理偏好生命周期。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：查看、暂停、恢复与遗忘使用不同回调，旧查询按当前权限裁剪。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：异主及已遗忘项不出现在数量、引用或实际模型输入。
- [x] Unit：FM-032-TC-04，按 T 使用 `tests/workspace/folder-preferences.integration.test.ts`。异主及已遗忘项不出现在数量、引用或实际模型输入。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-032-TC-06。先在会话甲说出偏好，不确认时乙查询为空。确认后乙只读到偏好与来源。换文件夹、换同名异主、暂停恢复和遗忘后逐次检查脱敏模型输入、引用和计数。团队共享票据不增加私人可见范围。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测确认到可召回耗时、注入条数与越权命中数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，确认偏好后撤销来源消息的读取权。重新搜索并触发同目录召回，列表、命中数、引用和模型输入都不能泄露该项。 检查 U03/after。
- [x] Commit/PR：FM-032-U03「管理偏好生命周期」关联 FM-032，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/memory.unit.test.ts`。核对 [`tests/contracts/memory.unit.test.ts`](../../../tests/contracts/memory.unit.test.ts#L24) 的 `P9 T01`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/workspace/folder-preferences.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/folder-preferences.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 先在会话甲说出偏好，不确认时乙查询为空。确认后乙只读到偏好与来源。换文件夹、换同名异主、暂停恢复和遗忘后逐次检查脱敏模型输入、引用和计数。团队共享票据不增加私人可见范围。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察确认到可召回耗时、注入条数与越权命中数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/memory.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一目录的甲乙会话、异主同名目录、手动偏好与撤权来源。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-032/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-032/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-032-TC-01 | FM-032-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「P9 T01」与当前入口，记录输入与原始结果 | 现象可归到 MemoryProviderSchema 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-032-TC-01/` | 隔离验证，见记录 |
| FM-032-TC-02 | FM-032-AC-02 | U01 | Unit · T | 验证原会话和源消息，明确同意时记录来源和时间 | 未确认不保存，手动记录不伪造聊天来源 | 核对分开手动与消息来源前后的输入、输出和对象数量 | `U01/FM-032-TC-02/` | 隔离验证，见记录 |
| FM-032-TC-03 | FM-032-AC-03 | U02 | Integration · T | 检索与注入前分别核对目标目录和原授权，遗忘立即失效后返回进度号 | 新会话只获准读偏好，不得到原全文、草稿或工具回执 | 核对限制召回前后的输入、输出和对象数量 | `U02/FM-032-TC-03/` | 隔离验证，见记录 |
| FM-032-TC-04 | FM-032-AC-04 | U03 | Integration · T | 查看、暂停、恢复与遗忘使用不同回调，旧查询按当前权限裁剪 | 异主及已遗忘项不出现在数量、引用或实际模型输入 | 核对管理偏好生命周期前后的输入、输出和对象数量 | `U03/FM-032-TC-04/` | 隔离验证，见记录 |
| FM-032-TC-05 | FM-032-AC-05 | U03 | Regression · T | 确认偏好后撤销来源消息的读取权。重新搜索并触发同目录召回，列表、命中数、引用和模型输入都不能泄露该项。 | 未确认只存当前会话。暂停、遗忘、删除来源、越界、服务不可用均不注入。新会话不可读旧消息全文。已有历史按原授权读取。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-032-TC-05/` | 隔离验证，见记录 |
| FM-032-TC-06 | FM-032-AC-06 | U03 | Live · L | 先在会话甲说出偏好，不确认时乙查询为空。确认后乙只读到偏好与来源。换文件夹、换同名异主、暂停恢复和遗忘后逐次检查脱敏模型输入、引用和计数。团队共享票据不增加私人可见范围。 | 同目录新会话只能得到获准偏好，检查点和原文不跨会话。 | 确认偏好后撤销来源消息的读取权。重新搜索并触发同目录召回，列表、命中数、引用和模型输入都不能泄露该项。 | `U03/FM-032-TC-06/` | 隔离验证，见记录 |
| FM-032-TC-07 | FM-032-AC-07 | U03 | Performance · P | 确认到可召回耗时、注入条数与越权命中数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-032-TC-07/` | 已测候选，对照待验 |
| FM-032-TC-08 | FM-032-AC-08 | U01 | Contract · T | 核对 remember(folderId:Id, text:Text, source:Source, confirmed:True) → Memory 的输入类型与响应分支。切账号、换目录或撤销来源后，结果、计数、模型输入均不含该偏好。confirmed=false 不保存。 | 保存 consentAt、来源会话和来源消息，手动项单独标明。暂停与遗忘分别处理。 | 错误不能绕过 工作区与记忆负责人 的写入边界 | `U01/FM-032-TC-08/` | 隔离验证，见记录 |
| FM-032-TC-09 | FM-032-AC-09 | U03 | UI · T | 文件夹偏好：confirmPreference，另触发取消或失权 | 未确认偏好不可跨会话，忘记后搜索返回空 | 目录宿主持有确认状态，退出撤销未提交确认 | `U03/FM-032-TC-09/` | 隔离验证，见记录 |
| FM-032-TC-10 | FM-032-AC-09 | U03 | Live · L | 用真实终端复核 FolderPreferences，记录对照变体、焦点、回退和重连 | FM-032.01、FM-032.02、FM-032.03、FM-032.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-032-TC-10/` | 隔离验证，见记录 |
| FM-032-TC-11 | FM-032-AC-10 | U02 | Contract · T | FM-032.01 GET /api/v1/me/folders/{folderId}/memories。按原规格样例发送，角色为本人，按登录或只读条件 | 200 items:Memory[] next:Cursor~。过滤失效来源，搜索与计数同范围 | 读取不新增业务记录 | `U02/FM-032-TC-11/` | 隔离验证，见记录 |
| FM-032-TC-12 | FM-032-AC-10 | U03 | Integration · L | FM-032.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-032-TC-12/` | 隔离验证，见记录 |
| FM-032-TC-13 | FM-032-AC-11 | U02 | Contract · T | FM-032.02 POST /api/v1/me/folders/{folderId}/memories。按原规格样例发送，角色为本人，原请求键 K | 201 memoryId:Id rev:Rev consentAt:Time。手动项显式 manual。会话来源须重新验证主体和归属 | 只允许受理该次意图 | `U02/FM-032-TC-13/` | 隔离验证，见记录 |
| FM-032-TC-14 | FM-032-AC-11 | U03 | Integration · L | FM-032.02 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-032-TC-14/` | 隔离验证，见记录 |
| FM-032-TC-15 | FM-032-AC-12 | U02 | Contract · T | FM-032.03 POST /api/v1/me/folders/{folderId}/sessions/{sessionId}/recall。按原规格样例发送，角色为本人，按登录或只读条件 | 200 items:Recall[] reason:Text~。只读查询，暂停返回空数组与原因，禁止继承其他会话正文。手动偏好 sourceSessionId 为空 | 只允许受理该次意图 | `U02/FM-032-TC-15/` | 隔离验证，见记录 |
| FM-032-TC-16 | FM-032-AC-12 | U03 | Integration · L | FM-032.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-032-TC-16/` | 隔离验证，见记录 |
| FM-032-TC-17 | FM-032-AC-13 | U02 | Contract · T | FM-032.04 DELETE /api/v1/me/folders/{folderId}/memories/{memoryId}。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 202 operationId:Key。先停止召回，再按操作号查清理状态 | 只允许受理该次意图 | `U02/FM-032-TC-17/` | 隔离验证，见记录 |
| FM-032-TC-18 | FM-032-AC-13 | U03 | Integration · L | FM-032.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-032-TC-18/` | 隔离验证，见记录 |
| FM-032-TC-19 | FM-032-AC-08 | U03 | Contract · T | 由 window.flowmate.memory.remember 走 flowmate:memory-remember，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 偏好确认 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-032-TC-19/` | 隔离验证，见记录 |
| FM-032-TC-20 | FM-032-AC-08 | U03 | Contract · T | 由 window.flowmate.memory.search 走 flowmate:memory-search，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 偏好确认 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-032-TC-20/` | 隔离验证，见记录 |
| FM-032-TC-21 | FM-032-AC-08 | U03 | Contract · T | 由 window.flowmate.memory.forget 走 flowmate:memory-forget，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 偏好确认 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-032-TC-21/` | 隔离验证，见记录 |
| FM-032-TC-22 | FM-032-AC-14 | U03 | E2E · L | S17 长期记忆 · 桌面复核 · 记忆范围。桌面复核时，当前文件夹中哪些偏好能够跨会话使用？列出服务、来源和召回状态。 | 明确同意才跨会话，来源可查 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-032-TC-22/` | 隔离验证，见记录 |
| FM-032-TC-23 | FM-032-AC-15 | U03 | E2E · L | S32 长期记忆 · 企业核算 · 记忆范围。企业核算时，当前文件夹中哪些偏好能够跨会话使用？列出服务、来源和召回状态。 | 组织共享票据不共享私人偏好 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-032-TC-23/` | 隔离验证，见记录 |
| FM-032-TC-24 | FM-032-AC-16 | U03 | E2E · L | S41 长期记忆 · 个人报销 · 记忆范围。个人报销时，当前文件夹中哪些偏好能够跨会话使用？列出服务、来源和召回状态。 | 确认来源与目录授权，只召回本人范围 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-032-TC-24/` | 隔离验证，见记录 |
| FM-032-TC-25 | FM-032-AC-17 | U03 | E2E · L | S53 长期记忆 · 移动办理 · 记忆范围。移动办理时，当前文件夹中哪些偏好能够跨会话使用？列出服务、来源和召回状态。 | 引擎绑定、来源和召回状态分开 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-032-TC-25/` | 隔离验证，见记录 |
| FM-032-TC-26 | FM-032-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「分开手动与消息来源」的输入，保留原调用与目标身份 | 未确认不保存，手动记录不伪造聊天来源 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-032-TC-26/` | 隔离验证，见记录 |
| FM-032-TC-27 | FM-032-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「限制召回」的输入，保留原调用与目标身份 | 新会话只获准读偏好，不得到原全文、草稿或工具回执 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-032-TC-27/` | 隔离验证，见记录 |
| FM-032-TC-28 | FM-032-AC-01 | U03 | Regression · R | 从基线入口重新驱动：先接 Native。以可信目录归属验目标会话和来源，明确确认后保存来源会话、消息和时间，手动录入另标来源。支持查看、搜索、暂停、恢复、遗忘。注入前再验来源。 | 同目录新会话只能得到获准偏好，检查点和原文不跨会话。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-032-TC-28/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-032-AC-01 | B · TC-01、R · TC-28 | 确认后生效的目录偏好。同目录新会话只能得到获准偏好，检查点和原文不跨会话。 | `U01/FM-032-TC-01/` | 隔离验证，见记录 |
| FM-032-AC-02 | T · TC-02、L · TC-26 | 未确认不保存，手动记录不伪造聊天来源 | `U01/FM-032-TC-02/` | 隔离验证，见记录 |
| FM-032-AC-03 | T · TC-03、L · TC-27 | 新会话只获准读偏好，不得到原全文、草稿或工具回执 | `U02/FM-032-TC-03/` | 隔离验证，见记录 |
| FM-032-AC-04 | T · TC-04 | 异主及已遗忘项不出现在数量、引用或实际模型输入 | `U03/FM-032-TC-04/` | 隔离验证，见记录 |
| FM-032-AC-05 | T · TC-05 | 确认偏好后撤销来源消息的读取权。重新搜索并触发同目录召回，列表、命中数、引用和模型输入都不能泄露该项。 | `U03/FM-032-TC-05/` | 隔离验证，见记录 |
| FM-032-AC-06 | L · TC-06 | 同目录新会话只能得到获准偏好，检查点和原文不跨会话。 保存 consentAt、来源会话和来源消息，手动项单独标明。暂停与遗忘分别处理。 | `U03/FM-032-TC-06/` | 隔离验证，见记录 |
| FM-032-AC-07 | P · TC-07 | 在原业务约束内测量确认到可召回耗时、注入条数与越权命中数，对比同场景基线。 | `U03/FM-032-TC-07/` | 已测候选，对照待验 |
| FM-032-AC-08 | T · TC-08、T · TC-19、T · TC-20、T · TC-21 | 切账号、换目录或撤销来源后，结果、计数、模型输入均不含该偏好。confirmed=false 不保存。 | `U01/FM-032-TC-08/` | 隔离验证，见记录 |
| FM-032-AC-09 | T · TC-09、L · TC-10 | 未确认偏好不可跨会话，忘记后搜索返回空 | `U03/FM-032-TC-09/` | 隔离验证，见记录 |
| FM-032-AC-10 | T · TC-11、L · TC-12 | 查看偏好。过滤失效来源，搜索与计数同范围 | `U02/FM-032-TC-11/` | 隔离验证，见记录 |
| FM-032-AC-11 | T · TC-13、L · TC-14 | 确认保存偏好。手动项显式 manual。会话来源须重新验证主体和归属 | `U02/FM-032-TC-13/` | 隔离验证，见记录 |
| FM-032-AC-12 | T · TC-15、L · TC-16 | 按目录召回。只读查询，暂停返回空数组与原因，禁止继承其他会话正文。手动偏好 sourceSessionId 为空 | `U02/FM-032-TC-15/` | 隔离验证，见记录 |
| FM-032-AC-13 | T · TC-17、L · TC-18 | 遗忘偏好。先停止召回，再按操作号查清理状态 | `U02/FM-032-TC-17/` | 隔离验证，见记录 |
| FM-032-AC-14 | L · TC-22 | S17 · 明确同意才跨会话，来源可查 | `U03/FM-032-TC-22/` | 隔离验证，见记录 |
| FM-032-AC-15 | L · TC-23 | S32 · 组织共享票据不共享私人偏好 | `U03/FM-032-TC-23/` | 隔离验证，见记录 |
| FM-032-AC-16 | L · TC-24 | S41 · 确认来源与目录授权，只召回本人范围 | `U03/FM-032-TC-24/` | 隔离验证，见记录 |
| FM-032-AC-17 | L · TC-25 | S53 · 引擎绑定、来源和召回状态分开 | `U03/FM-032-TC-25/` | 隔离验证，见记录 |

**本版回归。** 不从 OA 表单和审批意见自动提取偏好。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·长期记忆、B 端·长期记忆、C 端·长期记忆、手机·长期记忆。核对 `remember` 及 FM-032.01、FM-032.02、FM-032.03、FM-032.04 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-032/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 偏好确认结果不一致 | 确认偏好后撤销来源消息的读取权。重新搜索并触发同目录召回，列表、命中数、引用和模型输入都不能泄露该项。 | 停用注入，保留同意记录和遗忘操作。恢复后先排除已失效来源再重建授权视图 | 回放原输入，确认同目录新会话只能得到获准偏好，检查点和原文不跨会话。 |
| 上下游不兼容 | remember 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 文件夹偏好交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 未确认偏好不可跨会话，忘记后搜索返回空 |

停用注入，保留同意记录和遗忘操作。恢复后先排除已失效来源再重建授权视图。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W5 汇合（FM-037）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
