# PLAN — 让工作台与发票台账按同一业务口径汇总

> 任务 ID: FM-018 | 任务规格：[FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [GitHub #53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53)（唯一 Issue） | 实施计划：[PLAN.md](./FM-018-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #148](https://github.com/ChaoDiDiaoAA/Flowmate/pull/148) · 342cfd5<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L429) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane F · 发票业务负责人 · G5 批次 · 验证排位 18 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 台账读取 71 核实后的投影，审批中金额不算已支付。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 16。同轮隔离验证为 26。

- 目标：FM-018-AC-01 · 可重算的财务汇总。339 元票面不因接受变化，交付额随有效资格变化。
- 不做：不实现支付、记账或另建第二份台账。
- 当前实现证据：[`packages/core/src/jobs/service.ts`](../../../packages/core/src/jobs/service.ts#L37) 的 `createJobService`（L37）。同时检查[关联引用 apps/composition.ts:366](../../../apps/composition.ts#L366)。 团队工作台按已接受且未撤权统计，当前候选、票面和交付金额不能混算。
- 已确定方案：复用列表、状态筛选、明细跳转和金额分布。按票仅取当前有效版本，分别返回票面、当前候选及可交付金额。个人视图按权限缩小范围。
- 受理与结果：`summarize(actor:Principal, currency:Currency, workId?:Id) → Totals`。拟议端口，非已实现声明。台账将获准的 Job、当前候选与接受凭据按票合并，按币种独立计算，不汇总历史重复版。金额采用十进制定点。
- 边界：历史候选不叠加，隐藏列表不改业务原件。无权数据不能进入搜索结果、计数和小计。票面和修改结果不一致时明确差额。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“W07 双票、旧候选及不同币种过滤条件”复核 summarize 能否满足原规格。用每票唯一当前候选和有效接受凭据计算，不从可见行数或静态文字推导金额。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-018 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-018-AC-01 | [原文 L30](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L30) | 可重算的财务汇总。339 元票面不因接受变化，交付额随有效资格变化。 | U01、U02、U03 | TC-01、TC-19 |
| FM-018-AC-02 | [原文 L30](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L30) | 初始票面 339.00、税 39.00、候选 226.00、交付 0.00 | U01 | TC-02、TC-17 |
| FM-018-AC-03 | [原文 L32](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L32) | 分页前后总额相同，只有 B 获准时交付 226.00 | U02 | TC-03、TC-18 |
| FM-018-AC-04 | [原文 L74](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L74) | 过期页不覆盖新结果，撤销资格后金额按当前权限更新 | U03 | TC-04 |
| FM-018-AC-05 | [原文 L77](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L77) | 把已作废候选加入分页返回集并切换筛选。对照逐票记录，旧版不再计入当前候选，分页不改变整批金额。 | U03 | TC-05 |
| FM-018-AC-06 | [原文 L76](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L76) | 339 元票面不因接受变化，交付额随有效资格变化。 用每票唯一当前候选和有效接受凭据计算，不从可见行数或静态文字推导金额。 | U03 | TC-06 |
| FM-018-AC-07 | [原文 L61](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L61) | 在原业务约束内测量百票筛选 p95、查询次数与前后金额差值，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-018-AC-08 | [原文 L33](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L33) | 同批次分页、改筛选与重试后分母不重复，票面 339.00、税 39.00，交付从 0.00 变为 226.00。 | U01、U02、U03 | TC-08、TC-13 |
| FM-018-AC-09 | [原文 L64](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L64) | 换页合计不漂移，旧版候选不重复计入 | U03 | TC-09、TC-10 |
| FM-018-AC-10 | [原文 L48](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L48) | 台账及批次汇总。按授权筛选全集汇总后分页，每票仅计一次有效候选，跨币种分开查询 | U02、U03 | TC-11、TC-12 |
| FM-018-AC-11 | [原文 L18](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L18) | S19 · 339 元票面与 39 元税额可回算 | U03 | TC-14 |
| FM-018-AC-12 | [原文 L18](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L18) | S21 · 按币种和有效资格计算，历史候选不累计 | U03 | TC-15 |
| FM-018-AC-13 | [原文 L18](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L18) | S44 · 手机同一筛选金额与宽屏汇总相符 | U03 | TC-16 |

**前端交接 · 桌面、B 端、手机 · 团队工作台与移动台账**

- 组件化。拟用 `LedgerSummary(rows:LedgerItem[], totals:Totals, filterLedger)`。页面持有筛选与游标，废弃过期筛选响应。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/invoice-ledger/、apps/web/src/ledger/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-018.01。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。百票按页筛选，测请求数和局部行更新。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/finance/ledger-amounts.integration.test.ts` 中断言换页合计不漂移，旧版候选不重复计入。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md#L46)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-018.01 台账及批次汇总 | `GET /api/v1/ledger` | 财务 · — | `Page workId?:Id q?:Text currency:Currency` | `200 items:LedgerItem[] totals:Totals next:Cursor~` |

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-016](../../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) · [FM-016 计划](./FM-016-PLAN.md) | 可核验的人工决定 | 陈旧决定零写入，同一保存请求仅增加一个版本。 | `docs/verification/issue-FM-016/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 确定逐票口径 | [FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) | W4 | FM-016 | F01、F05 | 01、02、07、08 | 1 |
| U02 · 先授权汇总再分页 | [FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) | W4 | U01 | F04、F05 | 01、03、07、08、10 | 2 |
| U03 · 核对工作台与台账 | [FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) | W4 | U02 | F02、F03、F05 | 01、04、05、06、07、08、09、10、11、12、13 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 16"]:::gate
  U01["U01 确定逐票口径"]:::a
  G --> U01
  U02["U02 先授权汇总再分页"]:::a
  U01 --> U02
  U03["U03 核对工作台与台账"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验确定逐票口径，缺 初始票面 339.00、税 39.00、候选 226.00、交付 0.00 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-017](../../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)、[FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：16 有效决定 → 18 可复算汇总 → 27。只读候选与接受记录，禁止回写票面。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：确定逐票口径 → 先授权汇总再分页 → 核对工作台与台账。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `packages/core/src/jobs/invoice-ledger.ts` | `summarize` · U01 |
| F02 | 拟新增目录 | `apps/desktop/renderer/src/invoice-ledger/` | `LedgerSummary` · U03 |
| F03 | 拟新增目录 | `apps/web/src/ledger/` | `LedgerSummary` · U03 |
| F04 | 拟新增目录 | `apps/web-api/src/ledger/` | `summarize` · U02 |
| F05 | 拟新增文件 | `tests/finance/ledger-amounts.integration.test.ts` | `FM-018 行为用例` · U01、U02、U03 |

0 项已存在，5 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 确定逐票口径

- Depends on: 核对 FM-016 和本章准入，留存 B 的原始退出码。
- AC: FM-018-AC-01、FM-018-AC-02、FM-018-AC-07、FM-018-AC-08。
- Files: F01、F05 · `packages/core/src/jobs/invoice-ledger.ts`、`tests/finance/ledger-amounts.integration.test.ts`。以 `summarize` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察确定逐票口径。团队工作台按已接受且未撤权统计，当前候选、票面和交付金额不能混算。
- [x] Build：以当前有效候选和已接受且可交付版本分别求和，按币种分组。核对 `summarize` 的现有与拟议字段，先加失败断言。
- [x] Observable result：初始票面 339.00、税 39.00、候选 226.00、交付 0.00。
- [x] Unit：FM-018-TC-02，按 T 使用 `tests/finance/ledger-amounts.integration.test.ts`。初始票面 339.00、税 39.00、候选 226.00、交付 0.00。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-018-TC-17。从「确定逐票口径」触发一次并观察「初始票面 339.00、税 39.00、候选 226.00、交付 0.00」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测百票筛选 p95、查询次数与前后金额差值。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，历史候选不叠加，隐藏列表不改业务原件。无权数据不能进入搜索结果、计数和小计。票面和修改结果不一致时明确差额。 检查 U01/after。
- [x] Commit/PR：FM-018-U01「确定逐票口径」关联 FM-018，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 先授权汇总再分页

- Depends on: FM-018-U01 的 初始票面 339.00、税 39.00、候选 226.00、交付 0.00。
- AC: FM-018-AC-01、FM-018-AC-03、FM-018-AC-07、FM-018-AC-08、FM-018-AC-10。
- Files: F04、F05 · `apps/web-api/src/ledger/`、`tests/finance/ledger-amounts.integration.test.ts`。以 `summarize` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察先授权汇总再分页。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：使用同一筛选集生成总额与分页行，旧候选不能重复计入。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：分页前后总额相同，只有 B 获准时交付 226.00。
- [x] Unit：FM-018-TC-03，按 T 使用 `tests/finance/ledger-amounts.integration.test.ts`。分页前后总额相同，只有 B 获准时交付 226.00。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-018-TC-18。从「先授权汇总再分页」触发一次并观察「分页前后总额相同，只有 B 获准时交付 226.00」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测百票筛选 p95、查询次数与前后金额差值。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，用每票唯一当前候选和有效接受凭据计算，不从可见行数或静态文字推导金额。 检查 U02/after。
- [x] Commit/PR：FM-018-U02「先授权汇总再分页」关联 FM-018，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 核对工作台与台账

- Depends on: FM-018-U02 的 分页前后总额相同，只有 B 获准时交付 226.00。
- AC: FM-018-AC-01、FM-018-AC-04、FM-018-AC-05、FM-018-AC-06、FM-018-AC-07、FM-018-AC-08、FM-018-AC-09、FM-018-AC-10、FM-018-AC-11、FM-018-AC-12、FM-018-AC-13。
- Files: F02、F03、F05 · `apps/desktop/renderer/src/invoice-ledger/`、`apps/web/src/ledger/`、`tests/finance/ledger-amounts.integration.test.ts`。按 `LedgerSummary` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察核对工作台与台账。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：以原筛选和票号对齐两端明细，快速切换过滤条件。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：过期页不覆盖新结果，撤销资格后金额按当前权限更新。
- [x] Unit：FM-018-TC-04，按 T 使用 `tests/finance/ledger-amounts.integration.test.ts`。过期页不覆盖新结果，撤销资格后金额按当前权限更新。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-018-TC-06。用批次 07 检查票面 339 元、税额 39 元、当前候选 226 元、可交付 0 元。仅接受 B 后交付额为 226 元。增加旧版本并撤销交付权，复查各端明细及合计。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测百票筛选 p95、查询次数与前后金额差值。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，把已作废候选加入分页返回集并切换筛选。对照逐票记录，旧版不再计入当前候选，分页不改变整批金额。 检查 U03/after。
- [x] Commit/PR：FM-018-U03「核对工作台与台账」关联 FM-018，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/jobs-owner.integration.test.ts`。核对 [`tests/core/application/jobs-owner.integration.test.ts`](../../../tests/core/application/jobs-owner.integration.test.ts#L35) 的 `Job creation waits for its owner and keeps the original request across retries without another model`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/finance/ledger-amounts.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/ledger-amounts.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端与获准财务手机。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 用批次 07 检查票面 339 元、税额 39 元、当前候选 226 元、可交付 0 元。仅接受 B 后交付额为 226 元。增加旧版本并撤销交付权，复查各端明细及合计。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察百票筛选 p95、查询次数与前后金额差值。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/jobs-owner.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：W07 双票、旧候选及不同币种过滤条件。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-018/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-018/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-018-TC-01 | FM-018-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「Job creation waits for its owner and keeps the original request across retries without another model」与当前入口，记录输入与原始结果 | 现象可归到 createJobService 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-018-TC-01/` | 隔离验证，见记录 |
| FM-018-TC-02 | FM-018-AC-02 | U01 | Unit · T | 以当前有效候选和已接受且可交付版本分别求和，按币种分组 | 初始票面 339.00、税 39.00、候选 226.00、交付 0.00 | 核对确定逐票口径前后的输入、输出和对象数量 | `U01/FM-018-TC-02/` | 隔离验证，见记录 |
| FM-018-TC-03 | FM-018-AC-03 | U02 | Integration · T | 使用同一筛选集生成总额与分页行，旧候选不能重复计入 | 分页前后总额相同，只有 B 获准时交付 226.00 | 核对先授权汇总再分页前后的输入、输出和对象数量 | `U02/FM-018-TC-03/` | 隔离验证，见记录 |
| FM-018-TC-04 | FM-018-AC-04 | U03 | Integration · T | 以原筛选和票号对齐两端明细，快速切换过滤条件 | 过期页不覆盖新结果，撤销资格后金额按当前权限更新 | 核对核对工作台与台账前后的输入、输出和对象数量 | `U03/FM-018-TC-04/` | 隔离验证，见记录 |
| FM-018-TC-05 | FM-018-AC-05 | U03 | Regression · T | 把已作废候选加入分页返回集并切换筛选。对照逐票记录，旧版不再计入当前候选，分页不改变整批金额。 | 历史候选不叠加，隐藏列表不改业务原件。无权数据不能进入搜索结果、计数和小计。票面和修改结果不一致时明确差额。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-018-TC-05/` | 隔离验证，见记录 |
| FM-018-TC-06 | FM-018-AC-06 | U03 | Live · L | 用批次 07 检查票面 339 元、税额 39 元、当前候选 226 元、可交付 0 元。仅接受 B 后交付额为 226 元。增加旧版本并撤销交付权，复查各端明细及合计。 | 339 元票面不因接受变化，交付额随有效资格变化。 | 把已作废候选加入分页返回集并切换筛选。对照逐票记录，旧版不再计入当前候选，分页不改变整批金额。 | `U03/FM-018-TC-06/` | 隔离验证，见记录 |
| FM-018-TC-07 | FM-018-AC-07 | U03 | Performance · P | 百票筛选 p95、查询次数与前后金额差值。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-018-TC-07/` | 隔离验证，见记录 |
| FM-018-TC-08 | FM-018-AC-08 | U01 | Contract · T | 核对 summarize(actor:Principal, currency:Currency, workId?:Id) → Totals 的输入类型与响应分支。同批次分页、改筛选与重试后分母不重复，票面 339.00、税 39.00，交付从 0.00 变为 226.00。 | 用每票唯一当前候选和有效接受凭据计算，不从可见行数或静态文字推导金额。 | 错误不能绕过 发票业务负责人 的写入边界 | `U01/FM-018-TC-08/` | 隔离验证，见记录 |
| FM-018-TC-09 | FM-018-AC-09 | U03 | UI · T | 团队工作台与移动台账：filterLedger，另触发取消或失权 | 换页合计不漂移，旧版候选不重复计入 | 页面持有筛选与游标，废弃过期筛选响应 | `U03/FM-018-TC-09/` | 隔离验证，见记录 |
| FM-018-TC-10 | FM-018-AC-09 | U03 | Live · L | 用真实终端复核 LedgerSummary，记录对照变体、焦点、回退和重连 | FM-018.01。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-018-TC-10/` | 隔离验证，见记录 |
| FM-018-TC-11 | FM-018-AC-10 | U02 | Contract · T | FM-018.01 GET /api/v1/ledger。按原规格样例发送，角色为财务，按登录或只读条件 | 200 items:LedgerItem[] totals:Totals next:Cursor~。按授权筛选全集汇总后分页，每票仅计一次有效候选，跨币种分开查询 | 读取不新增业务记录 | `U02/FM-018-TC-11/` | 隔离验证，见记录 |
| FM-018-TC-12 | FM-018-AC-10 | U03 | Integration · L | FM-018.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-018-TC-12/` | 隔离验证，见记录 |
| FM-018-TC-13 | FM-018-AC-08 | U03 | Contract · T | 由 window.flowmate.listJobs 走 flowmate:list-jobs，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 台账汇总 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-018-TC-13/` | 隔离验证，见记录 |
| FM-018-TC-14 | FM-018-AC-11 | U03 | E2E · L | S19 工作台 · 财务组 · 批次 07 日报。请给出财务组今天的批次交接简报。按待补件、待复核、已接受拆开，并说明 ¥339.00 的票面总额里哪些能直接交付。 | 339 元票面与 39 元税额可回算 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-018-TC-14/` | 隔离验证，见记录 |
| FM-018-TC-15 | FM-018-AC-12 | U03 | E2E · L | S21 发票台账 · 采购台账余额表。核对 12 月采购台账。请区分票面总额、已生成候选金额和可导出金额，并解释没有进入可导出清单的原因。 | 按币种和有效资格计算，历史候选不累计 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-018-TC-15/` | 隔离验证，见记录 |
| FM-018-TC-16 | FM-018-AC-13 | U03 | E2E · L | S44 发票台账 · 随身台账。手机上帮我对一下本批次两张票的金额，列出票号和合计，再标出要回去核实的项目。 | 手机同一筛选金额与宽屏汇总相符 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-018-TC-16/` | 隔离验证，见记录 |
| FM-018-TC-17 | FM-018-AC-02 | U01 | Live · L | 在Windows Electron、B 端与获准财务手机只驱动「确定逐票口径」的输入，保留原调用与目标身份 | 初始票面 339.00、税 39.00、候选 226.00、交付 0.00 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-018-TC-17/` | 隔离验证，见记录 |
| FM-018-TC-18 | FM-018-AC-03 | U02 | Live · L | 在Windows Electron、B 端与获准财务手机只驱动「先授权汇总再分页」的输入，保留原调用与目标身份 | 分页前后总额相同，只有 B 获准时交付 226.00 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-018-TC-18/` | 隔离验证，见记录 |
| FM-018-TC-19 | FM-018-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用列表、状态筛选、明细跳转和金额分布。按票仅取当前有效版本，分别返回票面、当前候选及可交付金额。个人视图按权限缩小范围。 | 339 元票面不因接受变化，交付额随有效资格变化。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-018-TC-19/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-018-AC-01 | B · TC-01、R · TC-19 | 可重算的财务汇总。339 元票面不因接受变化，交付额随有效资格变化。 | `U01/FM-018-TC-01/` | 隔离验证，见记录 |
| FM-018-AC-02 | T · TC-02、L · TC-17 | 初始票面 339.00、税 39.00、候选 226.00、交付 0.00 | `U01/FM-018-TC-02/` | 隔离验证，见记录 |
| FM-018-AC-03 | T · TC-03、L · TC-18 | 分页前后总额相同，只有 B 获准时交付 226.00 | `U02/FM-018-TC-03/` | 隔离验证，见记录 |
| FM-018-AC-04 | T · TC-04 | 过期页不覆盖新结果，撤销资格后金额按当前权限更新 | `U03/FM-018-TC-04/` | 隔离验证，见记录 |
| FM-018-AC-05 | T · TC-05 | 把已作废候选加入分页返回集并切换筛选。对照逐票记录，旧版不再计入当前候选，分页不改变整批金额。 | `U03/FM-018-TC-05/` | 隔离验证，见记录 |
| FM-018-AC-06 | L · TC-06 | 339 元票面不因接受变化，交付额随有效资格变化。 用每票唯一当前候选和有效接受凭据计算，不从可见行数或静态文字推导金额。 | `U03/FM-018-TC-06/` | 隔离验证，见记录 |
| FM-018-AC-07 | P · TC-07 | 在原业务约束内测量百票筛选 p95、查询次数与前后金额差值，对比同场景基线。 | `U03/FM-018-TC-07/` | 隔离验证，见记录 |
| FM-018-AC-08 | T · TC-08、T · TC-13 | 同批次分页、改筛选与重试后分母不重复，票面 339.00、税 39.00，交付从 0.00 变为 226.00。 | `U01/FM-018-TC-08/` | 隔离验证，见记录 |
| FM-018-AC-09 | T · TC-09、L · TC-10 | 换页合计不漂移，旧版候选不重复计入 | `U03/FM-018-TC-09/` | 隔离验证，见记录 |
| FM-018-AC-10 | T · TC-11、L · TC-12 | 台账及批次汇总。按授权筛选全集汇总后分页，每票仅计一次有效候选，跨币种分开查询 | `U02/FM-018-TC-11/` | 隔离验证，见记录 |
| FM-018-AC-11 | L · TC-14 | S19 · 339 元票面与 39 元税额可回算 | `U03/FM-018-TC-14/` | 隔离验证，见记录 |
| FM-018-AC-12 | L · TC-15 | S21 · 按币种和有效资格计算，历史候选不累计 | `U03/FM-018-TC-15/` | 隔离验证，见记录 |
| FM-018-AC-13 | L · TC-16 | S44 · 手机同一筛选金额与宽屏汇总相符 | `U03/FM-018-TC-16/` | 隔离验证，见记录 |

**本版回归。** 台账读取 71 核实后的投影，审批中金额不算已支付。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：B 端·工作台、B 端·发票台账、手机·发票台账。核对 `summarize` 及 FM-018.01 的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-018/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 台账汇总结果不一致 | 把已作废候选加入分页返回集并切换筛选。对照逐票记录，旧版不再计入当前候选，分页不改变整批金额。 | 停止使用错误汇总，恢复逐票原始读数并按生效版本重算。禁止回写票据 | 回放原输入，确认339 元票面不因接受变化，交付额随有效资格变化。 |
| 上下游不兼容 | summarize 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 团队工作台与移动台账交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 换页合计不漂移，旧版候选不重复计入 |

停止使用错误汇总，恢复逐票原始读数并按生效版本重算。禁止回写票据。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
