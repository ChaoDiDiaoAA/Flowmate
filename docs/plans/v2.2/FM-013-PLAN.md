# PLAN — 登记票据并将原件与解析版本可靠绑定

> 任务 ID: FM-013 | 任务规格：[FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [GitHub #48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)（唯一 Issue） | 实施计划：[PLAN.md](./FM-013-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #133](https://github.com/ChaoDiDiaoAA/Flowmate/pull/133) · b567371<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L420) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane I · 发票业务负责人 · G3 存储 · 验证排位 12 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 向 62 交接原件编号与票面版本。重复上传不能形成第二份可报销权益。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 10、11、12、52。同轮隔离验证为 28。

- 目标：FM-013-AC-01 · 有版本的授权资料清单。同名两版均在，失败项可定位且不会污染可处理集合。
- 不做：不改变原件内容、静默扩充既有事项票组。
- 当前实现证据：[`packages/data/src/documents.ts`](../../../packages/data/src/documents.ts#L541) 的 `createDocumentService`（L541）。同时检查[关联引用 apps/composition.ts:221](../../../apps/composition.ts#L221)。 演示队列展示文件名和模拟解析，正式办理要区分选择、接收、解析、绑定、可核验与失败。
- 已确定方案：沿用资料列表与队列行。接入获准的文件选择、浏览器上传和手机拍照。按文档与原件版本绑定解析产物，保留失败原因、重新选择和逐项结果。
- 受理与结果：`registerDocument(actor:Principal, file:File, todoId?:Id) → Material`。拟议端口，非已实现声明。13 转交 DocumentService，上传与解析分步查证。B 端批量按文件拆成独立请求，手机取消不得创建上传。不向浏览器返回本机路径。
- 边界：同名不覆盖旧版。取消选取、相机拒绝和半途断线不生成可核验条目。列表移除不能删除已引用文件。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“同名 A-001 v1/v2、B-002、缺解析件及取消的拍摄”复核 registerDocument 能否满足原规格。以文档 ID 和版本确认接收、解析、绑定。原始内容不可变，重试沿用原登记意图。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-013 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-013-AC-01 | [原文 L30](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L30) | 有版本的授权资料清单。同名两版均在，失败项可定位且不会污染可处理集合。 | U01、U02、U03、U04 | TC-01、TC-34 |
| FM-013-AC-02 | [原文 L30](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L30) | 同名两版按 ID 及版本可区分 | U01 | TC-02、TC-31 |
| FM-013-AC-03 | [原文 L32](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L32) | 断开重连后已确认字节不重传且只导入一份 | U02 | TC-03、TC-32 |
| FM-013-AC-04 | [原文 L32](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L32) | 取消拍照无上传请求，部分失败不清空成功项 | U03 | TC-04、TC-33 |
| FM-013-AC-05 | [原文 L112](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L112) | 移出台账不删除原件，失败版本不能进入可处理集合 | U04 | TC-05 |
| FM-013-AC-06 | [原文 L115](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L115) | 将 B 的解析结果挂到 A 的旧版本，再取消一个未完成上传。两者均不得给 A 增加可核验版本。 | U04 | TC-06 |
| FM-013-AC-07 | [原文 L114](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L114) | 同名两版均在，失败项可定位且不会污染可处理集合。 以文档 ID 和版本确认接收、解析、绑定。原始内容不可变，重试沿用原登记意图。 | U04 | TC-07 |
| FM-013-AC-08 | [原文 L90](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L90) | 在原业务约束内测量每份原件的接收时间、峰值内存与确认偏移后的重传字节，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-013-AC-09 | [原文 L33](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L33) | 两个同名不同版本可分别读取。断流后先按原键确认接收，单个解析失败不重传已接受原件。 | U01、U03、U04 | TC-09、TC-22、TC-23 |
| FM-013-AC-10 | [原文 L93](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L93) | 同名两版及一次拍照取消，取消项没有上传回执 | U03、U04 | TC-10、TC-11 |
| FM-013-AC-11 | [原文 L49](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L49) | 接收单个原件。multipart 单文件。经办人必须带本人待办。每项独立回执，未解析不得绑定 | U03、U04 | TC-12、TC-13 |
| FM-013-AC-12 | [原文 L50](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L50) | 资料库。名称可重复，返回有权查看的版本 | U03、U04 | TC-14、TC-15 |
| FM-013-AC-13 | [原文 L51](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L51) | 查解析状态。版本不符拒绝。失败返回可重试原因 | U03、U04 | TC-16、TC-17 |
| FM-013-AC-14 | [原文 L52](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L52) | 重试解析。仅原失败版本，重试沿用原件，不重复登记 | U03、U04 | TC-18、TC-19 |
| FM-013-AC-15 | [原文 L53](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L53) | 移出台账。只解除台账可见关系，保留原件、历史与版本引用 | U03、U04 | TC-20、TC-21 |
| FM-013-AC-16 | [原文 L99](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L99) | cloud_material_begin · 一个原件，必须含 parsed.json，2–6 文件，每个不超 10 MiB，总计不超 32 MiB | U04 | TC-24 |
| FM-013-AC-17 | [原文 L100](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L100) | cloud_material_append · 重传核对已写字节，错位、越界或异内容不覆盖 | U04 | TC-25 |
| FM-013-AC-18 | [原文 L101](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L101) | cloud_material_status · 断线后按服务器确认的位置续传 | U04 | TC-26 |
| FM-013-AC-19 | [原文 L102](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L102) | cloud_material_finish · 未完成材料不能创建 Work，响应丢失查原发布结果 | U04 | TC-27 |
| FM-013-AC-20 | [原文 L18](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L18) | S6 · 文档与原件版本可查，登记不等于解析已完成 | U04 | TC-28 |
| FM-013-AC-21 | [原文 L18](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L18) | S20 · 原件、版本与来源同一，解析缺失不进入可处理集合 | U04 | TC-29 |
| FM-013-AC-22 | [原文 L18](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L18) | S45 · 拍摄取消不增加登记，已提交可回查 | U04 | TC-30 |

**前端交接 · 桌面、B 端、C 端、手机 · 资料库、桌面导入与手机拍照**

- 组件化。拟用 `MaterialQueue(items:Material[], uploading:boolean, chooseSource)`。上传控制器持有选择与进度，释放文件预览 URL。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/material-intake/、apps/web/src/materials/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-013.01、FM-013.02、FM-013.03、FM-013.04、FM-013.05。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。多文件各自刷新，观察批量导入峰值内存与重传字节。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/invoice-registration.integration.test.ts` 中断言同名两版及一次拍照取消，取消项没有上传回执。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md#L47)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-013.01 接收单个原件 | `POST /api/v1/documents` | 财务或指定经办 · K | `file:File todoId?:Id` | `202 document:Doc state:pending/ready/failed` |
| FM-013.02 资料库 | `GET /api/v1/documents` | 获权读者 · — | `Page q?:Text` | `200 items:Material[] next:Cursor~` |
| FM-013.03 查解析状态 | `GET /api/v1/documents/{documentId}/versions/{version}` | 获权读者 · — | `-` | `200 document:Doc state:pending/ready/failed reason:Text~` |
| FM-013.04 重试解析 | `POST /api/v1/documents/{documentId}/versions/{version}/parse` | 登记人 · K | `-` | `202 document:Doc state:pending/ready/failed` |
| FM-013.05 移出台账 | `DELETE /api/v1/ledger/documents/{documentId}` | 财务 · K+V | `-` | `204 -` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)、[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)、[FM-012](../../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)、[FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · [FM-010 计划](./FM-010-PLAN.md) | 可复用的对象权限判断 | 相同票号在不同主体下只返回获准字段。 | `docs/verification/issue-FM-010/contracts/` |
| [FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) · [FM-011 计划](./FM-011-PLAN.md) | 旧数据归属与回滚基线 | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 | `docs/verification/issue-FM-011/contracts/` |
| [FM-012](../../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) · [FM-012 计划](./FM-012-PLAN.md) | 可验证的原件与解析接收契约 | 两份同名原件可按 ID 追到各自版本，失败材料不进入候选集合。 | `docs/verification/issue-FM-012/contracts/` |
| [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · [FM-052 计划](./FM-052-PLAN.md) | 业务专库的可核验结果 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | `docs/verification/issue-FM-052/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 固定原件版本 | [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | W3 | FM-010、FM-011、FM-012、FM-052 | F01、F05、F09 | 01、02、08、09 | 1 |
| U02 · 断点续传材料 | [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | W3 | U01 | F02、F03、F04、F09 | 01、03、08 | 2 |
| U03 · 限制网页上传 | [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | W3 | U01 | F08、F07、F09 | 01、04、08、09、10、11、12、13、14、15 | 3 |
| U04 · 统一接收回显 | [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | W3 | U02、U03 | F06、F09 | 01、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21、22 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 10、11、12、52"]:::gate
  U01["U01 固定原件版本"]:::a
  G --> U01
  U02["U02 断点续传材料"]:::a
  U01 --> U02
  U03["U03 限制网页上传"]:::b
  U01 --> U03
  U04["U04 统一接收回显"]:::verify
  U02 --> U04
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验固定原件版本，缺 同名两版按 ID 及版本可区分 的证据不得进入依赖单元。
- 并行工作流：U02 和 U03 可在 U01 通过后独立比对。两者的公共测试文件由同一负责人串行收口。总控列出的隔离验证候选为 [FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：12 接收实验 → 13–17 版本、证据、候选、决定、交付 → F、B。独立材料根及导出目录。不改事项协调器。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：固定原件版本 → 断点续传材料 → 限制网页上传 → 统一接收回显。中间两项在末项汇合，不要求互相等待。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/data/src/documents.ts`](../../../packages/data/src/documents.ts#L132) | `DocumentService` · U01 |
| F02 | 核对后修改 | [`apps/cloud-material-upload.ts`](../../../apps/cloud-material-upload.ts#L22) | `CloudMaterialUpload` · U02 |
| F03 | 核对后修改 | [`apps/cloud-material-export.ts`](../../../apps/cloud-material-export.ts#L18) | `CloudMaterialExport` · U02 |
| F04 | 核对后修改 | [`apps/desktop/main/cloud-material-transfer.ts`](../../../apps/desktop/main/cloud-material-transfer.ts#L13) | `createHostCloudMaterialExport` · U02 |
| F05 | 核对后修改 | [`packages/data/src/parsed-document.ts`](../../../packages/data/src/parsed-document.ts#L4) | `VOXEL51_SOURCE_KEY` · U01 |
| F06 | 拟新增目录 | `apps/desktop/renderer/src/material-intake/` | `MaterialQueue` · U04 |
| F07 | 拟新增目录 | `apps/web/src/materials/` | `MaterialQueue` · U03 |
| F08 | 拟新增目录 | `apps/web-api/src/materials/` | `registerDocument` · U03 |
| F09 | 拟新增文件 | `tests/finance/invoice-registration.integration.test.ts` | `FM-013 行为用例` · U01、U02、U03、U04 |

5 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 固定原件版本

- Depends on: 核对 FM-010、FM-011、FM-012、FM-052 和本章准入，留存 B 的原始退出码。
- AC: FM-013-AC-01、FM-013-AC-02、FM-013-AC-08、FM-013-AC-09。
- Files: F01、F05、F09 · `packages/data/src/documents.ts`、`packages/data/src/parsed-document.ts`、`tests/finance/invoice-registration.integration.test.ts`。核对 `DocumentService`、`VOXEL51_SOURCE_KEY` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察固定原件版本。演示队列展示文件名和模拟解析，正式办理要区分选择、接收、解析、绑定、可核验与失败。
- [x] Build：按文档引用保存原字节和解析状态，拒绝把另一版本的页绑定到当前文件。核对 `registerDocument` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同名两版按 ID 及版本可区分。
- [x] Unit：FM-013-TC-02，按 T 使用 `tests/finance/invoice-registration.integration.test.ts`。同名两版按 ID 及版本可区分。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-013-TC-31。从「固定原件版本」触发一次并观察「同名两版按 ID 及版本可区分」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测每份原件的接收时间、峰值内存与确认偏移后的重传字节。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同名不覆盖旧版。取消选取、相机拒绝和半途断线不生成可核验条目。列表移除不能删除已引用文件。 检查 U01/after。
- [x] Commit/PR：FM-013-U01「固定原件版本」关联 FM-013，高风险，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 断点续传材料

- Depends on: FM-013-U01 的 同名两版按 ID 及版本可区分。
- AC: FM-013-AC-01、FM-013-AC-03、FM-013-AC-08。
- Files: F02、F03、F04、F09 · `apps/cloud-material-upload.ts`、`apps/cloud-material-export.ts`、`apps/desktop/main/cloud-material-transfer.ts`、`tests/finance/invoice-registration.integration.test.ts`。核对 `CloudMaterialUpload`、`CloudMaterialExport`、`createHostCloudMaterialExport` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察断点续传材料。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分离桌面导出与自托管接收，读确认偏移再传剩余分块。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：断开重连后已确认字节不重传且只导入一份。
- [x] Unit：FM-013-TC-03，按 T 使用 `tests/finance/invoice-registration.integration.test.ts`。断开重连后已确认字节不重传且只导入一份。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-013-TC-32。从「断点续传材料」触发一次并观察「断开重连后已确认字节不重传且只导入一份」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测每份原件的接收时间、峰值内存与确认偏移后的重传字节。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，以文档 ID 和版本确认接收、解析、绑定。原始内容不可变，重试沿用原登记意图。 检查 U02/after。
- [x] Commit/PR：FM-013-U02「断点续传材料」关联 FM-013，高风险，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 限制网页上传

- Depends on: FM-013-U01 的 同名两版按 ID 及版本可区分。
- AC: FM-013-AC-01、FM-013-AC-04、FM-013-AC-08、FM-013-AC-09、FM-013-AC-10、FM-013-AC-11、FM-013-AC-12、FM-013-AC-13、FM-013-AC-14、FM-013-AC-15。
- Files: F08、F07、F09 · `apps/web-api/src/materials/`、`apps/web/src/materials/`、`tests/finance/invoice-registration.integration.test.ts`。按 `MaterialQueue` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察限制网页上传。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：把选择、登记、解析、绑定拆成逐项状态，核验本人待办后再上传。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：取消拍照无上传请求，部分失败不清空成功项。
- [x] Unit：FM-013-TC-04，按 T 使用 `tests/finance/invoice-registration.integration.test.ts`。取消拍照无上传请求，部分失败不清空成功项。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-013-TC-33。从「限制网页上传」触发一次并观察「取消拍照无上传请求，部分失败不清空成功项」。记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测每份原件的接收时间、峰值内存与确认偏移后的重传字节。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，以文档 ID 和版本确认接收、解析、绑定。原始内容不可变，重试沿用原登记意图。 检查 U03/after。
- [x] Commit/PR：FM-013-U03「限制网页上传」关联 FM-013，高风险，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U04 — 统一接收回显

- Depends on: FM-013-U02 的 断开重连后已确认字节不重传且只导入一份，FM-013-U03 的 取消拍照无上传请求，部分失败不清空成功项。
- AC: FM-013-AC-01、FM-013-AC-05、FM-013-AC-06、FM-013-AC-07、FM-013-AC-08、FM-013-AC-09、FM-013-AC-10、FM-013-AC-11、FM-013-AC-12、FM-013-AC-13、FM-013-AC-14、FM-013-AC-15、FM-013-AC-16、FM-013-AC-17、FM-013-AC-18、FM-013-AC-19、FM-013-AC-20、FM-013-AC-21、FM-013-AC-22。
- Files: F06、F09 · `apps/desktop/renderer/src/material-intake/`、`tests/finance/invoice-registration.integration.test.ts`。按 `MaterialQueue` 的字段和回调接入。
- [x] Baseline：按 B 留下 U04/before，观察统一接收回显。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：桌面和浏览器按原文档版本重新查询，区分重新解析和重新登记。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：移出台账不删除原件，失败版本不能进入可处理集合。
- [x] Unit：FM-013-TC-05，按 T 使用 `tests/finance/invoice-registration.integration.test.ts`。移出台账不删除原件，失败版本不能进入可处理集合。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-013-TC-07。在桌面导入成对材料，B 端批量登记，C 端和手机仅向本人允许的入口提交。混入同名文件、缺解析材料并取消一次拍摄，核对每项文档 ID、版本、解析状态和引用数，恢复后不重复登记。从台账移除一张测试票，原件保持可读且文件未删除。 记录 U04/live 下的操作和前后值。
- [x] Perf：按 P 对照 U04 前后，测每份原件的接收时间、峰值内存与确认偏移后的重传字节。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，将 B 的解析结果挂到 A 的旧版本，再取消一个未完成上传。两者均不得给 A 增加可核验版本。 检查 U04/after。
- [x] Commit/PR：FM-013-U04「统一接收回显」关联 FM-013，常规，建议第 4 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/data/documents.integration.test.ts`。核对 [`tests/data/documents.integration.test.ts`](../../../tests/data/documents.integration.test.ts#L65) 的 `installed invoice intake imports the explicit staging sample into managed Documents`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/invoice-registration.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/invoice-registration.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在桌面导入成对材料，B 端批量登记，C 端和手机仅向本人允许的入口提交。混入同名文件、缺解析材料并取消一次拍摄，核对每项文档 ID、版本、解析状态和引用数，恢复后不重复登记。从台账移除一张测试票，原件保持可读且文件未删除。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察每份原件的接收时间、峰值内存与确认偏移后的重传字节。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/data/documents.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同名 A-001 v1/v2、B-002、缺解析件及取消的拍摄。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-013/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-013/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-013-TC-01 | FM-013-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「installed invoice intake imports the explicit staging sample into managed Documents」与当前入口，记录输入与原始结果 | 现象可归到 createDocumentService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-013-TC-01/` | PASS（隔离接线实测） |
| FM-013-TC-02 | FM-013-AC-02 | U01 | Unit · T | 按文档引用保存原字节和解析状态，拒绝把另一版本的页绑定到当前文件 | 同名两版按 ID 及版本可区分 | 核对固定原件版本前后的输入、输出和对象数量 | `U01/FM-013-TC-02/` | PASS（隔离接线实测） |
| FM-013-TC-03 | FM-013-AC-03 | U02 | Integration · T | 分离桌面导出与自托管接收，读确认偏移再传剩余分块 | 断开重连后已确认字节不重传且只导入一份 | 核对断点续传材料前后的输入、输出和对象数量 | `U02/FM-013-TC-03/` | PASS（隔离接线实测） |
| FM-013-TC-04 | FM-013-AC-04 | U03 | Integration · T | 把选择、登记、解析、绑定拆成逐项状态，核验本人待办后再上传 | 取消拍照无上传请求，部分失败不清空成功项 | 核对限制网页上传前后的输入、输出和对象数量 | `U03/FM-013-TC-04/` | PASS（隔离接线实测） |
| FM-013-TC-05 | FM-013-AC-05 | U04 | Integration · T | 桌面和浏览器按原文档版本重新查询，区分重新解析和重新登记 | 移出台账不删除原件，失败版本不能进入可处理集合 | 核对统一接收回显前后的输入、输出和对象数量 | `U04/FM-013-TC-05/` | PASS（隔离接线实测） |
| FM-013-TC-06 | FM-013-AC-06 | U04 | Regression · T | 将 B 的解析结果挂到 A 的旧版本，再取消一个未完成上传。两者均不得给 A 增加可核验版本。 | 同名不覆盖旧版。取消选取、相机拒绝和半途断线不生成可核验条目。列表移除不能删除已引用文件。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-013-TC-06/` | PASS（隔离接线实测） |
| FM-013-TC-07 | FM-013-AC-07 | U04 | Live · L | 在桌面导入成对材料，B 端批量登记，C 端和手机仅向本人允许的入口提交。混入同名文件、缺解析材料并取消一次拍摄，核对每项文档 ID、版本、解析状态和引用数，恢复后不重复登记。从台账移除一张测试票，原件保持可读且文件未删除。 | 同名两版均在，失败项可定位且不会污染可处理集合。 | 将 B 的解析结果挂到 A 的旧版本，再取消一个未完成上传。两者均不得给 A 增加可核验版本。 | `U04/FM-013-TC-07/` | PASS（隔离接线实测） |
| FM-013-TC-08 | FM-013-AC-08 | U04 | Performance · P | 每份原件的接收时间、峰值内存与确认偏移后的重传字节。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-013-TC-08/` | PASS（隔离接线实测） |
| FM-013-TC-09 | FM-013-AC-09 | U01 | Contract · T | 核对 registerDocument(actor:Principal, file:File, todoId?:Id) → Material 的输入类型与响应分支。两个同名不同版本可分别读取。断流后先按原键确认接收，单个解析失败不重传已接受原件。 | 以文档 ID 和版本确认接收、解析、绑定。原始内容不可变，重试沿用原登记意图。 | 错误不能绕过 发票业务负责人 的写入边界 | `U01/FM-013-TC-09/` | PASS（隔离接线实测） |
| FM-013-TC-10 | FM-013-AC-10 | U03 | UI · T | 资料库、桌面导入与手机拍照：chooseSource，另触发取消或失权 | 同名两版及一次拍照取消，取消项没有上传回执 | 上传控制器持有选择与进度，释放文件预览 URL | `U03/FM-013-TC-10/` | PASS（隔离接线实测） |
| FM-013-TC-11 | FM-013-AC-10 | U04 | Live · L | 用真实终端复核 MaterialQueue，记录对照变体、焦点、回退和重连 | FM-013.01、FM-013.02、FM-013.03、FM-013.04、FM-013.05。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U04/FM-013-TC-11/` | PASS（隔离接线实测） |
| FM-013-TC-12 | FM-013-AC-11 | U03 | Contract · T | FM-013.01 POST /api/v1/documents。按原规格样例发送，角色为财务或指定经办，原请求键 K | 202 document:Doc state:pending/ready/failed。multipart 单文件。经办人必须带本人待办。每项独立回执，未解析不得绑定 | 只允许受理该次意图 | `U03/FM-013-TC-12/` | PASS（隔离接线实测） |
| FM-013-TC-13 | FM-013-AC-11 | U04 | Integration · L | FM-013.01 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-013-TC-13/` | PASS（隔离接线实测） |
| FM-013-TC-14 | FM-013-AC-12 | U03 | Contract · T | FM-013.02 GET /api/v1/documents。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 items:Material[] next:Cursor~。名称可重复，返回有权查看的版本 | 读取不新增业务记录 | `U03/FM-013-TC-14/` | PASS（隔离接线实测） |
| FM-013-TC-15 | FM-013-AC-12 | U04 | Integration · L | FM-013.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-013-TC-15/` | PASS（隔离接线实测） |
| FM-013-TC-16 | FM-013-AC-13 | U03 | Contract · T | FM-013.03 GET /api/v1/documents/{documentId}/versions/{version}。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 document:Doc state:pending/ready/failed reason:Text~。版本不符拒绝。失败返回可重试原因 | 读取不新增业务记录 | `U03/FM-013-TC-16/` | PASS（隔离接线实测） |
| FM-013-TC-17 | FM-013-AC-13 | U04 | Integration · L | FM-013.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-013-TC-17/` | PASS（隔离接线实测） |
| FM-013-TC-18 | FM-013-AC-14 | U03 | Contract · T | FM-013.04 POST /api/v1/documents/{documentId}/versions/{version}/parse。按原规格样例发送，角色为登记人，原请求键 K | 202 document:Doc state:pending/ready/failed。仅原失败版本，重试沿用原件，不重复登记 | 只允许受理该次意图 | `U03/FM-013-TC-18/` | PASS（隔离接线实测） |
| FM-013-TC-19 | FM-013-AC-14 | U04 | Integration · L | FM-013.04 · 丢弃第一次响应，复用原键查证并用不同参数重放 | 不重复执行。改意图 409，未证实时保持待查 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-013-TC-19/` | PASS（隔离接线实测） |
| FM-013-TC-20 | FM-013-AC-15 | U03 | Contract · T | FM-013.05 DELETE /api/v1/ledger/documents/{documentId}。按原规格样例发送，角色为财务，原请求键 K、当前版本 V | 204 -。只解除台账可见关系，保留原件、历史与版本引用 | 只允许受理该次意图 | `U03/FM-013-TC-20/` | PASS（隔离接线实测） |
| FM-013-TC-21 | FM-013-AC-15 | U04 | Integration · L | FM-013.05 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U04/FM-013-TC-21/` | PASS（隔离接线实测） |
| FM-013-TC-22 | FM-013-AC-09 | U04 | Contract · T | 由 window.flowmate.chooseAndImportInvoices 走 flowmate:choose-and-import-invoices，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 原件绑定 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-013-TC-22/` | PASS（隔离接线实测） |
| FM-013-TC-23 | FM-013-AC-09 | U04 | Contract · T | 由 window.flowmate.queryDocument 走 flowmate:query-document，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 原件绑定 的实际结果 | 禁止把旧连接回包注入新目标 | `U04/FM-013-TC-23/` | PASS（隔离接线实测） |
| FM-013-TC-24 | FM-013-AC-16 | U04 | Contract · L | C30 cloud_material_begin。自托管 · 验证工作区、来源版本、清单和上传 ID | 一个原件，必须含 parsed.json，2–6 文件，每个不超 10 MiB，总计不超 32 MiB | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-013-TC-24/` | PASS（隔离接线实测） |
| FM-013-TC-25 | FM-013-AC-17 | U04 | Contract · L | C31 cloud_material_append。自托管 · 按原文件和偏移上传，单块 256 KiB 上限 | 重传核对已写字节，错位、越界或异内容不覆盖 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-013-TC-25/` | PASS（隔离接线实测） |
| FM-013-TC-26 | FM-013-AC-18 | U04 | Contract · L | C32 cloud_material_status。自托管 · 查当前接收状态及各文件进度 | 断线后按服务器确认的位置续传 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-013-TC-26/` | PASS（隔离接线实测） |
| FM-013-TC-27 | FM-013-AC-19 | U04 | Contract · L | C33 cloud_material_finish。自托管 · 校验文件与清单并发布服务端文档身份及凭证 | 未完成材料不能创建 Work，响应丢失查原发布结果 | 再试错权限或重复调用，不得越权或新增重复效果 | `U04/FM-013-TC-27/` | PASS（隔离接线实测） |
| FM-013-TC-28 | FM-013-AC-20 | U04 | E2E · L | S6 发票 · 发票登记核对单。把这一批发票的金额、税额、销售方逐项列出。区分已入账的原件与上传队列，再说明哪些结果现在可以交付。 | 文档与原件版本可查，登记不等于解析已完成 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-013-TC-28/` | PASS（隔离接线实测） |
| FM-013-TC-29 | FM-013-AC-21 | U04 | E2E · L | S20 资料库 · 资料入库检查。请检查本批次两份原件的解析和绑定情况，给出文件名、版本和可引用范围。重复上传同名文件会怎样影响核算？ | 原件、版本与来源同一，解析缺失不进入可处理集合 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-013-TC-29/` | PASS（隔离接线实测） |
| FM-013-TC-30 | FM-013-AC-22 | U04 | E2E · L | S45 资料库 · 资料接收检查。我刚从手机选了一份文件。请告诉我登记、解析和绑定分别完成到哪一步，什么情况下才能让助手引用。 | 拍摄取消不增加登记，已提交可回查 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U04/FM-013-TC-30/` | PASS（隔离接线实测） |
| FM-013-TC-31 | FM-013-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「固定原件版本」的输入，保留原调用与目标身份 | 同名两版按 ID 及版本可区分 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-013-TC-31/` | PASS（隔离接线实测） |
| FM-013-TC-32 | FM-013-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「断点续传材料」的输入，保留原调用与目标身份 | 断开重连后已确认字节不重传且只导入一份 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-013-TC-32/` | PASS（隔离接线实测） |
| FM-013-TC-33 | FM-013-AC-04 | U03 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「限制网页上传」的输入，保留原调用与目标身份 | 取消拍照无上传请求，部分失败不清空成功项 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-013-TC-33/` | PASS（隔离接线实测） |
| FM-013-TC-34 | FM-013-AC-01 | U04 | Regression · R | 从基线入口重新驱动：沿用资料列表与队列行。接入获准的文件选择、浏览器上传和手机拍照。按文档与原件版本绑定解析产物，保留失败原因、重新选择和逐项结果。 | 同名两版均在，失败项可定位且不会污染可处理集合。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-013-TC-34/` | PASS（隔离接线实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-013-AC-01 | B · TC-01、R · TC-34 | 有版本的授权资料清单。同名两版均在，失败项可定位且不会污染可处理集合。 | `U01/FM-013-TC-01/` | PASS（隔离接线实测） |
| FM-013-AC-02 | T · TC-02、L · TC-31 | 同名两版按 ID 及版本可区分 | `U01/FM-013-TC-02/` | PASS（隔离接线实测） |
| FM-013-AC-03 | T · TC-03、L · TC-32 | 断开重连后已确认字节不重传且只导入一份 | `U02/FM-013-TC-03/` | PASS（隔离接线实测） |
| FM-013-AC-04 | T · TC-04、L · TC-33 | 取消拍照无上传请求，部分失败不清空成功项 | `U03/FM-013-TC-04/` | PASS（隔离接线实测） |
| FM-013-AC-05 | T · TC-05 | 移出台账不删除原件，失败版本不能进入可处理集合 | `U04/FM-013-TC-05/` | PASS（隔离接线实测） |
| FM-013-AC-06 | T · TC-06 | 将 B 的解析结果挂到 A 的旧版本，再取消一个未完成上传。两者均不得给 A 增加可核验版本。 | `U04/FM-013-TC-06/` | PASS（隔离接线实测） |
| FM-013-AC-07 | L · TC-07 | 同名两版均在，失败项可定位且不会污染可处理集合。 以文档 ID 和版本确认接收、解析、绑定。原始内容不可变，重试沿用原登记意图。 | `U04/FM-013-TC-07/` | PASS（隔离接线实测） |
| FM-013-AC-08 | P · TC-08 | 在原业务约束内测量每份原件的接收时间、峰值内存与确认偏移后的重传字节，对比同场景基线。 | `U04/FM-013-TC-08/` | PASS（隔离接线实测） |
| FM-013-AC-09 | T · TC-09、T · TC-22、T · TC-23 | 两个同名不同版本可分别读取。断流后先按原键确认接收，单个解析失败不重传已接受原件。 | `U01/FM-013-TC-09/` | PASS（隔离接线实测） |
| FM-013-AC-10 | T · TC-10、L · TC-11 | 同名两版及一次拍照取消，取消项没有上传回执 | `U03/FM-013-TC-10/` | PASS（隔离接线实测） |
| FM-013-AC-11 | T · TC-12、L · TC-13 | 接收单个原件。multipart 单文件。经办人必须带本人待办。每项独立回执，未解析不得绑定 | `U03/FM-013-TC-12/` | PASS（隔离接线实测） |
| FM-013-AC-12 | T · TC-14、L · TC-15 | 资料库。名称可重复，返回有权查看的版本 | `U03/FM-013-TC-14/` | PASS（隔离接线实测） |
| FM-013-AC-13 | T · TC-16、L · TC-17 | 查解析状态。版本不符拒绝。失败返回可重试原因 | `U03/FM-013-TC-16/` | PASS（隔离接线实测） |
| FM-013-AC-14 | T · TC-18、L · TC-19 | 重试解析。仅原失败版本，重试沿用原件，不重复登记 | `U03/FM-013-TC-18/` | PASS（隔离接线实测） |
| FM-013-AC-15 | T · TC-20、L · TC-21 | 移出台账。只解除台账可见关系，保留原件、历史与版本引用 | `U03/FM-013-TC-20/` | PASS（隔离接线实测） |
| FM-013-AC-16 | L · TC-24 | cloud_material_begin · 一个原件，必须含 parsed.json，2–6 文件，每个不超 10 MiB，总计不超 32 MiB | `U04/FM-013-TC-24/` | PASS（隔离接线实测） |
| FM-013-AC-17 | L · TC-25 | cloud_material_append · 重传核对已写字节，错位、越界或异内容不覆盖 | `U04/FM-013-TC-25/` | PASS（隔离接线实测） |
| FM-013-AC-18 | L · TC-26 | cloud_material_status · 断线后按服务器确认的位置续传 | `U04/FM-013-TC-26/` | PASS（隔离接线实测） |
| FM-013-AC-19 | L · TC-27 | cloud_material_finish · 未完成材料不能创建 Work，响应丢失查原发布结果 | `U04/FM-013-TC-27/` | PASS（隔离接线实测） |
| FM-013-AC-20 | L · TC-28 | S6 · 文档与原件版本可查，登记不等于解析已完成 | `U04/FM-013-TC-28/` | PASS（隔离接线实测） |
| FM-013-AC-21 | L · TC-29 | S20 · 原件、版本与来源同一，解析缺失不进入可处理集合 | `U04/FM-013-TC-29/` | PASS（隔离接线实测） |
| FM-013-AC-22 | L · TC-30 | S45 · 拍摄取消不增加登记，已提交可回查 | `U04/FM-013-TC-30/` | PASS（隔离接线实测） |

**本版回归。** 向 62 交接原件编号与票面版本。重复上传不能形成第二份可报销权益。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

**v2.2.8 交接复验。** 四端分别从桌面上传、B 端批量上传、C 端票据复核、手机拍照或上传进入。检查每批 12 份、单份 10 MiB 边界、类型与扩展名冲突、预览 URL 释放。原型不含真实识别或税务查验。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·发票、B 端·资料库、手机·资料库。核对 `registerDocument` 及 FM-013.01、FM-013.02、FM-013.03、FM-013.04、FM-013.05 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-013/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)、[FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)、[FM-029](../../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64)、[FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 仅在未来获授权的研发 Goal 中，采用本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 原件绑定结果不一致 | 将 B 的解析结果挂到 A 的旧版本，再取消一个未完成上传。两者均不得给 A 增加可核验版本。 | 暂停新导入，按原上传号对照已确认分块。回退入口前保留原始字节与已绑定版本 | 回放原输入，确认同名两版均在，失败项可定位且不会污染可处理集合。 |
| 上下游不兼容 | registerDocument 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 资料库、桌面导入与手机拍照交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 同名两版及一次拍照取消，取消项没有上传回执 |

暂停新导入，按原上传号对照已确认分块。回退入口前保留原始字节与已绑定版本。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-010、011、012、052 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G3 存储。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
