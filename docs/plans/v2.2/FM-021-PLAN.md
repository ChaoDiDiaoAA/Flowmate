# PLAN — 按指派关系向电脑和手机分发个人待办

> 任务 ID: FM-021 | 任务规格：[FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [GitHub #56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56)（唯一 Issue） | 实施计划：[PLAN.md](./FM-021-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #144](https://github.com/ChaoDiDiaoAA/Flowmate/pull/144) · fe7c36c<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L427) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane B · 持续事项负责人 · 随 W3 汇合（FM-022） · 验证排位 16 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 待办仅向有权成员显示原申请入口，列表不能签发平台审批决定。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 20。同轮隔离验证为 无。

- 目标：FM-021-AC-01 · 限定办理人的待办清单。更换办理人后原用户列表、直达与写入均失效。
- 不做：不自行制定组织角色政策、读取私人会话。
- 当前实现证据：[`packages/core/src/personal-agent/invoice-todos.ts`](../../../packages/core/src/personal-agent/invoice-todos.ts#L14) 的 `invoiceCandidateTodos`（L14）。同时检查[关联引用 packages/core/src/personal-agent/coordination.ts:553](../../../packages/core/src/personal-agent/coordination.ts#L553)。 演示默认展示待办 71，缺少跨主体真实指派、撤回与原件可见性的证据。
- 已确定方案：将已授权指派与组织、Work、条目、待办关联。B 端查办理人和进展，C 端电脑与手机按本人身份查列表和原件入口。
- 受理与结果：`assignTodo(workId:Id, itemId:Id, todoId:Id, assigneeId:Key, revision:Rev) → Todo`。拟议端口，非已实现声明。指派关系与待办状态在同一写入范围内更新。assigneeId 是组织内目标成员，操作者从会话解析，不能代入请求用户。 在 B 端选择办理人和终端，通过受限网关授权。桌面可撤销。授权事务绑定原 Work 的位置及用户。手机不继承财务资格。
- 边界：撤销指派或成员资格后，旧深链接、订阅、列表和计数不再暴露内容。重分配不能保留旧办理人的写权。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“W07 待办 71，原办理甲、受让乙及无关成员”复核 assignTodo 能否满足原规格。办理资格来自当前指派，站内通知不替代受理时检查。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-021 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-021-AC-01 | [原文 L30](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L30) | 限定办理人的待办清单。更换办理人后原用户列表、直达与写入均失效。 | U01、U02、U03 | TC-01、TC-28 |
| FM-021-AC-02 | [原文 L30](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L30) | 受让人不合格时原指派保持不变 | U01 | TC-02、TC-26 |
| FM-021-AC-03 | [原文 L32](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L32) | 转派后只有乙可查原号且没有新待办 | U02 | TC-03、TC-27 |
| FM-021-AC-04 | [原文 L110](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L110) | 甲的旧页面不能继续提交，授权之外无内容泄漏 | U03 | TC-04 |
| FM-021-AC-05 | [原文 L113](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L113) | 甲打开待办后转派给乙。甲在旧页面提交应失败，乙看到同一个待办号，甲的列表计数同时更新。 | U03 | TC-05 |
| FM-021-AC-06 | [原文 L112](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L112) | 更换办理人后原用户列表、直达与写入均失效。 办理资格来自当前指派，站内通知不替代受理时检查。 | U03 | TC-06 |
| FM-021-AC-07 | [原文 L97](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L97) | 在原业务约束内测量转派到撤销生效的延迟与旧列表残留行数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-021-AC-08 | [原文 L33](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L33) | 转派后原办理人列表及计数消失，旧页提交拒绝。受让人可读到原待办号。 | U01、U02、U03 | TC-08、TC-23 |
| FM-021-AC-09 | [原文 L100](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L100) | 新授权事项进入列表，撤权后深链、列表与数量同时消失 | U03 | TC-09、TC-10 |
| FM-021-AC-10 | [原文 L49](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L49) | 本人待办。移除指派后列表和计数同步失效 | U02、U03 | TC-11、TC-12 |
| FM-021-AC-11 | [原文 L50](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L50) | 待办详情。当前有效指派才返回。携带 work 修订对应的 ETag | U02、U03 | TC-13、TC-14 |
| FM-021-AC-12 | [原文 L51](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L51) | 变更指派。目标须为有资格的成员，旧页面写入再次验权 | U02、U03 | TC-15、TC-16 |
| FM-021-AC-13 | [原文 L52](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L52) | 本人获准事项。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | U02、U03 | TC-17、TC-18 |
| FM-021-AC-14 | [原文 L53](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L53) | 授权或撤权。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | U02、U03 | TC-19、TC-20 |
| FM-021-AC-15 | [原文 L54](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L54) | 本人逐票快照。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | U02、U03 | TC-21、TC-22 |
| FM-021-AC-16 | [原文 L18](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L18) | S34 · 仅看到本人当前获指派的补料 | U03 | TC-24 |
| FM-021-AC-17 | [原文 L18](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L18) | S43 · 手机清单与电脑本人待办相符 | U03 | TC-25 |

**前端交接 · 桌面、B 端、C 端、手机 · 本人待办与我的事项**

- 组件化。拟用 `AssignedWorks(todos:Todo[], workIds:Id[], openAssignedWork)`。本人列表按主体和位置持有，回前台重新查权。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/web/src/inbox/、apps/desktop/renderer/src/work-access/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-021.01、FM-021.02、FM-021.03、FM-021.04、FM-021.05、FM-021.06。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。授权与撤销交替，比较前台恢复请求数及可见行。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/assigned-inbox.integration.test.ts` 中断言新授权事项进入列表，撤权后深链、列表与数量同时消失。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md#L47)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-021.01 本人待办 | `GET /api/v1/me/todos` | 办理人 · — | `Page` | `200 items:Todo[] next:Cursor~` |
| FM-021.02 待办详情 | `GET /api/v1/me/todos/{todoId}` | 办理人 · — | `-` | `200 todo:Todo document:Doc` |
| FM-021.03 变更指派 | `PATCH /api/v1/works/{workId}/items/{itemId}/todos/{todoId}` | 财务 · K+V | `assigneeId:Key` | `200 todo:Todo revision:Rev` |
| FM-021.04 本人获准事项 | `GET /api/v1/me/works` | 办理人 · — | `Page` | `200 items:Work[] next:Cursor~` |
| FM-021.05 授权或撤权 | `PUT /api/v1/works/{workId}/access` | 负责人 · K+V | `member:Key personal:Bool mobile:Bool` | `200 revision:Rev` |
| FM-021.06 本人逐票快照 | `GET /api/v1/me/works/{workId}` | 办理人 · — | `Page` | `200 items:Item[] next:Cursor~` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-020](../../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) · [FM-020 计划](./FM-020-PLAN.md) | 逐票进度和真实阻塞原因 | 一个待办、一张独立候选，失败条目不阻塞另一票。 | `docs/verification/issue-FM-020/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 检查指派范围 | [FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) | W3 | FM-020 | F03、F05、F04 | 01、02、07、08 | 1 |
| U02 · 构建本人投影 | [FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) | W3 | U01 | F01、F04 | 01、03、07、08、10、11、12、13、14、15 | 2 |
| U03 · 交接电脑与手机 | [FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) | W3 | U02 | F02、F06、F04 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 20"]:::gate
  U01["U01 检查指派范围"]:::a
  G --> U01
  U02["U02 构建本人投影"]:::a
  U01 --> U02
  U03["U03 交接电脑与手机"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验检查指派范围，缺 受让人不合格时原指派保持不变 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27。独立票组、待办和尝试。禁止替代人工接受。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：检查指派范围 → 构建本人投影 → 交接电脑与手机。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增目录 | `apps/web-api/src/assignments/` | `assignTodo` · U02 |
| F02 | 拟新增目录 | `apps/web/src/inbox/` | `AssignedWorks` · U03 |
| F03 | 拟新增文件 | `packages/core/src/personal-agent/assignment-scope.ts` | `assignTodo` · U01 |
| F04 | 拟新增文件 | `tests/finance/assigned-inbox.integration.test.ts` | `FM-021 行为用例` · U01、U02、U03 |
| F05 | 拟新增文件 | `packages/core/src/personal-agent/work-access.ts` | `assignTodo` · U01 |
| F06 | 拟新增目录 | `apps/desktop/renderer/src/work-access/` | `AssignedWorks` · U03 |

0 项已存在，6 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 检查指派范围

- Depends on: 核对 FM-020 和本章准入，留存 B 的原始退出码。
- AC: FM-021-AC-01、FM-021-AC-02、FM-021-AC-07、FM-021-AC-08。
- Files: F03、F05、F04 · `packages/core/src/personal-agent/assignment-scope.ts`、`packages/core/src/personal-agent/work-access.ts`、`tests/finance/assigned-inbox.integration.test.ts`。以 `assignTodo` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察检查指派范围。演示默认展示待办 71，缺少跨主体真实指派、撤回与原件可见性的证据。
- [x] Build：绑定可信组织、具体票和授权终端，将指派与业务修订同写。核对 `assignTodo` 的现有与拟议字段，先加失败断言。
- [x] Observable result：受让人不合格时原指派保持不变。
- [x] Unit：FM-021-TC-02，按 T 使用 `tests/finance/assigned-inbox.integration.test.ts`。受让人不合格时原指派保持不变。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-021-TC-26。从「检查指派范围」触发一次并观察「受让人不合格时原指派保持不变」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测转派到撤销生效的延迟与旧列表残留行数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，撤销指派或成员资格后，旧深链接、订阅、列表和计数不再暴露内容。重分配不能保留旧办理人的写权。 检查 U01/after。
- [x] Commit/PR：FM-021-U01「检查指派范围」关联 FM-021，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 构建本人投影

- Depends on: FM-021-U01 的 受让人不合格时原指派保持不变。
- AC: FM-021-AC-01、FM-021-AC-03、FM-021-AC-07、FM-021-AC-08、FM-021-AC-10、FM-021-AC-11、FM-021-AC-12、FM-021-AC-13、FM-021-AC-14、FM-021-AC-15。
- Files: F01、F04 · `apps/web-api/src/assignments/`、`tests/finance/assigned-inbox.integration.test.ts`。以 `assignTodo` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察构建本人投影。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：列表、计数、深链、写前检查共用当前授权边界。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：转派后只有乙可查原号且没有新待办。
- [x] Unit：FM-021-TC-03，按 T 使用 `tests/finance/assigned-inbox.integration.test.ts`。转派后只有乙可查原号且没有新待办。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-021-TC-27。从「构建本人投影」触发一次并观察「转派后只有乙可查原号且没有新待办」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测转派到撤销生效的延迟与旧列表残留行数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，办理资格来自当前指派，站内通知不替代受理时检查。 检查 U02/after。
- [x] Commit/PR：FM-021-U02「构建本人投影」关联 FM-021，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 交接电脑与手机

- Depends on: FM-021-U02 的 转派后只有乙可查原号且没有新待办。
- AC: FM-021-AC-01、FM-021-AC-04、FM-021-AC-05、FM-021-AC-06、FM-021-AC-07、FM-021-AC-08、FM-021-AC-09、FM-021-AC-10、FM-021-AC-11、FM-021-AC-12、FM-021-AC-13、FM-021-AC-14、FM-021-AC-15、FM-021-AC-16、FM-021-AC-17。
- Files: F02、F06、F04 · `apps/web/src/inbox/`、`apps/desktop/renderer/src/work-access/`、`tests/finance/assigned-inbox.integration.test.ts`。按 `AssignedWorks` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察交接电脑与手机。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分别验证新增授权、读回、桌面撤权与前台重新加载。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：甲的旧页面不能继续提交，授权之外无内容泄漏。
- [x] Unit：FM-021-TC-04，按 T 使用 `tests/finance/assigned-inbox.integration.test.ts`。甲的旧页面不能继续提交，授权之外无内容泄漏。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-021-TC-06。用两位经办人分别登录，将待办 71 从甲转给乙。电脑和手机刷新后仅乙能进入，甲的原页面提交被拒绝。财务侧可查指派变更，未生成第二个待办。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测转派到撤销生效的延迟与旧列表残留行数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，甲打开待办后转派给乙。甲在旧页面提交应失败，乙看到同一个待办号，甲的列表计数同时更新。 检查 U03/after。
- [x] Commit/PR：FM-021-U03「交接电脑与手机」关联 FM-021，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-jobs.integration.test.ts`。核对 [`tests/core/storage/invoice-work-jobs.integration.test.ts`](../../../tests/core/storage/invoice-work-jobs.integration.test.ts#L49) 的 `preparing each fixed invoice creates its own pending Job without changing the foreground Workspace`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/assigned-inbox.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/assigned-inbox.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** B 端、C 端、手机及桌面撤权入口。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 用两位经办人分别登录，将待办 71 从甲转给乙。电脑和手机刷新后仅乙能进入，甲的原页面提交被拒绝。财务侧可查指派变更，未生成第二个待办。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察转派到撤销生效的延迟与旧列表残留行数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-jobs.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：W07 待办 71，原办理甲、受让乙及无关成员。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-021/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-021/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-021-TC-01 | FM-021-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「preparing each fixed invoice creates its own pending Job without changing the foreground Workspace」与当前入口，记录输入与原始结果 | 现象可归到 invoiceCandidateTodos 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-021-TC-01/` | 隔离指派验证，见记录 |
| FM-021-TC-02 | FM-021-AC-02 | U01 | Unit · T | 绑定可信组织、具体票和授权终端，将指派与业务修订同写 | 受让人不合格时原指派保持不变 | 核对检查指派范围前后的输入、输出和对象数量 | `U01/FM-021-TC-02/` | 隔离指派验证，见记录 |
| FM-021-TC-03 | FM-021-AC-03 | U02 | Integration · T | 列表、计数、深链、写前检查共用当前授权边界 | 转派后只有乙可查原号且没有新待办 | 核对构建本人投影前后的输入、输出和对象数量 | `U02/FM-021-TC-03/` | 隔离指派验证，见记录 |
| FM-021-TC-04 | FM-021-AC-04 | U03 | Integration · T | 分别验证新增授权、读回、桌面撤权与前台重新加载 | 甲的旧页面不能继续提交，授权之外无内容泄漏 | 核对交接电脑与手机前后的输入、输出和对象数量 | `U03/FM-021-TC-04/` | 隔离指派验证，见记录 |
| FM-021-TC-05 | FM-021-AC-05 | U03 | Regression · T | 甲打开待办后转派给乙。甲在旧页面提交应失败，乙看到同一个待办号，甲的列表计数同时更新。 | 撤销指派或成员资格后，旧深链接、订阅、列表和计数不再暴露内容。重分配不能保留旧办理人的写权。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-021-TC-05/` | 隔离指派验证，见记录 |
| FM-021-TC-06 | FM-021-AC-06 | U03 | Live · L | 用两位经办人分别登录，将待办 71 从甲转给乙。电脑和手机刷新后仅乙能进入，甲的原页面提交被拒绝。财务侧可查指派变更，未生成第二个待办。 | 更换办理人后原用户列表、直达与写入均失效。 | 甲打开待办后转派给乙。甲在旧页面提交应失败，乙看到同一个待办号，甲的列表计数同时更新。 | `U03/FM-021-TC-06/` | 隔离指派验证，见记录 |
| FM-021-TC-07 | FM-021-AC-07 | U03 | Performance · P | 转派到撤销生效的延迟与旧列表残留行数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-021-TC-07/` | 隔离指派验证，见记录 |
| FM-021-TC-08 | FM-021-AC-08 | U01 | Contract · T | 核对 assignTodo(workId:Id, itemId:Id, todoId:Id, assigneeId:Key, revision:Rev) → Todo 的输入类型与响应分支。转派后原办理人列表及计数消失，旧页提交拒绝。受让人可读到原待办号。 | 办理资格来自当前指派，站内通知不替代受理时检查。 | 错误不能绕过 持续事项负责人 的写入边界 | `U01/FM-021-TC-08/` | 隔离指派验证，见记录 |
| FM-021-TC-09 | FM-021-AC-09 | U03 | UI · T | 本人待办与我的事项：openAssignedWork，另触发取消或失权 | 新授权事项进入列表，撤权后深链、列表与数量同时消失 | 本人列表按主体和位置持有，回前台重新查权 | `U03/FM-021-TC-09/` | 隔离指派验证，见记录 |
| FM-021-TC-10 | FM-021-AC-09 | U03 | Live · L | 用真实终端复核 AssignedWorks，记录对照变体、焦点、回退和重连 | FM-021.01、FM-021.02、FM-021.03、FM-021.04、FM-021.05、FM-021.06。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-021-TC-10/` | 隔离指派验证，见记录 |
| FM-021-TC-11 | FM-021-AC-10 | U02 | Contract · T | FM-021.01 GET /api/v1/me/todos。按原规格样例发送，角色为办理人，按登录或只读条件 | 200 items:Todo[] next:Cursor~。移除指派后列表和计数同步失效 | 读取不新增业务记录 | `U02/FM-021-TC-11/` | 隔离指派验证，见记录 |
| FM-021-TC-12 | FM-021-AC-10 | U03 | Integration · L | FM-021.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-021-TC-12/` | 隔离指派验证，见记录 |
| FM-021-TC-13 | FM-021-AC-11 | U02 | Contract · T | FM-021.02 GET /api/v1/me/todos/{todoId}。按原规格样例发送，角色为办理人，按登录或只读条件 | 200 todo:Todo document:Doc。当前有效指派才返回。携带 work 修订对应的 ETag | 读取不新增业务记录 | `U02/FM-021-TC-13/` | 隔离指派验证，见记录 |
| FM-021-TC-14 | FM-021-AC-11 | U03 | Integration · L | FM-021.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-021-TC-14/` | 隔离指派验证，见记录 |
| FM-021-TC-15 | FM-021-AC-12 | U02 | Contract · T | FM-021.03 PATCH /api/v1/works/{workId}/items/{itemId}/todos/{todoId}。按原规格样例发送，角色为财务，原请求键 K、当前版本 V | 200 todo:Todo revision:Rev。目标须为有资格的成员，旧页面写入再次验权 | 只允许受理该次意图 | `U02/FM-021-TC-15/` | 隔离指派验证，见记录 |
| FM-021-TC-16 | FM-021-AC-12 | U03 | Integration · L | FM-021.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-021-TC-16/` | 隔离指派验证，见记录 |
| FM-021-TC-17 | FM-021-AC-13 | U02 | Contract · T | FM-021.04 GET /api/v1/me/works。按原规格样例发送，角色为办理人，按登录或只读条件 | 200 items:Work[] next:Cursor~。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | 读取不新增业务记录 | `U02/FM-021-TC-17/` | 隔离指派验证，见记录 |
| FM-021-TC-18 | FM-021-AC-13 | U03 | Integration · L | FM-021.04 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-021-TC-18/` | 隔离指派验证，见记录 |
| FM-021-TC-19 | FM-021-AC-14 | U02 | Contract · T | FM-021.05 PUT /api/v1/works/{workId}/access。按原规格样例发送，角色为负责人，原请求键 K、当前版本 V | 200 revision:Rev。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | 只允许受理该次意图 | `U02/FM-021-TC-19/` | 隔离指派验证，见记录 |
| FM-021-TC-20 | FM-021-AC-14 | U03 | Integration · L | FM-021.05 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-021-TC-20/` | 隔离指派验证，见记录 |
| FM-021-TC-21 | FM-021-AC-15 | U02 | Contract · T | FM-021.06 GET /api/v1/me/works/{workId}。按原规格样例发送，角色为办理人，按登录或只读条件 | 200 items:Item[] next:Cursor~。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | 读取不新增业务记录 | `U02/FM-021-TC-21/` | 隔离指派验证，见记录 |
| FM-021-TC-22 | FM-021-AC-15 | U03 | Integration · L | FM-021.06 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-021-TC-22/` | 隔离指派验证，见记录 |
| FM-021-TC-23 | FM-021-AC-08 | U03 | Contract · T | 由 window.flowmate.invoiceWorks.get 走 flowmate:invoice-work-get，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 指派待办 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-021-TC-23/` | 隔离指派验证，见记录 |
| FM-021-TC-24 | FM-021-AC-16 | U03 | E2E · L | S34 我的待办 · 我的补件清单。今天我先处理哪张票？请按待办号列出需要补什么、去哪一页核对，以及补完之后还要做什么。 | 仅看到本人当前获指派的补料 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-021-TC-24/` | 隔离指派验证，见记录 |
| FM-021-TC-25 | FM-021-AC-17 | U03 | E2E · L | S43 待办 · 随身待办速览。我在外面，只能用手机。请列出最先要办的事、核对位置和提交后必须保留的凭证。 | 手机清单与电脑本人待办相符 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-021-TC-25/` | 隔离指派验证，见记录 |
| FM-021-TC-26 | FM-021-AC-02 | U01 | Live · L | 在B 端、C 端、手机及桌面撤权入口只驱动「检查指派范围」的输入，保留原调用与目标身份 | 受让人不合格时原指派保持不变 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-021-TC-26/` | 隔离指派验证，见记录 |
| FM-021-TC-27 | FM-021-AC-03 | U02 | Live · L | 在B 端、C 端、手机及桌面撤权入口只驱动「构建本人投影」的输入，保留原调用与目标身份 | 转派后只有乙可查原号且没有新待办 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-021-TC-27/` | 隔离指派验证，见记录 |
| FM-021-TC-28 | FM-021-AC-01 | U03 | Regression · R | 从基线入口重新驱动：将已授权指派与组织、Work、条目、待办关联。B 端查办理人和进展，C 端电脑与手机按本人身份查列表和原件入口。 | 更换办理人后原用户列表、直达与写入均失效。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-021-TC-28/` | 隔离指派验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-021-AC-01 | B · TC-01、R · TC-28 | 限定办理人的待办清单。更换办理人后原用户列表、直达与写入均失效。 | `U01/FM-021-TC-01/` | 隔离指派验证，见记录 |
| FM-021-AC-02 | T · TC-02、L · TC-26 | 受让人不合格时原指派保持不变 | `U01/FM-021-TC-02/` | 隔离指派验证，见记录 |
| FM-021-AC-03 | T · TC-03、L · TC-27 | 转派后只有乙可查原号且没有新待办 | `U02/FM-021-TC-03/` | 隔离指派验证，见记录 |
| FM-021-AC-04 | T · TC-04 | 甲的旧页面不能继续提交，授权之外无内容泄漏 | `U03/FM-021-TC-04/` | 隔离指派验证，见记录 |
| FM-021-AC-05 | T · TC-05 | 甲打开待办后转派给乙。甲在旧页面提交应失败，乙看到同一个待办号，甲的列表计数同时更新。 | `U03/FM-021-TC-05/` | 隔离指派验证，见记录 |
| FM-021-AC-06 | L · TC-06 | 更换办理人后原用户列表、直达与写入均失效。 办理资格来自当前指派，站内通知不替代受理时检查。 | `U03/FM-021-TC-06/` | 隔离指派验证，见记录 |
| FM-021-AC-07 | P · TC-07 | 在原业务约束内测量转派到撤销生效的延迟与旧列表残留行数，对比同场景基线。 | `U03/FM-021-TC-07/` | 隔离指派验证，见记录 |
| FM-021-AC-08 | T · TC-08、T · TC-23 | 转派后原办理人列表及计数消失，旧页提交拒绝。受让人可读到原待办号。 | `U01/FM-021-TC-08/` | 隔离指派验证，见记录 |
| FM-021-AC-09 | T · TC-09、L · TC-10 | 新授权事项进入列表，撤权后深链、列表与数量同时消失 | `U03/FM-021-TC-09/` | 隔离指派验证，见记录 |
| FM-021-AC-10 | T · TC-11、L · TC-12 | 本人待办。移除指派后列表和计数同步失效 | `U02/FM-021-TC-11/` | 隔离指派验证，见记录 |
| FM-021-AC-11 | T · TC-13、L · TC-14 | 待办详情。当前有效指派才返回。携带 work 修订对应的 ETag | `U02/FM-021-TC-13/` | 隔离指派验证，见记录 |
| FM-021-AC-12 | T · TC-15、L · TC-16 | 变更指派。目标须为有资格的成员，旧页面写入再次验权 | `U02/FM-021-TC-15/` | 隔离指派验证，见记录 |
| FM-021-AC-13 | T · TC-17、L · TC-18 | 本人获准事项。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | `U02/FM-021-TC-17/` | 隔离指派验证，见记录 |
| FM-021-AC-14 | T · TC-19、L · TC-20 | 授权或撤权。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | `U02/FM-021-TC-19/` | 隔离指派验证，见记录 |
| FM-021-AC-15 | T · TC-21、L · TC-22 | 本人逐票快照。只在授权终端可见，撤权后列表、深链、原件和下一次写入同时拒绝 | `U02/FM-021-TC-21/` | 隔离指派验证，见记录 |
| FM-021-AC-16 | L · TC-24 | S34 · 仅看到本人当前获指派的补料 | `U03/FM-021-TC-24/` | 隔离指派验证，见记录 |
| FM-021-AC-17 | L · TC-25 | S43 · 手机清单与电脑本人待办相符 | `U03/FM-021-TC-25/` | 隔离指派验证，见记录 |

**本版回归。** 待办仅向有权成员显示原申请入口，列表不能签发平台审批决定。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：C 端·我的待办、手机·待办、C 端·我的事项、手机·我的事项。核对 `assignTodo` 及 FM-021.01、FM-021.02、FM-021.03、FM-021.04、FM-021.05、FM-021.06 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-021/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 指派待办结果不一致 | 甲打开待办后转派给乙。甲在旧页面提交应失败，乙看到同一个待办号，甲的列表计数同时更新。 | 撤销错误授予并停止旧订阅，按原指派流水复核，不能批量恢复旧用户权限 | 回放原输入，确认更换办理人后原用户列表、直达与写入均失效。 |
| 上下游不兼容 | assignTodo 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 本人待办与我的事项交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 新授权事项进入列表，撤权后深链、列表与数量同时消失 |

撤销错误授予并停止旧订阅，按原指派流水复核，不能批量恢复旧用户权限。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W3 汇合（FM-022）。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
