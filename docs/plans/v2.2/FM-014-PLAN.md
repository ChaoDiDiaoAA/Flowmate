# PLAN — 从台账与原件工作台定位证据和只读历史

> 任务 ID: FM-014 | 任务规格：[FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [GitHub #49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)（唯一 Issue） | 实施计划：[PLAN.md](./FM-014-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #135](https://github.com/ChaoDiDiaoAA/Flowmate/pull/135) · 695cfda<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L422) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W3 / Lane I · 发票业务负责人 · 随 W3 汇合（FM-022） · 验证排位 13 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 原件追溯显示经授权的申请状态。过期引用不能跳转到同名原件。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 13。同轮隔离验证为 19。

- 目标：FM-014-AC-01 · 按版本重开原件和处理历史。同一引用切换页面后位置不变，失权后原文不可见。
- 不做：不重新解析、裁决候选或恢复已撤销权限。
- 当前实现证据：[`packages/contracts/src/activity.ts`](../../../packages/contracts/src/activity.ts#L22) 的 `CandidateSnapshot`（L22）。同时检查[关联引用 packages/core/src/storage/repositories.ts:66](../../../packages/core/src/storage/repositories.ts#L66)。 原型能在票面、解析字段和处理记录间切换，需要确保历史引用不会跟随当前选票漂移。
- 已确定方案：复用原件缩放、字段高亮、票据选择和历史快照。按文档版本与页码读取，标出机器候选、人工修改和当前处置差异。
- 受理与结果：`readEvidence(actor:Principal, document:Doc, page:Id) → {text:Text, boxes:Box[]}`。拟议端口，非已实现声明。14 以 Doc 及页码读取授权原件，字段仅缩小定位范围。版本不符禁止回落最新页。保留人工可读与允许模型处理两类授权。
- 边界：原件版本缺失或失权时保留允许查看的记录并关闭原文入口，禁止自动跳到最新同名文件。查看历史不触发模型。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“A 销方区域、B 另一页及单独撤销的模型使用许可”复核 readEvidence 能否满足原规格。使用原文页、字段和版本定位，不根据当前选票重算历史。重开时重新鉴权。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-014 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-014-AC-01 | [原文 L30](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L30) | 按版本重开原件和处理历史。同一引用切换页面后位置不变，失权后原文不可见。 | U01、U02、U03 | TC-01、TC-27 |
| FM-014-AC-02 | [原文 L30](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L30) | 切到 B 再展开 A 引用仍定位 A | U01 | TC-02、TC-25 |
| FM-014-AC-03 | [原文 L32](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L32) | 失权后不返回正文，历史读取不创建运行 | U02 | TC-03、TC-26 |
| FM-014-AC-04 | [原文 L96](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L96) | 迟到页不覆盖新票，返回原列表位置稳定 | U03 | TC-04 |
| FM-014-AC-05 | [原文 L99](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L99) | 保留一个旧页码链接，更换选票并撤销旧票读取权。点击应显示失权，不返回原文，也不能跳到当前票同页。 | U03 | TC-05 |
| FM-014-AC-06 | [原文 L98](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L98) | 同一引用切换页面后位置不变，失权后原文不可见。 使用原文页、字段和版本定位，不根据当前选票重算历史。重开时重新鉴权。 | U03 | TC-06 |
| FM-014-AC-07 | [原文 L76](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L76) | 在原业务约束内测量连续翻页的图像解码时间、未释放 URL 和迟到渲染数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-014-AC-08 | [原文 L33](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L33) | 切换到 B 后展开 A 的引用，仍定位 A 的原版本。撤权重读无正文，运行数不变。 | U01、U02、U03 | TC-08、TC-17、TC-18 |
| FM-014-AC-09 | [原文 L79](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L79) | A 页迟到不覆盖 B，旧引用撤权后不可见 | U01、U03 | TC-09、TC-10 |
| FM-014-AC-10 | [原文 L49](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L49) | 原件证据。原件版本与页号必须匹配。撤销模型访问不撤销人工阅读 | U02、U03 | TC-11、TC-12 |
| FM-014-AC-11 | [原文 L50](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L50) | 读取原件。二进制通过授权流返回，不暴露文件路径 | U02、U03 | TC-13、TC-14 |
| FM-014-AC-12 | [原文 L51](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L51) | 复核历史。按历史序号读取。不得启动新运行 | U02、U03 | TC-15、TC-16 |
| FM-014-AC-13 | [原文 L85](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L85) | cloud_review_original · 只能取当前文档版本，错误页码和跨票拒绝 | U03 | TC-19 |
| FM-014-AC-14 | [原文 L86](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L86) | cloud_review_page · 原件与解析材料版本相符，来源变化不得沿用旧证据 | U03 | TC-20 |
| FM-014-AC-15 | [原文 L18](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L18) | S7 · 页码与原件版本匹配，点击证据能回原页 | U03 | TC-21 |
| FM-014-AC-16 | [原文 L18](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L18) | S8 · 回查处理链不产生新一次运行 | U03 | TC-22 |
| FM-014-AC-17 | [原文 L18](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L18) | S35 · 核对原页和字段，失权后不提供原内容 | U03 | TC-23 |
| FM-014-AC-18 | [原文 L18](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L18) | S48 · 放大引用后返回列表，原票身份不变 | U03 | TC-24 |

**前端交接 · 桌面、B 端、C 端、手机 · 原件工作台与证据定位**

- 组件化。拟用 `EvidenceViewer(document:Doc, page:Id, boxes:Box[], jumpToEvidence)`。阅读器按版本保存页码，取消上张图解码与请求。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/invoice-evidence.ts、apps/desktop/renderer/src/processing-history.tsx。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-014.01、FM-014.02、FM-014.03。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。连续放大翻页，记录解码时间与残留对象 URL。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/evidence-locator.integration.test.ts` 中断言A 页迟到不覆盖 B，旧引用撤权后不可见。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md#L47)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-014.01 原件证据 | `GET /api/v1/documents/{documentId}/pages/{page}` | 获权读者 · — | `version:Ver field?:Key` | `200 page:Id version:Ver text:Text boxes:Box[]` |
| FM-014.02 读取原件 | `GET /api/v1/documents/{documentId}/original` | 获权读者 · — | `version:Ver` | `200 bytes:Binary` |
| FM-014.03 复核历史 | `GET /api/v1/jobs/{jobId}/history` | 获权读者 · — | `Page` | `200 items:Candidate[] next:Cursor~` |

## 2. 任务依赖与交付顺序

[W3 · 单票与待办](../../architecture/DEVELOP.md#L322)。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 本项前置为 [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · [FM-013 计划](./FM-013-PLAN.md) | 有版本的授权资料清单 | 同名两版均在，失败项可定位且不会污染可处理集合。 | `docs/verification/issue-FM-013/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 从历史恢复定位 | [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) | W3 | FM-013 | F01、F02、F06 | 01、02、07、08、09 | 1 |
| U02 · 限制原件响应 | [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) | W3 | U01 | F05、F06 | 01、03、07、08、10、11、12 | 2 |
| U03 · 接入跨端阅读器 | [FM-014](../../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) | W3 | U02 | F03、F04、F06 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 13"]:::gate
  U01["U01 从历史恢复定位"]:::a
  G --> U01
  U02["U02 限制原件响应"]:::a
  U01 --> U02
  U03["U03 接入跨端阅读器"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验从历史恢复定位，缺 切到 B 再展开 A 引用仍定位 A 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-019](../../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：12 接收实验 → 13–17 版本、证据、候选、决定、交付 → F、B。独立材料根及导出目录。不改事项协调器。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：从历史恢复定位 → 限制原件响应 → 接入跨端阅读器。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/desktop/renderer/src/invoice-evidence.ts`](../../../apps/desktop/renderer/src/invoice-evidence.ts#L4) | `readInvoiceEvidence` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/processing-history.tsx`](../../../apps/desktop/renderer/src/processing-history.tsx#L33) | `ProcessingHistory` · U01 |
| F03 | 拟新增目录 | `packages/ui/src/evidence/` | `EvidenceViewer` · U03 |
| F04 | 拟新增目录 | `apps/web/src/evidence/` | `EvidenceViewer` · U03 |
| F05 | 拟新增目录 | `apps/web-api/src/evidence/` | `readEvidence` · U02 |
| F06 | 拟新增文件 | `tests/finance/evidence-locator.integration.test.ts` | `FM-014 行为用例` · U01、U02、U03 |

2 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 从历史恢复定位

- Depends on: 核对 FM-013 和本章准入，留存 B 的原始退出码。
- AC: FM-014-AC-01、FM-014-AC-02、FM-014-AC-07、FM-014-AC-08、FM-014-AC-09。
- Files: F01、F02、F06 · `apps/desktop/renderer/src/invoice-evidence.ts`、`apps/desktop/renderer/src/processing-history.tsx`、`tests/finance/evidence-locator.integration.test.ts`。核对 `readInvoiceEvidence`、`ProcessingHistory` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察从历史恢复定位。原型能在票面、解析字段和处理记录间切换，需要确保历史引用不会跟随当前选票漂移。
- [x] Build：以原文档版本、页码与字段恢复区域，分开人工查看和模型访问权。核对 `readEvidence` 的现有与拟议字段，先加失败断言。
- [x] Observable result：切到 B 再展开 A 引用仍定位 A。
- [x] Unit：FM-014-TC-02，按 T 使用 `tests/finance/evidence-locator.integration.test.ts`。切到 B 再展开 A 引用仍定位 A。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-014-TC-25。从「从历史恢复定位」触发一次并观察「切到 B 再展开 A 引用仍定位 A」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测连续翻页的图像解码时间、未释放 URL 和迟到渲染数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，原件版本缺失或失权时保留允许查看的记录并关闭原文入口，禁止自动跳到最新同名文件。查看历史不触发模型。 检查 U01/after。
- [x] Commit/PR：FM-014-U01「从历史恢复定位」关联 FM-014，常规，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 限制原件响应

- Depends on: FM-014-U01 的 切到 B 再展开 A 引用仍定位 A。
- AC: FM-014-AC-01、FM-014-AC-03、FM-014-AC-07、FM-014-AC-08、FM-014-AC-10、FM-014-AC-11、FM-014-AC-12。
- Files: F05、F06 · `apps/web-api/src/evidence/`、`tests/finance/evidence-locator.integration.test.ts`。以 `readEvidence` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察限制原件响应。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：逐次校验原件和版本权限，只输出获准坐标及内容。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：失权后不返回正文，历史读取不创建运行。
- [x] Unit：FM-014-TC-03，按 T 使用 `tests/finance/evidence-locator.integration.test.ts`。失权后不返回正文，历史读取不创建运行。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-014-TC-26。从「限制原件响应」触发一次并观察「失权后不返回正文，历史读取不创建运行」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测连续翻页的图像解码时间、未释放 URL 和迟到渲染数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，使用原文页、字段和版本定位，不根据当前选票重算历史。重开时重新鉴权。 检查 U02/after。
- [x] Commit/PR：FM-014-U02「限制原件响应」关联 FM-014，常规，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 接入跨端阅读器

- Depends on: FM-014-U02 的 失权后不返回正文，历史读取不创建运行。
- AC: FM-014-AC-01、FM-014-AC-04、FM-014-AC-05、FM-014-AC-06、FM-014-AC-07、FM-014-AC-08、FM-014-AC-09、FM-014-AC-10、FM-014-AC-11、FM-014-AC-12、FM-014-AC-13、FM-014-AC-14、FM-014-AC-15、FM-014-AC-16、FM-014-AC-17、FM-014-AC-18。
- Files: F03、F04、F06 · `packages/ui/src/evidence/`、`apps/web/src/evidence/`、`tests/finance/evidence-locator.integration.test.ts`。按 `EvidenceViewer` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察接入跨端阅读器。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按目标版本取消旧解码，手机保存列表位置并在退出回收预览。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：迟到页不覆盖新票，返回原列表位置稳定。
- [x] Unit：FM-014-TC-04，按 T 使用 `tests/finance/evidence-locator.integration.test.ts`。迟到页不覆盖新票，返回原列表位置稳定。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-014-TC-06。打开 A-001 销售方栏，切换 B-002 后重开旧引用，仍定位原页。手机放大再返回原列表。单独撤销模型访问时人工仍可按原授权查看，再撤销原件读取权限后重试，核对无原文返回、无新 Run、无新增候选。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测连续翻页的图像解码时间、未释放 URL 和迟到渲染数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，保留一个旧页码链接，更换选票并撤销旧票读取权。点击应显示失权，不返回原文，也不能跳到当前票同页。 检查 U03/after。
- [x] Commit/PR：FM-014-U03「接入跨端阅读器」关联 FM-014，常规，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/document-owner.integration.test.ts`。核对 [`tests/core/application/document-owner.integration.test.ts`](../../../tests/core/application/document-owner.integration.test.ts#L45) 的 `formal invoice import waits for its current owner and registration COMMIT`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/evidence-locator.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/evidence-locator.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 打开 A-001 销售方栏，切换 B-002 后重开旧引用，仍定位原页。手机放大再返回原列表。单独撤销模型访问时人工仍可按原授权查看，再撤销原件读取权限后重试，核对无原文返回、无新 Run、无新增候选。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察连续翻页的图像解码时间、未释放 URL 和迟到渲染数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/document-owner.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：A 销方区域、B 另一页及单独撤销的模型使用许可。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-014/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-014/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-014-TC-01 | FM-014-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「formal invoice import waits for its current owner and registration COMMIT」与当前入口，记录输入与原始结果 | 现象可归到 CandidateSnapshot 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-014-TC-01/` | PASS（隔离阅读实测） |
| FM-014-TC-02 | FM-014-AC-02 | U01 | Unit · T | 以原文档版本、页码与字段恢复区域，分开人工查看和模型访问权 | 切到 B 再展开 A 引用仍定位 A | 核对从历史恢复定位前后的输入、输出和对象数量 | `U01/FM-014-TC-02/` | PASS（隔离阅读实测） |
| FM-014-TC-03 | FM-014-AC-03 | U02 | Integration · T | 逐次校验原件和版本权限，只输出获准坐标及内容 | 失权后不返回正文，历史读取不创建运行 | 核对限制原件响应前后的输入、输出和对象数量 | `U02/FM-014-TC-03/` | PASS（隔离阅读实测） |
| FM-014-TC-04 | FM-014-AC-04 | U03 | Integration · T | 按目标版本取消旧解码，手机保存列表位置并在退出回收预览 | 迟到页不覆盖新票，返回原列表位置稳定 | 核对接入跨端阅读器前后的输入、输出和对象数量 | `U03/FM-014-TC-04/` | PASS（隔离阅读实测） |
| FM-014-TC-05 | FM-014-AC-05 | U03 | Regression · T | 保留一个旧页码链接，更换选票并撤销旧票读取权。点击应显示失权，不返回原文，也不能跳到当前票同页。 | 原件版本缺失或失权时保留允许查看的记录并关闭原文入口，禁止自动跳到最新同名文件。查看历史不触发模型。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-014-TC-05/` | PASS（隔离阅读实测） |
| FM-014-TC-06 | FM-014-AC-06 | U03 | Live · L | 打开 A-001 销售方栏，切换 B-002 后重开旧引用，仍定位原页。手机放大再返回原列表。单独撤销模型访问时人工仍可按原授权查看，再撤销原件读取权限后重试，核对无原文返回、无新 Run、无新增候选。 | 同一引用切换页面后位置不变，失权后原文不可见。 | 保留一个旧页码链接，更换选票并撤销旧票读取权。点击应显示失权，不返回原文，也不能跳到当前票同页。 | `U03/FM-014-TC-06/` | PASS（隔离阅读实测） |
| FM-014-TC-07 | FM-014-AC-07 | U03 | Performance · P | 连续翻页的图像解码时间、未释放 URL 和迟到渲染数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-014-TC-07/` | PASS（隔离阅读实测） |
| FM-014-TC-08 | FM-014-AC-08 | U01 | Contract · T | 核对 readEvidence(actor:Principal, document:Doc, page:Id) → {text:Text, boxes:Box[]} 的输入类型与响应分支。切换到 B 后展开 A 的引用，仍定位 A 的原版本。撤权重读无正文，运行数不变。 | 使用原文页、字段和版本定位，不根据当前选票重算历史。重开时重新鉴权。 | 错误不能绕过 发票业务负责人 的写入边界 | `U01/FM-014-TC-08/` | PASS（隔离阅读实测） |
| FM-014-TC-09 | FM-014-AC-09 | U01 | UI · T | 原件工作台与证据定位：jumpToEvidence，另触发取消或失权 | A 页迟到不覆盖 B，旧引用撤权后不可见 | 阅读器按版本保存页码，取消上张图解码与请求 | `U01/FM-014-TC-09/` | PASS（隔离阅读实测） |
| FM-014-TC-10 | FM-014-AC-09 | U03 | Live · L | 用真实终端复核 EvidenceViewer，记录对照变体、焦点、回退和重连 | FM-014.01、FM-014.02、FM-014.03。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-014-TC-10/` | PASS（隔离阅读实测） |
| FM-014-TC-11 | FM-014-AC-10 | U02 | Contract · T | FM-014.01 GET /api/v1/documents/{documentId}/pages/{page}。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 page:Id version:Ver text:Text boxes:Box[]。原件版本与页号必须匹配。撤销模型访问不撤销人工阅读 | 读取不新增业务记录 | `U02/FM-014-TC-11/` | PASS（隔离阅读实测） |
| FM-014-TC-12 | FM-014-AC-10 | U03 | Integration · L | FM-014.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-014-TC-12/` | PASS（隔离阅读实测） |
| FM-014-TC-13 | FM-014-AC-11 | U02 | Contract · T | FM-014.02 GET /api/v1/documents/{documentId}/original。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 bytes:Binary。二进制通过授权流返回，不暴露文件路径 | 读取不新增业务记录 | `U02/FM-014-TC-13/` | PASS（隔离阅读实测） |
| FM-014-TC-14 | FM-014-AC-11 | U03 | Integration · L | FM-014.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-014-TC-14/` | PASS（隔离阅读实测） |
| FM-014-TC-15 | FM-014-AC-12 | U02 | Contract · T | FM-014.03 GET /api/v1/jobs/{jobId}/history。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 items:Candidate[] next:Cursor~。按历史序号读取。不得启动新运行 | 读取不新增业务记录 | `U02/FM-014-TC-15/` | PASS（隔离阅读实测） |
| FM-014-TC-16 | FM-014-AC-12 | U03 | Integration · L | FM-014.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-014-TC-16/` | PASS（隔离阅读实测） |
| FM-014-TC-17 | FM-014-AC-08 | U03 | Contract · T | 由 window.flowmate.readDocumentPage 走 flowmate:read-document-page，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 证据定位 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-014-TC-17/` | PASS（隔离阅读实测） |
| FM-014-TC-18 | FM-014-AC-08 | U03 | Contract · T | 由 window.flowmate.readDocumentOriginal 走 flowmate:read-document-original，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 证据定位 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-014-TC-18/` | PASS（隔离阅读实测） |
| FM-014-TC-19 | FM-014-AC-13 | U03 | Contract · L | C45 cloud_review_original。自托管 · 按票及原件页读取受控图像 | 只能取当前文档版本，错误页码和跨票拒绝 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-014-TC-19/` | PASS（隔离阅读实测） |
| FM-014-TC-20 | FM-014-AC-14 | U03 | Contract · L | C46 cloud_review_page。自托管 · 按文档身份查看解析页和复核依据 | 原件与解析材料版本相符，来源变化不得沿用旧证据 | 再试错权限或重复调用，不得越权或新增重复效果 | `U03/FM-014-TC-20/` | PASS（隔离阅读实测） |
| FM-014-TC-21 | FM-014-AC-15 | U03 | E2E · L | S7 原件工作台 · 财务组 · 资料核查。帮我核对财务组目前能使用的票据和材料，列出来源、版本和金额。哪些内容可以作为新对话依据，哪些还要人工确认？ | 页码与原件版本匹配，点击证据能回原页 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-014-TC-21/` | PASS（隔离阅读实测） |
| FM-014-TC-22 | FM-014-AC-16 | U03 | E2E · L | S8 处理历史 · 单票处理轨迹。请追溯这张票从登记到当前处置的记录，区分机器生成和人工确认。若两个版本不同，说明应以哪一份为准。 | 回查处理链不产生新一次运行 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-014-TC-22/` | PASS（隔离阅读实测） |
| FM-014-TC-23 | FM-014-AC-17 | U03 | E2E · L | S35 票据复核 · 单票复核底稿。帮我把当前票的未税金额、税额和合计复算一遍。给我原件页码，再指出人工确认前还应检查的字段。 | 核对原页和字段，失权后不提供原内容 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-014-TC-23/` | PASS（隔离阅读实测） |
| FM-014-TC-24 | FM-014-AC-18 | U03 | E2E · L | S48 原件 · 原件定位卡。请定位这张票的销售方栏，列出对应页码、金额和缺失字段，方便我在手机上逐个核对。 | 放大引用后返回列表，原票身份不变 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-014-TC-24/` | PASS（隔离阅读实测） |
| FM-014-TC-25 | FM-014-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「从历史恢复定位」的输入，保留原调用与目标身份 | 切到 B 再展开 A 引用仍定位 A | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-014-TC-25/` | PASS（隔离阅读实测） |
| FM-014-TC-26 | FM-014-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「限制原件响应」的输入，保留原调用与目标身份 | 失权后不返回正文，历史读取不创建运行 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-014-TC-26/` | PASS（隔离阅读实测） |
| FM-014-TC-27 | FM-014-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用原件缩放、字段高亮、票据选择和历史快照。按文档版本与页码读取，标出机器候选、人工修改和当前处置差异。 | 同一引用切换页面后位置不变，失权后原文不可见。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-014-TC-27/` | PASS（隔离阅读实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-014-AC-01 | B · TC-01、R · TC-27 | 按版本重开原件和处理历史。同一引用切换页面后位置不变，失权后原文不可见。 | `U01/FM-014-TC-01/` | PASS（隔离阅读实测） |
| FM-014-AC-02 | T · TC-02、L · TC-25 | 切到 B 再展开 A 引用仍定位 A | `U01/FM-014-TC-02/` | PASS（隔离阅读实测） |
| FM-014-AC-03 | T · TC-03、L · TC-26 | 失权后不返回正文，历史读取不创建运行 | `U02/FM-014-TC-03/` | PASS（隔离阅读实测） |
| FM-014-AC-04 | T · TC-04 | 迟到页不覆盖新票，返回原列表位置稳定 | `U03/FM-014-TC-04/` | PASS（隔离阅读实测） |
| FM-014-AC-05 | T · TC-05 | 保留一个旧页码链接，更换选票并撤销旧票读取权。点击应显示失权，不返回原文，也不能跳到当前票同页。 | `U03/FM-014-TC-05/` | PASS（隔离阅读实测） |
| FM-014-AC-06 | L · TC-06 | 同一引用切换页面后位置不变，失权后原文不可见。 使用原文页、字段和版本定位，不根据当前选票重算历史。重开时重新鉴权。 | `U03/FM-014-TC-06/` | PASS（隔离阅读实测） |
| FM-014-AC-07 | P · TC-07 | 在原业务约束内测量连续翻页的图像解码时间、未释放 URL 和迟到渲染数，对比同场景基线。 | `U03/FM-014-TC-07/` | PASS（隔离阅读实测） |
| FM-014-AC-08 | T · TC-08、T · TC-17、T · TC-18 | 切换到 B 后展开 A 的引用，仍定位 A 的原版本。撤权重读无正文，运行数不变。 | `U01/FM-014-TC-08/` | PASS（隔离阅读实测） |
| FM-014-AC-09 | T · TC-09、L · TC-10 | A 页迟到不覆盖 B，旧引用撤权后不可见 | `U01/FM-014-TC-09/` | PASS（隔离阅读实测） |
| FM-014-AC-10 | T · TC-11、L · TC-12 | 原件证据。原件版本与页号必须匹配。撤销模型访问不撤销人工阅读 | `U02/FM-014-TC-11/` | PASS（隔离阅读实测） |
| FM-014-AC-11 | T · TC-13、L · TC-14 | 读取原件。二进制通过授权流返回，不暴露文件路径 | `U02/FM-014-TC-13/` | PASS（隔离阅读实测） |
| FM-014-AC-12 | T · TC-15、L · TC-16 | 复核历史。按历史序号读取。不得启动新运行 | `U02/FM-014-TC-15/` | PASS（隔离阅读实测） |
| FM-014-AC-13 | L · TC-19 | cloud_review_original · 只能取当前文档版本，错误页码和跨票拒绝 | `U03/FM-014-TC-19/` | PASS（隔离阅读实测） |
| FM-014-AC-14 | L · TC-20 | cloud_review_page · 原件与解析材料版本相符，来源变化不得沿用旧证据 | `U03/FM-014-TC-20/` | PASS（隔离阅读实测） |
| FM-014-AC-15 | L · TC-21 | S7 · 页码与原件版本匹配，点击证据能回原页 | `U03/FM-014-TC-21/` | PASS（隔离阅读实测） |
| FM-014-AC-16 | L · TC-22 | S8 · 回查处理链不产生新一次运行 | `U03/FM-014-TC-22/` | PASS（隔离阅读实测） |
| FM-014-AC-17 | L · TC-23 | S35 · 核对原页和字段，失权后不提供原内容 | `U03/FM-014-TC-23/` | PASS（隔离阅读实测） |
| FM-014-AC-18 | L · TC-24 | S48 · 放大引用后返回列表，原票身份不变 | `U03/FM-014-TC-24/` | PASS（隔离阅读实测） |

**本版回归。** 原件追溯显示经授权的申请状态。过期引用不能跳转到同名原件。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·原件工作台、桌面端·处理历史、C 端·票据复核、手机·原件。核对 `readEvidence` 及 FM-014.01、FM-014.02、FM-014.03 的入口、失败状态及验证接缝。
- 外环触发：W3 或大功能收口。[FM-022](../../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) 汇总，单列 `docs/verification/issue-FM-014/outer-loop/`。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-015](../../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)、[FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)、[FM-035](../../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 仅在未来获授权的研发 Goal 中，采用本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 证据定位结果不一致 | 保留一个旧页码链接，更换选票并撤销旧票读取权。点击应显示失权，不返回原文，也不能跳到当前票同页。 | 取消挂起读取并释放预览，恢复原只读查看器，保留历史引用及授权裁剪 | 回放原输入，确认同一引用切换页面后位置不变，失权后原文不可见。 |
| 上下游不兼容 | readEvidence 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 原件工作台与证据定位交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | A 页迟到不覆盖 B，旧引用撤权后不可见 |

取消挂起读取并释放预览，恢复原只读查看器，保留历史引用及授权裁剪。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-013 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。随 W3 汇合（FM-022）。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
