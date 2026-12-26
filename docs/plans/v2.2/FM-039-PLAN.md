# PLAN — 发布提示词新版本并保留原运行资源快照

> 任务 ID: FM-039 | 任务规格：[FM-039](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [GitHub #74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74)（唯一 Issue） | 实施计划：[PLAN.md](./FM-039-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #152](https://github.com/ChaoDiDiaoAA/Flowmate/pull/152) · 8f96c28<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L433) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane P · 资源与执行负责人 · G6 四端 · 验证排位 20 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留提示版本的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 10。同轮隔离验证为 40。

- 目标：FM-039-AC-01 · 可回查的指令版本。并发发布只有匹配修订号的命令有效，旧运行可重放。
- 不做：不自动改写正式提示词、批量重跑历史。
- 当前实现证据：[`packages/core/src/prompt-templates.ts`](../../../packages/core/src/prompt-templates.ts#L10) 的 `createInputDefinitions`（L10）。同时检查[关联引用 apps/composition.ts:291](../../../apps/composition.ts#L291)。 静态页面支持编辑、预览和撤销。正式发布需区分未保存内容、获准版本与本次实际调用。
- 已确定方案：复用差异对照与输入预览。发布前校验引用资源、版本与角色，发布后只让新输入选用新版。当前运行保留受理时的资源引用。
- 受理与结果：`publishPrompt(promptId:Key, base:Key, body:Prompt) → PromptVersion`。拟议端口，非已实现声明。已有输入定义和运行资源快照作为读取依据。发布前验证依赖与当前修订。预览仅比较草稿和基线，不对历史运行重新装配。
- 边界：空内容、无权发布、过时编辑或所引用资源失效均拒绝。撤销草稿不删除已发布版本，历史回答不得按新版重算。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：用“同一原版指令、两窗口、失效技能引用和旧运行”复核 publishPrompt 能否满足原规格。预览、草稿和发布版本分离。保留本次已确认的资源集合。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-039 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-039-AC-01 | [原文 L30](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L30) | 可回查的指令版本。并发发布只有匹配修订号的命令有效，旧运行可重放。 | U01、U02、U03 | TC-01、TC-23 |
| FM-039-AC-02 | [原文 L30](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L30) | 空内容或失效资源被拒，预览不改变生效版本 | U01 | TC-02、TC-21 |
| FM-039-AC-03 | [原文 L32](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L32) | 旧任务不因优化或新发布而发生内容漂移 | U02 | TC-03、TC-22 |
| FM-039-AC-04 | [原文 L90](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L90) | 只产生一个新版本，后续输入才启用 | U03 | TC-04 |
| FM-039-AC-05 | [原文 L93](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L93) | 两名编辑者基于同一修订发布不同内容。后提交者得到冲突，已运行任务的资源引用不发生变化。 | U03 | TC-05 |
| FM-039-AC-06 | [原文 L92](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L92) | 并发发布只有匹配修订号的命令有效，旧运行可重放。 预览、草稿和发布版本分离。保留本次已确认的资源集合。 | U03 | TC-06 |
| FM-039-AC-07 | [原文 L77](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L77) | 在原业务约束内测量长文本预览延迟与每轮有效发布数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-039-AC-08 | [原文 L33](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L33) | 两个编辑者以同一版提交，后者 412。旧运行仍读取旧提示词，后续请求才绑定新版本。 | U01、U03 | TC-08、TC-17、TC-18 |
| FM-039-AC-09 | [原文 L80](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L80) | 并发发布仅一方成功，历史快照稳定 | U02、U03 | TC-09、TC-10 |
| FM-039-AC-10 | [原文 L50](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L50) | 查提示词版本。显示原授权版本 | U01、U03 | TC-11、TC-12 |
| FM-039-AC-11 | [原文 L51](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L51) | 对照草稿。只读差异，禁止自动发布 | U01、U03 | TC-13、TC-14 |
| FM-039-AC-12 | [原文 L52](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L52) | 发布新版。先验证依赖与角色，旧运行引用不变 | U01、U03 | TC-15、TC-16 |
| FM-039-AC-13 | [原文 L18](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L18) | S14 · 先预览草稿，明确批准后才发布 | U03 | TC-19 |
| FM-039-AC-14 | [原文 L18](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L18) | S29 · 对比原发布版本，旧运行引用不改 | U03 | TC-20 |

**前端交接 · 桌面、B 端 · 提示词预览与发布**

- 组件化。拟用 `PromptVersions(versions:PromptVersion[], dirty:boolean, publish)`。编辑器持有版本差异，取消预览释放请求。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/prompt.tsx、apps/desktop/renderer/src/prompt-optimizer.tsx。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-039.01、FM-039.02、FM-039.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。比较长文本新旧版本，测预览输入延迟与请求量。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/resources/prompt-publication.integration.test.ts` 中断言并发发布仅一方成功，历史快照稳定。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md#L48)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-039.01 查提示词版本 | `GET /api/v1/prompts/{promptId}/versions` | 配置员 · — | `Page` | `200 items:PromptVersion[] next:Cursor~` |
| FM-039.02 对照草稿 | `POST /api/v1/prompts/{promptId}/preview` | 配置员 · — | `base:Key body:Prompt` | `200 before:Prompt after:Prompt` |
| FM-039.03 发布新版 | `POST /api/v1/prompts/{promptId}/versions` | 配置员 · K+V | `base:Key body:Prompt` | `201 version:Key rev:Rev` |

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · [FM-010 计划](./FM-010-PLAN.md) | 可复用的对象权限判断 | 相同票号在不同主体下只返回获准字段。 | `docs/verification/issue-FM-010/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 解析资源基线 | [FM-039](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) | W4 | FM-010 | F01、F05、F06 | 01、02、07、08、10、11、12 | 1 |
| U02 · 保护草稿与快照 | [FM-039](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) | W4 | U01 | F02、F03、F06 | 01、03、07、09 | 2 |
| U03 · 按修订发布 | [FM-039](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) | W4 | U02 | F04、F06 | 01、04、05、06、07、08、09、10、11、12、13、14 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 10"]:::gate
  U01["U01 解析资源基线"]:::a
  G --> U01
  U02["U02 保护草稿与快照"]:::a
  U01 --> U02
  U03["U03 按修订发布"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验解析资源基线，缺 空内容或失效资源被拒，预览不改变生效版本 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-038](../../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)、[FM-040](../../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：10 权限 → 39 已发布版本 → 49。58 负责版本资源续传。。隔离资源目录，不改运行中快照。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：解析资源基线 → 保护草稿与快照 → 按修订发布。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/prompt-templates.ts`](../../../packages/core/src/prompt-templates.ts#L10) | `createInputDefinitions` · U01 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/prompt.tsx`](../../../apps/desktop/renderer/src/prompt.tsx#L7) | `ResourceFile` · U02 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/prompt-optimizer.tsx`](../../../apps/desktop/renderer/src/prompt-optimizer.tsx#L8) | `PromptOptimizer` · U02 |
| F04 | 拟新增目录 | `apps/web/src/prompts/` | `PromptVersions` · U03 |
| F05 | 拟新增目录 | `apps/web-api/src/prompts/` | `publishPrompt` · U01 |
| F06 | 拟新增文件 | `tests/resources/prompt-publication.integration.test.ts` | `FM-039 行为用例` · U01、U02、U03 |

3 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 解析资源基线

- Depends on: 核对 FM-010 和本章准入，留存 B 的原始退出码。
- AC: FM-039-AC-01、FM-039-AC-02、FM-039-AC-07、FM-039-AC-08、FM-039-AC-10、FM-039-AC-11、FM-039-AC-12。
- Files: F01、F05、F06 · `packages/core/src/prompt-templates.ts`、`apps/web-api/src/prompts/`、`tests/resources/prompt-publication.integration.test.ts`。核对 `createInputDefinitions` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察解析资源基线。静态页面支持编辑、预览和撤销。正式发布需区分未保存内容、获准版本与本次实际调用。
- [x] Build：预览绑定原版与当前资源授权，生成前后差异但不发布。核对 `publishPrompt` 的现有与拟议字段，先加失败断言。
- [x] Observable result：空内容或失效资源被拒，预览不改变生效版本。
- [x] Unit：FM-039-TC-02，按 T 使用 `tests/resources/prompt-publication.integration.test.ts`。空内容或失效资源被拒，预览不改变生效版本。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-039-TC-21。从「解析资源基线」触发一次并观察「空内容或失效资源被拒，预览不改变生效版本」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测长文本预览延迟与每轮有效发布数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，空内容、无权发布、过时编辑或所引用资源失效均拒绝。撤销草稿不删除已发布版本，历史回答不得按新版重算。 检查 U01/after。
- [x] Commit/PR：FM-039-U01「解析资源基线」关联 FM-039，常规，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 保护草稿与快照

- Depends on: FM-039-U01 的 空内容或失效资源被拒，预览不改变生效版本。
- AC: FM-039-AC-01、FM-039-AC-03、FM-039-AC-07、FM-039-AC-09。
- Files: F02、F03、F06 · `apps/desktop/renderer/src/prompt.tsx`、`apps/desktop/renderer/src/prompt-optimizer.tsx`、`tests/resources/prompt-publication.integration.test.ts`。核对 `ResourceFile`、`PromptOptimizer` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察保护草稿与快照。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：优化建议只写草稿，取消后恢复原文并允许读取原运行引用。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：旧任务不因优化或新发布而发生内容漂移。
- [x] Unit：FM-039-TC-03，按 T 使用 `tests/resources/prompt-publication.integration.test.ts`。旧任务不因优化或新发布而发生内容漂移。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-039-TC-22。从「保护草稿与快照」触发一次并观察「旧任务不因优化或新发布而发生内容漂移」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测长文本预览延迟与每轮有效发布数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，预览、草稿和发布版本分离。保留本次已确认的资源集合。 检查 U02/after。
- [x] Commit/PR：FM-039-U02「保护草稿与快照」关联 FM-039，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 按修订发布

- Depends on: FM-039-U02 的 旧任务不因优化或新发布而发生内容漂移。
- AC: FM-039-AC-01、FM-039-AC-04、FM-039-AC-05、FM-039-AC-06、FM-039-AC-07、FM-039-AC-08、FM-039-AC-09、FM-039-AC-10、FM-039-AC-11、FM-039-AC-12、FM-039-AC-13、FM-039-AC-14。
- Files: F04、F06 · `apps/web/src/prompts/`、`tests/resources/prompt-publication.integration.test.ts`。按 `PromptVersions` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察按修订发布。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：两窗口从相同版本提交，后到者保留本地修改并获取当前版。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：只产生一个新版本，后续输入才启用。
- [x] Unit：FM-039-TC-04，按 T 使用 `tests/resources/prompt-publication.integration.test.ts`。只产生一个新版本，后续输入才启用。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-039-TC-06。打开缺件指令旧版，用相同材料预览新旧两版。另一个窗口先发布，在旧窗口提交应得冲突。重新打开旧运行核对版本与原文，下一次新输入才采用新版。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测长文本预览延迟与每轮有效发布数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，两名编辑者基于同一修订发布不同内容。后提交者得到冲突，已运行任务的资源引用不发生变化。 检查 U03/after。
- [x] Commit/PR：FM-039-U03「按修订发布」关联 FM-039，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/resources/flat-prompt.integration.test.ts`。核对 [`tests/core/resources/flat-prompt.integration.test.ts`](../../../tests/core/resources/flat-prompt.integration.test.ts#L11) 的 `loads one flat Prompt author package without changing its version or fixed bundle identity`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/resources/prompt-publication.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/resources/prompt-publication.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 打开缺件指令旧版，用相同材料预览新旧两版。另一个窗口先发布，在旧窗口提交应得冲突。重新打开旧运行核对版本与原文，下一次新输入才采用新版。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察长文本预览延迟与每轮有效发布数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/resources/flat-prompt.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一原版指令、两窗口、失效技能引用和旧运行。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-039/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-039/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-039-TC-01 | FM-039-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「loads one flat Prompt author package without changing its version or fixed bundle identity」与当前入口，记录输入与原始结果 | 现象可归到 createInputDefinitions 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-039-TC-01/` | 隔离验证，见记录 |
| FM-039-TC-02 | FM-039-AC-02 | U01 | Unit · T | 预览绑定原版与当前资源授权，生成前后差异但不发布 | 空内容或失效资源被拒，预览不改变生效版本 | 核对解析资源基线前后的输入、输出和对象数量 | `U01/FM-039-TC-02/` | 隔离验证，见记录 |
| FM-039-TC-03 | FM-039-AC-03 | U02 | Integration · T | 优化建议只写草稿，取消后恢复原文并允许读取原运行引用 | 旧任务不因优化或新发布而发生内容漂移 | 核对保护草稿与快照前后的输入、输出和对象数量 | `U02/FM-039-TC-03/` | 隔离验证，见记录 |
| FM-039-TC-04 | FM-039-AC-04 | U03 | Integration · T | 两窗口从相同版本提交，后到者保留本地修改并获取当前版 | 只产生一个新版本，后续输入才启用 | 核对按修订发布前后的输入、输出和对象数量 | `U03/FM-039-TC-04/` | 隔离验证，见记录 |
| FM-039-TC-05 | FM-039-AC-05 | U03 | Regression · T | 两名编辑者基于同一修订发布不同内容。后提交者得到冲突，已运行任务的资源引用不发生变化。 | 空内容、无权发布、过时编辑或所引用资源失效均拒绝。撤销草稿不删除已发布版本，历史回答不得按新版重算。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-039-TC-05/` | 隔离验证，见记录 |
| FM-039-TC-06 | FM-039-AC-06 | U03 | Live · L | 打开缺件指令旧版，用相同材料预览新旧两版。另一个窗口先发布，在旧窗口提交应得冲突。重新打开旧运行核对版本与原文，下一次新输入才采用新版。 | 并发发布只有匹配修订号的命令有效，旧运行可重放。 | 两名编辑者基于同一修订发布不同内容。后提交者得到冲突，已运行任务的资源引用不发生变化。 | `U03/FM-039-TC-06/` | 隔离验证，见记录 |
| FM-039-TC-07 | FM-039-AC-07 | U03 | Performance · P | 长文本预览延迟与每轮有效发布数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-039-TC-07/` | 隔离验证，见记录 |
| FM-039-TC-08 | FM-039-AC-08 | U01 | Contract · T | 核对 publishPrompt(promptId:Key, base:Key, body:Prompt) → PromptVersion 的输入类型与响应分支。两个编辑者以同一版提交，后者 412。旧运行仍读取旧提示词，后续请求才绑定新版本。 | 预览、草稿和发布版本分离。保留本次已确认的资源集合。 | 错误不能绕过 资源与执行负责人 的写入边界 | `U01/FM-039-TC-08/` | 隔离验证，见记录 |
| FM-039-TC-09 | FM-039-AC-09 | U02 | UI · T | 提示词预览与发布：publish，另触发取消或失权 | 并发发布仅一方成功，历史快照稳定 | 编辑器持有版本差异，取消预览释放请求 | `U02/FM-039-TC-09/` | 隔离验证，见记录 |
| FM-039-TC-10 | FM-039-AC-09 | U03 | Live · L | 用真实终端复核 PromptVersions，记录对照变体、焦点、回退和重连 | FM-039.01、FM-039.02、FM-039.03。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-039-TC-10/` | 隔离验证，见记录 |
| FM-039-TC-11 | FM-039-AC-10 | U01 | Contract · T | FM-039.01 GET /api/v1/prompts/{promptId}/versions。按原规格样例发送，角色为配置员，按登录或只读条件 | 200 items:PromptVersion[] next:Cursor~。显示原授权版本 | 读取不新增业务记录 | `U01/FM-039-TC-11/` | 隔离验证，见记录 |
| FM-039-TC-12 | FM-039-AC-10 | U03 | Integration · L | FM-039.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-039-TC-12/` | 隔离验证，见记录 |
| FM-039-TC-13 | FM-039-AC-11 | U01 | Contract · T | FM-039.02 POST /api/v1/prompts/{promptId}/preview。按原规格样例发送，角色为配置员，按登录或只读条件 | 200 before:Prompt after:Prompt。只读差异，禁止自动发布 | 只允许受理该次意图 | `U01/FM-039-TC-13/` | 隔离验证，见记录 |
| FM-039-TC-14 | FM-039-AC-11 | U03 | Integration · L | FM-039.02 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-039-TC-14/` | 隔离验证，见记录 |
| FM-039-TC-15 | FM-039-AC-12 | U01 | Contract · T | FM-039.03 POST /api/v1/prompts/{promptId}/versions。按原规格样例发送，角色为配置员，原请求键 K、当前版本 V | 201 version:Key rev:Rev。先验证依赖与角色，旧运行引用不变 | 只允许受理该次意图 | `U01/FM-039-TC-15/` | 隔离验证，见记录 |
| FM-039-TC-16 | FM-039-AC-12 | U03 | Integration · L | FM-039.03 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-039-TC-16/` | 隔离验证，见记录 |
| FM-039-TC-17 | FM-039-AC-08 | U03 | Contract · T | 由 window.flowmate.listInputCommands 走 flowmate:list-input-commands，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 提示版本 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-039-TC-17/` | 隔离验证，见记录 |
| FM-039-TC-18 | FM-039-AC-08 | U03 | Contract · T | 由 window.flowmate.queryPromptTrace 走 flowmate:query-prompt-trace，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 提示版本 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-039-TC-18/` | 隔离验证，见记录 |
| FM-039-TC-19 | FM-039-AC-13 | U03 | E2E · L | S14 提示词 · 补料通知修订稿。请改写给经办人的补料说明，要求短、明确、能直接发送。指出原文哪里容易让对方误填购买方税号，并给出验证方法。 | 先预览草稿，明确批准后才发布 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-039-TC-19/` | 隔离验证，见记录 |
| FM-039-TC-20 | FM-039-AC-14 | U03 | E2E · L | S29 提示词 · 业务指令发布检查。本轮准备发布一版缺件处理指令。先核对版本、引用资源和回归输入，再列出错误放行最可能发生在哪里。 | 对比原发布版本，旧运行引用不改 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-039-TC-20/` | 隔离验证，见记录 |
| FM-039-TC-21 | FM-039-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web只驱动「解析资源基线」的输入，保留原调用与目标身份 | 空内容或失效资源被拒，预览不改变生效版本 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-039-TC-21/` | 隔离验证，见记录 |
| FM-039-TC-22 | FM-039-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web只驱动「保护草稿与快照」的输入，保留原调用与目标身份 | 旧任务不因优化或新发布而发生内容漂移 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-039-TC-22/` | 隔离验证，见记录 |
| FM-039-TC-23 | FM-039-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用差异对照与输入预览。发布前校验引用资源、版本与角色，发布后只让新输入选用新版。当前运行保留受理时的资源引用。 | 并发发布只有匹配修订号的命令有效，旧运行可重放。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-039-TC-23/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-039-AC-01 | B · TC-01、R · TC-23 | 可回查的指令版本。并发发布只有匹配修订号的命令有效，旧运行可重放。 | `U01/FM-039-TC-01/` | 隔离验证，见记录 |
| FM-039-AC-02 | T · TC-02、L · TC-21 | 空内容或失效资源被拒，预览不改变生效版本 | `U01/FM-039-TC-02/` | 隔离验证，见记录 |
| FM-039-AC-03 | T · TC-03、L · TC-22 | 旧任务不因优化或新发布而发生内容漂移 | `U02/FM-039-TC-03/` | 隔离验证，见记录 |
| FM-039-AC-04 | T · TC-04 | 只产生一个新版本，后续输入才启用 | `U03/FM-039-TC-04/` | 隔离验证，见记录 |
| FM-039-AC-05 | T · TC-05 | 两名编辑者基于同一修订发布不同内容。后提交者得到冲突，已运行任务的资源引用不发生变化。 | `U03/FM-039-TC-05/` | 隔离验证，见记录 |
| FM-039-AC-06 | L · TC-06 | 并发发布只有匹配修订号的命令有效，旧运行可重放。 预览、草稿和发布版本分离。保留本次已确认的资源集合。 | `U03/FM-039-TC-06/` | 隔离验证，见记录 |
| FM-039-AC-07 | P · TC-07 | 在原业务约束内测量长文本预览延迟与每轮有效发布数，对比同场景基线。 | `U03/FM-039-TC-07/` | 隔离验证，见记录 |
| FM-039-AC-08 | T · TC-08、T · TC-17、T · TC-18 | 两个编辑者以同一版提交，后者 412。旧运行仍读取旧提示词，后续请求才绑定新版本。 | `U01/FM-039-TC-08/` | 隔离验证，见记录 |
| FM-039-AC-09 | T · TC-09、L · TC-10 | 并发发布仅一方成功，历史快照稳定 | `U02/FM-039-TC-09/` | 隔离验证，见记录 |
| FM-039-AC-10 | T · TC-11、L · TC-12 | 查提示词版本。显示原授权版本 | `U01/FM-039-TC-11/` | 隔离验证，见记录 |
| FM-039-AC-11 | T · TC-13、L · TC-14 | 对照草稿。只读差异，禁止自动发布 | `U01/FM-039-TC-13/` | 隔离验证，见记录 |
| FM-039-AC-12 | T · TC-15、L · TC-16 | 发布新版。先验证依赖与角色，旧运行引用不变 | `U01/FM-039-TC-15/` | 隔离验证，见记录 |
| FM-039-AC-13 | L · TC-19 | S14 · 先预览草稿，明确批准后才发布 | `U03/FM-039-TC-19/` | 隔离验证，见记录 |
| FM-039-AC-14 | L · TC-20 | S29 · 对比原发布版本，旧运行引用不改 | `U03/FM-039-TC-20/` | 隔离验证，见记录 |

**本版回归。** 保留提示版本的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面端·提示词、B 端·提示词。核对 `publishPrompt` 及 FM-039.01、FM-039.02、FM-039.03 的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-039/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 提示版本结果不一致 | 两名编辑者基于同一修订发布不同内容。后提交者得到冲突，已运行任务的资源引用不发生变化。 | 撤销草稿入口并指回上一可用的已发布版本，旧运行快照不改写 | 回放原输入，确认并发发布只有匹配修订号的命令有效，旧运行可重放。 |
| 上下游不兼容 | publishPrompt 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 提示词预览与发布交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 并发发布仅一方成功，历史快照稳定 |

撤销草稿入口并指回上一可用的已发布版本，旧运行快照不改写。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G6 四端。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
