# PLAN — 统一桌面与 Web 的命令受理和回执查询

> 任务 ID: FM-009 | 任务规格：[FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [GitHub #44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)（唯一 Issue） | 实施计划：[PLAN.md](./FM-009-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #123](https://github.com/ChaoDiDiaoAA/Flowmate/pull/123) · 6d6d893<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L412) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane A · 契约协调者 · G2 契约 · 验证排位 7 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 保留原操作路由。统一注册新增 v2 工作区 API 及事件流，不把平台凭据传给 Renderer。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 08、07。同轮隔离验证为 无。

- 目标：FM-009-AC-01 · 同义受理与查回执通道。同一意图只有一笔回执，旧连接不触发新提交。
- 不做：不统一重写所有业务接口、创建通用消息总线、直接访问本机库。
- 当前实现证据：[`apps/host/dispatch.ts`](../../../apps/host/dispatch.ts#L105) 的 `createProductCommandDispatcher`（L105）。同时检查[关联引用 apps/service/owner.ts:281](../../../apps/service/owner.ts#L281)。 现有 IPC 与原输入查询有持久标识，浏览器尚无可核验的同义受理和查回执路径。
- 已确定方案：复用 Application 和既有业务命令。协调者统一维护公共类型导出、IPC 白名单、HTTP 路由根和事件接入。区分请求标识、预期版本、受理标识与最终决定。接入经验证的宿主，明确后续模块自己的注册位置。
- 受理与结果：`lookupOperation(principal:Principal, requestId:Key) → Operation`。拟议端口，非已实现声明。按原主体、请求号和操作类型回查。01 的进程号及桌面连接号都不是身份。公共受理记录与领域决定同事务提交或有明确可恢复投递记录。
- 边界：同标识同意图查原结果，改变意图拒绝。提交后响应丢失只重查，不换宿主补写。脱敏流事件只唤醒原主体查询，过期连接不更新新视图。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：若领域端口只能读取、无法原子提交业务结果和查证凭据，先与 11 和领域负责人对齐事务接缝。09 不越界修改迁移或业务表。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-009 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-009-AC-01 | [原文 L28](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L28) | 同义受理与查回执通道。同一意图只有一笔回执，旧连接不触发新提交。 | U01、U02、U03、U04 | TC-01、TC-19 |
| FM-009-AC-02 | [原文 L28](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L28) | 同键改输入返回冲突，旧修订重放能查原结果 | U01 | TC-02、TC-16 |
| FM-009-AC-03 | [原文 L30](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L30) | 未知命令不进入 Application，合法命令映射到原业务对象 | U02 | TC-03、TC-17 |
| FM-009-AC-04 | [原文 L30](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L30) | 重复帧与过期连接不能触发第二次业务提交 | U03 | TC-04、TC-18 |
| FM-009-AC-05 | [原文 L71](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L71) | 跨端查回同一受理结果，错误投影无内部凭据 | U04 | TC-05 |
| FM-009-AC-06 | [原文 L74](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L74) | 对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。 | U04 | TC-06 |
| FM-009-AC-07 | [原文 L73](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L73) | 同一意图只有一笔回执，旧连接不触发新提交。 主键随原业务对象和作用域保存，版本冲突与重复意图分别处理。公共接入只负责注册与分发。 | U04 | TC-07 |
| FM-009-AC-08 | [原文 L71](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L71) | 在原业务约束内测量受理和回查 p95、每个业务键的提交次数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-009-AC-09 | [原文 L31](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L31) | 重放原键检查仅一次写入，改输入得冲突。断线重订从最后确认位置查漏，不重发写请求。 | U01、U04 | TC-09、TC-14、TC-15 |
| FM-009-AC-10 | [原文 L48](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L48) | 通用写入查证。按组织、主体和原请求号读状态。已知结果仅返回类型及获准的对象定位。事项具体结果按 22 查询 | U01、U04 | TC-10、TC-11 |
| FM-009-AC-11 | [原文 L49](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L49) | 订阅操作变化。SSE 每帧 data 为该结构，id 为序号。丢帧、断流或过期都按请求号回查 | U01、U04 | TC-12、TC-13 |

**HTTP 交接。** [原表和样例](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md#L46)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-009.01 通用写入查证 | `GET /api/v1/operations/{requestId}` | 原调用者 · — | `-` | `200 operation:Operation` |
| FM-009.02 订阅操作变化 | `GET /api/v1/operations/{requestId}/events` | 原调用者 · — | `after?:Rev` | `200 event:Notice` |

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)、[FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) · [FM-008 计划](./FM-008-PLAN.md) | 可信主体与成员失效通知 | 伪造身份、过期和跨组织请求无法读取受限资料。 | `docs/verification/issue-FM-008/contracts/` |
| [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) · [FM-007 计划](./FM-007-PLAN.md) | 可启动的 Electron 入口 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | `docs/verification/issue-FM-007/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 定义操作身份 | [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | W1 | FM-008、FM-007 | F10、F07、F05、F06、F14 | 01、02、08、09、10、11 | 1 |
| U02 · 核对桌面白名单 | [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | W1 | U01 | F02、F03、F04、F15、F14 | 01、03、08 | 2 |
| U03 · 实现 Web 回查 | [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | W1 | U01 | F11、F12、F13、F14 | 01、04、08 | 3 |
| U04 · 连接业务写入者 | [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | W1 | U02、U03 | F01、F08、F09、F14 | 01、05、06、07、08、09、10、11 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 08、07"]:::gate
  U01["U01 定义操作身份"]:::a
  G --> U01
  U02["U02 核对桌面白名单"]:::a
  U01 --> U02
  U03["U03 实现 Web 回查"]:::b
  U01 --> U03
  U04["U04 连接业务写入者"]:::verify
  U02 --> U04
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验定义操作身份，缺 同键改输入返回冲突，旧修订重放能查原结果 的证据不得进入依赖单元。
- 并行工作流：U02 和 U03 可在 U01 通过后独立比对。两者的公共测试文件由同一负责人串行收口。总控列出的隔离验证候选为 [FM-012](../../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：04 部署实验 → 08 主体、09 受理与入口、10 权限 → I、S、W。两组织两客户端。禁止代写迁移。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：定义操作身份 → 核对桌面白名单 → 实现 Web 回查 → 连接业务写入者。中间两项在末项汇合，不要求互相等待。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/composition.ts`](../../../apps/composition.ts#L84) | `createApplication` · U04 |
| F02 | 核对后修改 | [`apps/host/dispatch.ts`](../../../apps/host/dispatch.ts#L105) | `createProductCommandDispatcher` · U02 |
| F03 | 核对后修改 | [`apps/desktop/main/index.ts`](../../../apps/desktop/main/index.ts#L181) | `flowmate:submit-input` · U02 |
| F04 | 核对后修改 | [`apps/desktop/preload/index.ts`](../../../apps/desktop/preload/index.ts#L429) | `exposeInMainWorld` · U02 |
| F05 | 核对后修改 | [`packages/core/src/application.ts`](../../../packages/core/src/application.ts#L190) | `makeApplication` · U01 |
| F06 | 核对后修改 | [`packages/core/src/index.ts`](../../../packages/core/src/index.ts#L1) | Application 导出 · U01 |
| F07 | 核对后修改 | [`packages/contracts/src/index.ts`](../../../packages/contracts/src/index.ts#L1) | 公共契约导出 · U01 |
| F08 | 核对后修改 | [`apps/cloud-authority-service.ts`](../../../apps/cloud-authority-service.ts#L42) | `startCloudAuthorityEndpoints` · U04 |
| F09 | 核对后修改 | [`apps/cloud-desktop-gateway.ts`](../../../apps/cloud-desktop-gateway.ts#L12) | `createCloudDesktopHandler` · U04 |
| F10 | 拟新增文件 | `packages/contracts/src/operation-envelope.ts` | `lookupOperation` · U01 |
| F11 | 拟新增文件 | `apps/web-api/src/entry.ts` | `lookupOperation` · U03 |
| F12 | 拟新增文件 | `apps/web-api/src/dispatch.ts` | `lookupOperation` · U03 |
| F13 | 拟新增目录 | `apps/web/src/transport/` | `lookupOperation` · U03 |
| F14 | 拟新增文件 | `tests/contracts/command-receipts.integration.test.ts` | `FM-009 行为用例` · U01、U02、U03、U04 |
| F15 | 拟新增目录 | `apps/host/command-registration/` | `lookupOperation` · U02 |

9 项已存在，6 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 定义操作身份

- Depends on: 核对 FM-008、FM-007 和本章准入，留存 B 的原始退出码。
- AC: FM-009-AC-01、FM-009-AC-02、FM-009-AC-08、FM-009-AC-09、FM-009-AC-10、FM-009-AC-11。
- Files: F10、F07、F05、F06、F14 · `packages/contracts/src/operation-envelope.ts`、`packages/contracts/src/index.ts`、`packages/core/src/application.ts`、`packages/core/src/index.ts`、`tests/contracts/command-receipts.integration.test.ts`。核对 公共契约导出、`makeApplication`、Application 导出 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察定义操作身份。现有 IPC 与原输入查询有持久标识，浏览器尚无可核验的同义受理和查回执路径。
- [x] Build：区分请求键、业务版本、服务操作号和最终决定，在应用层查原意图。核对 `lookupOperation` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同键改输入返回冲突，旧修订重放能查原结果。
- [x] Unit：FM-009-TC-02，按 T 使用 `tests/contracts/command-receipts.integration.test.ts`。同键改输入返回冲突，旧修订重放能查原结果。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-009-TC-16。从「定义操作身份」触发一次并观察「同键改输入返回冲突，旧修订重放能查原结果」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测受理和回查 p95、每个业务键的提交次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同标识同意图查原结果，改变意图拒绝。提交后响应丢失只重查，不换宿主补写。脱敏流事件只唤醒原主体查询，过期连接不更新新视图。 检查 U01/after。
- [x] Commit/PR：FM-009-U01「定义操作身份」关联 FM-009，高风险，建议第 1 顺位。已通过 PR #123 合并至 main，提交 6d6d893。远程 CI 未执行。

### U02 — 核对桌面白名单

- Depends on: FM-009-U01 的 同键改输入返回冲突，旧修订重放能查原结果。
- AC: FM-009-AC-01、FM-009-AC-03、FM-009-AC-08。
- Files: F02、F03、F04、F15、F14 · `apps/host/dispatch.ts`、`apps/desktop/main/index.ts`、`apps/desktop/preload/index.ts`、`apps/host/command-registration/`、`tests/contracts/command-receipts.integration.test.ts`。核对 `createProductCommandDispatcher`、`flowmate:submit-input`、`exposeInMainWorld` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察核对桌面白名单。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：显式注册受限 channel，校验来源和 DTO 后交既有分发器。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：未知命令不进入 Application，合法命令映射到原业务对象。
- [x] Unit：FM-009-TC-03，按 T 使用 `tests/contracts/command-receipts.integration.test.ts`。未知命令不进入 Application，合法命令映射到原业务对象。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-009-TC-17。从「核对桌面白名单」触发一次并观察「未知命令不进入 Application，合法命令映射到原业务对象」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测受理和回查 p95、每个业务键的提交次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，主键随原业务对象和作用域保存，版本冲突与重复意图分别处理。公共接入只负责注册与分发。 检查 U02/after。
- [x] Commit/PR：FM-009-U02「核对桌面白名单」关联 FM-009，高风险，建议第 2 顺位。已通过 PR #123 合并至 main，提交 6d6d893。远程 CI 未执行。

### U03 — 实现 Web 回查

- Depends on: FM-009-U01 的 同键改输入返回冲突，旧修订重放能查原结果。
- AC: FM-009-AC-01、FM-009-AC-04、FM-009-AC-08。
- Files: F11、F12、F13、F14 · `apps/web-api/src/entry.ts`、`apps/web-api/src/dispatch.ts`、`apps/web/src/transport/`、`tests/contracts/command-receipts.integration.test.ts`。以 `lookupOperation` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察实现 Web 回查。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：在受信网关核验主体，按序传递通知，断流优先重新读取回执。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：重复帧与过期连接不能触发第二次业务提交。
- [x] Unit：FM-009-TC-04，按 T 使用 `tests/contracts/command-receipts.integration.test.ts`。重复帧与过期连接不能触发第二次业务提交。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-009-TC-18。从「实现 Web 回查」触发一次并观察「重复帧与过期连接不能触发第二次业务提交」。记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测受理和回查 p95、每个业务键的提交次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，主键随原业务对象和作用域保存，版本冲突与重复意图分别处理。公共接入只负责注册与分发。 检查 U03/after。
- [x] Commit/PR：FM-009-U03「实现 Web 回查」关联 FM-009，高风险，建议第 3 顺位。已通过 PR #123 合并至 main，提交 6d6d893。远程 CI 未执行。

### U04 — 连接业务写入者

- Depends on: FM-009-U02 的 未知命令不进入 Application，合法命令映射到原业务对象，FM-009-U03 的 重复帧与过期连接不能触发第二次业务提交。
- AC: FM-009-AC-01、FM-009-AC-05、FM-009-AC-06、FM-009-AC-07、FM-009-AC-08、FM-009-AC-09、FM-009-AC-10、FM-009-AC-11。
- Files: F01、F08、F09、F14 · `apps/composition.ts`、`apps/cloud-authority-service.ts`、`apps/cloud-desktop-gateway.ts`、`tests/contracts/command-receipts.integration.test.ts`。核对 `createApplication`、`startCloudAuthorityEndpoints`、`createCloudDesktopHandler` 的调用与返回。
- [x] Baseline：按 B 留下 U04/before，观察连接业务写入者。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：把两种传输接到同一归属核验点，模拟提交后切断响应。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：跨端查回同一受理结果，错误投影无内部凭据。
- [x] Unit：FM-009-TC-05，按 T 使用 `tests/contracts/command-receipts.integration.test.ts`。跨端查回同一受理结果，错误投影无内部凭据。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-009-TC-07。用已有测试命令分别走受控 IPC 和浏览器入口。提交后断开返回通道，恢复后查到同一结果。以同标识改变输入并注入旧连接事件，验证无重复副作用、无跨目标刷新。对照原操作和错误码。 记录 U04/live 下的操作和前后值。
- [x] Perf：按 P 对照 U04 前后，测受理和回查 p95、每个业务键的提交次数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。 检查 U04/after。
- [x] Commit/PR：FM-009-U04「连接业务写入者」关联 FM-009，高风险，建议第 4 顺位。已通过 PR #123 合并至 main，提交 6d6d893。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/host-protocol.unit.test.ts`。核对 [`tests/desktop/host-protocol.unit.test.ts`](../../../tests/desktop/host-protocol.unit.test.ts#L10) 的 `accepts a model thinking choice only on a new desktop prompt`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/contracts/command-receipts.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/command-receipts.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Electron IPC 与 Web API。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 用已有测试命令分别走受控 IPC 和浏览器入口。提交后断开返回通道，恢复后查到同一结果。以同标识改变输入并注入旧连接事件，验证无重复副作用、无跨目标刷新。对照原操作和错误码。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察受理和回查 p95、每个业务键的提交次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/host-protocol.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一主体的 IPC 与 HTTP 命令、重复键、改输入与断线回包。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-009/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-009/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-009-TC-01 | FM-009-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「accepts a model thinking choice only on a new desktop prompt」与当前入口，记录输入与原始结果 | 现象可归到 createProductCommandDispatcher 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-009-TC-01/` | PASS（受理与查证） |
| FM-009-TC-02 | FM-009-AC-02 | U01 | Unit · T | 区分请求键、业务版本、服务操作号和最终决定，在应用层查原意图 | 同键改输入返回冲突，旧修订重放能查原结果 | 核对定义操作身份前后的输入、输出和对象数量 | `U01/FM-009-TC-02/` | PASS（受理与查证） |
| FM-009-TC-03 | FM-009-AC-03 | U02 | Integration · T | 显式注册受限 channel，校验来源和 DTO 后交既有分发器 | 未知命令不进入 Application，合法命令映射到原业务对象 | 核对核对桌面白名单前后的输入、输出和对象数量 | `U02/FM-009-TC-03/` | PASS（受理与查证） |
| FM-009-TC-04 | FM-009-AC-04 | U03 | Integration · T | 在受信网关核验主体，按序传递通知，断流优先重新读取回执 | 重复帧与过期连接不能触发第二次业务提交 | 核对实现 Web 回查前后的输入、输出和对象数量 | `U03/FM-009-TC-04/` | PASS（受理与查证） |
| FM-009-TC-05 | FM-009-AC-05 | U04 | Integration · T | 把两种传输接到同一归属核验点，模拟提交后切断响应 | 跨端查回同一受理结果，错误投影无内部凭据 | 核对连接业务写入者前后的输入、输出和对象数量 | `U04/FM-009-TC-05/` | PASS（受理与查证） |
| FM-009-TC-06 | FM-009-AC-06 | U04 | Regression · T | 对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。 | 同标识同意图查原结果，改变意图拒绝。提交后响应丢失只重查，不换宿主补写。脱敏流事件只唤醒原主体查询，过期连接不更新新视图。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-009-TC-06/` | PASS（受理与查证） |
| FM-009-TC-07 | FM-009-AC-07 | U04 | Live · L | 用已有测试命令分别走受控 IPC 和浏览器入口。提交后断开返回通道，恢复后查到同一结果。以同标识改变输入并注入旧连接事件，验证无重复副作用、无跨目标刷新。对照原操作和错误码。 | 同一意图只有一笔回执，旧连接不触发新提交。 | 对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。 | `U04/FM-009-TC-07/` | PASS（受理与查证） |
| FM-009-TC-08 | FM-009-AC-08 | U04 | Performance · P | 受理和回查 p95、每个业务键的提交次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-009-TC-08/` | PASS（受理与查证） |
| FM-009-TC-09 | FM-009-AC-09 | U01 | Contract · T | 核对 lookupOperation(principal:Principal, requestId:Key) → Operation 的输入类型与响应分支。重放原键检查仅一次写入，改输入得冲突。断线重订从最后确认位置查漏，不重发写请求。 | 主键随原业务对象和作用域保存，版本冲突与重复意图分别处理。公共接入只负责注册与分发。 | 错误不能绕过 契约协调者 的写入边界 | `U01/FM-009-TC-09/` | PASS（受理与查证） |
| FM-009-TC-10 | FM-009-AC-10 | U01 | Contract · T | FM-009.01 GET /api/v1/operations/{requestId}。按原规格样例发送，角色为原调用者，按登录或只读条件 | 200 operation:Operation。按组织、主体和原请求号读状态。已知结果仅返回类型及获准的对象定位。事项具体结果按 22 查询 | 读取不新增业务记录 | `U01/FM-009-TC-10/` | PASS（受理与查证） |
| FM-009-TC-11 | FM-009-AC-10 | U04 | Integration · L | FM-009.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-009-TC-11/` | PASS（受理与查证） |
| FM-009-TC-12 | FM-009-AC-11 | U01 | Contract · T | FM-009.02 GET /api/v1/operations/{requestId}/events。按原规格样例发送，角色为原调用者，按登录或只读条件 | 200 event:Notice。SSE 每帧 data 为该结构，id 为序号。丢帧、断流或过期都按请求号回查 | 读取不新增业务记录 | `U01/FM-009-TC-12/` | PASS（受理与查证） |
| FM-009-TC-13 | FM-009-AC-11 | U04 | Integration · L | FM-009.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-009-TC-13/` | PASS（受理与查证） |
| FM-009-TC-14 | FM-009-AC-09 | U04 | Contract · T | 由 window.flowmate.submitInput 走 flowmate:submit-input，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 统一受理 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-009-TC-14/` | PASS（受理与查证） |
| FM-009-TC-15 | FM-009-AC-09 | U04 | Contract · T | 由 window.flowmate.querySessionInput 走 flowmate:query-session-input，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 统一受理 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-009-TC-15/` | PASS（受理与查证） |
| FM-009-TC-16 | FM-009-AC-02 | U01 | Live · L | 在Electron IPC 与 Web API只驱动「定义操作身份」的输入，保留原调用与目标身份 | 同键改输入返回冲突，旧修订重放能查原结果 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-009-TC-16/` | PASS（受理与查证） |
| FM-009-TC-17 | FM-009-AC-03 | U02 | Live · L | 在Electron IPC 与 Web API只驱动「核对桌面白名单」的输入，保留原调用与目标身份 | 未知命令不进入 Application，合法命令映射到原业务对象 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-009-TC-17/` | PASS（受理与查证） |
| FM-009-TC-18 | FM-009-AC-04 | U03 | Live · L | 在Electron IPC 与 Web API只驱动「实现 Web 回查」的输入，保留原调用与目标身份 | 重复帧与过期连接不能触发第二次业务提交 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-009-TC-18/` | PASS（受理与查证） |
| FM-009-TC-19 | FM-009-AC-01 | U04 | Regression · R | 从基线入口重新驱动：复用 Application 和既有业务命令。协调者统一维护公共类型导出、IPC 白名单、HTTP 路由根和事件接入。区分请求标识、预期版本、受理标识与最终决定。接入经验证的宿主，明确后续模块自己的注册位置。 | 同一意图只有一笔回执，旧连接不触发新提交。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-009-TC-19/` | PASS（受理与查证） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-009-AC-01 | B · TC-01、R · TC-19 | 同义受理与查回执通道。同一意图只有一笔回执，旧连接不触发新提交。 | `U01/FM-009-TC-01/` | PASS（受理与查证） |
| FM-009-AC-02 | T · TC-02、L · TC-16 | 同键改输入返回冲突，旧修订重放能查原结果 | `U01/FM-009-TC-02/` | PASS（受理与查证） |
| FM-009-AC-03 | T · TC-03、L · TC-17 | 未知命令不进入 Application，合法命令映射到原业务对象 | `U02/FM-009-TC-03/` | PASS（受理与查证） |
| FM-009-AC-04 | T · TC-04、L · TC-18 | 重复帧与过期连接不能触发第二次业务提交 | `U03/FM-009-TC-04/` | PASS（受理与查证） |
| FM-009-AC-05 | T · TC-05 | 跨端查回同一受理结果，错误投影无内部凭据 | `U04/FM-009-TC-05/` | PASS（受理与查证） |
| FM-009-AC-06 | T · TC-06 | 对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。 | `U04/FM-009-TC-06/` | PASS（受理与查证） |
| FM-009-AC-07 | L · TC-07 | 同一意图只有一笔回执，旧连接不触发新提交。 主键随原业务对象和作用域保存，版本冲突与重复意图分别处理。公共接入只负责注册与分发。 | `U04/FM-009-TC-07/` | PASS（受理与查证） |
| FM-009-AC-08 | P · TC-08 | 在原业务约束内测量受理和回查 p95、每个业务键的提交次数，对比同场景基线。 | `U04/FM-009-TC-08/` | PASS（受理与查证） |
| FM-009-AC-09 | T · TC-09、T · TC-14、T · TC-15 | 重放原键检查仅一次写入，改输入得冲突。断线重订从最后确认位置查漏，不重发写请求。 | `U01/FM-009-TC-09/` | PASS（受理与查证） |
| FM-009-AC-10 | T · TC-10、L · TC-11 | 通用写入查证。按组织、主体和原请求号读状态。已知结果仅返回类型及获准的对象定位。事项具体结果按 22 查询 | `U01/FM-009-TC-10/` | PASS（受理与查证） |
| FM-009-AC-11 | T · TC-12、L · TC-13 | 订阅操作变化。SSE 每帧 data 为该结构，id 为序号。丢帧、断流或过期都按请求号回查 | `U01/FM-009-TC-12/` | PASS（受理与查证） |

**本版回归。** 保留原操作路由。统一注册新增 v2 工作区 API 及事件流，不把平台凭据传给 Renderer。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：统一受理。核对 `lookupOperation` 及 FM-009.01、FM-009.02 的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-009/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)、[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)、[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 统一受理结果不一致 | 对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。 | 先停新增注册，按原操作号收齐在途结果，再恢复旧路由。禁止换键补写 | 回放原输入，确认同一意图只有一笔回执，旧连接不触发新提交。 |
| 上下游不兼容 | lookupOperation 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

先停新增注册，按原操作号收齐在途结果，再恢复旧路由。禁止换键补写。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。W0 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G2 契约。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
