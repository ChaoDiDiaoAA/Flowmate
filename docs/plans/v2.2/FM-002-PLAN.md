# PLAN — 固化四端业务样本和前端对照基线

> 任务 ID: FM-002 | 任务规格：[FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [GitHub #37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37)（唯一 Issue） | 实施计划：[PLAN.md](./FM-002-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #115](https://github.com/ChaoDiDiaoAA/Flowmate/pull/115) · c0db803<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L405) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M0 / W0 / Lane V · 验证协调者 · G0 基线 · 验证排位 2 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 保留原 49 个入口与 97 个样例。新增四端 OA 导航和独立平台回放，禁止写当前申请。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 01。同轮隔离验证为 无。

- 目标：FM-002-AC-01 · 固定版本的对照样本。原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。
- 不做：不将回放数据导入生产、维护第二套产品导航。
- 当前实现证据：[`tests/desktop/panel-layout.unit.test.ts`](../../../tests/desktop/panel-layout.unit.test.ts#L24) 的 `fitting shrinks Assistant`（L24）。 保持四端样例入口和发布包版本一致。旧版 81 个样例保留，新增 S82–S97，演示回放需独立于服务数据。
- 已确定方案：以批次 07、两张票、待办 71、两名同名目录用户为隔离样本。读取菜单与样例索引，区分现行入口、历史回放、技能和单票追问。记录视口、主题、版本与可见状态作为后续对照。按 S10、S28、S36、S50 记录首屏、展开证据、展开工具、收起返回、跨页保持五种状态。
- 受理与结果：`captureBaseline(surface: desktop/b/c/mobile, sample: Key, viewport: Size) → {menu:Key[], messages:Rev, screenshot:Path}`。拟议端口，非已实现声明。02 消费 01 的运行标识。截图按终端、主题、场景命名。四端对比只读回放，不向正式服务发送样例。
- 边界：原目录依赖缺失时按锁文件在隔离副本复现，不改主仓依赖。缺失入口、重复编号或截图误带真实资料均不得记作通过。 联验使用已有业务入口，测试驱动不能修改业务生产者。
- 已验证：通过本地 HTTP 服务器从发布包根部加载，使用隔离浏览器资料。记录 /、/b/、/c/、/mobile/ 及各自 #agent。入口计数与历史样例分开。不要重置日常浏览器数据。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由后续全量 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-002 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-002-AC-01 | [原文 L28](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L28) | 固定版本的对照样本。原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 | U01、U02、U03 | TC-01、TC-14 |
| FM-002-AC-02 | [原文 L28](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L28) | 原 49 个入口、四端 OA 和 97 条会话各有稳定定位 | U01 | TC-02、TC-12 |
| FM-002-AC-03 | [原文 L30](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L30) | 右栏仍指 B-002，单纯导航不增加消息 | U02 | TC-03、TC-13 |
| FM-002-AC-04 | [原文 L64](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L64) | 我的事项在 C 与手机均可达，静态结果单列 | U03 | TC-04 |
| FM-002-AC-05 | [原文 L67](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L67) | 在隔离清单中去掉一个手机入口并重复一个样例号。检查必须同时报出缺项和重号，恢复后计数正确。 | U03 | TC-05 |
| FM-002-AC-06 | [原文 L66](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L66) | 原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 只使用合成票据和临时用户。历史场景不注册为新路由。 | U03 | TC-06 |
| FM-002-AC-07 | [原文 L45](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L45) | 在原业务约束内测量各端打开样例到正文出现的耗时和切页重挂次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-002-AC-08 | [原文 L31](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L31) | 将 S2 两条消息误算为四条或隐藏一个入口，应报告明确的端与样例号。 | U01、U03 | TC-08 |
| FM-002-AC-09 | [原文 L48](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L48) | 固定 S85 切换功能后仅中栏变化，移除 C 端我的事项须报缺口 | U02、U03 | TC-09、TC-10 |
| FM-002-AC-10 | [原文 L54](../../issue/FM-002-固化四端业务样本和前端对照基线.md#L54) | 启动公共四端演示，查看、继续和补件 · 真实模型与设备请求 0 | U03 | TC-11 |

**前端交接 · 桌面、B 端、C 端、手机 · 四端导航与回放**

- 组件化。拟用 `ShowcaseFixture(surface:Surface, sampleId:Key, openExample)`。基线夹具按端隔离目录与主题，演示数据不进入服务。组件只发动作，授权与持久状态由服务复核。
- 工程化。tests/desktop/showcase-baseline.e2e.test.ts。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。静态夹具与 01 的验证环境。读页面与计数，不连接正式服务。只读合成样例，记录实际来源。
- 性能。97 次打开与切页，统计重复挂载和消息增量。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/desktop/showcase-baseline.e2e.test.ts` 中断言固定 S85 切换功能后仅中栏变化，移除 C 端我的事项须报缺口。
- 设计与实机。以[静态站](https://flowmate.yycai.top/)和随包页面为基线，不要求尚未实现的正式端提供结果。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。补测 1920×1080、1440×900 及 723/724、1199/1200 分界。

## 2. 任务依赖与交付顺序

[W0 · 验证基线](../../architecture/DEVELOP.md#L319)。01 交出可清理环境后启动 02。03 的四例须复验，M0 明确已知失败及影响。 本项前置为 [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) · [FM-001 计划](./FM-001-PLAN.md) | 可重复启动的测试环境 | 第二次清理后无遗留进程，已有文件不变。 | `docs/verification/issue-FM-001/baseline/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 固定四端输入 | [FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) | W0 | FM-001 | F01、F02 | 01、02、07、08 | 1 |
| U02 · 核对桌面助手 | [FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) | W0 | U01 | F02 | 01、03、07、09 | 2 |
| U03 · 区分浏览器入口 | [FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) | W0 | U01 | F03 | 01、04、05、06、07、08、09、10 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 01"]:::gate
  U01["U01 固定四端输入"]:::a
  G --> U01
  U02["U02 核对桌面助手"]:::a
  U01 --> U02
  U03["U03 区分浏览器入口"]:::verify
  U01 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验固定四端输入，缺 原 49 个入口、四端 OA 和 97 条会话各有稳定定位 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-003](../../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。。独立进程、证据和测试副本。禁止为过验修改产品。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：固定四端输入 → 核对桌面助手 → 区分浏览器入口。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `tests/support/finance-scenarios.ts` | `本项隔离场景与输入构造` · U01 |
| F02 | 拟新增文件 | `tests/desktop/showcase-baseline.e2e.test.ts` | `FM-002 行为用例` · U01、U02 |
| F03 | 拟新增文件 | `tests/web/showcase-baseline.e2e.test.ts` | `FM-002 行为用例` · U03 |

0 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 固定四端输入

- Depends on: 核对 FM-001 和本章准入，留存 B 的原始退出码。
- AC: FM-002-AC-01、FM-002-AC-02、FM-002-AC-07、FM-002-AC-08。
- Files: F01、F02 · `tests/support/finance-scenarios.ts`、`tests/desktop/showcase-baseline.e2e.test.ts`。以 `captureBaseline` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察固定四端输入。保持四端样例入口和发布包版本一致。旧版 81 个样例保留，新增 S82–S97，演示回放需独立于服务数据。
- [x] Build：用终端、操作名与样例号定位输入，保留旧历史单独分类。核对 `captureBaseline` 的现有与拟议字段，先加失败断言。
- [x] Observable result：原 49 个入口、四端 OA 和 97 条会话各有稳定定位。
- [x] Unit：FM-002-TC-02，按 T 使用 `tests/desktop/showcase-baseline.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。原 49 个入口、四端 OA 和 97 条会话各有稳定定位。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-002-TC-12。从「固定四端输入」触发一次并观察「原 49 个入口、四端 OA 和 97 条会话各有稳定定位」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测各端打开样例到正文出现的耗时和切页重挂次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，原目录依赖缺失时按锁文件在隔离副本复现，不改主仓依赖。缺失入口、重复编号或截图误带真实资料均不得记作通过。 检查 U01/after。
- [x] Commit/PR：FM-002-U01「固定四端输入」关联 FM-002，常规，建议第 1 顺位。已通过 PR #115 合并至 main，提交 c0db803。远程 CI 未执行。

### U02 — 核对桌面助手

- Depends on: FM-002-U01 的 原 49 个入口、四端 OA 和 97 条会话各有稳定定位。
- AC: FM-002-AC-01、FM-002-AC-03、FM-002-AC-07、FM-002-AC-09。
- Files: F02 · `tests/desktop/showcase-baseline.e2e.test.ts`。按 `ShowcaseFixture` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察核对桌面助手。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：在相同主题中选 S2，展开证据再切研究，记录当前票和消息数。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：右栏仍指 B-002，单纯导航不增加消息。
- [x] Unit：FM-002-TC-03，按 T 使用 `tests/desktop/showcase-baseline.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。右栏仍指 B-002，单纯导航不增加消息。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-002-TC-13。从「核对桌面助手」触发一次并观察「右栏仍指 B-002，单纯导航不增加消息」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测各端打开样例到正文出现的耗时和切页重挂次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，只使用合成票据和临时用户。历史场景不注册为新路由。 检查 U02/after。
- [x] Commit/PR：FM-002-U02「核对桌面助手」关联 FM-002，常规，建议第 2 顺位。已通过 PR #115 合并至 main，提交 c0db803。远程 CI 未执行。

### U03 — 区分浏览器入口

- Depends on: FM-002-U01 的 原 49 个入口、四端 OA 和 97 条会话各有稳定定位。
- AC: FM-002-AC-01、FM-002-AC-04、FM-002-AC-05、FM-002-AC-06、FM-002-AC-07、FM-002-AC-08、FM-002-AC-09、FM-002-AC-10。
- Files: F03 · `tests/web/showcase-baseline.e2e.test.ts`。以 `captureBaseline` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察区分浏览器入口。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分别打开 B、C、手机入口并重放授权与返回，比较界面来源。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：我的事项在 C 与手机均可达，静态结果单列。
- [x] Unit：FM-002-TC-04，按 T 使用 `tests/web/showcase-baseline.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。我的事项在 C 与手机均可达，静态结果单列。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-002-TC-06。对静态站与新版静态包 分别抽查 S2、S28、S36、S47。核对入口数 13＋13＋9＋14，S2 切页保持 B-002，手机返回保持 S47。故意更换中栏票据，右栏仍指向原票。验证报告能区分静态与正式来源。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测各端打开样例到正文出现的耗时和切页重挂次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在隔离清单中去掉一个手机入口并重复一个样例号。检查必须同时报出缺项和重号，恢复后计数正确。 检查 U03/after。
- [x] Commit/PR：FM-002-U03「区分浏览器入口」关联 FM-002，常规，建议第 3 顺位。已通过 PR #115 合并至 main，提交 c0db803。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts`。核对 [`tests/desktop/panel-layout.unit.test.ts`](../../../tests/desktop/panel-layout.unit.test.ts#L24) 的 `fitting shrinks Assistant first while retaining three columns and the original preferences`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/desktop/showcase-baseline.e2e.test.ts`、`tests/web/showcase-baseline.e2e.test.ts`。用例已落地，运行 `bun run test:e2e`。由 Playwright 驱动。先在同一场景校验输入，再断言真实页面。不得把 E2E 当 Bun 单测。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。启动演示副本，检查版本与样例源。标清原型、夹具与正式服务的边界。 对静态站与新版静态包 分别抽查 S2、S28、S36、S47。核对入口数 13＋13＋9＋14，S2 切页保持 B-002，手机返回保持 S47。故意更换中栏票据，右栏仍指向原票。验证报告能区分静态与正式来源。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察各端打开样例到正文出现的耗时和切页重挂次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两名同名目录用户，W07 两张票、待办 71 及 S2/S28/S36/S47。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[静态与实机记录](../../verification/issue-FM-002/baseline/windows-20261226/results.md)。设计页为 v2.2.6，系统软键盘和生产服务未验。
- 证据根（拟）：`docs/verification/issue-FM-002/baseline/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-002-TC-01 | FM-002-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「fitting shrinks Assistant first while retaining three columns and the original preferences」与当前入口，记录输入与原始结果 | 现象可归到 fitting shrinks Assistant 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-002-TC-01/` | PASS（静态基线） |
| FM-002-TC-02 | FM-002-AC-02 | U01 | E2E · T | 用终端、操作名与样例号定位输入，保留旧历史单独分类 | 原 49 个入口、四端 OA 和 97 条会话各有稳定定位 | 核对固定四端输入前后的输入、输出和对象数量 | `U01/FM-002-TC-02/` | PASS（静态基线） |
| FM-002-TC-03 | FM-002-AC-03 | U02 | E2E · T | 在相同主题中选 S2，展开证据再切研究，记录当前票和消息数 | 右栏仍指 B-002，单纯导航不增加消息 | 核对核对桌面助手前后的输入、输出和对象数量 | `U02/FM-002-TC-03/` | PASS（静态基线） |
| FM-002-TC-04 | FM-002-AC-04 | U03 | E2E · T | 分别打开 B、C、手机入口并重放授权与返回，比较界面来源 | 我的事项在 C 与手机均可达，静态结果单列 | 核对区分浏览器入口前后的输入、输出和对象数量 | `U03/FM-002-TC-04/` | PASS（静态基线） |
| FM-002-TC-05 | FM-002-AC-05 | U03 | Regression · T | 在隔离清单中去掉一个手机入口并重复一个样例号。检查必须同时报出缺项和重号，恢复后计数正确。 | 原目录依赖缺失时按锁文件在隔离副本复现，不改主仓依赖。缺失入口、重复编号或截图误带真实资料均不得记作通过。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-002-TC-05/` | PASS（静态基线） |
| FM-002-TC-06 | FM-002-AC-06 | U03 | Live · L | 对静态站与新版静态包 分别抽查 S2、S28、S36、S47。核对入口数 13＋13＋9＋14，S2 切页保持 B-002，手机返回保持 S47。故意更换中栏票据，右栏仍指向原票。验证报告能区分静态与正式来源。 | 原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 | 在隔离清单中去掉一个手机入口并重复一个样例号。检查必须同时报出缺项和重号，恢复后计数正确。 | `U03/FM-002-TC-06/` | PASS（静态基线） |
| FM-002-TC-07 | FM-002-AC-07 | U03 | Performance · P | 各端打开样例到正文出现的耗时和切页重挂次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-002-TC-07/` | PASS（静态基线） |
| FM-002-TC-08 | FM-002-AC-08 | U01 | Contract · T | 核对 captureBaseline(surface: desktop/b/c/mobile, sample: Key, viewport: Size) → {menu:Key[], messages:Rev, screenshot:Path} 的输入类型与响应分支。将 S2 两条消息误算为四条或隐藏一个入口，应报告明确的端与样例号。 | 只使用合成票据和临时用户。历史场景不注册为新路由。 | 错误不能绕过 验证协调者 的写入边界 | `U01/FM-002-TC-08/` | PASS（静态基线） |
| FM-002-TC-09 | FM-002-AC-09 | U02 | UI · T | 四端导航与回放：openExample，另触发取消或失权 | 固定 S85 切换功能后仅中栏变化，移除 C 端我的事项须报缺口 | 基线夹具按端隔离目录与主题，演示数据不进入服务 | `U02/FM-002-TC-09/` | PASS（静态基线） |
| FM-002-TC-10 | FM-002-AC-09 | U03 | Live · L | 用真实终端复核 ShowcaseFixture，记录对照变体、焦点、回退和重连 | 静态夹具与 01 的验证环境。读页面与计数，不连接正式服务。只读合成样例，记录实际来源。 | 无过期更新，退出后无残留订阅 | `U03/FM-002-TC-10/` | PASS（静态基线） |
| FM-002-TC-11 | FM-002-AC-10 | U03 | Live · L | M12 启动公共四端演示，查看、继续和补件。四端进入演示 · 保存 SUP | 真实模型与设备请求 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-002-TC-11/` | PASS（静态基线） |
| FM-002-TC-12 | FM-002-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「固定四端输入」的输入，保留原调用与目标身份 | 原 49 个入口、四端 OA 和 97 条会话各有稳定定位 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-002-TC-12/` | PASS（静态基线） |
| FM-002-TC-13 | FM-002-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「核对桌面助手」的输入，保留原调用与目标身份 | 右栏仍指 B-002，单纯导航不增加消息 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-002-TC-13/` | PASS（静态基线） |
| FM-002-TC-14 | FM-002-AC-01 | U03 | Regression · R | 从基线入口重新驱动：以批次 07、两张票、待办 71、两名同名目录用户为隔离样本。读取菜单与样例索引，区分现行入口、历史回放、技能和单票追问。记录视口、主题、版本与可见状态作为后续对照。按 S10、S28、S36、S50 记录首屏、展开证据、展开工具、收起返回、跨页保持五种状态。 | 原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-002-TC-14/` | PASS（静态基线） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-002-AC-01 | B · TC-01、R · TC-14 | 固定版本的对照样本。原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 | `U01/FM-002-TC-01/` | PASS（静态基线） |
| FM-002-AC-02 | T · TC-02、L · TC-12 | 原 49 个入口、四端 OA 和 97 条会话各有稳定定位 | `U01/FM-002-TC-02/` | PASS（静态基线） |
| FM-002-AC-03 | T · TC-03、L · TC-13 | 右栏仍指 B-002，单纯导航不增加消息 | `U02/FM-002-TC-03/` | PASS（静态基线） |
| FM-002-AC-04 | T · TC-04 | 我的事项在 C 与手机均可达，静态结果单列 | `U03/FM-002-TC-04/` | PASS（静态基线） |
| FM-002-AC-05 | T · TC-05 | 在隔离清单中去掉一个手机入口并重复一个样例号。检查必须同时报出缺项和重号，恢复后计数正确。 | `U03/FM-002-TC-05/` | PASS（静态基线） |
| FM-002-AC-06 | L · TC-06 | 原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 只使用合成票据和临时用户。历史场景不注册为新路由。 | `U03/FM-002-TC-06/` | PASS（静态基线） |
| FM-002-AC-07 | P · TC-07 | 在原业务约束内测量各端打开样例到正文出现的耗时和切页重挂次数，对比同场景基线。 | `U03/FM-002-TC-07/` | PASS（静态基线） |
| FM-002-AC-08 | T · TC-08 | 将 S2 两条消息误算为四条或隐藏一个入口，应报告明确的端与样例号。 | `U01/FM-002-TC-08/` | PASS（静态基线） |
| FM-002-AC-09 | T · TC-09、L · TC-10 | 固定 S85 切换功能后仅中栏变化，移除 C 端我的事项须报缺口 | `U02/FM-002-TC-09/` | PASS（静态基线） |
| FM-002-AC-10 | L · TC-11 | 启动公共四端演示，查看、继续和补件 · 真实模型与设备请求 0 | `U03/FM-002-TC-11/` | PASS（静态基线） |

**本版回归。** 保留原 49 个入口与 97 个样例。新增四端 OA 导航和独立平台回放，禁止写当前申请。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

**v2.2.8 交接复验。** 原 97 个样例加 6 个个人 OA 样例和 1 个团队样例，共 104 个预置场景。新上传的动态会话不计入固定分母。S98 与 S102 同为 1286 元，核对 FM-231 和 FM-240 不串单。S99 查 DT-832，S100 验重复事件，S101 验离线回查，S103 验钉钉部门。S10235 对应团队申请 FM-235，仅授权管理视图可见。全新隔离工作区中，用内置合成票核对 FP-1001、W48、113 元、FM-236、FS-836 与 S10236。预置编号只用于演示。生产按显式绑定查原票和原事项，禁止用会话号推算申请号。

## 5. Outer Loop 与交付

- Feature Map 影响：四端导航与回放。核对 `captureBaseline`  的入口、失败状态及验证接缝。
- 外环触发：W0 或大功能收口。[FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) 汇总，单列 `docs/verification/issue-FM-002/outer-loop/`。隔离启动、端口冲突、重复清理，核对原 49 入口、四端 OA、97 样例与技能四例。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查功能地图能定位原始操作。缺失能力逐项登记，M0 通过才允许正式接入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地等价检查、实机验证和 OCR，PR 已自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 四端基线结果不一致 | 在隔离清单中去掉一个手机入口并重复一个样例号。检查必须同时报出缺项和重号，恢复后计数正确。 | 撤回错误的样例映射，恢复原输入副本，保留差异截图与身份标签 | 回放原输入，确认原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 |
| 上下游不兼容 | captureBaseline 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 四端导航与回放交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 固定 S85 切换功能后仅中栏变化，移除 C 端我的事项须报缺口 |

撤回错误的样例映射，恢复原输入副本，保留差异截图与身份标签。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-001 已通过 PR #112 合并并完成主线回归。
- 执行授权：按全量 Goal 授权执行至主线验收和关单。G0 基线。
- 停止：先核实隔离环境。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、缺少本项所需的原始样本或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
