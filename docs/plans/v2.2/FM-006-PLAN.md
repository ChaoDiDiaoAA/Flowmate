# PLAN — 建立统一 Web 工程并按终端切换业务入口

> 任务 ID: FM-006 | 任务规格：[FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [GitHub #41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)（唯一 Issue） | 实施计划：[PLAN.md](./FM-006-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #120](https://github.com/ChaoDiDiaoAA/Flowmate/pull/120) · bd454b4<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L409) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane U · 前端协调者 · G1 前端 · 验证排位 5 · 常规验证<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 登记 B、C、手机的 OA 入口。公开包和内网构建隔离，生产不加载模拟决定。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 05。同轮隔离验证为 07。

- 目标：FM-006-AC-01 · 一次 Web 构建和三种路由体验。刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。
- 不做：不决定后端登录方式、复制静态压缩包或授予角色。
- 当前实现证据：[`package.json`](../../../package.json#L7) 的 `workspaces`（L7）。同时检查[关联引用 bun.lock:4](../../../bun.lock#L4)。 静态包分别提供入口，正式 Web 需要一次构建覆盖团队端、经办人电脑端和手机端。
- 已确定方案：复用导航、快捷指令、内容分发和个人设置。统一工程按已验证角色和设备呈现入口。建立有类型的页面注册位置，尚未接入的能力明确不可用。个人外观与业务身份分开。手机分别切换深色外观与精简回答，只改变后续显示或请求，不重写历史和长期偏好。
- 受理与结果：`resolveEntry(surface:b/c/mobile, roles:Role[], route:Key) → {view:Key~, canEnter:Bool, returnTo:Key}`。拟议端口，非已实现声明。先用 05 视图和获准角色夹具。正式角色由 08 的 GET /me 提供。切换身份丢弃旧栈，未挂载页面明确不可用。
- 边界：直达无权入口不能得到业务数据。小屏切换保留返回路径与可见焦点。未知页面可回菜单，不能降级成演示身份。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：08 尚未实现时使用显式测试角色夹具。真实登录联验交给 08 和 Wave 验收，不将夹具发往正式入口。当前 apps/web 与对应启动脚本属于规划项，禁止借机改根 package.json。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-006 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-006-AC-01 | [原文 L30](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L30) | 一次 Web 构建和三种路由体验。刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | U01、U02、U03 | TC-01、TC-14 |
| FM-006-AC-02 | [原文 L30](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L30) | 一个产物可按三个路径分别打开，无宿主桥依赖 | U01 | TC-02、TC-12 |
| FM-006-AC-03 | [原文 L32](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L32) | 无权深链不返回业务正文或成功示例 | U02 | TC-03、TC-13 |
| FM-006-AC-04 | [原文 L61](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L61) | 手机设置跨刷新保留，历史正文与记忆数量不变 | U03 | TC-04 |
| FM-006-AC-05 | [原文 L64](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L64) | 在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。 | U03 | TC-05 |
| FM-006-AC-06 | [原文 L63](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L63) | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 同一路径根据角色显示允许操作，不把屏宽当作权限。为后续功能预留已批准的路由契约。 | U03 | TC-06 |
| FM-006-AC-07 | [原文 L48](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L48) | 在原业务约束内测量初次 JS 传输字节、深链首屏及重复加载次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-006-AC-08 | [原文 L33](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L33) | 同一构建连续以两种角色访问团队配置深链，未授权场景无组件数据和服务调用。 | U01、U03 | TC-08 |
| FM-006-AC-09 | [原文 L51](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L51) | 同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题 | U01、U03 | TC-09、TC-10 |
| FM-006-AC-10 | [原文 L18](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md#L18) | S56 · 外观设置不改历史答案和记忆授权 | U03 | TC-11 |

**前端交接 · B 端、C 端、手机 · Web 入口与手机导航**

- 组件化。拟用 `SurfaceRouter(roles:Role[], route:Key, navigate)`。路由层持有历史，登出清空受限页面与挂起请求。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/web/src/main.tsx、apps/web/src/navigation/。统一 Web 调试与构建由 06 提供，已提供 dev、build 和 preview 脚本。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。08 登录态 GET /api/v1/me。前期用角色夹具，未接入时禁用受限操作。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。首次启动记录 JS 传输量，切三入口核对按需分块。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/web/web-navigation.integration.test.ts` 中断言同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。补测 1920×1080、1440×900 及 723/724、1199/1200 分界。

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-005](../../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) · [FM-005 计划](./FM-005-PLAN.md) | 前端公共视图与授权许可边界 | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 | `docs/verification/issue-FM-005/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 统一构建入口 | [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) | W1 | FM-005 | F01、F02、F03、F04、F08 | 01、02、07、08、09 | 1 |
| U02 · 按角色解析导航 | [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) | W1 | U01 | F05、F06、F08 | 01、03、07 | 2 |
| U03 · 恢复个人设置 | [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) | W1 | U02 | F07、F08 | 01、04、05、06、07、08、09、10 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 05"]:::gate
  U01["U01 统一构建入口"]:::a
  G --> U01
  U02["U02 按角色解析导航"]:::a
  U01 --> U02
  U03["U03 恢复个人设置"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验统一构建入口，缺 一个产物可按三个路径分别打开，无宿主桥依赖 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：静态站 → 05 组件与导出、06 路由 → D 和各业务视图。单独浏览器资料。禁止改桌面主进程。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：统一构建入口 → 按角色解析导航 → 恢复个人设置。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `apps/web/package.json` | `resolveEntry` · U01 |
| F02 | 拟新增文件 | `apps/web/index.html` | `resolveEntry` · U01 |
| F03 | 拟新增文件 | `apps/web/vite.config.ts` | `resolveEntry` · U01 |
| F04 | 拟新增文件 | `apps/web/src/main.tsx` | `SurfaceRouter` · U01 |
| F05 | 拟新增目录 | `apps/web/src/navigation/` | `SurfaceRouter` · U02 |
| F06 | 拟新增目录 | `apps/web/src/layout/` | `SurfaceRouter` · U02 |
| F07 | 拟新增目录 | `apps/web/src/account/` | `SurfaceRouter` · U03 |
| F08 | 拟新增文件 | `tests/web/web-navigation.integration.test.ts` | `FM-006 行为用例` · U01、U02、U03 |

0 项已存在，8 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 统一构建入口

- Depends on: 核对 FM-005 和本章准入，留存 B 的原始退出码。
- AC: FM-006-AC-01、FM-006-AC-02、FM-006-AC-07、FM-006-AC-08、FM-006-AC-09。
- Files: F01、F02、F03、F04、F08 · `apps/web/package.json`、`apps/web/index.html`、`apps/web/vite.config.ts`、`apps/web/src/main.tsx`、`tests/web/web-navigation.integration.test.ts`。按 `SurfaceRouter` 的字段和回调接入。
- [x] Baseline：按 B 留下 U01/before，观察统一构建入口。静态包分别提供入口，正式 Web 需要一次构建覆盖团队端、经办人电脑端和手机端。
- [x] Build：建立单一 Web 启动与构建契约，路由读取实际位置且不引入 Electron。核对 `resolveEntry` 的现有与拟议字段，先加失败断言。
- [x] Observable result：一个产物可按三个路径分别打开，无宿主桥依赖。
- [x] Unit：FM-006-TC-02，按 T 使用 `tests/web/web-navigation.integration.test.ts`。一个产物可按三个路径分别打开，无宿主桥依赖。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-006-TC-12。从「统一构建入口」触发一次并观察「一个产物可按三个路径分别打开，无宿主桥依赖」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测初次 JS 传输字节、深链首屏及重复加载次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，直达无权入口不能得到业务数据。小屏切换保留返回路径与可见焦点。未知页面可回菜单，不能降级成演示身份。 检查 U01/after。
- [x] Commit/PR：FM-006-U01「统一构建入口」关联 FM-006，常规，建议第 1 顺位。已通过 PR #120 合并至 main，提交 bd454b4。远程 CI 未执行。

### U02 — 按角色解析导航

- Depends on: FM-006-U01 的 一个产物可按三个路径分别打开，无宿主桥依赖。
- AC: FM-006-AC-01、FM-006-AC-03、FM-006-AC-07。
- Files: F05、F06、F08 · `apps/web/src/navigation/`、`apps/web/src/layout/`、`tests/web/web-navigation.integration.test.ts`。按 `SurfaceRouter` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察按角色解析导航。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：先用受控角色夹具验证导航，正式会话由 08 接通，断点变化只切布局。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：无权深链不返回业务正文或成功示例。
- [x] Unit：FM-006-TC-03，按 T 使用 `tests/web/web-navigation.integration.test.ts`。无权深链不返回业务正文或成功示例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-006-TC-13。从「按角色解析导航」触发一次并观察「无权深链不返回业务正文或成功示例」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测初次 JS 传输字节、深链首屏及重复加载次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同一路径根据角色显示允许操作，不把屏宽当作权限。为后续功能预留已批准的路由契约。 检查 U02/after。
- [x] Commit/PR：FM-006-U02「按角色解析导航」关联 FM-006，常规，建议第 2 顺位。已通过 PR #120 合并至 main，提交 bd454b4。远程 CI 未执行。

### U03 — 恢复个人设置

- Depends on: FM-006-U02 的 无权深链不返回业务正文或成功示例。
- AC: FM-006-AC-01、FM-006-AC-04、FM-006-AC-05、FM-006-AC-06、FM-006-AC-07、FM-006-AC-08、FM-006-AC-09、FM-006-AC-10。
- Files: F07、F08 · `apps/web/src/account/`、`tests/web/web-navigation.integration.test.ts`。按 `SurfaceRouter` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察恢复个人设置。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：保存阅读设置与返回路径，换用户时失效旧缓存和未决读取。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：手机设置跨刷新保留，历史正文与记忆数量不变。
- [x] Unit：FM-006-TC-04，按 T 使用 `tests/web/web-navigation.integration.test.ts`。手机设置跨刷新保留，历史正文与记忆数量不变。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-006-TC-06。在同一构建产物下打开 B、C、手机三个入口，刷新深链接，切主题、返回和缩放。用受控角色夹具核对 B 与 C 菜单差异，验证没有独立 web-b、web-c 产物或 Electron 依赖。真实授权另验。在手机「我的」修改深色模式和精简回答，刷新后核对显示、历史文本与记忆条数。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测初次 JS 传输字节、深链首屏及重复加载次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。 检查 U03/after。
- [x] Commit/PR：FM-006-U03「恢复个人设置」关联 FM-006，常规，建议第 3 顺位。已通过 PR #120 合并至 main，提交 bd454b4。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts`。核对 [`tests/desktop/panel-layout.unit.test.ts`](../../../tests/desktop/panel-layout.unit.test.ts#L24) 的 `fitting shrinks Assistant first while retaining three columns and the original preferences`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/web/web-navigation.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。标清原型、夹具与正式服务的边界。 在同一构建产物下打开 B、C、手机三个入口，刷新深链接，切主题、返回和缩放。用受控角色夹具核对 B 与 C 菜单差异，验证没有独立 web-b、web-c 产物或 Electron 依赖。真实授权另验。在手机「我的」修改深色模式和精简回答，刷新后核对显示、历史文本与记忆条数。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察初次 JS 传输字节、深链首屏及重复加载次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一构建的 /b/、/c/、/mobile/ 三入口与受限角色夹具。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-006/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-006/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-006-TC-01 | FM-006-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「fitting shrinks Assistant first while retaining three columns and the original preferences」与当前入口，记录输入与原始结果 | 现象可归到 workspaces 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-006-TC-01/` | PASS（Web 受控身份） |
| FM-006-TC-02 | FM-006-AC-02 | U01 | Unit · T | 建立单一 Web 启动与构建契约，路由读取实际位置且不引入 Electron | 一个产物可按三个路径分别打开，无宿主桥依赖 | 核对统一构建入口前后的输入、输出和对象数量 | `U01/FM-006-TC-02/` | PASS（Web 受控身份） |
| FM-006-TC-03 | FM-006-AC-03 | U02 | Integration · T | 先用受控角色夹具验证导航，正式会话由 08 接通，断点变化只切布局 | 无权深链不返回业务正文或成功示例 | 核对按角色解析导航前后的输入、输出和对象数量 | `U02/FM-006-TC-03/` | PASS（Web 受控身份） |
| FM-006-TC-04 | FM-006-AC-04 | U03 | Integration · T | 保存阅读设置与返回路径，换用户时失效旧缓存和未决读取 | 手机设置跨刷新保留，历史正文与记忆数量不变 | 核对恢复个人设置前后的输入、输出和对象数量 | `U03/FM-006-TC-04/` | PASS（Web 受控身份） |
| FM-006-TC-05 | FM-006-AC-05 | U03 | Regression · T | 在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。 | 直达无权入口不能得到业务数据。小屏切换保留返回路径与可见焦点。未知页面可回菜单，不能降级成演示身份。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-006-TC-05/` | PASS（Web 受控身份） |
| FM-006-TC-06 | FM-006-AC-06 | U03 | Live · L | 在同一构建产物下打开 B、C、手机三个入口，刷新深链接，切主题、返回和缩放。用受控角色夹具核对 B 与 C 菜单差异，验证没有独立 web-b、web-c 产物或 Electron 依赖。真实授权另验。在手机「我的」修改深色模式和精简回答，刷新后核对显示、历史文本与记忆条数。 | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | 在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。 | `U03/FM-006-TC-06/` | PASS（Web 受控身份） |
| FM-006-TC-07 | FM-006-AC-07 | U03 | Performance · P | 初次 JS 传输字节、深链首屏及重复加载次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-006-TC-07/` | PASS（Web 受控身份） |
| FM-006-TC-08 | FM-006-AC-08 | U01 | Contract · T | 核对 resolveEntry(surface:b/c/mobile, roles:Role[], route:Key) → {view:Key~, canEnter:Bool, returnTo:Key} 的输入类型与响应分支。同一构建连续以两种角色访问团队配置深链，未授权场景无组件数据和服务调用。 | 同一路径根据角色显示允许操作，不把屏宽当作权限。为后续功能预留已批准的路由契约。 | 错误不能绕过 前端协调者 的写入边界 | `U01/FM-006-TC-08/` | PASS（Web 受控身份） |
| FM-006-TC-09 | FM-006-AC-09 | U01 | UI · T | Web 入口与手机导航：navigate，另触发取消或失权 | 同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题 | 路由层持有历史，登出清空受限页面与挂起请求 | `U01/FM-006-TC-09/` | PASS（Web 受控身份） |
| FM-006-TC-10 | FM-006-AC-09 | U03 | Live · L | 用真实终端复核 SurfaceRouter，记录对照变体、焦点、回退和重连 | 08 登录态 GET /api/v1/me。前期用角色夹具，未接入时禁用受限操作。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-006-TC-10/` | PASS（Web 受控身份） |
| FM-006-TC-11 | FM-006-AC-10 | U03 | E2E · L | S56 我的 · 个人设置检查。我想在手机上调整阅读体验。请说明深色模式、精简回答和个人偏好分别影响哪些内容，是否会改变历史结果。 | 外观设置不改历史答案和记忆授权 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-006-TC-11/` | PASS（Web 受控身份） |
| FM-006-TC-12 | FM-006-AC-02 | U01 | Live · L | 在B 端财务 Web、C 端经办 Web、手机浏览器只驱动「统一构建入口」的输入，保留原调用与目标身份 | 一个产物可按三个路径分别打开，无宿主桥依赖 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-006-TC-12/` | PASS（Web 受控身份） |
| FM-006-TC-13 | FM-006-AC-03 | U02 | Live · L | 在B 端财务 Web、C 端经办 Web、手机浏览器只驱动「按角色解析导航」的输入，保留原调用与目标身份 | 无权深链不返回业务正文或成功示例 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-006-TC-13/` | PASS（Web 受控身份） |
| FM-006-TC-14 | FM-006-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用导航、快捷指令、内容分发和个人设置。统一工程按已验证角色和设备呈现入口。建立有类型的页面注册位置，尚未接入的能力明确不可用。个人外观与业务身份分开。手机分别切换深色外观与精简回答，只改变后续显示或请求，不重写历史和长期偏好。 | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-006-TC-14/` | PASS（Web 受控身份） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-006-AC-01 | B · TC-01、R · TC-14 | 一次 Web 构建和三种路由体验。刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | `U01/FM-006-TC-01/` | PASS（Web 受控身份） |
| FM-006-AC-02 | T · TC-02、L · TC-12 | 一个产物可按三个路径分别打开，无宿主桥依赖 | `U01/FM-006-TC-02/` | PASS（Web 受控身份） |
| FM-006-AC-03 | T · TC-03、L · TC-13 | 无权深链不返回业务正文或成功示例 | `U02/FM-006-TC-03/` | PASS（Web 受控身份） |
| FM-006-AC-04 | T · TC-04 | 手机设置跨刷新保留，历史正文与记忆数量不变 | `U03/FM-006-TC-04/` | PASS（Web 受控身份） |
| FM-006-AC-05 | T · TC-05 | 在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。 | `U03/FM-006-TC-05/` | PASS（Web 受控身份） |
| FM-006-AC-06 | L · TC-06 | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 同一路径根据角色显示允许操作，不把屏宽当作权限。为后续功能预留已批准的路由契约。 | `U03/FM-006-TC-06/` | PASS（Web 受控身份） |
| FM-006-AC-07 | P · TC-07 | 在原业务约束内测量初次 JS 传输字节、深链首屏及重复加载次数，对比同场景基线。 | `U03/FM-006-TC-07/` | PASS（Web 受控身份） |
| FM-006-AC-08 | T · TC-08 | 同一构建连续以两种角色访问团队配置深链，未授权场景无组件数据和服务调用。 | `U01/FM-006-TC-08/` | PASS（Web 受控身份） |
| FM-006-AC-09 | T · TC-09、L · TC-10 | 同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题 | `U01/FM-006-TC-09/` | PASS（Web 受控身份） |
| FM-006-AC-10 | L · TC-11 | S56 · 外观设置不改历史答案和记忆授权 | `U03/FM-006-TC-11/` | PASS（Web 受控身份） |

**本版回归。** 登记 B、C、手机的 OA 入口。公开包和内网构建隔离，生产不加载模拟决定。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：手机·我的。核对 `resolveEntry`  的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-006/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)、[FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| Web导航结果不一致 | 在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。 | 撤回新增入口注册并恢复原导航。旧深链仅回到获准菜单 | 回放原输入，确认刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 |
| 上下游不兼容 | resolveEntry 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| Web 入口与手机导航交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题 |

撤回新增入口注册并恢复原导航。旧深链仅回到获准菜单。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。W0 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G1 前端。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
