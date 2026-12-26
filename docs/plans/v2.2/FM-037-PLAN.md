# PLAN — 交付可逐项复核的研究报告与部分结果

> 任务 ID: FM-037 | 任务规格：[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [GitHub #72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72)（唯一 Issue） | 实施计划：[PLAN.md](./FM-037-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #176](https://github.com/ChaoDiDiaoAA/Flowmate/pull/176) · d245e1c<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L456) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane R · 研究负责人 · G6 四端 · 验证排位 32 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留报告引文的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 36、31。同轮隔离验证为 34。

- 目标：FM-037-AC-01 · 可追溯的授权报告。部分结论可辨认，失效引文不开放，重复确认不产生第二版。
- 不做：不盲重试保存、把旧报告按当前资料重新生成。
- 当前实现证据：[`packages/core/src/research/semantic-review.ts`](../../../packages/core/src/research/semantic-review.ts#L193) 的 `reviewResearchReport`（L193）。同时检查[关联引用 apps/composition.ts:256](../../../apps/composition.ts#L256)。 静态页可展开来源和审核记录。正式结论应有可查的证据，区分部分报告、拒绝、保存未知和已完成。
- 已确定方案：复用引文、限制、报告历史与导出。按原文区间和语义审核结果保存版本。财务端可复查全批次，经办人与手机只读取授权摘录和可见原件。
- 受理与结果：`reviewReport(researchId:Id, reportId:Id, revision:Rev, verdict:approve/reject) → Report`。拟议端口，非已实现声明。报告状态与证据版本、调用及审核绑定。经办人只能看到获准摘录。缺失来源标 partial，不能将待查回执当成已保存。
- 边界：伪造引用、来源改变、审核拒绝不能标成完成。仅在允许部分报告时明确缺口。保存响应丢失查询原版本，无权原文禁止打开。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“两张合计 339 元的票与两份引用、缺证报告和丢失保存响应”复核 reviewReport 能否满足原规格。依据、计划修订、保存调用和审核结果绑定同一版本。未知时查回执，不直接重跑。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-037 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-037-AC-01 | [原文 L30](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L30) | 可追溯的授权报告。部分结论可辨认，失效引文不开放，重复确认不产生第二版。 | U01、U02、U03 | TC-01、TC-27 |
| FM-037-AC-02 | [原文 L30](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L30) | 缺证为部分结果，不得伪装成获批全文 | U01 | TC-02、TC-25 |
| FM-037-AC-03 | [原文 L32](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L32) | 保存重放不增版本，摘录用户不可下载全文 | U02 | TC-03、TC-26 |
| FM-037-AC-04 | [原文 L96](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L96) | 旧报告不改变，失权来源不返回正文且末行可达 | U03 | TC-04 |
| FM-037-AC-05 | [原文 L99](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L99) | 撤销第二条引文权限后从手机直达原页。不能打开原文，报告必须能区分证据不足、审核拒绝和已保存状态。 | U03 | TC-05 |
| FM-037-AC-06 | [原文 L98](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L98) | 部分结论可辨认，失效引文不开放，重复确认不产生第二版。 依据、计划修订、保存调用和审核结果绑定同一版本。未知时查回执，不直接重跑。 | U03 | TC-06 |
| FM-037-AC-07 | [原文 L83](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L83) | 在原业务约束内测量报告加载及逐条引文定位耗时、导出文档页数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-037-AC-08 | [原文 L33](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L33) | 撤掉第二条引文权限，原文入口失效，旧报告其他引用可核验。重复保存不新增版本。 | U01、U02、U03 | TC-08、TC-19、TC-20 |
| FM-037-AC-09 | [原文 L86](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L86) | 删除证据后显示部分结果，摘录权限不能导出全文 | U03 | TC-09、TC-10 |
| FM-037-AC-10 | [原文 L49](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L49) | 报告版本。经办人只能读获准摘录 | U02、U03 | TC-11、TC-12 |
| FM-037-AC-11 | [原文 L50](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L50) | 结论与引文。撤权后不暴露原文。标出缺口和未决项 | U02、U03 | TC-13、TC-14 |
| FM-037-AC-12 | [原文 L51](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L51) | 审核与保存。拒审不作为正式结果，同调用不重复保存 | U02、U03 | TC-15、TC-16 |
| FM-037-AC-13 | [原文 L52](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L52) | 读取报告产物。只发放已有且获准的报告版本。摘录角色不得下载全文 | U02、U03 | TC-17、TC-18 |
| FM-037-AC-14 | [原文 L18](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L18) | S10 · 两张票与各自证据相符，缺件单独列出 | U03 | TC-21 |
| FM-037-AC-15 | [原文 L18](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L18) | S24 · 结论逐条对应引文，注明限制与待核实项 | U03 | TC-22 |
| FM-037-AC-16 | [原文 L18](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L18) | S38 · 只开放经办人获准摘录及引用 | U03 | TC-23 |
| FM-037-AC-17 | [原文 L18](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L18) | S50 · 手机两份引用均可定位或明确失权 | U03 | TC-24 |

**前端交接 · 桌面、B 端、C 端、手机 · 研究报告和引文**

- 组件化。拟用 `ClaimReader(claims:Claim[], report:Report, openCitation)`。阅读页保存原版本和滚动位置，退出撤销下载。组件只发动作，授权与持久状态由服务复核。
- 工程化。packages/ui/src/research-report/、apps/web/src/research-reports/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-037.01、FM-037.02、FM-037.03、FM-037.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。长报告逐项展开引文，手机检查滚动及正文溢出。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/research/research-reports.integration.test.ts` 中断言删除证据后显示部分结果，摘录权限不能导出全文。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md#L47)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-037.01 报告版本 | `GET /api/v1/research/{researchId}/reports` | 获权读者 · — | `Page` | `200 items:Report[] next:Cursor~` |
| FM-037.02 结论与引文 | `GET /api/v1/research/{researchId}/reports/{reportId}` | 获权读者 · — | `-` | `200 report:Report claims:Claim[]` |
| FM-037.03 审核与保存 | `POST /api/v1/research/{researchId}/reports/{reportId}/review` | 研究员 · K+V | `verdict:approve/reject reason:Reason` | `200 report:Report` |
| FM-037.04 读取报告产物 | `GET /api/v1/research/{researchId}/reports/{reportId}/content` | 获权读者 · — | `format:pdf/markdown` | `200 bytes:Binary` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71)、[FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) · [FM-036 计划](./FM-036-PLAN.md) | 可恢复的采集记录 | 中断恢复无重复副作用，越权与过期调用零新证据。 | `docs/verification/issue-FM-036/live/` |
| [FM-031](../../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) · [FM-031 计划](./FM-031-PLAN.md) | 按版本恢复的回答与证据 | 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 | `docs/verification/issue-FM-031/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 审核逐项结论 | [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) | W5 | FM-036、FM-031 | F01、F02、F08 | 01、02、07、08 | 1 |
| U02 · 生成获准产物 | [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) | W5 | U01 | F03、F04、F06、F08 | 01、03、07、08、10、11、12、13 | 2 |
| U03 · 按角色查看报告 | [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) | W5 | U02 | F05、F07、F08 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 36、31"]:::gate
  U01["U01 审核逐项结论"]:::a
  G --> U01
  U02["U02 生成获准产物"]:::a
  U01 --> U02
  U03["U03 按角色查看报告"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验审核逐项结论，缺 缺证为部分结果，不得伪装成获批全文 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)、[FM-034](../../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)、[FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：14 证据、31 历史 → 35–37 计划、采集和引文 → 49。单独研究快照和搜索预算。不复用个人记忆库。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：审核逐项结论 → 生成获准产物 → 按角色查看报告。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/research/synthesis-tools.ts`](../../../packages/core/src/research/synthesis-tools.ts#L18) | `readResearchEvidence` · U01 |
| F02 | 核对后修改 | [`packages/core/src/research/semantic-review.ts`](../../../packages/core/src/research/semantic-review.ts#L193) | `reviewResearchReport` · U01 |
| F03 | 核对后修改 | [`packages/core/src/research/export.ts`](../../../packages/core/src/research/export.ts#L87) | `queryResearchReportDocument` · U02 |
| F04 | 核对后修改 | [`apps/desktop/main/research-pdf.ts`](../../../apps/desktop/main/research-pdf.ts#L11) | `researchPrintHtml` · U02 |
| F05 | 拟新增目录 | `packages/ui/src/research-report/` | `ClaimReader` · U03 |
| F06 | 拟新增目录 | `apps/web-api/src/research-reports/` | `reviewReport` · U02 |
| F07 | 拟新增目录 | `apps/web/src/research-reports/` | `ClaimReader` · U03 |
| F08 | 拟新增文件 | `tests/research/research-reports.integration.test.ts` | `FM-037 行为用例` · U01、U02、U03 |

4 项已存在，4 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 审核逐项结论

- Depends on: 核对 FM-036、FM-031 和本章准入，留存 B 的原始退出码。
- AC: FM-037-AC-01、FM-037-AC-02、FM-037-AC-07、FM-037-AC-08。
- Files: F01、F02、F08 · `packages/core/src/research/synthesis-tools.ts`、`packages/core/src/research/semantic-review.ts`、`tests/research/research-reports.integration.test.ts`。核对 `readResearchEvidence`、`reviewResearchReport` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察审核逐项结论。静态页可展开来源和审核记录。正式结论应有可查的证据，区分部分报告、拒绝、保存未知和已完成。
- [x] Build：把金额、原文区间和调用号绑定到报告修订，标出证据不足与审核拒绝。核对 `reviewReport` 的现有与拟议字段，先加失败断言。
- [x] Observable result：缺证为部分结果，不得伪装成获批全文。
- [x] Unit：FM-037-TC-02，按 T 使用 `tests/research/research-reports.integration.test.ts`。缺证为部分结果，不得伪装成获批全文。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-037-TC-25。从「审核逐项结论」触发一次并观察「缺证为部分结果，不得伪装成获批全文」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测报告加载及逐条引文定位耗时、导出文档页数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，伪造引用、来源改变、审核拒绝不能标成完成。仅在允许部分报告时明确缺口。保存响应丢失查询原版本，无权原文禁止打开。 检查 U01/after。
- [x] Commit/PR：FM-037-U01「审核逐项结论」关联 FM-037，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 生成获准产物

- Depends on: FM-037-U01 的 缺证为部分结果，不得伪装成获批全文。
- AC: FM-037-AC-01、FM-037-AC-03、FM-037-AC-07、FM-037-AC-08、FM-037-AC-10、FM-037-AC-11、FM-037-AC-12、FM-037-AC-13。
- Files: F03、F04、F06、F08 · `packages/core/src/research/export.ts`、`apps/desktop/main/research-pdf.ts`、`apps/web-api/src/research-reports/`、`tests/research/research-reports.integration.test.ts`。核对 `queryResearchReportDocument`、`researchPrintHtml` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察生成获准产物。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按原审核版本导出并回查，岗位受限只给授权摘录。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：保存重放不增版本，摘录用户不可下载全文。
- [x] Unit：FM-037-TC-03，按 T 使用 `tests/research/research-reports.integration.test.ts`。保存重放不增版本，摘录用户不可下载全文。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-037-TC-26。从「生成获准产物」触发一次并观察「保存重放不增版本，摘录用户不可下载全文」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测报告加载及逐条引文定位耗时、导出文档页数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，依据、计划修订、保存调用和审核结果绑定同一版本。未知时查回执，不直接重跑。 检查 U02/after。
- [x] Commit/PR：FM-037-U02「生成获准产物」关联 FM-037，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 按角色查看报告

- Depends on: FM-037-U02 的 保存重放不增版本，摘录用户不可下载全文。
- AC: FM-037-AC-01、FM-037-AC-04、FM-037-AC-05、FM-037-AC-06、FM-037-AC-07、FM-037-AC-08、FM-037-AC-09、FM-037-AC-10、FM-037-AC-11、FM-037-AC-12、FM-037-AC-13、FM-037-AC-14、FM-037-AC-15、FM-037-AC-16、FM-037-AC-17。
- Files: F05、F07、F08 · `packages/ui/src/research-report/`、`apps/web/src/research-reports/`、`tests/research/research-reports.integration.test.ts`。按 `ClaimReader` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察按角色查看报告。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：展示报告历史与来源，撤掉第二条来源后从手机打开。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：旧报告不改变，失权来源不返回正文且末行可达。
- [x] Unit：FM-037-TC-04，按 T 使用 `tests/research/research-reports.integration.test.ts`。旧报告不改变，失权来源不返回正文且末行可达。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-037-TC-06。核对两票 339 元与税额 39 元，逐项展开引文和审核。去掉一份证据、模拟拒审和丢失保存响应，检查状态与版本数。手机核对两份引用、末行可见及撤权结果。修改新版计划后重开历史报告，来源版本不能被替换。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测报告加载及逐条引文定位耗时、导出文档页数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，撤销第二条引文权限后从手机直达原页。不能打开原文，报告必须能区分证据不足、审核拒绝和已保存状态。 检查 U03/after。
- [x] Commit/PR：FM-037-U03「按角色查看报告」关联 FM-037，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/research/reports.integration.test.ts`。核对 [`tests/core/research/reports.integration.test.ts`](../../../tests/core/research/reports.integration.test.ts#L73) 的 `records a coverage gap, reads one bounded supplementary passage and saves its evidence-backed report through the actual SDK`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/research/research-reports.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/research/research-reports.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 核对两票 339 元与税额 39 元，逐项展开引文和审核。去掉一份证据、模拟拒审和丢失保存响应，检查状态与版本数。手机核对两份引用、末行可见及撤权结果。修改新版计划后重开历史报告，来源版本不能被替换。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察报告加载及逐条引文定位耗时、导出文档页数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/research/reports.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两张合计 339 元的票与两份引用、缺证报告和丢失保存响应。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-037/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-037/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-037-TC-01 | FM-037-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「records a coverage gap, reads one bounded supplementary passage and saves its evidence-backed report through the actual SDK」与当前入口，记录输入与原始结果 | 现象可归到 reviewResearchReport 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-037-TC-01/` | 隔离验证，见记录 |
| FM-037-TC-02 | FM-037-AC-02 | U01 | Unit · T | 把金额、原文区间和调用号绑定到报告修订，标出证据不足与审核拒绝 | 缺证为部分结果，不得伪装成获批全文 | 核对审核逐项结论前后的输入、输出和对象数量 | `U01/FM-037-TC-02/` | 隔离验证，见记录 |
| FM-037-TC-03 | FM-037-AC-03 | U02 | Integration · T | 按原审核版本导出并回查，岗位受限只给授权摘录 | 保存重放不增版本，摘录用户不可下载全文 | 核对生成获准产物前后的输入、输出和对象数量 | `U02/FM-037-TC-03/` | 隔离验证，见记录 |
| FM-037-TC-04 | FM-037-AC-04 | U03 | Integration · T | 展示报告历史与来源，撤掉第二条来源后从手机打开 | 旧报告不改变，失权来源不返回正文且末行可达 | 核对按角色查看报告前后的输入、输出和对象数量 | `U03/FM-037-TC-04/` | 隔离验证，见记录 |
| FM-037-TC-05 | FM-037-AC-05 | U03 | Regression · T | 撤销第二条引文权限后从手机直达原页。不能打开原文，报告必须能区分证据不足、审核拒绝和已保存状态。 | 伪造引用、来源改变、审核拒绝不能标成完成。仅在允许部分报告时明确缺口。保存响应丢失查询原版本，无权原文禁止打开。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-037-TC-05/` | 隔离验证，见记录 |
| FM-037-TC-06 | FM-037-AC-06 | U03 | Live · L | 核对两票 339 元与税额 39 元，逐项展开引文和审核。去掉一份证据、模拟拒审和丢失保存响应，检查状态与版本数。手机核对两份引用、末行可见及撤权结果。修改新版计划后重开历史报告，来源版本不能被替换。 | 部分结论可辨认，失效引文不开放，重复确认不产生第二版。 | 撤销第二条引文权限后从手机直达原页。不能打开原文，报告必须能区分证据不足、审核拒绝和已保存状态。 | `U03/FM-037-TC-06/` | 隔离验证，见记录 |
| FM-037-TC-07 | FM-037-AC-07 | U03 | Performance · P | 报告加载及逐条引文定位耗时、导出文档页数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-037-TC-07/` | 已测候选，对照待验 |
| FM-037-TC-08 | FM-037-AC-08 | U01 | Contract · T | 核对 reviewReport(researchId:Id, reportId:Id, revision:Rev, verdict:approve/reject) → Report 的输入类型与响应分支。撤掉第二条引文权限，原文入口失效，旧报告其他引用可核验。重复保存不新增版本。 | 依据、计划修订、保存调用和审核结果绑定同一版本。未知时查回执，不直接重跑。 | 错误不能绕过 研究负责人 的写入边界 | `U01/FM-037-TC-08/` | 隔离验证，见记录 |
| FM-037-TC-09 | FM-037-AC-09 | U03 | UI · T | 研究报告和引文：openCitation，另触发取消或失权 | 删除证据后显示部分结果，摘录权限不能导出全文 | 阅读页保存原版本和滚动位置，退出撤销下载 | `U03/FM-037-TC-09/` | 隔离验证，见记录 |
| FM-037-TC-10 | FM-037-AC-09 | U03 | Live · L | 用真实终端复核 ClaimReader，记录对照变体、焦点、回退和重连 | FM-037.01、FM-037.02、FM-037.03、FM-037.04。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-037-TC-10/` | 隔离验证，见记录 |
| FM-037-TC-11 | FM-037-AC-10 | U02 | Contract · T | FM-037.01 GET /api/v1/research/{researchId}/reports。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 items:Report[] next:Cursor~。经办人只能读获准摘录 | 读取不新增业务记录 | `U02/FM-037-TC-11/` | 隔离验证，见记录 |
| FM-037-TC-12 | FM-037-AC-10 | U03 | Integration · L | FM-037.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-037-TC-12/` | 隔离验证，见记录 |
| FM-037-TC-13 | FM-037-AC-11 | U02 | Contract · T | FM-037.02 GET /api/v1/research/{researchId}/reports/{reportId}。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 report:Report claims:Claim[]。撤权后不暴露原文。标出缺口和未决项 | 读取不新增业务记录 | `U02/FM-037-TC-13/` | 隔离验证，见记录 |
| FM-037-TC-14 | FM-037-AC-11 | U03 | Integration · L | FM-037.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-037-TC-14/` | 隔离验证，见记录 |
| FM-037-TC-15 | FM-037-AC-12 | U02 | Contract · T | FM-037.03 POST /api/v1/research/{researchId}/reports/{reportId}/review。按原规格样例发送，角色为研究员，原请求键 K、当前版本 V | 200 report:Report。拒审不作为正式结果，同调用不重复保存 | 只允许受理该次意图 | `U02/FM-037-TC-15/` | 隔离验证，见记录 |
| FM-037-TC-16 | FM-037-AC-12 | U03 | Integration · L | FM-037.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-037-TC-16/` | 隔离验证，见记录 |
| FM-037-TC-17 | FM-037-AC-13 | U02 | Contract · T | FM-037.04 GET /api/v1/research/{researchId}/reports/{reportId}/content。按原规格样例发送，角色为获权读者，按登录或只读条件 | 200 bytes:Binary。只发放已有且获准的报告版本。摘录角色不得下载全文 | 读取不新增业务记录 | `U02/FM-037-TC-17/` | 隔离验证，见记录 |
| FM-037-TC-18 | FM-037-AC-13 | U03 | Integration · L | FM-037.04 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-037-TC-18/` | 隔离验证，见记录 |
| FM-037-TC-19 | FM-037-AC-08 | U03 | Contract · T | 由 window.flowmate.queryResearchReport 走 flowmate:query-research-report，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 报告引文 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-037-TC-19/` | 隔离验证，见记录 |
| FM-037-TC-20 | FM-037-AC-08 | U03 | Contract · T | 由 window.flowmate.exportResearchReport 走 flowmate:export-research-report，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 报告引文 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-037-TC-20/` | 隔离验证，见记录 |
| FM-037-TC-21 | FM-037-AC-14 | U03 | E2E · L | S10 深度研究 · 12 月采购票据交叉核查。请对 12 月两张采购发票做交叉研究。逐票复算金额，检查税额与销售方信息，给出带编号的原件依据和待补材料。 | 两张票与各自证据相符，缺件单独列出 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-037-TC-21/` | 隔离验证，见记录 |
| FM-037-TC-22 | FM-037-AC-15 | U03 | E2E · L | S24 深度研究 · 批次 07 · 交叉核查报告。请给财务负责人一份采购复核研究报告。用表格列出税额、合计和缺件，补充原件出处、研究限制及下一班的跟进事项。 | 结论逐条对应引文，注明限制与待核实项 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-037-TC-22/` | 隔离验证，见记录 |
| FM-037-TC-23 | FM-037-AC-16 | U03 | E2E · L | S38 深度研究 · 研究报告 · 经办摘录。请帮我读懂报告中与经办人有关的结论。列出每张票要核对的原文、页码和仍缺的信息，我需要回复给复核员。 | 只开放经办人获准摘录及引用 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-037-TC-23/` | 隔离验证，见记录 |
| FM-037-TC-24 | FM-037-AC-17 | U03 | E2E · L | S50 深度研究 · 采购研究 · 随身版。请把本次研究压缩成手机能直接交接的简报。保留金额对照、原件引用、最重要的缺口和下一步。 | 手机两份引用均可定位或明确失权 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-037-TC-24/` | 隔离验证，见记录 |
| FM-037-TC-25 | FM-037-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「审核逐项结论」的输入，保留原调用与目标身份 | 缺证为部分结果，不得伪装成获批全文 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-037-TC-25/` | 隔离验证，见记录 |
| FM-037-TC-26 | FM-037-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「生成获准产物」的输入，保留原调用与目标身份 | 保存重放不增版本，摘录用户不可下载全文 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-037-TC-26/` | 隔离验证，见记录 |
| FM-037-TC-27 | FM-037-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用引文、限制、报告历史与导出。按原文区间和语义审核结果保存版本。财务端可复查全批次，经办人与手机只读取授权摘录和可见原件。 | 部分结论可辨认，失效引文不开放，重复确认不产生第二版。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-037-TC-27/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-037-AC-01 | B · TC-01、R · TC-27 | 可追溯的授权报告。部分结论可辨认，失效引文不开放，重复确认不产生第二版。 | `U01/FM-037-TC-01/` | 隔离验证，见记录 |
| FM-037-AC-02 | T · TC-02、L · TC-25 | 缺证为部分结果，不得伪装成获批全文 | `U01/FM-037-TC-02/` | 隔离验证，见记录 |
| FM-037-AC-03 | T · TC-03、L · TC-26 | 保存重放不增版本，摘录用户不可下载全文 | `U02/FM-037-TC-03/` | 隔离验证，见记录 |
| FM-037-AC-04 | T · TC-04 | 旧报告不改变，失权来源不返回正文且末行可达 | `U03/FM-037-TC-04/` | 隔离验证，见记录 |
| FM-037-AC-05 | T · TC-05 | 撤销第二条引文权限后从手机直达原页。不能打开原文，报告必须能区分证据不足、审核拒绝和已保存状态。 | `U03/FM-037-TC-05/` | 隔离验证，见记录 |
| FM-037-AC-06 | L · TC-06 | 部分结论可辨认，失效引文不开放，重复确认不产生第二版。 依据、计划修订、保存调用和审核结果绑定同一版本。未知时查回执，不直接重跑。 | `U03/FM-037-TC-06/` | 隔离验证，见记录 |
| FM-037-AC-07 | P · TC-07 | 在原业务约束内测量报告加载及逐条引文定位耗时、导出文档页数，对比同场景基线。 | `U03/FM-037-TC-07/` | 已测候选，对照待验 |
| FM-037-AC-08 | T · TC-08、T · TC-19、T · TC-20 | 撤掉第二条引文权限，原文入口失效，旧报告其他引用可核验。重复保存不新增版本。 | `U01/FM-037-TC-08/` | 隔离验证，见记录 |
| FM-037-AC-09 | T · TC-09、L · TC-10 | 删除证据后显示部分结果，摘录权限不能导出全文 | `U03/FM-037-TC-09/` | 隔离验证，见记录 |
| FM-037-AC-10 | T · TC-11、L · TC-12 | 报告版本。经办人只能读获准摘录 | `U02/FM-037-TC-11/` | 隔离验证，见记录 |
| FM-037-AC-11 | T · TC-13、L · TC-14 | 结论与引文。撤权后不暴露原文。标出缺口和未决项 | `U02/FM-037-TC-13/` | 隔离验证，见记录 |
| FM-037-AC-12 | T · TC-15、L · TC-16 | 审核与保存。拒审不作为正式结果，同调用不重复保存 | `U02/FM-037-TC-15/` | 隔离验证，见记录 |
| FM-037-AC-13 | T · TC-17、L · TC-18 | 读取报告产物。只发放已有且获准的报告版本。摘录角色不得下载全文 | `U02/FM-037-TC-17/` | 隔离验证，见记录 |
| FM-037-AC-14 | L · TC-21 | S10 · 两张票与各自证据相符，缺件单独列出 | `U03/FM-037-TC-21/` | 隔离验证，见记录 |
| FM-037-AC-15 | L · TC-22 | S24 · 结论逐条对应引文，注明限制与待核实项 | `U03/FM-037-TC-22/` | 隔离验证，见记录 |
| FM-037-AC-16 | L · TC-23 | S38 · 只开放经办人获准摘录及引用 | `U03/FM-037-TC-23/` | 隔离验证，见记录 |
| FM-037-AC-17 | L · TC-24 | S50 · 手机两份引用均可定位或明确失权 | `U03/FM-037-TC-24/` | 隔离验证，见记录 |

**本版回归。** 保留报告引文的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·深度研究、B 端·深度研究、C 端·深度研究、手机·深度研究。核对 `reviewReport` 及 FM-037.01、FM-037.02、FM-037.03、FM-037.04 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-037/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 报告引文结果不一致 | 撤销第二条引文权限后从手机直达原页。不能打开原文，报告必须能区分证据不足、审核拒绝和已保存状态。 | 停止新发布，保留旧报告、引用版本与审核记录，撤回不合格下载权限 | 回放原输入，确认部分结论可辨认，失效引文不开放，重复确认不产生第二版。 |
| 上下游不兼容 | reviewReport 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 研究报告和引文交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 删除证据后显示部分结果，摘录权限不能导出全文 |

停止新发布，保留旧报告、引用版本与审核记录，撤回不合格下载权限。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G6 四端。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
