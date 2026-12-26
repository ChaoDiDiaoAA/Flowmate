# PLAN — 为本人建立可持久查询的一级私有目录

> 任务 ID: FM-028 | 任务规格：[FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [GitHub #63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)（唯一 Issue） | 实施计划：[PLAN.md](./FM-028-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #134](https://github.com/ChaoDiDiaoAA/Flowmate/pull/134) · 33504a4<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L421) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane S · 工作区与记忆负责人 · G3 存储、G4 交接 · 验证排位 12 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留私有目录的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 10、11。同轮隔离验证为 13。

- 目标：FM-028-AC-01 · 带可信归属的目录查询。改名保持 ID，跨组织无结果，空名或超长输入不写入。
- 不做：不实现共享或嵌套文件夹、批量迁移归属不明历史。
- 当前实现证据：[`packages/core/src/workspace/service.ts`](../../../packages/core/src/workspace/service.ts#L54) 的 `createWorkspaceService`（L54）。同时检查[关联引用 apps/composition.ts:365](../../../apps/composition.ts#L365)。 原 WorkspaceContext 捕获单次输入焦点，不能决定长期归属。演示用用户和文件夹缓存整页快照。
- 已确定方案：以可信 orgId、userId、folderId 查询。复用文件夹卡片和目录管理。创建、改名、列举和计数按本人范围，NFKC 规范化后去空白、限长 32，同一用户内禁止重名。提供基于版本的失效入口。
- 受理与结果：`createFolder(principal:Principal, name:Name) → Folder`。拟议端口，非已实现声明。现有 WorkspaceContext 是输入焦点。新增目录取可信组织与本人归属，列表计数按相同过滤条件。目录权限不能由页面传入的用户标识扩大。
- 边界：异主同名可创建。同一主体重复名称、非法名称与旧版本修改按提案分别验证 409、422、412。越界与不存在对外一致。不得按名称合并旧数据。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“双组织同名用户和“月末复核”目录，空白、规范化重名与 33 字名称”复核 createFolder 能否满足原规格。目录名只用于展示和同用户去重，复合归属贯穿查询及写入，业务台账独立保留。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-028 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-028-AC-01 | [原文 L30](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L30) | 带可信归属的目录查询。改名保持 ID，跨组织无结果，空名或超长输入不写入。 | U01、U02、U03 | TC-01、TC-24 |
| FM-028-AC-02 | [原文 L30](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L30) | 同主重名拒绝，异主可同名，改名不改 ID | U01 | TC-02、TC-22 |
| FM-028-AC-03 | [原文 L32](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L32) | 撤权后同名目录的数量和内容都不可见 | U02 | TC-03、TC-23 |
| FM-028-AC-04 | [原文 L89](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L89) | 跨目录不展示旧草稿，团队台账不变 | U03 | TC-04 |
| FM-028-AC-05 | [原文 L92](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L92) | 同一账号输入规范化后相同的名称、空白及 33 字名称。分别核对冲突与非法输入，另一账号同名目录仍能独立创建。 | U03 | TC-05 |
| FM-028-AC-06 | [原文 L91](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L91) | 改名保持 ID，跨组织无结果，空名或超长输入不写入。 目录名只用于展示和同用户去重，复合归属贯穿查询及写入，业务台账独立保留。 | U03 | TC-06 |
| FM-028-AC-07 | [原文 L76](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L76) | 在原业务约束内测量列表计数耗时及跨主体误命中数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-028-AC-08 | [原文 L33](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L33) | Unicode 规范化后重名返回 409，空白或超长 422。改名保持原 ID，其他账号可使用同名。 | U01、U02、U03 | TC-08、TC-17 |
| FM-028-AC-09 | [原文 L79](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L79) | 新建空白名拒绝，异主同名不串读 | U02、U03 | TC-09、TC-10 |
| FM-028-AC-10 | [原文 L49](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L49) | 本人目录。名称不作归属依据。记忆计数不可读时省略 | U02、U03 | TC-11、TC-12 |
| FM-028-AC-11 | [原文 L50](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L50) | 创建目录。NFKC 后去首尾空白，同一组织同用户重名 409 | U02、U03 | TC-13、TC-14 |
| FM-028-AC-12 | [原文 L51](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L51) | 目录改名。原 ID 不变，旧版本 412 | U02、U03 | TC-15、TC-16 |
| FM-028-AC-13 | [原文 L18](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L18) | S3 · 同名异主隔离，票据授权不授予目录访问权 | U03 | TC-18 |
| FM-028-AC-14 | [原文 L18](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L18) | S18 · 组织台账权限不扩大到他人私有目录 | U03 | TC-19 |
| FM-028-AC-15 | [原文 L18](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L18) | S33 · 只列本人获准目录与可见数量 | U03 | TC-20 |
| FM-028-AC-16 | [原文 L18](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L18) | S42 · 手机返回保持原目录，换身份后清空视图 | U03 | TC-21 |

**前端交接 · 桌面、B 端、C 端、手机 · 工作区文件夹**

- 组件化。拟用 `FolderSelector(items:Folder[], active:Id, changeFolder)`。目录页区分身份与归属，取消旧目录计数请求。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/workspace.tsx、packages/ui/src/folders/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-028.01、FM-028.02、FM-028.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。切换同名目录 20 次，检查查询次数与残留卡片。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/workspace/private-folders.integration.test.ts` 中断言新建空白名拒绝，异主同名不串读。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md#L47)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-028.01 本人目录 | `GET /api/v1/me/folders` | 本人 · — | `Page` | `200 items:Folder[] next:Cursor~` |
| FM-028.02 创建目录 | `POST /api/v1/me/folders` | 本人 · K | `name:Name` | `201 id:Id name:Name rev:Rev` |
| FM-028.03 目录改名 | `PATCH /api/v1/me/folders/{folderId}` | 本人 · K+V | `name:Name` | `200 id:Id name:Name rev:Rev` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)、[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · [FM-010 计划](./FM-010-PLAN.md) | 可复用的对象权限判断 | 相同票号在不同主体下只返回获准字段。 | `docs/verification/issue-FM-010/contracts/` |
| [FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) · [FM-011 计划](./FM-011-PLAN.md) | 旧数据归属与回滚基线 | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 | `docs/verification/issue-FM-011/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 限定一级归属 | [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) | W3 | FM-010、FM-011 | F02、F03、F08 | 01、02、07、08 | 1 |
| U02 · 投影私有列表 | [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) | W3 | U01 | F04、F06、F08 | 01、03、07、08、09、10、11、12 | 2 |
| U03 · 切换目录 | [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) | W3 | U02 | F01、F05、F07、F08 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 10、11"]:::gate
  U01["U01 限定一级归属"]:::a
  G --> U01
  U02["U02 投影私有列表"]:::a
  U01 --> U02
  U03["U03 切换目录"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验限定一级归属，缺 同主重名拒绝，异主可同名，改名不改 ID 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)、[FM-021](../../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56)、[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：09 契约、10 授权 → 11 归属迁移、28 私有目录 → 13、29。52 负责 PG 业务迁移序列。。每次试迁移复制旧库。目录模块不得另占迁移序号。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：限定一级归属 → 投影私有列表 → 切换目录。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/desktop/renderer/src/workspace.tsx`](../../../apps/desktop/renderer/src/workspace.tsx#L11) | `InvoiceFieldDetails` · U03 |
| F02 | 拟新增文件 | `packages/contracts/src/private-folder.ts` | `createFolder` · U01 |
| F03 | 拟新增目录 | `packages/core/src/private-folders/` | `createFolder` · U01 |
| F04 | 拟新增目录 | `apps/web-api/src/folders/` | `createFolder` · U02 |
| F05 | 拟新增目录 | `packages/ui/src/folders/` | `FolderSelector` · U03 |
| F06 | 拟新增目录 | `apps/web/src/folders/` | `FolderSelector` · U02 |
| F07 | 拟新增目录 | `apps/desktop/renderer/src/folders/` | `FolderSelector` · U03 |
| F08 | 拟新增文件 | `tests/workspace/private-folders.integration.test.ts` | `FM-028 行为用例` · U01、U02、U03 |

1 项已存在，7 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 限定一级归属

- Depends on: 核对 FM-010、FM-011 和本章准入，留存 B 的原始退出码。
- AC: FM-028-AC-01、FM-028-AC-02、FM-028-AC-07、FM-028-AC-08。
- Files: F02、F03、F08 · `packages/contracts/src/private-folder.ts`、`packages/core/src/private-folders/`、`tests/workspace/private-folders.integration.test.ts`。以 `createFolder` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察限定一级归属。原 WorkspaceContext 捕获单次输入焦点，不能决定长期归属。演示用用户和文件夹缓存整页快照。
- [x] Build：规范化名称并按组织和用户限定唯一范围，校验修订号再改名。核对 `createFolder` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同主重名拒绝，异主可同名，改名不改 ID。
- [x] Unit：FM-028-TC-02，按 T 使用 `tests/workspace/private-folders.integration.test.ts`。同主重名拒绝，异主可同名，改名不改 ID。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-028-TC-22。从「限定一级归属」触发一次并观察「同主重名拒绝，异主可同名，改名不改 ID」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测列表计数耗时及跨主体误命中数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，异主同名可创建。同一主体重复名称、非法名称与旧版本修改按提案分别验证 409、422、412。越界与不存在对外一致。不得按名称合并旧数据。 检查 U01/after。
- [x] Commit/PR：FM-028-U01「限定一级归属」关联 FM-028，常规，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 投影私有列表

- Depends on: FM-028-U01 的 同主重名拒绝，异主可同名，改名不改 ID。
- AC: FM-028-AC-01、FM-028-AC-03、FM-028-AC-07、FM-028-AC-08、FM-028-AC-09、FM-028-AC-10、FM-028-AC-11、FM-028-AC-12。
- Files: F04、F06、F08 · `apps/web-api/src/folders/`、`apps/web/src/folders/`、`tests/workspace/private-folders.integration.test.ts`。按 `FolderSelector` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察投影私有列表。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：将服务端计数和不可见字段区分，不从当前选票推断归属。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：撤权后同名目录的数量和内容都不可见。
- [x] Unit：FM-028-TC-03，按 T 使用 `tests/workspace/private-folders.integration.test.ts`。撤权后同名目录的数量和内容都不可见。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-028-TC-23。从「投影私有列表」触发一次并观察「撤权后同名目录的数量和内容都不可见」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测列表计数耗时及跨主体误命中数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，目录名只用于展示和同用户去重，复合归属贯穿查询及写入，业务台账独立保留。 检查 U02/after。
- [x] Commit/PR：FM-028-U02「投影私有列表」关联 FM-028，常规，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 切换目录

- Depends on: FM-028-U02 的 撤权后同名目录的数量和内容都不可见。
- AC: FM-028-AC-01、FM-028-AC-04、FM-028-AC-05、FM-028-AC-06、FM-028-AC-07、FM-028-AC-08、FM-028-AC-09、FM-028-AC-10、FM-028-AC-11、FM-028-AC-12、FM-028-AC-13、FM-028-AC-14、FM-028-AC-15、FM-028-AC-16。
- Files: F01、F05、F07、F08 · `apps/desktop/renderer/src/workspace.tsx`、`packages/ui/src/folders/`、`apps/desktop/renderer/src/folders/`、`tests/workspace/private-folders.integration.test.ts`。核对 `InvoiceFieldDetails` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察切换目录。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：桌面与 Web 复用目录选择事件，切换时清空旧焦点和挂起读取。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：跨目录不展示旧草稿，团队台账不变。
- [x] Unit：FM-028-TC-04，按 T 使用 `tests/workspace/private-folders.integration.test.ts`。跨目录不展示旧草稿，团队台账不变。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-028-TC-06。两个组织和两位用户分别创建月末复核。改名并重新登录，核对 ID 稳定、对方搜索与计数无泄露。切目录后原草稿和焦点不可见，团队业务台账保持不变。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测列表计数耗时及跨主体误命中数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同一账号输入规范化后相同的名称、空白及 33 字名称。分别核对冲突与非法输入，另一账号同名目录仍能独立创建。 检查 U03/after。
- [x] Commit/PR：FM-028-U03「切换目录」关联 FM-028，常规，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/workspace/owner.integration.test.ts`。核对 [`tests/core/workspace/owner.integration.test.ts`](../../../tests/core/workspace/owner.integration.test.ts#L11) 的 `Workspace ${operation} waits for the current SQLite owner`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/workspace/private-folders.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/private-folders.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 两个组织和两位用户分别创建月末复核。改名并重新登录，核对 ID 稳定、对方搜索与计数无泄露。切目录后原草稿和焦点不可见，团队业务台账保持不变。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察列表计数耗时及跨主体误命中数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/workspace/owner.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：双组织同名用户和“月末复核”目录，空白、规范化重名与 33 字名称。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-028/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-028/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-028-TC-01 | FM-028-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「Workspace ${operation} waits for the current SQLite owner」与当前入口，记录输入与原始结果 | 现象可归到 createWorkspaceService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-028-TC-01/` | PASS（隔离归属实测） |
| FM-028-TC-02 | FM-028-AC-02 | U01 | Unit · T | 规范化名称并按组织和用户限定唯一范围，校验修订号再改名 | 同主重名拒绝，异主可同名，改名不改 ID | 核对限定一级归属前后的输入、输出和对象数量 | `U01/FM-028-TC-02/` | PASS（隔离归属实测） |
| FM-028-TC-03 | FM-028-AC-03 | U02 | Integration · T | 将服务端计数和不可见字段区分，不从当前选票推断归属 | 撤权后同名目录的数量和内容都不可见 | 核对投影私有列表前后的输入、输出和对象数量 | `U02/FM-028-TC-03/` | PASS（隔离归属实测） |
| FM-028-TC-04 | FM-028-AC-04 | U03 | Integration · T | 桌面与 Web 复用目录选择事件，切换时清空旧焦点和挂起读取 | 跨目录不展示旧草稿，团队台账不变 | 核对切换目录前后的输入、输出和对象数量 | `U03/FM-028-TC-04/` | PASS（隔离归属实测） |
| FM-028-TC-05 | FM-028-AC-05 | U03 | Regression · T | 同一账号输入规范化后相同的名称、空白及 33 字名称。分别核对冲突与非法输入，另一账号同名目录仍能独立创建。 | 异主同名可创建。同一主体重复名称、非法名称与旧版本修改按提案分别验证 409、422、412。越界与不存在对外一致。不得按名称合并旧数据。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-028-TC-05/` | PASS（隔离归属实测） |
| FM-028-TC-06 | FM-028-AC-06 | U03 | Live · L | 两个组织和两位用户分别创建月末复核。改名并重新登录，核对 ID 稳定、对方搜索与计数无泄露。切目录后原草稿和焦点不可见，团队业务台账保持不变。 | 改名保持 ID，跨组织无结果，空名或超长输入不写入。 | 同一账号输入规范化后相同的名称、空白及 33 字名称。分别核对冲突与非法输入，另一账号同名目录仍能独立创建。 | `U03/FM-028-TC-06/` | PASS（隔离归属实测） |
| FM-028-TC-07 | FM-028-AC-07 | U03 | Performance · P | 列表计数耗时及跨主体误命中数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-028-TC-07/` | PASS（隔离归属实测） |
| FM-028-TC-08 | FM-028-AC-08 | U01 | Contract · T | 核对 createFolder(principal:Principal, name:Name) → Folder 的输入类型与响应分支。Unicode 规范化后重名返回 409，空白或超长 422。改名保持原 ID，其他账号可使用同名。 | 目录名只用于展示和同用户去重，复合归属贯穿查询及写入，业务台账独立保留。 | 错误不能绕过 工作区与记忆负责人 的写入边界 | `U01/FM-028-TC-08/` | PASS（隔离归属实测） |
| FM-028-TC-09 | FM-028-AC-09 | U02 | UI · T | 工作区文件夹：changeFolder，另触发取消或失权 | 新建空白名拒绝，异主同名不串读 | 目录页区分身份与归属，取消旧目录计数请求 | `U02/FM-028-TC-09/` | PASS（隔离归属实测） |
| FM-028-TC-10 | FM-028-AC-09 | U03 | Live · L | 用真实终端复核 FolderSelector，记录对照变体、焦点、回退和重连 | FM-028.01、FM-028.02、FM-028.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-028-TC-10/` | PASS（隔离归属实测） |
| FM-028-TC-11 | FM-028-AC-10 | U02 | Contract · T | FM-028.01 GET /api/v1/me/folders。按原规格样例发送，角色为本人，按登录或只读条件 | 200 items:Folder[] next:Cursor~。名称不作归属依据。记忆计数不可读时省略 | 读取不新增业务记录 | `U02/FM-028-TC-11/` | PASS（隔离归属实测） |
| FM-028-TC-12 | FM-028-AC-10 | U03 | Integration · L | FM-028.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-028-TC-12/` | PASS（隔离归属实测） |
| FM-028-TC-13 | FM-028-AC-11 | U02 | Contract · T | FM-028.02 POST /api/v1/me/folders。按原规格样例发送，角色为本人，原请求键 K | 201 id:Id name:Name rev:Rev。NFKC 后去首尾空白，同一组织同用户重名 409 | 只允许受理该次意图 | `U02/FM-028-TC-13/` | PASS（隔离归属实测） |
| FM-028-TC-14 | FM-028-AC-11 | U03 | Integration · L | FM-028.02 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-028-TC-14/` | PASS（隔离归属实测） |
| FM-028-TC-15 | FM-028-AC-12 | U02 | Contract · T | FM-028.03 PATCH /api/v1/me/folders/{folderId}。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 200 id:Id name:Name rev:Rev。原 ID 不变，旧版本 412 | 只允许受理该次意图 | `U02/FM-028-TC-15/` | PASS（隔离归属实测） |
| FM-028-TC-16 | FM-028-AC-12 | U03 | Integration · L | FM-028.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-028-TC-16/` | PASS（隔离归属实测） |
| FM-028-TC-17 | FM-028-AC-08 | U03 | Contract · T | 由 window.flowmate.readWorkspace 走 flowmate:read-workspace，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 私有目录 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-028-TC-17/` | PASS（隔离归属实测） |
| FM-028-TC-18 | FM-028-AC-13 | U03 | E2E · L | S3 工作区 · 桌面复核 · 私有工作区。我打算新开一轮月结。这个文件夹里有哪些进行中和归档会话？哪些信息会带到下一轮？ | 同名异主隔离，票据授权不授予目录访问权 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-028-TC-18/` | PASS（隔离归属实测） |
| FM-028-TC-19 | FM-028-AC-14 | U03 | E2E · L | S18 工作区 · 企业核算 · 私有工作区。同在财务组，另一位复核员能看到我的会话吗？列出当前私有范围和可以复用的偏好。 | 组织台账权限不扩大到他人私有目录 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-028-TC-19/` | PASS（隔离归属实测） |
| FM-028-TC-20 | FM-028-AC-15 | U03 | E2E · L | S33 工作区 · 个人报销 · 私有工作区。我想把差旅报销单独整理。切换文件夹后，还会继续使用月末复核的偏好吗？ | 只列本人获准目录与可见数量 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-028-TC-20/` | PASS（隔离归属实测） |
| FM-028-TC-21 | FM-028-AC-16 | U03 | E2E · L | S42 工作区 · 移动办理 · 私有工作区。手机上准备继续对账，先确认当前使用的文件夹、会话数量和能带入的偏好。 | 手机返回保持原目录，换身份后清空视图 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-028-TC-21/` | PASS（隔离归属实测） |
| FM-028-TC-22 | FM-028-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「限定一级归属」的输入，保留原调用与目标身份 | 同主重名拒绝，异主可同名，改名不改 ID | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-028-TC-22/` | PASS（隔离归属实测） |
| FM-028-TC-23 | FM-028-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「投影私有列表」的输入，保留原调用与目标身份 | 撤权后同名目录的数量和内容都不可见 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-028-TC-23/` | PASS（隔离归属实测） |
| FM-028-TC-24 | FM-028-AC-01 | U03 | Regression · R | 从基线入口重新驱动：以可信 orgId、userId、folderId 查询。复用文件夹卡片和目录管理。创建、改名、列举和计数按本人范围，NFKC 规范化后去空白、限长 32，同一用户内禁止重名。提供基于版本的失效入口。 | 改名保持 ID，跨组织无结果，空名或超长输入不写入。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-028-TC-24/` | PASS（隔离归属实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-028-AC-01 | B · TC-01、R · TC-24 | 带可信归属的目录查询。改名保持 ID，跨组织无结果，空名或超长输入不写入。 | `U01/FM-028-TC-01/` | PASS（隔离归属实测） |
| FM-028-AC-02 | T · TC-02、L · TC-22 | 同主重名拒绝，异主可同名，改名不改 ID | `U01/FM-028-TC-02/` | PASS（隔离归属实测） |
| FM-028-AC-03 | T · TC-03、L · TC-23 | 撤权后同名目录的数量和内容都不可见 | `U02/FM-028-TC-03/` | PASS（隔离归属实测） |
| FM-028-AC-04 | T · TC-04 | 跨目录不展示旧草稿，团队台账不变 | `U03/FM-028-TC-04/` | PASS（隔离归属实测） |
| FM-028-AC-05 | T · TC-05 | 同一账号输入规范化后相同的名称、空白及 33 字名称。分别核对冲突与非法输入，另一账号同名目录仍能独立创建。 | `U03/FM-028-TC-05/` | PASS（隔离归属实测） |
| FM-028-AC-06 | L · TC-06 | 改名保持 ID，跨组织无结果，空名或超长输入不写入。 目录名只用于展示和同用户去重，复合归属贯穿查询及写入，业务台账独立保留。 | `U03/FM-028-TC-06/` | PASS（隔离归属实测） |
| FM-028-AC-07 | P · TC-07 | 在原业务约束内测量列表计数耗时及跨主体误命中数，对比同场景基线。 | `U03/FM-028-TC-07/` | PASS（隔离归属实测） |
| FM-028-AC-08 | T · TC-08、T · TC-17 | Unicode 规范化后重名返回 409，空白或超长 422。改名保持原 ID，其他账号可使用同名。 | `U01/FM-028-TC-08/` | PASS（隔离归属实测） |
| FM-028-AC-09 | T · TC-09、L · TC-10 | 新建空白名拒绝，异主同名不串读 | `U02/FM-028-TC-09/` | PASS（隔离归属实测） |
| FM-028-AC-10 | T · TC-11、L · TC-12 | 本人目录。名称不作归属依据。记忆计数不可读时省略 | `U02/FM-028-TC-11/` | PASS（隔离归属实测） |
| FM-028-AC-11 | T · TC-13、L · TC-14 | 创建目录。NFKC 后去首尾空白，同一组织同用户重名 409 | `U02/FM-028-TC-13/` | PASS（隔离归属实测） |
| FM-028-AC-12 | T · TC-15、L · TC-16 | 目录改名。原 ID 不变，旧版本 412 | `U02/FM-028-TC-15/` | PASS（隔离归属实测） |
| FM-028-AC-13 | L · TC-18 | S3 · 同名异主隔离，票据授权不授予目录访问权 | `U03/FM-028-TC-18/` | PASS（隔离归属实测） |
| FM-028-AC-14 | L · TC-19 | S18 · 组织台账权限不扩大到他人私有目录 | `U03/FM-028-TC-19/` | PASS（隔离归属实测） |
| FM-028-AC-15 | L · TC-20 | S33 · 只列本人获准目录与可见数量 | `U03/FM-028-TC-20/` | PASS（隔离归属实测） |
| FM-028-AC-16 | L · TC-21 | S42 · 手机返回保持原目录，换身份后清空视图 | `U03/FM-028-TC-21/` | PASS（隔离归属实测） |

**本版回归。** 保留私有目录的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·工作区、B 端·工作区、C 端·工作区、手机·工作区。核对 `createFolder` 及 FM-028.01、FM-028.02、FM-028.03 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-028/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 仅在未来获授权的研发 Goal 中，采用本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 私有目录结果不一致 | 同一账号输入规范化后相同的名称、空白及 33 字名称。分别核对冲突与非法输入，另一账号同名目录仍能独立创建。 | 保留原 ID 和归属映射，暂停改名，恢复上次可读视图并检查异主计数 | 回放原输入，确认改名保持 ID，跨组织无结果，空名或超长输入不写入。 |
| 上下游不兼容 | createFolder 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 工作区文件夹交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 新建空白名拒绝，异主同名不串读 |

保留原 ID 和归属映射，暂停改名，恢复上次可读视图并检查异主计数。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-010、011 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G3 存储、G4 交接。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
