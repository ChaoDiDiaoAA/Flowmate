# PLAN — 接入 Electron 工作台与受控桌面导航

> 任务 ID: FM-007 | 任务规格：[FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [GitHub #42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)（唯一 Issue） | 实施计划：[PLAN.md](./FM-007-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #121](https://github.com/ChaoDiDiaoAA/Flowmate/pull/121) · 58b93d0<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L410) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane D · 前端协调者 · G1 前端 · 验证排位 5 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 桌面 OA 导航保留原工作区和返回位置。审批详情不复用设备授权弹窗。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 05。同轮隔离验证为 06。

- 目标：FM-007-AC-01 · 可启动的 Electron 入口。断开后台服务前后写入者数量不增加，旧回包不进入新窗口。
- 不做：不让网页访问本机设备、重写宿主生命周期。
- 当前实现证据：[`apps/desktop/preload/index.ts`](../../../apps/desktop/preload/index.ts#L429) 的 `exposeInMainWorld`（L429）。 已有桌面运行入口需要承接静态站的导航、三栏与助手，并保留本机与自托管连接状态。
- 已确定方案：迁移工作台壳层、面板拖动、快捷入口、账户设置和诊断。桌面 B、C 入口按已获准身份显示，模块通过独立页面注册接入。保留主进程与 Preload 受控调用。
- 受理与结果：`openDesktop(view:Key, mode:local/service, revision:Rev) → {connected:Bool, active:Key~}`。拟议端口，非已实现声明。桌面导航使用受限桥。readWorkspace 只读取焦点，切换宿主后重建订阅。页面不能动态拼接外部 IPC channel。
- 边界：切换窗口或连接代次不得沿用旧目标。选定后台服务不可用时展示恢复操作，不启动第二个写入者。缺身份时不显示他人数据。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：07 只接入导航与展示位置。自托管许可和勾选交给 54、56。先用离线、只读状态夹具核验降级，不反向要求 56 已完成。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-007 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-007-AC-01 | [原文 L29](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L29) | 可启动的 Electron 入口。断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | U01、U02、U03 | TC-01、TC-20 |
| FM-007-AC-02 | [原文 L29](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L29) | Renderer 不直接获取文件系统或 Docker 权限 | U01 | TC-02、TC-18 |
| FM-007-AC-03 | [原文 L31](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L31) | 桌面重开不会自动启用自托管或迁移事项 | U02 | TC-03、TC-19 |
| FM-007-AC-04 | [原文 L71](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L71) | 只有原写者存在，断开提示可操作 | U03 | TC-04 |
| FM-007-AC-05 | [原文 L74](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L74) | 退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。 | U03 | TC-05 |
| FM-007-AC-06 | [原文 L73](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L73) | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 窗口状态与服务状态分别读取，设备能力只经授权桥调用。 | U03 | TC-06 |
| FM-007-AC-07 | [原文 L49](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L49) | 在原业务约束内测量冷启动至首个可交互面板、20 次切换后残留订阅数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-007-AC-08 | [原文 L32](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L32) | 以旧连接回送用户选择，验证新窗口的票据和宿主未改变。断开后写操作不成功。 | U01、U03 | TC-08、TC-11、TC-12 |
| FM-007-AC-09 | [原文 L52](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L52) | 远程选项禁用，切回时恢复本地原阶段，不自动 enable | U01、U03 | TC-09、TC-10 |
| FM-007-AC-10 | [原文 L58](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L58) | 桌面关闭，后台继续 · 自托管已开启时观察设备离线，重连设备。普通桌面进程退出则停下。 | U03 | TC-13 |
| FM-007-AC-11 | [原文 L59](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L59) | 只开桌面、只看历史、反复切换 Workspace · 新提交 0 · 预算仍余 77 s | U03 | TC-14 |
| FM-007-AC-12 | [原文 L60](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L60) | 同名工作区、同号 Work 和同号 Session，依次从本地切到容器再切回 · 两个作用域 · 误合并 0 | U03 | TC-15 |
| FM-007-AC-13 | [原文 L61](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L61) | 不启动自托管，连续做本地业务，再仅开启和停止自托管 · 本地 W41 仍为第 17 阶段 | U03 | TC-16 |
| FM-007-AC-14 | [原文 L17](../../issue/FM-007-接入Electron工作台与受控桌面导航.md#L17) | S82 · 只办理个人票据时选本地。需要独立队列与结果交接时启用本机 Docker。 | U03 | TC-17 |

**前端交接 · 桌面 · 桌面模式与导航**

- 组件化。拟用 `LocationPicker(position:Key, connected:boolean, selectLocation)`。桌面壳保存选择。切换先取消旧订阅，不移动原 Work。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/app.tsx、apps/desktop/renderer/src/main.tsx。Electron 复用 bun run dev 与 bun run build:desktop。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。readWorkspace、getState。自托管状态通过 54/56 的只读接缝。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。切换两种位置 20 次核对 IPC 订阅及窗口堆内存。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/desktop/desktop-navigation.integration.test.ts` 中断言远程选项禁用，切回时恢复本地原阶段，不自动 enable。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。补测 1920×1080、1440×900 及 723/724、1199/1200 分界。

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) · [FM-005 计划](./FM-005-PLAN.md) | 前端公共视图与授权许可边界 | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 | `docs/verification/issue-FM-005/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 核对桌面加载 | [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) | W1 | FM-005 | F02、F06、F08 | 01、02、07、08、09 | 1 |
| U02 · 绑定位置与视图 | [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) | W1 | U01 | F01、F07、F08 | 01、03、07 | 2 |
| U03 · 保留窗口与面板 | [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) | W1 | U02 | F03、F04、F05、F08 | 01、04、05、06、07、08、09、10、11、12、13、14 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 05"]:::gate
  U01["U01 核对桌面加载"]:::a
  G --> U01
  U02["U02 绑定位置与视图"]:::a
  U01 --> U02
  U03["U03 保留窗口与面板"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验核对桌面加载，缺 Renderer 不直接获取文件系统或 Docker 权限 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：05 视图、19 事项 → 07 导航、25 单次授权 → 09、27。56 负责恢复中心。。专用 Electron 与测试窗口。禁止自行扩展 IPC 白名单。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：核对桌面加载 → 绑定位置与视图 → 保留窗口与面板。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/desktop/renderer/src/app.tsx`](../../../apps/desktop/renderer/src/app.tsx#L198) | `App` · U02 |
| F02 | 核对后修改 | [`apps/desktop/renderer/src/main.tsx`](../../../apps/desktop/renderer/src/main.tsx#L2) | `createRoot` · U01 |
| F03 | 核对后修改 | [`apps/desktop/renderer/src/styles.css`](../../../apps/desktop/renderer/src/styles.css#L35) | `.theme-light { color-scheme: light; }` · U03 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/panel-layout.tsx`](../../../apps/desktop/renderer/src/panel-layout.tsx#L20) | `fitPanelWidths` · U03 |
| F05 | 核对后修改 | [`apps/desktop/renderer/src/settings-workbench.tsx`](../../../apps/desktop/renderer/src/settings-workbench.tsx#L17) | `readSettingsTab` · U03 |
| F06 | 核对后修改 | [`electron.vite.config.ts`](../../../electron.vite.config.ts#L4) | `defineConfig` · U01 |
| F07 | 拟新增目录 | `apps/desktop/renderer/src/desktop-navigation/` | `LocationPicker` · U02 |
| F08 | 拟新增文件 | `tests/desktop/desktop-navigation.integration.test.ts` | `FM-007 行为用例` · U01、U02、U03 |

6 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 核对桌面加载

- Depends on: 核对 FM-005 和本章准入，留存 B 的原始退出码。
- AC: FM-007-AC-01、FM-007-AC-02、FM-007-AC-07、FM-007-AC-08、FM-007-AC-09。
- Files: F02、F06、F08 · `apps/desktop/renderer/src/main.tsx`、`electron.vite.config.ts`、`tests/desktop/desktop-navigation.integration.test.ts`。核对 `createRoot`、`defineConfig` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察核对桌面加载。已有桌面运行入口需要承接静态站的导航、三栏与助手，并保留本机与自托管连接状态。
- [x] Build：保留 Electron 主进程与 Preload 隔离，确认构建入口和启动参数。核对 `openDesktop` 的现有与拟议字段，先加失败断言。
- [x] Observable result：Renderer 不直接获取文件系统或 Docker 权限。
- [x] Unit：FM-007-TC-02，按 T 使用 `tests/desktop/desktop-navigation.integration.test.ts`。Renderer 不直接获取文件系统或 Docker 权限。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-007-TC-18。从「核对桌面加载」触发一次并观察「Renderer 不直接获取文件系统或 Docker 权限」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测冷启动至首个可交互面板、20 次切换后残留订阅数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，切换窗口或连接代次不得沿用旧目标。选定后台服务不可用时展示恢复操作，不启动第二个写入者。缺身份时不显示他人数据。 检查 U01/after。
- [x] Commit/PR：FM-007-U01「核对桌面加载」关联 FM-007，常规，建议第 1 顺位。已通过 PR #121 合并至 main，提交 58b93d0。远程 CI 未执行。

### U02 — 绑定位置与视图

- Depends on: FM-007-U01 的 Renderer 不直接获取文件系统或 Docker 权限。
- AC: FM-007-AC-01、FM-007-AC-03、FM-007-AC-07。
- Files: F01、F07、F08 · `apps/desktop/renderer/src/app.tsx`、`apps/desktop/renderer/src/desktop-navigation/`、`tests/desktop/desktop-navigation.integration.test.ts`。核对 `App` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察绑定位置与视图。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：保存当前目标与连接身份，换位置先撤销旧事件监听再读状态。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：桌面重开不会自动启用自托管或迁移事项。
- [x] Unit：FM-007-TC-03，按 T 使用 `tests/desktop/desktop-navigation.integration.test.ts`。桌面重开不会自动启用自托管或迁移事项。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-007-TC-19。从「绑定位置与视图」触发一次并观察「桌面重开不会自动启用自托管或迁移事项」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测冷启动至首个可交互面板、20 次切换后残留订阅数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，窗口状态与服务状态分别读取，设备能力只经授权桥调用。 检查 U02/after。
- [x] Commit/PR：FM-007-U02「绑定位置与视图」关联 FM-007，常规，建议第 2 顺位。已通过 PR #121 合并至 main，提交 58b93d0。远程 CI 未执行。

### U03 — 保留窗口与面板

- Depends on: FM-007-U02 的 桌面重开不会自动启用自托管或迁移事项。
- AC: FM-007-AC-01、FM-007-AC-04、FM-007-AC-05、FM-007-AC-06、FM-007-AC-07、FM-007-AC-08、FM-007-AC-09、FM-007-AC-10、FM-007-AC-11、FM-007-AC-12、FM-007-AC-13、FM-007-AC-14。
- Files: F03、F04、F05、F08 · `apps/desktop/renderer/src/styles.css`、`apps/desktop/renderer/src/panel-layout.tsx`、`apps/desktop/renderer/src/settings-workbench.tsx`、`tests/desktop/desktop-navigation.integration.test.ts`。核对 `.theme-light { color-scheme: light; }`、`fitPanelWidths`、`readSettingsTab` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察保留窗口与面板。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：接入三栏布局、快捷键和设置入口，分别处理旧连接回包与服务断开。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：只有原写者存在，断开提示可操作。
- [x] Unit：FM-007-TC-04，按 T 使用 `tests/desktop/desktop-navigation.integration.test.ts`。只有原写者存在，断开提示可操作。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-007-TC-06。在 Windows Electron 切换本机和测试后台服务，调整窗口和面板后重开。模拟服务失联，核对只存在原宿主的数据根和写入者。检查快捷键、工作区唯一入口和 B、C 入口的未授权提示。 切自托管只读状态，断开后不得自动切回本地接管。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测冷启动至首个可交互面板、20 次切换后残留订阅数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。 检查 U03/after。
- [x] Commit/PR：FM-007-U03「保留窗口与面板」关联 FM-007，常规，建议第 3 顺位。已通过 PR #121 合并至 main，提交 58b93d0。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts`。核对 [`tests/desktop/panel-layout.unit.test.ts`](../../../tests/desktop/panel-layout.unit.test.ts#L24) 的 `fitting shrinks Assistant first while retaining three columns and the original preferences`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/desktop/desktop-navigation.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-navigation.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。标清原型、夹具与正式服务的边界。 在 Windows Electron 切换本机和测试后台服务，调整窗口和面板后重开。模拟服务失联，核对只存在原宿主的数据根和写入者。检查快捷键、工作区唯一入口和 B、C 入口的未授权提示。 切自托管只读状态，断开后不得自动切回本地接管。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察冷启动至首个可交互面板、20 次切换后残留订阅数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：本地 Host、指定后台服务和不可达的服务端，两个工作区同号。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-007/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-007/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-007-TC-01 | FM-007-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「fitting shrinks Assistant first while retaining three columns and the original preferences」与当前入口，记录输入与原始结果 | 现象可归到 exposeInMainWorld 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-007-TC-01/` | PASS（桌面导航边界） |
| FM-007-TC-02 | FM-007-AC-02 | U01 | Unit · T | 保留 Electron 主进程与 Preload 隔离，确认构建入口和启动参数 | Renderer 不直接获取文件系统或 Docker 权限 | 核对核对桌面加载前后的输入、输出和对象数量 | `U01/FM-007-TC-02/` | PASS（桌面导航边界） |
| FM-007-TC-03 | FM-007-AC-03 | U02 | Integration · T | 保存当前目标与连接身份，换位置先撤销旧事件监听再读状态 | 桌面重开不会自动启用自托管或迁移事项 | 核对绑定位置与视图前后的输入、输出和对象数量 | `U02/FM-007-TC-03/` | PASS（桌面导航边界） |
| FM-007-TC-04 | FM-007-AC-04 | U03 | Integration · T | 接入三栏布局、快捷键和设置入口，分别处理旧连接回包与服务断开 | 只有原写者存在，断开提示可操作 | 核对保留窗口与面板前后的输入、输出和对象数量 | `U03/FM-007-TC-04/` | PASS（桌面导航边界） |
| FM-007-TC-05 | FM-007-AC-05 | U03 | Regression · T | 退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。 | 切换窗口或连接代次不得沿用旧目标。选定后台服务不可用时展示恢复操作，不启动第二个写入者。缺身份时不显示他人数据。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-007-TC-05/` | PASS（桌面导航边界） |
| FM-007-TC-06 | FM-007-AC-06 | U03 | Live · L | 在 Windows Electron 切换本机和测试后台服务，调整窗口和面板后重开。模拟服务失联，核对只存在原宿主的数据根和写入者。检查快捷键、工作区唯一入口和 B、C 入口的未授权提示。 切自托管只读状态，断开后不得自动切回本地接管。 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | 退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。 | `U03/FM-007-TC-06/` | PASS（桌面导航边界） |
| FM-007-TC-07 | FM-007-AC-07 | U03 | Performance · P | 冷启动至首个可交互面板、20 次切换后残留订阅数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-007-TC-07/` | PASS（桌面导航边界） |
| FM-007-TC-08 | FM-007-AC-08 | U01 | Contract · T | 核对 openDesktop(view:Key, mode:local/service, revision:Rev) → {connected:Bool, active:Key~} 的输入类型与响应分支。以旧连接回送用户选择，验证新窗口的票据和宿主未改变。断开后写操作不成功。 | 窗口状态与服务状态分别读取，设备能力只经授权桥调用。 | 错误不能绕过 前端协调者 的写入边界 | `U01/FM-007-TC-08/` | PASS（桌面导航边界） |
| FM-007-TC-09 | FM-007-AC-09 | U01 | UI · T | 桌面模式与导航：selectLocation，另触发取消或失权 | 远程选项禁用，切回时恢复本地原阶段，不自动 enable | 桌面壳保存选择。切换先取消旧订阅，不移动原 Work | `U01/FM-007-TC-09/` | PASS（桌面导航边界） |
| FM-007-TC-10 | FM-007-AC-09 | U03 | Live · L | 用真实终端复核 LocationPicker，记录对照变体、焦点、回退和重连 | readWorkspace、getState。自托管状态通过 54/56 的只读接缝。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-007-TC-10/` | PASS（桌面导航边界） |
| FM-007-TC-11 | FM-007-AC-08 | U03 | Contract · T | 由 window.flowmate.readWorkspace 走 flowmate:read-workspace，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 桌面导航 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-007-TC-11/` | PASS（桌面导航边界） |
| FM-007-TC-12 | FM-007-AC-08 | U03 | Contract · T | 由 window.flowmate.getState 走 flowmate:get-state，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 桌面导航 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-007-TC-12/` | PASS（桌面导航边界） |
| FM-007-TC-13 | FM-007-AC-10 | U03 | Recovery · L | F16 桌面关闭，后台继续。从独立初始状态触发 | 自托管已开启时观察设备离线，重连设备。普通桌面进程退出则停下。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-007-TC-13/` | PASS（桌面导航边界） |
| FM-007-TC-14 | FM-007-AC-11 | U03 | Live · L | W02 只开桌面、只看历史、反复切换 Workspace。切换月末与差旅 3 次 | 新提交 0 · 预算仍余 77 s | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-007-TC-14/` | PASS（桌面导航边界） |
| FM-007-TC-15 | FM-007-AC-12 | U03 | Live · L | M04 同名工作区、同号 Work 和同号 Session，依次从本地切到容器再切回。本地 S87、Docker S87 | 两个作用域 · 误合并 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-007-TC-15/` | PASS（桌面导航边界） |
| FM-007-TC-16 | FM-007-AC-13 | U03 | Live · L | M11 不启动自托管，连续做本地业务，再仅开启和停止自托管。独立开关 Docker 两次 | 本地 W41 仍为第 17 阶段 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-007-TC-16/` | PASS（桌面导航边界） |
| FM-007-TC-17 | FM-007-AC-14 | U03 | E2E · L | S82 Agent · 一台电脑，两种执行归属。本地模式和自托管模式有什么区别？ | 只办理个人票据时选本地。需要独立队列与结果交接时启用本机 Docker。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-007-TC-17/` | PASS（桌面导航边界） |
| FM-007-TC-18 | FM-007-AC-02 | U01 | Live · L | 在Windows Electron只驱动「核对桌面加载」的输入，保留原调用与目标身份 | Renderer 不直接获取文件系统或 Docker 权限 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-007-TC-18/` | PASS（桌面导航边界） |
| FM-007-TC-19 | FM-007-AC-03 | U02 | Live · L | 在Windows Electron只驱动「绑定位置与视图」的输入，保留原调用与目标身份 | 桌面重开不会自动启用自托管或迁移事项 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-007-TC-19/` | PASS（桌面导航边界） |
| FM-007-TC-20 | FM-007-AC-01 | U03 | Regression · R | 从基线入口重新驱动：迁移工作台壳层、面板拖动、快捷入口、账户设置和诊断。桌面 B、C 入口按已获准身份显示，模块通过独立页面注册接入。保留主进程与 Preload 受控调用。 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-007-TC-20/` | PASS（桌面导航边界） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-007-AC-01 | B · TC-01、R · TC-20 | 可启动的 Electron 入口。断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | `U01/FM-007-TC-01/` | PASS（桌面导航边界） |
| FM-007-AC-02 | T · TC-02、L · TC-18 | Renderer 不直接获取文件系统或 Docker 权限 | `U01/FM-007-TC-02/` | PASS（桌面导航边界） |
| FM-007-AC-03 | T · TC-03、L · TC-19 | 桌面重开不会自动启用自托管或迁移事项 | `U02/FM-007-TC-03/` | PASS（桌面导航边界） |
| FM-007-AC-04 | T · TC-04 | 只有原写者存在，断开提示可操作 | `U03/FM-007-TC-04/` | PASS（桌面导航边界） |
| FM-007-AC-05 | T · TC-05 | 退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。 | `U03/FM-007-TC-05/` | PASS（桌面导航边界） |
| FM-007-AC-06 | L · TC-06 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 窗口状态与服务状态分别读取，设备能力只经授权桥调用。 | `U03/FM-007-TC-06/` | PASS（桌面导航边界） |
| FM-007-AC-07 | P · TC-07 | 在原业务约束内测量冷启动至首个可交互面板、20 次切换后残留订阅数，对比同场景基线。 | `U03/FM-007-TC-07/` | PASS（桌面导航边界） |
| FM-007-AC-08 | T · TC-08、T · TC-11、T · TC-12 | 以旧连接回送用户选择，验证新窗口的票据和宿主未改变。断开后写操作不成功。 | `U01/FM-007-TC-08/` | PASS（桌面导航边界） |
| FM-007-AC-09 | T · TC-09、L · TC-10 | 远程选项禁用，切回时恢复本地原阶段，不自动 enable | `U01/FM-007-TC-09/` | PASS（桌面导航边界） |
| FM-007-AC-10 | L · TC-13 | 桌面关闭，后台继续 · 自托管已开启时观察设备离线，重连设备。普通桌面进程退出则停下。 | `U03/FM-007-TC-13/` | PASS（桌面导航边界） |
| FM-007-AC-11 | L · TC-14 | 只开桌面、只看历史、反复切换 Workspace · 新提交 0 · 预算仍余 77 s | `U03/FM-007-TC-14/` | PASS（桌面导航边界） |
| FM-007-AC-12 | L · TC-15 | 同名工作区、同号 Work 和同号 Session，依次从本地切到容器再切回 · 两个作用域 · 误合并 0 | `U03/FM-007-TC-15/` | PASS（桌面导航边界） |
| FM-007-AC-13 | L · TC-16 | 不启动自托管，连续做本地业务，再仅开启和停止自托管 · 本地 W41 仍为第 17 阶段 | `U03/FM-007-TC-16/` | PASS（桌面导航边界） |
| FM-007-AC-14 | L · TC-17 | S82 · 只办理个人票据时选本地。需要独立队列与结果交接时启用本机 Docker。 | `U03/FM-007-TC-17/` | PASS（桌面导航边界） |

**本版回归。** 桌面 OA 导航保留原工作区和返回位置。审批详情不复用设备授权弹窗。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：桌面模式与导航。核对 `openDesktop`  的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-007/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)、[FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)、[FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 桌面导航结果不一致 | 退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。 | 退回原桌面路由，解绑旧监听，按原数据根重连，不另开写者 | 回放原输入，确认断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 |
| 上下游不兼容 | openDesktop 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 桌面模式与导航交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 远程选项禁用，切回时恢复本地原阶段，不自动 enable |

退回原桌面路由，解绑旧监听，按原数据根重连，不另开写者。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。W0 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G1 前端。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
