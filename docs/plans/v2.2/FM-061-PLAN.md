# PLAN — 限定自托管事项记忆与来源授权

> 任务 ID: FM-061 | 任务规格：[FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [GitHub #96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)（唯一 Issue） | 实施计划：[PLAN.md](./FM-061-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #178](https://github.com/ChaoDiDiaoAA/Flowmate/pull/178) · 773492b<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L457) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane H · 事项记忆负责人 · G6 四端 · 验证排位 33 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 事项记忆不收录模板身份、审批意见、令牌或敏感附件。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 19、33、52。同轮隔离验证为 无。

- 目标：FM-061-AC-01 · 事项记忆的可核验结果。撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。
- 不做：不迁移用户隐私历史、共享跨位置凭据或复用普通会话记忆授权。
- 当前实现证据：[`apps/cloud-openviking-authority.ts`](../../../apps/cloud-openviking-authority.ts#L52) 的 `createCloudOpenVikingManagementHandler`（L52）。 普通目录偏好不能直接授权事项记忆。来源和可见范围需由原位置核实。
- 已确定方案：只接收真实 Work 来源，核对原票与阶段。显式确认才记住，限同位置授权范围。PG 保存绑定与操作，OpenViking 保存内容和索引。读取、引用和注入都重新验权。
- 受理与结果：`rememberWork(workId:Id, phaseId:Id, itemId:Id, text:Text, confirmed:True, scope:work/location) → {operationId:Key, saved:Bool}`。v2.2.8 沿用设计，尚未实机验收。只接收真实 Work 来源，核对原票与阶段。显式确认才记住，限同位置授权范围。PG 保存绑定与操作，OpenViking 保存内容和索引。读取、引用和注入都重新验权。
- 边界：与普通文件夹偏好分开。断网按原请求或操作号对账，未决不重复写。变更后端默认只作用于新事项。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：Work 记忆与个人目录偏好分开投影。对比原引擎和同名异主的检索结果，原记忆授权不能穿透执行位置。受理号不能作为最终保存证明。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-061 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-061-AC-01 | [原文 L30](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L30) | 事项记忆的可核验结果。撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | U01、U02、U03 | TC-01、TC-35 |
| FM-061-AC-02 | [原文 L30](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L30) | 同位置获权范围可召回，另一位置和普通文件夹不继承 | U01 | TC-02、TC-33 |
| FM-061-AC-03 | [原文 L32](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L32) | 断线回查不重复保存，未决不显示已保存 | U02 | TC-03、TC-34 |
| FM-061-AC-04 | [原文 L114](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L114) | 默认不自动采集票面，撤权后旧页面和实际输入均无旧信息 | U03 | TC-04 |
| FM-061-AC-05 | [原文 L117](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L117) | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | U03 | TC-05 |
| FM-061-AC-06 | [原文 L116](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L116) | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 查原账号、工作区、Work、票与 Phase 授权后保存。202 只返回查询号，saved 取最终凭证。未决时优先按 C66/C67 核对。归属变更不复用旧缓存。 | U03 | TC-06 |
| FM-061-AC-07 | [原文 L86](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L86) | 在原业务约束内测量分位置查询 p95、越权命中与重复记忆写入次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-061-AC-08 | [原文 L33](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L33) | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | U01、U02、U03 | TC-08 |
| FM-061-AC-09 | [原文 L89](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L89) | 未确认不保存，遗忘后旧索引不得再次注入 | U03 | TC-09、TC-10 |
| FM-061-AC-10 | [原文 L45](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L45) | 检索获准事项记忆。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | U02、U03 | TC-11、TC-12 |
| FM-061-AC-11 | [原文 L46](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L46) | 确认事项记忆。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | U02、U03 | TC-13、TC-14 |
| FM-061-AC-12 | [原文 L47](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L47) | 遗忘事项记忆。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | U02、U03 | TC-15、TC-16 |
| FM-061-AC-13 | [原文 L48](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L48) | 读取事项策略。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | U02、U03 | TC-17、TC-18 |
| FM-061-AC-14 | [原文 L49](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L49) | 暂停或恢复召回。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | U02、U03 | TC-19、TC-20 |
| FM-061-AC-15 | [原文 L95](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L95) | cloud_memory_get_settings · 未配置时显示真实状态，不静默回退到本地 | U03 | TC-21 |
| FM-061-AC-16 | [原文 L96](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L96) | cloud_memory_list_entries · 其他账号、用户、工作区不允许枚举 | U03 | TC-22 |
| FM-061-AC-17 | [原文 L97](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L97) | cloud_memory_read_entry · 不能拿列表中的旧 ID 绕过撤权 | U03 | TC-23 |
| FM-061-AC-18 | [原文 L98](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L98) | cloud_memory_list_operations · 操作状态独立于模型回答和搜索结果 | U03 | TC-24 |
| FM-061-AC-19 | [原文 L99](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L99) | cloud_memory_search · 跨 Work 只返回同一位置授权共享的内容 | U03 | TC-25 |
| FM-061-AC-20 | [原文 L100](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L100) | cloud_memory_update_policy · 已有 Work 保留原绑定，撤权即时生效 | U03 | TC-26 |
| FM-061-AC-21 | [原文 L101](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L101) | cloud_memory_remember · 禁止自动采集发票。同一操作重放不写两次 | U03 | TC-27 |
| FM-061-AC-22 | [原文 L102](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L102) | cloud_memory_reconcile_remember · 返回证据或待核验，不能盲目重复写 | U03 | TC-28 |
| FM-061-AC-23 | [原文 L103](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L103) | cloud_memory_reconcile_remember_by_id · 跨账号操作不可查，未知不显示成功 | U03 | TC-29 |
| FM-061-AC-24 | [原文 L104](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L104) | cloud_memory_forget · 核验后续召回和重启后的删除记录，防止忘记的内容被旧索引重新召回 | U03 | TC-30 |
| FM-061-AC-25 | [原文 L105](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L105) | 两个位置复用相同业务输入和相同记忆关键词 · 本地命中 1 · 自托管 0 | U03 | TC-31 |
| FM-061-AC-26 | [原文 L17](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L17) | S96 · 切换文件夹后重新核验授权。可以从记忆详情中主动遗忘。 | U03 | TC-32 |

**前端交接 · 桌面、B 端、C 端、手机 · Work 授权记忆**

- 组件化。拟用 `WorkMemoryConsent(workId:Id, phaseId:Id, confirmed:boolean, rememberWork)`。按位置和工作区分隔搜索，撤权立即使缓存失效。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/web/src/work-memory/、apps/desktop/renderer/src/work-memory/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-061.01、FM-061.02、FM-061.03、FM-061.04、FM-061.05。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。两位置同词检索，统计未授权命中和实际请求数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/core/application/pa-work-memory.integration.test.ts` 中断言未确认不保存，遗忘后旧索引不得再次注入。
- 设计与实机。按[原 Figma 文件](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)和 v2.2.8 总方案沿用的图 01 至 04 核对 Work 授权记忆 的正常、等待、失权与恢复变体。宽屏 1440×930 检查切换及焦点。手机 390×844 复查返回、触控和输入遮挡。缺少设计访问时保留缺口。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-061-限定自托管事项记忆与来源授权.md#L43)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-061.01 检索获准事项记忆 | `GET /api/v1/works/{workId}/memories` | 获权成员 · — | `Page q?:Text` | `200 items:WorkMemory[] next:Cursor~` |
| FM-061.02 确认事项记忆 | `POST /api/v1/works/{workId}/memories` | 本人 · K+V | `phaseId:Id itemId:Id text:Text confirmed:True scope:work/location` | `202 operationId:Key` |
| FM-061.03 遗忘事项记忆 | `DELETE /api/v1/works/{workId}/memories/{memoryId}` | 本人 · K+V | `-` | `202 operationId:Key` |
| FM-061.04 读取事项策略 | `GET /api/v1/works/{workId}/memory-policy` | 本人 · — | `-` | `200 allowRecall:Bool rev:Rev` |
| FM-061.05 暂停或恢复召回 | `PATCH /api/v1/works/{workId}/memory-policy` | 本人 · K+V | `allowRecall:Bool` | `200 rev:Rev` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68)、[FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [FM-019 计划](./FM-019-PLAN.md) | 带创建回执的固定票组 | 重复创建只返回原 Work，历史材料集合不扩大。 | `docs/verification/issue-FM-019/contracts/` |
| [FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) · [FM-033 计划](./FM-033-PLAN.md) | 可证明隔离的外部记忆路径 | 在撤权与断线窗口内无越权注入、无全局回退。 | `docs/verification/issue-FM-033/live/` |
| [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · [FM-052 计划](./FM-052-PLAN.md) | 业务专库的可核验结果 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | `docs/verification/issue-FM-052/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 限定事项来源 | [FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | W5 | FM-019、FM-033、FM-052 | F07、F02、F04 | 01、02、07、08 | 1 |
| U02 · 核验记忆写入 | [FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | W5 | U01 | F01、F05、F04 | 01、03、07、08、10、11、12、13、14 | 2 |
| U03 · 收口终端授权 | [FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | W5 | U02 | F03、F06、F04 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21、22、23、24、25、26 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 19、33、52"]:::gate
  U01["U01 限定事项来源"]:::a
  G --> U01
  U02["U02 核验记忆写入"]:::a
  U01 --> U02
  U03["U03 收口终端授权"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验限定事项来源，缺 同位置获权范围可召回，另一位置和普通文件夹不继承 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：14 原件、30 消息 → 31 回放证据 → 37。61 维护 Work 来源和权限。。只读历史快照，禁止重跑推理。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：限定事项来源 → 核验记忆写入 → 收口终端授权。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/cloud-openviking-transfer.ts`](../../../apps/cloud-openviking-transfer.ts#L29) | `createCloudOpenVikingTransfer` · U02 |
| F02 | 拟新增目录 | `packages/core/src/self-hosted/work-memory/` | `rememberWork` · U01 |
| F03 | 拟新增目录 | `apps/web/src/work-memory/` | `WorkMemoryConsent` · U03 |
| F04 | 拟新增文件 | `tests/core/application/pa-work-memory.integration.test.ts` | `FM-061 行为用例` · U01、U02、U03 |
| F05 | 拟新增目录 | `apps/web-api/src/work-memory/` | `rememberWork` · U02 |
| F06 | 拟新增目录 | `apps/desktop/renderer/src/work-memory/` | `WorkMemoryConsent` · U03 |
| F07 | 拟新增文件 | `packages/contracts/src/work-memory.ts` | `rememberWork` · U01 |

1 项已存在，6 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 限定事项来源

- Depends on: 核对 FM-019、FM-033、FM-052 和本章准入，留存 B 的原始退出码。
- AC: FM-061-AC-01、FM-061-AC-02、FM-061-AC-07、FM-061-AC-08。
- Files: F07、F02、F04 · `packages/contracts/src/work-memory.ts`、`packages/core/src/self-hosted/work-memory/`、`tests/core/application/pa-work-memory.integration.test.ts`。以 `rememberWork` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察限定事项来源。普通目录偏好不能直接授权事项记忆。来源和可见范围需由原位置核实。
- [x] Build：同时校验本人、位置、工作区、Work、票和阶段，只有明确同意才持久化。核对 `rememberWork` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同位置获权范围可召回，另一位置和普通文件夹不继承。
- [x] Unit：FM-061-TC-02，按 T 使用 `tests/core/application/pa-work-memory.integration.test.ts`。同位置获权范围可召回，另一位置和普通文件夹不继承。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-061-TC-33。从「限定事项来源」触发一次并观察「同位置获权范围可召回，另一位置和普通文件夹不继承」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测分位置查询 p95、越权命中与重复记忆写入次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，与普通文件夹偏好分开。断网按原请求或操作号对账，未决不重复写。变更后端默认只作用于新事项。 检查 U01/after。
- [x] Commit/PR：FM-061-U01「限定事项来源」关联 FM-061，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 核验记忆写入

- Depends on: FM-061-U01 的 同位置获权范围可召回，另一位置和普通文件夹不继承。
- AC: FM-061-AC-01、FM-061-AC-03、FM-061-AC-07、FM-061-AC-08、FM-061-AC-10、FM-061-AC-11、FM-061-AC-12、FM-061-AC-13、FM-061-AC-14。
- Files: F01、F05、F04 · `apps/cloud-openviking-transfer.ts`、`apps/web-api/src/work-memory/`、`tests/core/application/pa-work-memory.integration.test.ts`。核对 `createCloudOpenVikingTransfer` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察核验记忆写入。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按原操作查未知结果，区分提交与保存凭证，撤权优先于索引刷新。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：断线回查不重复保存，未决不显示已保存。
- [x] Unit：FM-061-TC-03，按 T 使用 `tests/core/application/pa-work-memory.integration.test.ts`。断线回查不重复保存，未决不显示已保存。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-061-TC-34。从「核验记忆写入」触发一次并观察「断线回查不重复保存，未决不显示已保存」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测分位置查询 p95、越权命中与重复记忆写入次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，查原账号、工作区、Work、票与 Phase 授权后保存。202 只返回查询号，saved 取最终凭证。未决时优先按 C66/C67 核对。归属变更不复用旧缓存。 检查 U02/after。
- [x] Commit/PR：FM-061-U02「核验记忆写入」关联 FM-061，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 收口终端授权

- Depends on: FM-061-U02 的 断线回查不重复保存，未决不显示已保存。
- AC: FM-061-AC-01、FM-061-AC-04、FM-061-AC-05、FM-061-AC-06、FM-061-AC-07、FM-061-AC-08、FM-061-AC-09、FM-061-AC-10、FM-061-AC-11、FM-061-AC-12、FM-061-AC-13、FM-061-AC-14、FM-061-AC-15、FM-061-AC-16、FM-061-AC-17、FM-061-AC-18、FM-061-AC-19、FM-061-AC-20、FM-061-AC-21、FM-061-AC-22、FM-061-AC-23、FM-061-AC-24、FM-061-AC-25、FM-061-AC-26。
- Files: F03、F06、F04 · `apps/web/src/work-memory/`、`apps/desktop/renderer/src/work-memory/`、`tests/core/application/pa-work-memory.integration.test.ts`。按 `WorkMemoryConsent` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察收口终端授权。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：各端显式显示授权范围与来源，切位置取消旧读取，分别处理暂停和遗忘。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：默认不自动采集票面，撤权后旧页面和实际输入均无旧信息。
- [x] Unit：FM-061-TC-04，按 T 使用 `tests/core/application/pa-work-memory.integration.test.ts`。默认不自动采集票面，撤权后旧页面和实际输入均无旧信息。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-061-TC-06。在本地和自托管以同一词查询，原 Work 保存一次，只在同一位置的获准范围可见。暂停和遗忘后即刻复查召回、计数及模型输入。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测分位置查询 p95、越权命中与重复记忆写入次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 检查 U03/after。
- [x] Commit/PR：FM-061-U03「收口终端授权」关联 FM-061，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-openviking-authority.integration.test.ts`。核对 [`tests/core/application/cloud-openviking-authority.integration.test.ts`](../../../tests/core/application/cloud-openviking-authority.integration.test.ts#L33) 的 `dedicated roles authorize only their configured account and never return Authority credentials`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/core/application/pa-work-memory.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/pa-work-memory.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 在本地和自托管以同一词查询，原 Work 保存一次，只在同一位置的获准范围可见。暂停和遗忘后即刻复查召回、计数及模型输入。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察分位置查询 p95、越权命中与重复记忆写入次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-openviking-authority.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两个位置的同号 Work 与相同关键词、原票和阶段、未确认写入与已撤权来源。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-061/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。已验证隔离 Docker 与 PG。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-061/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-061-TC-01 | FM-061-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「dedicated roles authorize only their configured account and never return Authority credentials」与当前入口，记录输入与原始结果 | 现象可归到 createCloudOpenVikingManagementHandler 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-061-TC-01/` | 隔离验证，见记录 |
| FM-061-TC-02 | FM-061-AC-02 | U01 | Unit · T | 同时校验本人、位置、工作区、Work、票和阶段，只有明确同意才持久化 | 同位置获权范围可召回，另一位置和普通文件夹不继承 | 核对限定事项来源前后的输入、输出和对象数量 | `U01/FM-061-TC-02/` | 隔离验证，见记录 |
| FM-061-TC-03 | FM-061-AC-03 | U02 | Integration · T | 按原操作查未知结果，区分提交与保存凭证，撤权优先于索引刷新 | 断线回查不重复保存，未决不显示已保存 | 核对核验记忆写入前后的输入、输出和对象数量 | `U02/FM-061-TC-03/` | 隔离验证，见记录 |
| FM-061-TC-04 | FM-061-AC-04 | U03 | Integration · T | 各端显式显示授权范围与来源，切位置取消旧读取，分别处理暂停和遗忘 | 默认不自动采集票面，撤权后旧页面和实际输入均无旧信息 | 核对收口终端授权前后的输入、输出和对象数量 | `U03/FM-061-TC-04/` | 隔离验证，见记录 |
| FM-061-TC-05 | FM-061-AC-05 | U03 | Regression · T | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | 与普通文件夹偏好分开。断网按原请求或操作号对账，未决不重复写。变更后端默认只作用于新事项。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-061-TC-05/` | 隔离验证，见记录 |
| FM-061-TC-06 | FM-061-AC-06 | U03 | Live · L | 在本地和自托管以同一词查询，原 Work 保存一次，只在同一位置的获准范围可见。暂停和遗忘后即刻复查召回、计数及模型输入。 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | `U03/FM-061-TC-06/` | 隔离验证，见记录 |
| FM-061-TC-07 | FM-061-AC-07 | U03 | Performance · P | 分位置查询 p95、越权命中与重复记忆写入次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-061-TC-07/` | 已测候选，对照待验 |
| FM-061-TC-08 | FM-061-AC-08 | U01 | Contract · T | 核对 rememberWork(workId:Id, phaseId:Id, itemId:Id, text:Text, confirmed:True, scope:work/location) → {operationId:Key, saved:Bool} 的输入类型与响应分支。撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | 查原账号、工作区、Work、票与 Phase 授权后保存。202 只返回查询号，saved 取最终凭证。未决时优先按 C66/C67 核对。归属变更不复用旧缓存。 | 错误不能绕过 事项记忆负责人 的写入边界 | `U01/FM-061-TC-08/` | 隔离验证，见记录 |
| FM-061-TC-09 | FM-061-AC-09 | U03 | UI · T | Work 授权记忆：rememberWork，另触发取消或失权 | 未确认不保存，遗忘后旧索引不得再次注入 | 按位置和工作区分隔搜索，撤权立即使缓存失效 | `U03/FM-061-TC-09/` | 隔离验证，见记录 |
| FM-061-TC-10 | FM-061-AC-09 | U03 | Live · L | 用真实终端复核 WorkMemoryConsent，记录对照变体、焦点、回退和重连 | FM-061.01、FM-061.02、FM-061.03、FM-061.04、FM-061.05。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-061-TC-10/` | 隔离验证，见记录 |
| FM-061-TC-11 | FM-061-AC-10 | U02 | Contract · T | FM-061.01 GET /api/v1/works/{workId}/memories。按原规格样例发送，角色为获权成员，按登录或只读条件 | 200 items:WorkMemory[] next:Cursor~。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | 读取不新增业务记录 | `U02/FM-061-TC-11/` | 隔离验证，见记录 |
| FM-061-TC-12 | FM-061-AC-10 | U03 | Integration · L | FM-061.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-061-TC-12/` | 隔离验证，见记录 |
| FM-061-TC-13 | FM-061-AC-11 | U02 | Contract · T | FM-061.02 POST /api/v1/works/{workId}/memories。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 202 operationId:Key。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | 只允许受理该次意图 | `U02/FM-061-TC-13/` | 隔离验证，见记录 |
| FM-061-TC-14 | FM-061-AC-11 | U03 | Integration · L | FM-061.02 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-061-TC-14/` | 隔离验证，见记录 |
| FM-061-TC-15 | FM-061-AC-12 | U02 | Contract · T | FM-061.03 DELETE /api/v1/works/{workId}/memories/{memoryId}。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 202 operationId:Key。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | 只允许受理该次意图 | `U02/FM-061-TC-15/` | 隔离验证，见记录 |
| FM-061-TC-16 | FM-061-AC-12 | U03 | Integration · L | FM-061.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-061-TC-16/` | 隔离验证，见记录 |
| FM-061-TC-17 | FM-061-AC-13 | U02 | Contract · T | FM-061.04 GET /api/v1/works/{workId}/memory-policy。按原规格样例发送，角色为本人，按登录或只读条件 | 200 allowRecall:Bool rev:Rev。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | 读取不新增业务记录 | `U02/FM-061-TC-17/` | 隔离验证，见记录 |
| FM-061-TC-18 | FM-061-AC-13 | U03 | Integration · L | FM-061.04 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-061-TC-18/` | 隔离验证，见记录 |
| FM-061-TC-19 | FM-061-AC-14 | U02 | Contract · T | FM-061.05 PATCH /api/v1/works/{workId}/memory-policy。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 200 rev:Rev。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | 只允许受理该次意图 | `U02/FM-061-TC-19/` | 隔离验证，见记录 |
| FM-061-TC-20 | FM-061-AC-14 | U03 | Integration · L | FM-061.05 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-061-TC-20/` | 隔离验证，见记录 |
| FM-061-TC-21 | FM-061-AC-15 | U03 | Contract · L | C59 cloud_memory_get_settings。自托管 · 读取当前自托管工作区记忆后端和策略 | 未配置时显示真实状态，不静默回退到本地 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-21/` | 隔离验证，见记录 |
| FM-061-TC-22 | FM-061-AC-16 | U03 | Contract · L | C60 cloud_memory_list_entries。自托管 · 按授权范围读取可见条目 | 其他账号、用户、工作区不允许枚举 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-22/` | 隔离验证，见记录 |
| FM-061-TC-23 | FM-061-AC-17 | U03 | Contract · L | C61 cloud_memory_read_entry。自托管 · 读取获准的指定记忆正文 | 不能拿列表中的旧 ID 绕过撤权 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-23/` | 隔离验证，见记录 |
| FM-061-TC-24 | FM-061-AC-18 | U03 | Contract · L | C62 cloud_memory_list_operations。自托管 · 展示操作凭证与未确认状态 | 操作状态独立于模型回答和搜索结果 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-24/` | 隔离验证，见记录 |
| FM-061-TC-25 | FM-061-AC-19 | U03 | Contract · L | C63 cloud_memory_search。自托管 · 只接收 Work 来源，核对票与阶段 | 跨 Work 只返回同一位置授权共享的内容 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-25/` | 隔离验证，见记录 |
| FM-061-TC-26 | FM-061-AC-20 | U03 | Contract · L | C64 cloud_memory_update_policy。自托管 · 修改策略及新 Work 默认后端 | 已有 Work 保留原绑定，撤权即时生效 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-26/` | 隔离验证，见记录 |
| FM-061-TC-27 | FM-061-AC-21 | U03 | Contract · L | C65 cloud_memory_remember。自托管 · 核对 Work 来源和用户明确确认的文本、范围 | 禁止自动采集发票。同一操作重放不写两次 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-27/` | 隔离验证，见记录 |
| FM-061-TC-28 | FM-061-AC-22 | U03 | Contract · L | C66 cloud_memory_reconcile_remember。自托管 · 按原保存请求核对未知结果 | 返回证据或待核验，不能盲目重复写 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-28/` | 隔离验证，见记录 |
| FM-061-TC-29 | FM-061-AC-23 | U03 | Contract · L | C67 cloud_memory_reconcile_remember_by_id。自托管 · 通过原操作标识恢复核对 | 跨账号操作不可查，未知不显示成功 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-29/` | 隔离验证，见记录 |
| FM-061-TC-30 | FM-061-AC-24 | U03 | Contract · L | C68 cloud_memory_forget。自托管 · 按授权目标执行遗忘并保留最小操作证据 | 核验后续召回和重启后的删除记录，防止忘记的内容被旧索引重新召回 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-061-TC-30/` | 隔离验证，见记录 |
| FM-061-TC-31 | FM-061-AC-25 | U03 | Live · L | M10 两个位置复用相同业务输入和相同记忆关键词。两个位置查同一偏好 | 本地命中 1 · 自托管 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-061-TC-31/` | 隔离验证，见记录 |
| FM-061-TC-32 | FM-061-AC-26 | U03 | E2E · L | S96 Agent · 记忆授权 · 月末复核。当前工作区有哪些可以跨事项使用的长期记忆？ | 切换文件夹后重新核验授权。可以从记忆详情中主动遗忘。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-061-TC-32/` | 隔离验证，见记录 |
| FM-061-TC-33 | FM-061-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「限定事项来源」的输入，保留原调用与目标身份 | 同位置获权范围可召回，另一位置和普通文件夹不继承 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-061-TC-33/` | 隔离验证，见记录 |
| FM-061-TC-34 | FM-061-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「核验记忆写入」的输入，保留原调用与目标身份 | 断线回查不重复保存，未决不显示已保存 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-061-TC-34/` | 隔离验证，见记录 |
| FM-061-TC-35 | FM-061-AC-01 | U03 | Regression · R | 从基线入口重新驱动：只接收真实 Work 来源，核对原票与阶段。显式确认才记住，限同位置授权范围。PG 保存绑定与操作，OpenViking 保存内容和索引。读取、引用和注入都重新验权。 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-061-TC-35/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-061-AC-01 | B · TC-01、R · TC-35 | 事项记忆的可核验结果。撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | `U01/FM-061-TC-01/` | 隔离验证，见记录 |
| FM-061-AC-02 | T · TC-02、L · TC-33 | 同位置获权范围可召回，另一位置和普通文件夹不继承 | `U01/FM-061-TC-02/` | 隔离验证，见记录 |
| FM-061-AC-03 | T · TC-03、L · TC-34 | 断线回查不重复保存，未决不显示已保存 | `U02/FM-061-TC-03/` | 隔离验证，见记录 |
| FM-061-AC-04 | T · TC-04 | 默认不自动采集票面，撤权后旧页面和实际输入均无旧信息 | `U03/FM-061-TC-04/` | 隔离验证，见记录 |
| FM-061-AC-05 | T · TC-05 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | `U03/FM-061-TC-05/` | 隔离验证，见记录 |
| FM-061-AC-06 | L · TC-06 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 查原账号、工作区、Work、票与 Phase 授权后保存。202 只返回查询号，saved 取最终凭证。未决时优先按 C66/C67 核对。归属变更不复用旧缓存。 | `U03/FM-061-TC-06/` | 隔离验证，见记录 |
| FM-061-AC-07 | P · TC-07 | 在原业务约束内测量分位置查询 p95、越权命中与重复记忆写入次数，对比同场景基线。 | `U03/FM-061-TC-07/` | 已测候选，对照待验 |
| FM-061-AC-08 | T · TC-08 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | `U01/FM-061-TC-08/` | 隔离验证，见记录 |
| FM-061-AC-09 | T · TC-09、L · TC-10 | 未确认不保存，遗忘后旧索引不得再次注入 | `U03/FM-061-TC-09/` | 隔离验证，见记录 |
| FM-061-AC-10 | T · TC-11、L · TC-12 | 检索获准事项记忆。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | `U02/FM-061-TC-11/` | 隔离验证，见记录 |
| FM-061-AC-11 | T · TC-13、L · TC-14 | 确认事项记忆。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | `U02/FM-061-TC-13/` | 隔离验证，见记录 |
| FM-061-AC-12 | T · TC-15、L · TC-16 | 遗忘事项记忆。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | `U02/FM-061-TC-15/` | 隔离验证，见记录 |
| FM-061-AC-13 | T · TC-17、L · TC-18 | 读取事项策略。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | `U02/FM-061-TC-17/` | 隔离验证，见记录 |
| FM-061-AC-14 | T · TC-19、L · TC-20 | 暂停或恢复召回。只查同一位置授权来源，未决写入按 FM-009 原键查证，旧 Work 保持引擎 | `U02/FM-061-TC-19/` | 隔离验证，见记录 |
| FM-061-AC-15 | L · TC-21 | cloud_memory_get_settings · 未配置时显示真实状态，不静默回退到本地 | `U03/FM-061-TC-21/` | 隔离验证，见记录 |
| FM-061-AC-16 | L · TC-22 | cloud_memory_list_entries · 其他账号、用户、工作区不允许枚举 | `U03/FM-061-TC-22/` | 隔离验证，见记录 |
| FM-061-AC-17 | L · TC-23 | cloud_memory_read_entry · 不能拿列表中的旧 ID 绕过撤权 | `U03/FM-061-TC-23/` | 隔离验证，见记录 |
| FM-061-AC-18 | L · TC-24 | cloud_memory_list_operations · 操作状态独立于模型回答和搜索结果 | `U03/FM-061-TC-24/` | 隔离验证，见记录 |
| FM-061-AC-19 | L · TC-25 | cloud_memory_search · 跨 Work 只返回同一位置授权共享的内容 | `U03/FM-061-TC-25/` | 隔离验证，见记录 |
| FM-061-AC-20 | L · TC-26 | cloud_memory_update_policy · 已有 Work 保留原绑定，撤权即时生效 | `U03/FM-061-TC-26/` | 隔离验证，见记录 |
| FM-061-AC-21 | L · TC-27 | cloud_memory_remember · 禁止自动采集发票。同一操作重放不写两次 | `U03/FM-061-TC-27/` | 隔离验证，见记录 |
| FM-061-AC-22 | L · TC-28 | cloud_memory_reconcile_remember · 返回证据或待核验，不能盲目重复写 | `U03/FM-061-TC-28/` | 隔离验证，见记录 |
| FM-061-AC-23 | L · TC-29 | cloud_memory_reconcile_remember_by_id · 跨账号操作不可查，未知不显示成功 | `U03/FM-061-TC-29/` | 隔离验证，见记录 |
| FM-061-AC-24 | L · TC-30 | cloud_memory_forget · 核验后续召回和重启后的删除记录，防止忘记的内容被旧索引重新召回 | `U03/FM-061-TC-30/` | 隔离验证，见记录 |
| FM-061-AC-25 | L · TC-31 | 两个位置复用相同业务输入和相同记忆关键词 · 本地命中 1 · 自托管 0 | `U03/FM-061-TC-31/` | 隔离验证，见记录 |
| FM-061-AC-26 | L · TC-32 | S96 · 切换文件夹后重新核验授权。可以从记忆详情中主动遗忘。 | `U03/FM-061-TC-32/` | 隔离验证，见记录 |

**本版回归。** 事项记忆不收录模板身份、审批意见、令牌或敏感附件。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：Work 授权记忆。核对 `rememberWork` 及 FM-061.01、FM-061.02、FM-061.03、FM-061.04、FM-061.05 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-061/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 事项记忆结果不一致 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | 先暂停召回，保留授权和操作证据。原实例确认后再同步，不能从旧索引恢复已遗忘内容 | 回放原输入，确认撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 |
| 上下游不兼容 | rememberWork 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| Work 授权记忆交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 未确认不保存，遗忘后旧索引不得再次注入 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

先暂停召回，保留授权和操作证据。原实例确认后再同步，不能从旧索引恢复已遗忘内容。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G6 四端。
- 停止：M1 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
