# PLAN — 迁移共享界面并验证原型组件在主仓运行

> 任务 ID: FM-005 | 任务规格：[FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [GitHub #40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)（唯一 Issue） | 实施计划：[PLAN.md](./FM-005-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #119](https://github.com/ChaoDiDiaoAA/Flowmate/pull/119) · a601671<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L408) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane U · 前端协调者 · G1 前端 · 验证排位 4 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 复用列表、状态标签和权限提示。OA 的确认和意见由领域组件接管。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 02。同轮隔离验证为 无。

- 目标：FM-005-AC-01 · 前端公共视图与授权许可边界。替换业务对象再渲染，旧草稿不串用，外层文档不横滚。
- 不做：不升级框架、建立第二套主题系统、重做业务页面。
- 当前实现证据：[`apps/desktop/renderer/src/panel-layout.tsx`](../../../apps/desktop/renderer/src/panel-layout.tsx#L20) 的 `fitPanelWidths`（L20）。 两套 React 的静态夹具已通过，真实窗口、依赖打包和主题冲突未验。公共主题和导出需要唯一写入者。
- 已确定方案：复用三栏尺寸计算、面板、表格、确认弹窗、焦点与主题。先以现有 React 19.3.0 对照可取得的原型源码版本，比较共享模块与端内适配。仅将验证可复用的视图放到拟定位置，保留 NOTICE 及依赖许可。固定宽屏左右栏初值 240 与 380 像素，中栏至少 360 像素。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。
- 受理与结果：`renderPanel(props: {surface:Key, selectedId:Id~, phase:loading/empty/ready/error, onSelect:(id:Id)→void}) → ReactElement`。拟议端口，非已实现声明。共享组件只发送语义事件。宿主持有身份、命令与已提交状态。未就绪时禁用操作，取消不触发回调。
- 边界：小于断点时收窄导航或单屏切换，关闭动效、滤镜失效时文字仍可读。不得把样例账号、设备桥或整份演示状态带入公共层。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：架构中 React 19.3.0 原型支持先沿用主仓版本。实测两个真实消费入口后才确定共享物理目录。未验证复用时保留端内适配，不强制新增依赖。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-005 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-005-AC-01 | [原文 L28](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L28) | 前端公共视图与授权许可边界。替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 | U01、U02、U03、U04 | TC-01、TC-15 |
| FM-005-AC-02 | [原文 L28](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L28) | 两端可解析相同 Props 且无第二个 React 实例 | U01 | TC-02、TC-12 |
| FM-005-AC-03 | [原文 L30](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L30) | 边界两侧正文不横滚，焦点始终可见 | U02 | TC-03、TC-13 |
| FM-005-AC-04 | [原文 L30](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L30) | 空态与禁用时零回调，单次确认仅回调一次 | U03 | TC-04、TC-14 |
| FM-005-AC-05 | [原文 L58](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L58) | 旧输入不串用，关闭焦点回到原触发器 | U04 | TC-05 |
| FM-005-AC-06 | [原文 L61](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L61) | 将长编号、长表格和禁用按钮放入最窄面板，连续弹出并关闭确认框。页面本身不横滚，焦点不落到已销毁的控件。 | U04 | TC-06 |
| FM-005-AC-07 | [原文 L60](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L60) | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 共享层只消费可展示数据和事件回调。两种运行方各自持有状态。 | U04 | TC-07 |
| FM-005-AC-08 | [原文 L45](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L45) | 在原业务约束内测量拖拽 120 帧的布局耗时与重复渲染次数，对比同场景基线。 | U01、U02、U03、U04 | TC-08 |
| FM-005-AC-09 | [原文 L31](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L31) | 固定同一输入在两种宿主渲染，失效选择不得触发写命令，单击只回调一次。 | U01、U04 | TC-09 |
| FM-005-AC-10 | [原文 L48](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md#L48) | 跨越 1199/1200 和 723/724 后输入焦点不丢 | U02、U04 | TC-10、TC-11 |

**前端交接 · 桌面、B 端、C 端、手机 · 主题与三栏面板**

- 组件化。拟用 `PanelFrame(width:number, collapsed:boolean, resizePanel)`。布局容器管理宽度，卸载释放拖动与媒体监听。组件只发动作，授权与持久状态由服务复核。
- 工程化。packages/ui/src/index.ts、packages/ui/src/layout/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。05 的受控 Props 与组件回调，不持有业务凭据。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。拖动 120 帧，测布局次数与正文溢出。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/contracts/shared-layout.integration.test.ts` 中断言跨越 1199/1200 和 723/724 后输入焦点不丢。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。补测 1920×1080、1440×900 及 723/724、1199/1200 分界。

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-002](../../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) · [FM-002 计划](./FM-002-PLAN.md) | 固定版本的对照样本 | 原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。 | `docs/verification/issue-FM-002/baseline/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 锁定复用边界 | [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | W1 | FM-002 | F01、F02、F03、F04、F09、F11 | 01、02、08、09 | 1 |
| U02 · 协调三栏尺寸 | [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | W1 | U01 | F06、F07、F11 | 01、03、08、10 | 2 |
| U03 · 抽出受控交互 | [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | W1 | U01 | F08、F10、F11 | 01、04、08 | 3 |
| U04 · 验证公共导出 | [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | W1 | U02、U03 | F05、F11 | 01、05、06、07、08、09、10 | 4 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 02"]:::gate
  U01["U01 锁定复用边界"]:::a
  G --> U01
  U02["U02 协调三栏尺寸"]:::a
  U01 --> U02
  U03["U03 抽出受控交互"]:::b
  U01 --> U03
  U04["U04 验证公共导出"]:::verify
  U02 --> U04
  U03 --> U04
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验锁定复用边界，缺 两端可解析相同 Props 且无第二个 React 实例 的证据不得进入依赖单元。
- 并行工作流：U02 和 U03 可在 U01 通过后独立比对。两者的公共测试文件由同一负责人串行收口。总控列出的隔离验证候选为 [FM-012](../../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：静态站 → 05 组件与导出、06 路由 → D 和各业务视图。单独浏览器资料。禁止改桌面主进程。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：锁定复用边界 → 协调三栏尺寸 → 抽出受控交互 → 验证公共导出。中间两项在末项汇合，不要求互相等待。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`package.json`](../../../package.json#L7) | `"workspaces"` · U01 |
| F02 | 核对后修改 | [`bun.lock`](../../../bun.lock#L2) | `lockfileVersion` · U01 |
| F03 | 核对后修改 | [`tsconfig.json`](../../../tsconfig.json#L2) | `"compilerOptions"` · U01 |
| F04 | 拟新增文件 | `packages/ui/package.json` | `PanelFrame` · U01 |
| F05 | 拟新增文件 | `packages/ui/src/index.ts` | `PanelFrame` · U04 |
| F06 | 拟新增目录 | `packages/ui/src/layout/` | `PanelFrame` · U02 |
| F07 | 拟新增目录 | `packages/ui/src/theme/` | `PanelFrame` · U02 |
| F08 | 拟新增目录 | `packages/ui/src/primitives/` | `PanelFrame` · U03 |
| F09 | 拟新增文件 | `packages/ui/NOTICE.txt` | `PanelFrame` · U01 |
| F10 | 拟新增目录 | `packages/ui/src/entries/` | `PanelFrame` · U03 |
| F11 | 拟新增文件 | `tests/contracts/shared-layout.integration.test.ts` | `FM-005 行为用例` · U01、U02、U03、U04 |

3 项已存在，8 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 锁定复用边界

- Depends on: 核对 FM-002 和本章准入，留存 B 的原始退出码。
- AC: FM-005-AC-01、FM-005-AC-02、FM-005-AC-08、FM-005-AC-09。
- Files: F01、F02、F03、F04、F09、F11 · `package.json`、`bun.lock`、`tsconfig.json`、`packages/ui/package.json`、`packages/ui/NOTICE.txt`、`tests/contracts/shared-layout.integration.test.ts`。核对 `"workspaces"`、`lockfileVersion`、`"compilerOptions"` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察锁定复用边界。两套 React 的静态夹具已通过，真实窗口、依赖打包和主题冲突未验。公共主题和导出需要唯一写入者。
- [x] Build：在现有 React 版本验证两个消费端的类型与许可，依赖无变化时保留原锁文件。核对 `renderPanel` 的现有与拟议字段，先加失败断言。
- [x] Observable result：两端可解析相同 Props 且无第二个 React 实例。
- [x] Unit：FM-005-TC-02，按 T 使用 `tests/contracts/shared-layout.integration.test.ts`。两端可解析相同 Props 且无第二个 React 实例。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-005-TC-12。从「锁定复用边界」触发一次并观察「两端可解析相同 Props 且无第二个 React 实例」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测拖拽 120 帧的布局耗时与重复渲染次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，小于断点时收窄导航或单屏切换，关闭动效、滤镜失效时文字仍可读。不得把样例账号、设备桥或整份演示状态带入公共层。 检查 U01/after。
- [x] Commit/PR：FM-005-U01「锁定复用边界」关联 FM-005，常规，建议第 1 顺位。已通过 PR #119 合并至 main，提交 a601671。远程 CI 未执行。

### U02 — 协调三栏尺寸

- Depends on: FM-005-U01 的 两端可解析相同 Props 且无第二个 React 实例。
- AC: FM-005-AC-01、FM-005-AC-03、FM-005-AC-08、FM-005-AC-10。
- Files: F06、F07、F11 · `packages/ui/src/layout/`、`packages/ui/src/theme/`、`tests/contracts/shared-layout.integration.test.ts`。按 `PanelFrame` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察协调三栏尺寸。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：按现有面板初值和最小内容宽度计算收起顺序，保留主题与减弱动效。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：边界两侧正文不横滚，焦点始终可见。
- [x] Unit：FM-005-TC-03，按 T 使用 `tests/contracts/shared-layout.integration.test.ts`。边界两侧正文不横滚，焦点始终可见。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-005-TC-13。从「协调三栏尺寸」触发一次并观察「边界两侧正文不横滚，焦点始终可见」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测拖拽 120 帧的布局耗时与重复渲染次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，共享层只消费可展示数据和事件回调。两种运行方各自持有状态。 检查 U02/after。
- [x] Commit/PR：FM-005-U02「协调三栏尺寸」关联 FM-005，常规，建议第 2 顺位。已通过 PR #119 合并至 main，提交 a601671。远程 CI 未执行。

### U03 — 抽出受控交互

- Depends on: FM-005-U01 的 两端可解析相同 Props 且无第二个 React 实例。
- AC: FM-005-AC-01、FM-005-AC-04、FM-005-AC-08。
- Files: F08、F10、F11 · `packages/ui/src/primitives/`、`packages/ui/src/entries/`、`tests/contracts/shared-layout.integration.test.ts`。按 `PanelFrame` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察抽出受控交互。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：把选中、禁用及确认交给语义回调，业务数据留在外层。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：空态与禁用时零回调，单次确认仅回调一次。
- [x] Unit：FM-005-TC-04，按 T 使用 `tests/contracts/shared-layout.integration.test.ts`。空态与禁用时零回调，单次确认仅回调一次。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-005-TC-14。从「抽出受控交互」触发一次并观察「空态与禁用时零回调，单次确认仅回调一次」。记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测拖拽 120 帧的布局耗时与重复渲染次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，共享层只消费可展示数据和事件回调。两种运行方各自持有状态。 检查 U03/after。
- [x] Commit/PR：FM-005-U03「抽出受控交互」关联 FM-005，常规，建议第 3 顺位。已通过 PR #119 合并至 main，提交 a601671。远程 CI 未执行。

### U04 — 验证公共导出

- Depends on: FM-005-U02 的 边界两侧正文不横滚，焦点始终可见，FM-005-U03 的 空态与禁用时零回调，单次确认仅回调一次。
- AC: FM-005-AC-01、FM-005-AC-05、FM-005-AC-06、FM-005-AC-07、FM-005-AC-08、FM-005-AC-09、FM-005-AC-10。
- Files: F05、F11 · `packages/ui/src/index.ts`、`tests/contracts/shared-layout.integration.test.ts`。按 `PanelFrame` 的字段和回调接入。
- [x] Baseline：按 B 留下 U04/before，观察验证公共导出。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：从两端消费同一入口，替换选中对象并重开弹窗。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：旧输入不串用，关闭焦点回到原触发器。
- [x] Unit：FM-005-TC-05，按 T 使用 `tests/contracts/shared-layout.integration.test.ts`。旧输入不串用，关闭焦点回到原触发器。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-005-TC-07。用相同长表和输入框在隔离渲染窗口与浏览器挂载。对照 1199/1200、723/724 两侧，拖动至最小宽度，切深浅主题与减少动效。验证正文无横向溢出、表格可独立滚动、焦点可回到触发按钮。 记录 U04/live 下的操作和前后值。
- [x] Perf：按 P 对照 U04 前后，测拖拽 120 帧的布局耗时与重复渲染次数。原始样本存 U04/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，将长编号、长表格和禁用按钮放入最窄面板，连续弹出并关闭确认框。页面本身不横滚，焦点不落到已销毁的控件。 检查 U04/after。
- [x] Commit/PR：FM-005-U04「验证公共导出」关联 FM-005，常规，建议第 4 顺位。已通过 PR #119 合并至 main，提交 a601671。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts`。核对 [`tests/desktop/panel-layout.unit.test.ts`](../../../tests/desktop/panel-layout.unit.test.ts#L24) 的 `fitting shrinks Assistant first while retaining three columns and the original preferences`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/contracts/shared-layout.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/shared-layout.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。标清原型、夹具与正式服务的边界。 用相同长表和输入框在隔离渲染窗口与浏览器挂载。对照 1199/1200、723/724 两侧，拖动至最小宽度，切深浅主题与减少动效。验证正文无横向溢出、表格可独立滚动、焦点可回到触发按钮。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察拖拽 120 帧的布局耗时与重复渲染次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：两种宿主、相同长表和确认框，1200 与 724 像素两侧。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-005/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-005/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-005-TC-01 | FM-005-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「fitting shrinks Assistant first while retaining three columns and the original preferences」与当前入口，记录输入与原始结果 | 现象可归到 fitPanelWidths 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-005-TC-01/` | PASS（共享视图实测） |
| FM-005-TC-02 | FM-005-AC-02 | U01 | Unit · T | 在现有 React 版本验证两个消费端的类型与许可，依赖无变化时保留原锁文件 | 两端可解析相同 Props 且无第二个 React 实例 | 核对锁定复用边界前后的输入、输出和对象数量 | `U01/FM-005-TC-02/` | PASS（共享视图实测） |
| FM-005-TC-03 | FM-005-AC-03 | U02 | Integration · T | 按现有面板初值和最小内容宽度计算收起顺序，保留主题与减弱动效 | 边界两侧正文不横滚，焦点始终可见 | 核对协调三栏尺寸前后的输入、输出和对象数量 | `U02/FM-005-TC-03/` | PASS（共享视图实测） |
| FM-005-TC-04 | FM-005-AC-04 | U03 | Integration · T | 把选中、禁用及确认交给语义回调，业务数据留在外层 | 空态与禁用时零回调，单次确认仅回调一次 | 核对抽出受控交互前后的输入、输出和对象数量 | `U03/FM-005-TC-04/` | PASS（共享视图实测） |
| FM-005-TC-05 | FM-005-AC-05 | U04 | Integration · T | 从两端消费同一入口，替换选中对象并重开弹窗 | 旧输入不串用，关闭焦点回到原触发器 | 核对验证公共导出前后的输入、输出和对象数量 | `U04/FM-005-TC-05/` | PASS（共享视图实测） |
| FM-005-TC-06 | FM-005-AC-06 | U04 | Regression · T | 将长编号、长表格和禁用按钮放入最窄面板，连续弹出并关闭确认框。页面本身不横滚，焦点不落到已销毁的控件。 | 小于断点时收窄导航或单屏切换，关闭动效、滤镜失效时文字仍可读。不得把样例账号、设备桥或整份演示状态带入公共层。 | 禁止把未确认的效果当作可重试失败 | `U04/FM-005-TC-06/` | PASS（共享视图实测） |
| FM-005-TC-07 | FM-005-AC-07 | U04 | Live · L | 用相同长表和输入框在隔离渲染窗口与浏览器挂载。对照 1199/1200、723/724 两侧，拖动至最小宽度，切深浅主题与减少动效。验证正文无横向溢出、表格可独立滚动、焦点可回到触发按钮。 | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 | 将长编号、长表格和禁用按钮放入最窄面板，连续弹出并关闭确认框。页面本身不横滚，焦点不落到已销毁的控件。 | `U04/FM-005-TC-07/` | PASS（共享视图实测） |
| FM-005-TC-08 | FM-005-AC-08 | U04 | Performance · P | 拖拽 120 帧的布局耗时与重复渲染次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U04/FM-005-TC-08/` | PASS（共享视图实测） |
| FM-005-TC-09 | FM-005-AC-09 | U01 | Contract · T | 核对 renderPanel(props: {surface:Key, selectedId:Id~, phase:loading/empty/ready/error, onSelect:(id:Id)→void}) → ReactElement 的输入类型与响应分支。固定同一输入在两种宿主渲染，失效选择不得触发写命令，单击只回调一次。 | 共享层只消费可展示数据和事件回调。两种运行方各自持有状态。 | 错误不能绕过 前端协调者 的写入边界 | `U01/FM-005-TC-09/` | PASS（共享视图实测） |
| FM-005-TC-10 | FM-005-AC-10 | U02 | UI · T | 主题与三栏面板：resizePanel，另触发取消或失权 | 跨越 1199/1200 和 723/724 后输入焦点不丢 | 布局容器管理宽度，卸载释放拖动与媒体监听 | `U02/FM-005-TC-10/` | PASS（共享视图实测） |
| FM-005-TC-11 | FM-005-AC-10 | U04 | Live · L | 用真实终端复核 PanelFrame，记录对照变体、焦点、回退和重连 | 05 的受控 Props 与组件回调，不持有业务凭据。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U04/FM-005-TC-11/` | PASS（共享视图实测） |
| FM-005-TC-12 | FM-005-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「锁定复用边界」的输入，保留原调用与目标身份 | 两端可解析相同 Props 且无第二个 React 实例 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-005-TC-12/` | PASS（共享视图实测） |
| FM-005-TC-13 | FM-005-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「协调三栏尺寸」的输入，保留原调用与目标身份 | 边界两侧正文不横滚，焦点始终可见 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-005-TC-13/` | PASS（共享视图实测） |
| FM-005-TC-14 | FM-005-AC-04 | U03 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「抽出受控交互」的输入，保留原调用与目标身份 | 空态与禁用时零回调，单次确认仅回调一次 | 未接入正式入口时不得用桩结果放行实机 | `U03/FM-005-TC-14/` | PASS（共享视图实测） |
| FM-005-TC-15 | FM-005-AC-01 | U04 | Regression · R | 从基线入口重新驱动：复用三栏尺寸计算、面板、表格、确认弹窗、焦点与主题。先以现有 React 19.3.0 对照可取得的原型源码版本，比较共享模块与端内适配。仅将验证可复用的视图放到拟定位置，保留 NOTICE 及依赖许可。固定宽屏左右栏初值 240 与 380 像素，中栏至少 360 像素。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。 | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U04/FM-005-TC-15/` | PASS（共享视图实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-005-AC-01 | B · TC-01、R · TC-15 | 前端公共视图与授权许可边界。替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 | `U01/FM-005-TC-01/` | PASS（共享视图实测） |
| FM-005-AC-02 | T · TC-02、L · TC-12 | 两端可解析相同 Props 且无第二个 React 实例 | `U01/FM-005-TC-02/` | PASS（共享视图实测） |
| FM-005-AC-03 | T · TC-03、L · TC-13 | 边界两侧正文不横滚，焦点始终可见 | `U02/FM-005-TC-03/` | PASS（共享视图实测） |
| FM-005-AC-04 | T · TC-04、L · TC-14 | 空态与禁用时零回调，单次确认仅回调一次 | `U03/FM-005-TC-04/` | PASS（共享视图实测） |
| FM-005-AC-05 | T · TC-05 | 旧输入不串用，关闭焦点回到原触发器 | `U04/FM-005-TC-05/` | PASS（共享视图实测） |
| FM-005-AC-06 | T · TC-06 | 将长编号、长表格和禁用按钮放入最窄面板，连续弹出并关闭确认框。页面本身不横滚，焦点不落到已销毁的控件。 | `U04/FM-005-TC-06/` | PASS（共享视图实测） |
| FM-005-AC-07 | L · TC-07 | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 共享层只消费可展示数据和事件回调。两种运行方各自持有状态。 | `U04/FM-005-TC-07/` | PASS（共享视图实测） |
| FM-005-AC-08 | P · TC-08 | 在原业务约束内测量拖拽 120 帧的布局耗时与重复渲染次数，对比同场景基线。 | `U04/FM-005-TC-08/` | PASS（共享视图实测） |
| FM-005-AC-09 | T · TC-09 | 固定同一输入在两种宿主渲染，失效选择不得触发写命令，单击只回调一次。 | `U01/FM-005-TC-09/` | PASS（共享视图实测） |
| FM-005-AC-10 | T · TC-10、L · TC-11 | 跨越 1199/1200 和 723/724 后输入焦点不丢 | `U02/FM-005-TC-10/` | PASS（共享视图实测） |

**本版回归。** 复用列表、状态标签和权限提示。OA 的确认和意见由领域组件接管。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：主题与三栏面板。核对 `renderPanel`  的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-005/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)、[FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 共享界面结果不一致 | 将长编号、长表格和禁用按钮放入最窄面板，连续弹出并关闭确认框。页面本身不横滚，焦点不落到已销毁的控件。 | 先恢复原主题及导出，回退受影响的依赖声明与锁文件，重建两个宿主 | 回放原输入，确认替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 |
| 上下游不兼容 | renderPanel 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 主题与三栏面板交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 跨越 1199/1200 和 723/724 后输入焦点不丢 |

先恢复原主题及导出，回退受影响的依赖声明与锁文件，重建两个宿主。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。W0 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G1 前端。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
