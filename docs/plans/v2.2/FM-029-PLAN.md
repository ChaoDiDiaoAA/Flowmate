# PLAN — 在工作区创建和管理会话并保留历史入口

> 任务 ID: FM-029 | 任务规格：[FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [GitHub #64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64)（唯一 Issue） | 实施计划：[PLAN.md](./FM-029-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #165](https://github.com/ChaoDiDiaoAA/Flowmate/pull/165) · a5e0fac · 补充修复 [PR #179](https://github.com/ChaoDiDiaoAA/Flowmate/pull/179) · 57d1997<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L445) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane W · 工作区与记忆负责人 · 随 W5 汇合（FM-037） · 验证排位 27 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 逻辑申请和 OA 会话一一绑定，归档后保留审计关系。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 28、13。同轮隔离验证为 35。

- 目标：FM-029-AC-01 · 可查询的会话目录与生命周期。取消不改变选中值，分支不覆盖原会话，归档不接受新输入。
- 不做：不迁移旧历史到外部记忆、替用户决定目录。
- 当前实现证据：[`packages/core/src/sessions/service.ts`](../../../packages/core/src/sessions/service.ts#L44) 的 `SessionService`（L44）。同时检查[关联引用 apps/composition.ts:303](../../../apps/composition.ts#L303)。 四端以工作区统一管理对话，旧“会话”“关联会话”样例仍需可回查，正式新建不能提前替换当前会话。
- 已确定方案：复用标题打开、详情、按票号或标题搜索、重命名、分支、归档恢复与删除。创建时核对目标目录与材料，Web 收到 201 或桌面获受理凭据后才切换。保留旧入口跳转语义。桌面和 B 端从工作区进入活动记录，C 端将关联会话并入工作区，手机从全部功能或我的进入。
- 受理与结果：`openSession(folderId:Id, title:Title, referenceIds?:Id[]) → Session`。拟议端口，非已实现声明。以已核准目录绑定 SessionService。创建成功返回会话和空消息后才切换。详情读取与分支创建分开，归档可恢复，删除使对应来源记忆失效。
- 边界：取消或目标失效保留原会话和草稿。仅浏览详情不改变绑定。跨目录分支和删除越界拒绝。归档解除绑定，删除通知记忆来源失效。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“两个目录、S1 草稿、已归档会话、分支点和过期引用”复核 openSession 能否满足原规格。目录主键必须与会话匹配，切换必须等创建确认，分支保留来源和授权范围。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-029 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-029-AC-01 | [原文 L30](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L30) | 可查询的会话目录与生命周期。取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 | U01、U02、U03、U04 | TC-01、TC-37 |
| FM-029-AC-02 | [原文 L30](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L30) | 失败不切换，分支无权扩大，归档不可发送 | U01 | TC-02、TC-34 |
| FM-029-AC-03 | [原文 L32](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L32) | 取消创建后原输入未丢，查看详情不切上下文 | U02 | TC-03、TC-35 |
| FM-029-AC-04 | [原文 L32](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L32) | 201 之前保持旧选择，旧搜索结果被忽略 | U03 | TC-04、TC-36 |
| FM-029-AC-05 | [原文 L113](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L113) | 无新增会话，不改投默认目录 | U04 | TC-05 |
| FM-029-AC-06 | [原文 L116](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L116) | 确认新会话前删除目标目录。请求必须失败，当前绑定、旧草稿和原会话计数保持不变。 | U04 | TC-06 |
| FM-029-AC-07 | [原文 L115](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L115) | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 目录主键必须与会话匹配，切换必须等创建确认，分支保留来源和授权范围。 | U04 | TC-07 |
| FM-029-AC-08 | [原文 L100](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L100) | 在原业务约束内测量97 会话搜索到列表更新延迟与旧关键词回包数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-029-AC-09 | [原文 L33](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L33) | 提交前撤销资料权或删除目标目录，旧草稿和绑定不变。不同主体不能从搜索推断对方会话。 | U01、U04 | TC-09、TC-24、TC-25、TC-26、TC-27、TC-28 |
| FM-029-AC-10 | [原文 L103](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L103) | 归档解除绑定，取消创建保留原草稿 | U02、U04 | TC-10、TC-11 |
| FM-029-AC-11 | [原文 L52](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L52) | 搜索会话。q 搜标题或票号。默认仅活动会话 | U01、U04 | TC-12、TC-13 |
| FM-029-AC-12 | [原文 L53](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L53) | 新建会话。重验引用后创建，成功才切换，取消或失败保留原绑定 | U01、U04 | TC-14、TC-15 |
| FM-029-AC-13 | [原文 L54](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L54) | 会话详情。浏览详情不改变当前绑定 | U01、U04 | TC-16、TC-17 |
| FM-029-AC-14 | [原文 L55](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L55) | 改名或归档恢复。至少一项。归档解除绑定，恢复不自动发送 | U01、U04 | TC-18、TC-19 |
| FM-029-AC-15 | [原文 L56](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L56) | 从消息分支。消息须属原会话，保留来源，不扩大访问范围 | U01、U04 | TC-20、TC-21 |
| FM-029-AC-16 | [原文 L57](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L57) | 删除会话。解除绑定，同事务失效来源偏好，保留业务票据 | U01、U04 | TC-22、TC-23 |
| FM-029-AC-17 | [原文 L18](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L18) | S4 · 确认创建后才切换，取消不改变选中项 | U04 | TC-29 |
| FM-029-AC-18 | [原文 L18](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L18) | S9 · 从工作区回到原会话，标题与材料可查 | U04 | TC-30 |
| FM-029-AC-19 | [原文 L18](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L18) | S23 · 同一组织内不同主体会话分开 | U04 | TC-31 |
| FM-029-AC-20 | [原文 L18](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L18) | S37 · 查看关联不增加第二个一级入口 | U04 | TC-32 |
| FM-029-AC-21 | [原文 L18](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L18) | S49 · 接续原会话，不另起运行 | U04 | TC-33 |

**前端交接 · 桌面、B 端、C 端、手机 · 会话搜索与归档**

- 组件化。拟用 `SessionDirectory(items:Session[], archived:boolean, openSession)`。列表持有关键词与分页，标题点击才改绑定，取消失效搜索。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/session-directory.tsx、apps/desktop/renderer/src/session-details.tsx。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-029.01、FM-029.02、FM-029.03、FM-029.04、FM-029.05、FM-029.06。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。97 会话快速改关键词，统计请求数和过期命中。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/workspace/session-navigation.integration.test.ts` 中断言归档解除绑定，取消创建保留原草稿。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md#L50)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-029.01 搜索会话 | `GET /api/v1/me/folders/{folderId}/sessions` | 本人 · — | `Page q?:Text archived?:Bool` | `200 items:Session[] next:Cursor~` |
| FM-029.02 新建会话 | `POST /api/v1/me/folders/{folderId}/sessions` | 本人 · K | `title:Title referenceIds?:Id[]` | `201 sessionId:Id rev:Rev provider:Engine messages:Empty` |
| FM-029.03 会话详情 | `GET /api/v1/me/folders/{folderId}/sessions/{sessionId}` | 本人 · — | `-` | `200 session:Session provider:Engine referenceIds:Id[]` |
| FM-029.04 改名或归档恢复 | `PATCH /api/v1/me/folders/{folderId}/sessions/{sessionId}` | 本人 · K+V | `title?:Title archived?:Bool` | `200 session:Session` |
| FM-029.05 从消息分支 | `POST /api/v1/me/folders/{folderId}/sessions/{sessionId}/branches` | 本人 · K+V | `messageId:Id title:Title` | `201 sessionId:Id parentSessionId:Id rev:Rev` |
| FM-029.06 删除会话 | `DELETE /api/v1/me/folders/{folderId}/sessions/{sessionId}` | 本人 · K+V | `-` | `204 -` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)、[FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) · [FM-028 计划](./FM-028-PLAN.md) | 带可信归属的目录查询 | 改名保持 ID，跨组织无结果，空名或超长输入不写入。 | `docs/verification/issue-FM-028/contracts/` |
| [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · [FM-013 计划](./FM-013-PLAN.md) | 有版本的授权资料清单 | 同名两版均在，失败项可定位且不会污染可处理集合。 | `docs/verification/issue-FM-013/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 受理会话变更 | [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | W5 | FM-028、FM-013 | F01、F06、F08 | 01、02、08、09、11、12、13、14、15、16 | 1 |
| U02 · 区分打开与浏览 | [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | W5 | U01 | F02、F03、F04、F08 | 01、03、08、10 | 2 |
| U03 · 恢复 Web 返回路径 | [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | W5 | U01 | F05、F07、F08 | 01、04、08 | 3 |
| U04 · 复核目录交接 | [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | W5 | U02、U03 | F08 | 01、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 28、13"]:::gate
  U01["U01 受理会话变更"]:::a
  G --> U01
  U02["U02 区分打开与浏览"]:::a
  U01 --> U02
  U03["U03 恢复 Web 返回路径"]:::b
  U01 --> U03
  U04["U04 复核目录交接"]:::verify
  U02 --> U04
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验受理会话变更，缺 失败不切换，分支无权扩大，归档不可发送 的证据不得进入依赖单元。
- 并行工作流：U02 和 U03 可在 U01 通过后独立比对。两者的公共测试文件由同一负责人串行收口。总控列出的隔离验证候选为 [FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：28 目录 → 29、30 会话、32–34 偏好与清理 → 49。双用户、隔离的 Native 库及 OpenViking 空间。不改团队原件。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：受理会话变更 → 区分打开与浏览 → 恢复 Web 返回路径 → 复核目录交接。中间两项在末项汇合，不要求互相等待。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/sessions/service.ts`](../../../packages/core/src/sessions/service.ts#L44) | `SessionService` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/session-directory.tsx`](../../../apps/desktop/renderer/src/session-directory.tsx#L55) | `SessionDirectory` · U02 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/session-details.tsx`](../../../apps/desktop/renderer/src/session-details.tsx#L32) | `ContextRequestFacts` · U02 |
| F04 | 拟新增目录 | `packages/ui/src/session-directory/` | `SessionDirectory` · U02 |
| F05 | 拟新增目录 | `apps/web/src/sessions/` | `SessionDirectory` · U03 |
| F06 | 拟新增目录 | `apps/web-api/src/folder-sessions/` | `openSession` · U01 |
| F07 | 拟新增目录 | `apps/web/src/session-directory/` | `SessionDirectory` · U03 |
| F08 | 拟新增文件 | `tests/workspace/session-navigation.integration.test.ts` | `FM-029 行为用例` · U01、U02、U03、U04 |

3 项已存在，5 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 受理会话变更

- Depends on: 核对 FM-028、FM-013 和本章准入，留存 B 的原始退出码。
- AC: FM-029-AC-01、FM-029-AC-02、FM-029-AC-08、FM-029-AC-09、FM-029-AC-11、FM-029-AC-12、FM-029-AC-13、FM-029-AC-14、FM-029-AC-15、FM-029-AC-16。
- Files: F01、F06、F08 · `packages/core/src/sessions/service.ts`、`apps/web-api/src/folder-sessions/`、`tests/workspace/session-navigation.integration.test.ts`。核对 `SessionService` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察受理会话变更。四端以工作区统一管理对话，旧“会话”“关联会话”样例仍需可回查，正式新建不能提前替换当前会话。
- [x] Build：带目录归属校验创建、分支、归档及删除，分支保留原消息引用。核对 `openSession` 的现有与拟议字段，先加失败断言。
- [x] Observable result：失败不切换，分支无权扩大，归档不可发送。
- [x] Unit：FM-029-TC-02，按 T 使用 `tests/workspace/session-navigation.integration.test.ts`。失败不切换，分支无权扩大，归档不可发送。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-029-TC-34。从「受理会话变更」触发一次并观察「失败不切换，分支无权扩大，归档不可发送」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测97 会话搜索到列表更新延迟与旧关键词回包数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，取消或目标失效保留原会话和草稿。仅浏览详情不改变绑定。跨目录分支和删除越界拒绝。归档解除绑定，删除通知记忆来源失效。 检查 U01/after。
- [x] Commit/PR：FM-029-U01「受理会话变更」关联 FM-029，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 区分打开与浏览

- Depends on: FM-029-U01 的 失败不切换，分支无权扩大，归档不可发送。
- AC: FM-029-AC-01、FM-029-AC-03、FM-029-AC-08、FM-029-AC-10。
- Files: F02、F03、F04、F08 · `apps/desktop/renderer/src/session-directory.tsx`、`apps/desktop/renderer/src/session-details.tsx`、`packages/ui/src/session-directory/`、`tests/workspace/session-navigation.integration.test.ts`。核对 `SessionDirectory`、`ContextRequestFacts` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察区分打开与浏览。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：标题才触发绑定，详情与搜索不改变活动会话，归档解除绑定。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：取消创建后原输入未丢，查看详情不切上下文。
- [x] Unit：FM-029-TC-03，按 T 使用 `tests/workspace/session-navigation.integration.test.ts`。取消创建后原输入未丢，查看详情不切上下文。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-029-TC-35。从「区分打开与浏览」触发一次并观察「取消创建后原输入未丢，查看详情不切上下文」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测97 会话搜索到列表更新延迟与旧关键词回包数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，目录主键必须与会话匹配，切换必须等创建确认，分支保留来源和授权范围。 检查 U02/after。
- [x] Commit/PR：FM-029-U02「区分打开与浏览」关联 FM-029，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 恢复 Web 返回路径

- Depends on: FM-029-U01 的 失败不切换，分支无权扩大，归档不可发送。
- AC: FM-029-AC-01、FM-029-AC-04、FM-029-AC-08。
- Files: F05、F07、F08 · `apps/web/src/sessions/`、`apps/web/src/session-directory/`、`tests/workspace/session-navigation.integration.test.ts`。按 `SessionDirectory` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察恢复 Web 返回路径。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：收到成功响应才切换会话，手机返回原目录和关键词。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：201 之前保持旧选择，旧搜索结果被忽略。
- [x] Unit：FM-029-TC-04，按 T 使用 `tests/workspace/session-navigation.integration.test.ts`。201 之前保持旧选择，旧搜索结果被忽略。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-029-TC-36。从「恢复 Web 返回路径」触发一次并观察「201 之前保持旧选择，旧搜索结果被忽略」。记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测97 会话搜索到列表更新延迟与旧关键词回包数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，目录主键必须与会话匹配，切换必须等创建确认，分支保留来源和授权范围。 检查 U03/after。
- [x] Commit/PR：FM-029-U03「恢复 Web 返回路径」关联 FM-029，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U04 — 复核目录交接

- Depends on: FM-029-U02 的 取消创建后原输入未丢，查看详情不切上下文，FM-029-U03 的 201 之前保持旧选择，旧搜索结果被忽略。
- AC: FM-029-AC-01、FM-029-AC-05、FM-029-AC-06、FM-029-AC-07、FM-029-AC-08、FM-029-AC-09、FM-029-AC-10、FM-029-AC-11、FM-029-AC-12、FM-029-AC-13、FM-029-AC-14、FM-029-AC-15、FM-029-AC-16、FM-029-AC-17、FM-029-AC-18、FM-029-AC-19、FM-029-AC-20、FM-029-AC-21。
- Files: F08 · `tests/workspace/session-navigation.integration.test.ts`。以 `openSession` 的输入输出为约束。
- [x] Baseline：按 B 留下 U04/before，观察复核目录交接。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：在另端删除目标目录，再提交旧窗口新会话申请。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：无新增会话，不改投默认目录。
- [x] Unit：FM-029-TC-05，按 T 使用 `tests/workspace/session-navigation.integration.test.ts`。无新增会话，不改投默认目录。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-029-TC-07。从 S1 草稿切换到其他目录的创建弹窗，取消一次、撤权失败一次、成功一次。核对仅成功时增加空会话。再搜索、分支、归档及恢复，历史样例可看且一级菜单无重复入口。 记录 U04/live 下的操作和前后值。
- [x] Perf：按 P 对照 U04 前后，测97 会话搜索到列表更新延迟与旧关键词回包数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，确认新会话前删除目标目录。请求必须失败，当前绑定、旧草稿和原会话计数保持不变。 检查 U04/after。
- [x] Commit/PR：FM-029-U04「复核目录交接」关联 FM-029，常规，建议第 4 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/sessions/management.integration.test.ts`。核对 [`tests/core/sessions/management.integration.test.ts`](../../../tests/core/sessions/management.integration.test.ts#L70) 的 `captures the original ${operation} request before its public Session query waits for the owner`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/workspace/session-navigation.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 从 S1 草稿切换到其他目录的创建弹窗，取消一次、撤权失败一次、成功一次。核对仅成功时增加空会话。再搜索、分支、归档及恢复，历史样例可看且一级菜单无重复入口。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察97 会话搜索到列表更新延迟与旧关键词回包数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/sessions/management.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两个目录、S1 草稿、已归档会话、分支点和过期引用。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-029/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-029/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-029-TC-01 | FM-029-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「captures the original ${operation} request before its public Session query waits for the owner」与当前入口，记录输入与原始结果 | 现象可归到 SessionService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-029-TC-01/` | 隔离验证，见记录 |
| FM-029-TC-02 | FM-029-AC-02 | U01 | Unit · T | 带目录归属校验创建、分支、归档及删除，分支保留原消息引用 | 失败不切换，分支无权扩大，归档不可发送 | 核对受理会话变更前后的输入、输出和对象数量 | `U01/FM-029-TC-02/` | 隔离验证，见记录 |
| FM-029-TC-03 | FM-029-AC-03 | U02 | Integration · T | 标题才触发绑定，详情与搜索不改变活动会话，归档解除绑定 | 取消创建后原输入未丢，查看详情不切上下文 | 核对区分打开与浏览前后的输入、输出和对象数量 | `U02/FM-029-TC-03/` | 隔离验证，见记录 |
| FM-029-TC-04 | FM-029-AC-04 | U03 | Integration · T | 收到成功响应才切换会话，手机返回原目录和关键词 | 201 之前保持旧选择，旧搜索结果被忽略 | 核对恢复 Web 返回路径前后的输入、输出和对象数量 | `U03/FM-029-TC-04/` | 隔离验证，见记录 |
| FM-029-TC-05 | FM-029-AC-05 | U04 | Integration · T | 在另端删除目标目录，再提交旧窗口新会话申请 | 无新增会话，不改投默认目录 | 核对复核目录交接前后的输入、输出和对象数量 | `U04/FM-029-TC-05/` | 隔离验证，见记录 |
| FM-029-TC-06 | FM-029-AC-06 | U04 | Regression · T | 确认新会话前删除目标目录。请求必须失败，当前绑定、旧草稿和原会话计数保持不变。 | 取消或目标失效保留原会话和草稿。仅浏览详情不改变绑定。跨目录分支和删除越界拒绝。归档解除绑定，删除通知记忆来源失效。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-029-TC-06/` | 隔离验证，见记录 |
| FM-029-TC-07 | FM-029-AC-07 | U04 | Live · L | 从 S1 草稿切换到其他目录的创建弹窗，取消一次、撤权失败一次、成功一次。核对仅成功时增加空会话。再搜索、分支、归档及恢复，历史样例可看且一级菜单无重复入口。 | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 | 确认新会话前删除目标目录。请求必须失败，当前绑定、旧草稿和原会话计数保持不变。 | `U04/FM-029-TC-07/` | 隔离验证，见记录 |
| FM-029-TC-08 | FM-029-AC-08 | U04 | Performance · P | 97 会话搜索到列表更新延迟与旧关键词回包数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-029-TC-08/` | 隔离验证，见记录 |
| FM-029-TC-09 | FM-029-AC-09 | U01 | Contract · T | 核对 openSession(folderId:Id, title:Title, referenceIds?:Id[]) → Session 的输入类型与响应分支。提交前撤销资料权或删除目标目录，旧草稿和绑定不变。不同主体不能从搜索推断对方会话。 | 目录主键必须与会话匹配，切换必须等创建确认，分支保留来源和授权范围。 | 错误不能绕过 工作区与记忆负责人 的写入边界 | `U01/FM-029-TC-09/` | 隔离验证，见记录 |
| FM-029-TC-10 | FM-029-AC-10 | U02 | UI · T | 会话搜索与归档：openSession，另触发取消或失权 | 归档解除绑定，取消创建保留原草稿 | 列表持有关键词与分页，标题点击才改绑定，取消失效搜索 | `U02/FM-029-TC-10/` | 隔离验证，见记录 |
| FM-029-TC-11 | FM-029-AC-10 | U04 | Live · L | 用真实终端复核 SessionDirectory，记录对照变体、焦点、回退和重连 | FM-029.01、FM-029.02、FM-029.03、FM-029.04、FM-029.05、FM-029.06。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U04/FM-029-TC-11/` | 隔离验证，见记录 |
| FM-029-TC-12 | FM-029-AC-11 | U01 | Contract · T | FM-029.01 GET /api/v1/me/folders/{folderId}/sessions。按原规格样例发送，角色为本人，按登录或只读条件 | 200 items:Session[] next:Cursor~。q 搜标题或票号。默认仅活动会话 | 读取不新增业务记录 | `U01/FM-029-TC-12/` | 隔离验证，见记录 |
| FM-029-TC-13 | FM-029-AC-11 | U04 | Integration · L | FM-029.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-029-TC-13/` | 隔离验证，见记录 |
| FM-029-TC-14 | FM-029-AC-12 | U01 | Contract · T | FM-029.02 POST /api/v1/me/folders/{folderId}/sessions。按原规格样例发送，角色为本人，原请求键 K | 201 sessionId:Id rev:Rev provider:Engine messages:Empty。重验引用后创建，成功才切换，取消或失败保留原绑定 | 只允许受理该次意图 | `U01/FM-029-TC-14/` | 隔离验证，见记录 |
| FM-029-TC-15 | FM-029-AC-12 | U04 | Integration · L | FM-029.02 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-029-TC-15/` | 隔离验证，见记录 |
| FM-029-TC-16 | FM-029-AC-13 | U01 | Contract · T | FM-029.03 GET /api/v1/me/folders/{folderId}/sessions/{sessionId}。按原规格样例发送，角色为本人，按登录或只读条件 | 200 session:Session provider:Engine referenceIds:Id[]。浏览详情不改变当前绑定 | 读取不新增业务记录 | `U01/FM-029-TC-16/` | 隔离验证，见记录 |
| FM-029-TC-17 | FM-029-AC-13 | U04 | Integration · L | FM-029.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-029-TC-17/` | 隔离验证，见记录 |
| FM-029-TC-18 | FM-029-AC-14 | U01 | Contract · T | FM-029.04 PATCH /api/v1/me/folders/{folderId}/sessions/{sessionId}。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 200 session:Session。至少一项。归档解除绑定，恢复不自动发送 | 只允许受理该次意图 | `U01/FM-029-TC-18/` | 隔离验证，见记录 |
| FM-029-TC-19 | FM-029-AC-14 | U04 | Integration · L | FM-029.04 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-029-TC-19/` | 隔离验证，见记录 |
| FM-029-TC-20 | FM-029-AC-15 | U01 | Contract · T | FM-029.05 POST /api/v1/me/folders/{folderId}/sessions/{sessionId}/branches。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 201 sessionId:Id parentSessionId:Id rev:Rev。消息须属原会话，保留来源，不扩大访问范围 | 只允许受理该次意图 | `U01/FM-029-TC-20/` | 隔离验证，见记录 |
| FM-029-TC-21 | FM-029-AC-15 | U04 | Integration · L | FM-029.05 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-029-TC-21/` | 隔离验证，见记录 |
| FM-029-TC-22 | FM-029-AC-16 | U01 | Contract · T | FM-029.06 DELETE /api/v1/me/folders/{folderId}/sessions/{sessionId}。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 204 -。解除绑定，同事务失效来源偏好，保留业务票据 | 只允许受理该次意图 | `U01/FM-029-TC-22/` | 隔离验证，见记录 |
| FM-029-TC-23 | FM-029-AC-16 | U04 | Integration · L | FM-029.06 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-029-TC-23/` | 隔离验证，见记录 |
| FM-029-TC-24 | FM-029-AC-09 | U04 | Contract · T | 由 window.flowmate.createSession 走 flowmate:create-session，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 会话目录 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-029-TC-24/` | 隔离验证，见记录 |
| FM-029-TC-25 | FM-029-AC-09 | U04 | Contract · T | 由 window.flowmate.renameSession 走 flowmate:rename-session，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 会话目录 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-029-TC-25/` | 隔离验证，见记录 |
| FM-029-TC-26 | FM-029-AC-09 | U04 | Contract · T | 由 window.flowmate.branchSession 走 flowmate:branch-session，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 会话目录 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-029-TC-26/` | 隔离验证，见记录 |
| FM-029-TC-27 | FM-029-AC-09 | U04 | Contract · T | 由 window.flowmate.setSessionStatus 走 flowmate:set-session-status，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 会话目录 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-029-TC-27/` | 隔离验证，见记录 |
| FM-029-TC-28 | FM-029-AC-09 | U04 | Contract · T | 由 window.flowmate.deleteSession 走 flowmate:delete-session，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 会话目录 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-029-TC-28/` | 隔离验证，见记录 |
| FM-029-TC-29 | FM-029-AC-17 | U04 | E2E · L | S4 新建对话 · 12 月复核晨报。请给我一份 12 月发票复核晨报。把两张票的未税金额、税额和含税金额列在一起，说明今天应该先跟进哪一张，哪些资料还缺。 | 确认创建后才切换，取消不改变选中项 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-029-TC-29/` | 隔离验证，见记录 |
| FM-029-TC-30 | FM-029-AC-18 | U04 | E2E · L | S9 会话 · 会话交接备忘。明天要把本月复核交给同事。请列出原会话里应保留的依据、可以整理的内容，以及如何安全地试验另一种处理方式。 | 从工作区回到原会话，标题与材料可查 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-029-TC-30/` | 隔离验证，见记录 |
| FM-029-TC-31 | FM-029-AC-19 | U04 | E2E · L | S23 会话 · 企业私有会话。列出当前文件夹的复核会话。其他同事能否读取我的提问、附件和草稿？ | 同一组织内不同主体会话分开 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-029-TC-31/` | 隔离验证，见记录 |
| FM-029-TC-32 | FM-029-AC-20 | U04 | E2E · L | S37 关联会话 · 原件与会话核对。我想继续上次的复核。帮我找出当前会话绑定的是哪一份资料、原件版本和销售方，防止我在另一张票里补错信息。 | 查看关联不增加第二个一级入口 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-029-TC-32/` | 隔离验证，见记录 |
| FM-029-TC-33 | FM-029-AC-21 | U04 | E2E · L | S49 关联会话 · 会话接续指南。我离开页面后怎样继续这次处理？请列出找回原会话和对应附件的最短步骤，避免新建重复会话。 | 接续原会话，不另起运行 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-029-TC-33/` | 隔离验证，见记录 |
| FM-029-TC-34 | FM-029-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「受理会话变更」的输入，保留原调用与目标身份 | 失败不切换，分支无权扩大，归档不可发送 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-029-TC-34/` | 隔离验证，见记录 |
| FM-029-TC-35 | FM-029-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「区分打开与浏览」的输入，保留原调用与目标身份 | 取消创建后原输入未丢，查看详情不切上下文 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-029-TC-35/` | 隔离验证，见记录 |
| FM-029-TC-36 | FM-029-AC-04 | U03 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「恢复 Web 返回路径」的输入，保留原调用与目标身份 | 201 之前保持旧选择，旧搜索结果被忽略 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-029-TC-36/` | 隔离验证，见记录 |
| FM-029-TC-37 | FM-029-AC-01 | U04 | Regression · R | 从基线入口重新驱动：复用标题打开、详情、按票号或标题搜索、重命名、分支、归档恢复与删除。创建时核对目标目录与材料，Web 收到 201 或桌面获受理凭据后才切换。保留旧入口跳转语义。桌面和 B 端从工作区进入活动记录，C 端将关联会话并入工作区，手机从全部功能或我的进入。 | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-029-TC-37/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-029-AC-01 | B · TC-01、R · TC-37 | 可查询的会话目录与生命周期。取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 | `U01/FM-029-TC-01/` | 隔离验证，见记录 |
| FM-029-AC-02 | T · TC-02、L · TC-34 | 失败不切换，分支无权扩大，归档不可发送 | `U01/FM-029-TC-02/` | 隔离验证，见记录 |
| FM-029-AC-03 | T · TC-03、L · TC-35 | 取消创建后原输入未丢，查看详情不切上下文 | `U02/FM-029-TC-03/` | 隔离验证，见记录 |
| FM-029-AC-04 | T · TC-04、L · TC-36 | 201 之前保持旧选择，旧搜索结果被忽略 | `U03/FM-029-TC-04/` | 隔离验证，见记录 |
| FM-029-AC-05 | T · TC-05 | 无新增会话，不改投默认目录 | `U04/FM-029-TC-05/` | 隔离验证，见记录 |
| FM-029-AC-06 | T · TC-06 | 确认新会话前删除目标目录。请求必须失败，当前绑定、旧草稿和原会话计数保持不变。 | `U04/FM-029-TC-06/` | 隔离验证，见记录 |
| FM-029-AC-07 | L · TC-07 | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 目录主键必须与会话匹配，切换必须等创建确认，分支保留来源和授权范围。 | `U04/FM-029-TC-07/` | 隔离验证，见记录 |
| FM-029-AC-08 | P · TC-08 | 在原业务约束内测量97 会话搜索到列表更新延迟与旧关键词回包数，对比同场景基线。 | `U04/FM-029-TC-08/` | 隔离验证，见记录 |
| FM-029-AC-09 | T · TC-09、T · TC-24、T · TC-25、T · TC-26、T · TC-27、T · TC-28 | 提交前撤销资料权或删除目标目录，旧草稿和绑定不变。不同主体不能从搜索推断对方会话。 | `U01/FM-029-TC-09/` | 隔离验证，见记录 |
| FM-029-AC-10 | T · TC-10、L · TC-11 | 归档解除绑定，取消创建保留原草稿 | `U02/FM-029-TC-10/` | 隔离验证，见记录 |
| FM-029-AC-11 | T · TC-12、L · TC-13 | 搜索会话。q 搜标题或票号。默认仅活动会话 | `U01/FM-029-TC-12/` | 隔离验证，见记录 |
| FM-029-AC-12 | T · TC-14、L · TC-15 | 新建会话。重验引用后创建，成功才切换，取消或失败保留原绑定 | `U01/FM-029-TC-14/` | 隔离验证，见记录 |
| FM-029-AC-13 | T · TC-16、L · TC-17 | 会话详情。浏览详情不改变当前绑定 | `U01/FM-029-TC-16/` | 隔离验证，见记录 |
| FM-029-AC-14 | T · TC-18、L · TC-19 | 改名或归档恢复。至少一项。归档解除绑定，恢复不自动发送 | `U01/FM-029-TC-18/` | 隔离验证，见记录 |
| FM-029-AC-15 | T · TC-20、L · TC-21 | 从消息分支。消息须属原会话，保留来源，不扩大访问范围 | `U01/FM-029-TC-20/` | 隔离验证，见记录 |
| FM-029-AC-16 | T · TC-22、L · TC-23 | 删除会话。解除绑定，同事务失效来源偏好，保留业务票据 | `U01/FM-029-TC-22/` | 隔离验证，见记录 |
| FM-029-AC-17 | L · TC-29 | S4 · 确认创建后才切换，取消不改变选中项 | `U04/FM-029-TC-29/` | 隔离验证，见记录 |
| FM-029-AC-18 | L · TC-30 | S9 · 从工作区回到原会话，标题与材料可查 | `U04/FM-029-TC-30/` | 隔离验证，见记录 |
| FM-029-AC-19 | L · TC-31 | S23 · 同一组织内不同主体会话分开 | `U04/FM-029-TC-31/` | 隔离验证，见记录 |
| FM-029-AC-20 | L · TC-32 | S37 · 查看关联不增加第二个一级入口 | `U04/FM-029-TC-32/` | 隔离验证，见记录 |
| FM-029-AC-21 | L · TC-33 | S49 · 接续原会话，不另起运行 | `U04/FM-029-TC-33/` | 隔离验证，见记录 |

**本版回归。** 逻辑申请和 OA 会话一一绑定，归档后保留审计关系。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·新建对话。核对 `openSession` 及 FM-029.01、FM-029.02、FM-029.03、FM-029.04、FM-029.05、FM-029.06 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-029/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-030](../../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 会话目录结果不一致 | 确认新会话前删除目标目录。请求必须失败，当前绑定、旧草稿和原会话计数保持不变。 | 退出新导航，保留新旧会话 ID、来源及归档记录。恢复原选中项前再验权 | 回放原输入，确认取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 |
| 上下游不兼容 | openSession 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 会话搜索与归档交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 归档解除绑定，取消创建保留原草稿 |

退出新导航，保留新旧会话 ID、来源及归档记录。恢复原选中项前再验权。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W5 汇合（FM-037）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
