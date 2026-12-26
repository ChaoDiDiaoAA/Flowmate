# [Wave-1][Parallel-D] 接入 Electron 工作台与受控桌面导航

## 依赖与并行编排
- **前置依赖**：[FM-005](./FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)（共享界面已由 #119 交付）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-006](./FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)**（对方 `apps/web/package.json`） 分别验证。本项 `apps/desktop/renderer/src/app.tsx` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-009](./FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)、[FM-048](./FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)、[FM-056](./FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) 提供可启动的 Electron 入口，仍需满足其余门禁。 本版另向 [FM-072](./FM-072-在桌面与 B 端核对审批来源和异常队列.md) [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107) 交接。
- **独占修改边界**：前端协调者（D）独占 `apps/desktop/renderer/src/app.tsx`、`apps/desktop/renderer/src/main.tsx`、`apps/desktop/renderer/src/styles.css`、`apps/desktop/renderer/src/panel-layout.tsx`、`apps/desktop/renderer/src/settings-workbench.tsx`、`electron.vite.config.ts`、`apps/desktop/renderer/src/desktop-navigation/`、`tests/desktop/desktop-navigation.integration.test.ts`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-007 · v2.2.8 · 主线复验通过 · 已交付 · M1 / W1 / D · 推荐第 5 轮** · [GitHub #42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)（Closed） · [PR #121](https://github.com/ChaoDiDiaoAA/Flowmate/pull/121) · 58b93d0。已有桌面运行入口需要承接静态站的导航、三栏与助手，并保留本机与自托管连接状态。

1. **可启动的 Electron 入口**：
   - 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。
   - 主验样例为 S82。本地模式和自托管模式有什么区别？
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。核对主仓 [`apps/desktop/main/index.ts`](../../apps/desktop/main/index.ts)、[`apps/desktop/preload/index.ts`](../../apps/desktop/preload/index.ts)。
   - 本地 / 自托管按授权区分。参照[四端演示](https://flowmate.yycai.top/)的实际交互。编译分块不作为组件源码，禁止正式应用运行时依赖演示域名。

### 🚫 明确不做（Non-Goals）
- 不让网页访问本机设备、重写宿主生命周期。
- 公共入口由契约协调者串行注册，迁移由存储负责人统一编号，公共导航和样式由前端协调者收口。未列入独占边界的文件只读。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：迁移工作台壳层、面板拖动、快捷入口、账户设置和诊断。桌面 B、C 入口按已获准身份显示，模块通过独立页面注册接入。保留主进程与 Preload 受控调用。
2. **边界与异常处理**：切换窗口或连接代次不得沿用旧目标。选定后台服务不可用时展示恢复操作，不启动第二个写入者。缺身份时不显示他人数据。
3. **状态与数据一致性**：窗口状态与服务状态分别读取，设备能力只经授权桥调用。
4. **接口提供与消费**：FM-007 负责 界面与桥接，使用方为 桌面。交接给 [FM-009](./FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)、[FM-048](./FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)、[FM-056](./FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)。
   - 输入依据为 [FM-005](./FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`apps/desktop/preload/index.ts`](../../apps/desktop/preload/index.ts#L429)。拟议签名不代表已实现。
5. **界面与桥接契约**（拟议端口，非已实现声明）
   - `openDesktop(view:Key, mode:local/service, revision:Rev) → {connected:Bool, active:Key~}`
   - 桌面导航使用受限桥。readWorkspace 只读取焦点，切换宿主后重建订阅。页面不能动态拼接外部 IPC channel。
   - **既有 IPC 接点**。逐项核对来源、原对象与调用回执。
     - [`window.flowmate.readWorkspace`](../../apps/desktop/preload/index.ts#L390) → `flowmate:read-workspace`
     - [`window.flowmate.getState`](../../apps/desktop/preload/index.ts#L319) → `flowmate:get-state`

6. **传输边界**：不新增公开 HTTP 路由。按本项端口、原协议及已列提供方完成交接。不得把桌面能力暴露给网页。

**四端前端交付约束 · 桌面模式与导航**

| 维度 | 本项交付与通过条件 |
|---|---|
| 组件化 | 桌面 · 桌面模式与导航。`LocationPicker(position:Key, connected:boolean, selectLocation: (intent) => void)` 是拟议视图边界。桌面壳保存选择。切换先取消旧订阅，不移动原 Work。|
| 性能优化 | 切换两种位置 20 次核对 IPC 订阅及窗口堆内存。相同构建、设备和样本分别记录冷启动及热操作原始值，以 Performance 或 Profiler 比较前后分布和副作用，不承诺未测收益。|
| 基础工程化 | apps/desktop/renderer/src/app.tsx、apps/desktop/renderer/src/main.tsx。Electron 复用 bun run dev 与 bun run build:desktop。共享导出、主题与主导航由 05–07 串行收口。 复用现有 React 与类型配置。拟建入口不可算作已通过。|
| 接口信息 | readWorkspace、getState。自托管状态通过 54/56 的只读接缝。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 |
| 简单测试 | `tests/desktop/desktop-navigation.integration.test.ts`。远程选项禁用，切回时恢复本地原阶段，不自动 enable。用最小交互断言核对实际 DOM、回调和调用次数，另验真实终端。|

**专项追溯。** C 编号为原命令。非 C 行是待验证场景，合成观察仅作测试输入。正式证据必须能定位调用主体、原操作、前后状态及副作用次数。

| 编号 | 命令或场景 | 输入或职责 | 核验结果 |
|---|---|---|---|
| [F16](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L150) | 桌面关闭，后台继续 | 独立复位后触发 | 自托管已开启时观察设备离线，重连设备。普通桌面进程退出则停下。 |
| [W02](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L258) | 只开桌面、只看历史、反复切换 Workspace | 切换月末与差旅 3 次 | 新提交 0 · 预算仍余 77 s |
| [M04](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L272) | 同名工作区、同号 Work 和同号 Session，依次从本地切到容器再切回 | 本地 S87、Docker S87 | 两个作用域 · 误合并 0 |
| [M11](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L279) | 不启动自托管，连续做本地业务，再仅开启和停止自托管 | 独立开关 Docker 两次 | 本地 W41 仍为第 17 阶段 |

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与桌面导航集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts`。补齐本项用例后执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-navigation.integration.test.ts`。通过标准为命令成功、目标用例无跳过，既有失败与新增回归分别列明。
   - 固定同一输入，逐项覆盖第二节的失败条件。断言返回状态、授权范围及持久结果，核对可启动的 Electron 入口。
   - **契约断言**：以旧连接回送用户选择，验证新窗口的票据和宿主未改变。断开后写操作不成功。
   - **双方核验**：原实现与拟增端口分别验证。确认错误分支不扩大权限、不产生未授权业务副作用。
2. **实机服务联调举证（Windows Electron，证据存 `docs/verification/issue-FM-007/contracts/`）**：
   - **Inner Loop · launch → doctor**：通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。标清原型、夹具与正式服务的边界。
   - **drive**：在 Windows Electron 切换本机和测试后台服务，调整窗口和面板后重开。模拟服务失联，核对只存在原宿主的数据根和写入者。检查快捷键、工作区唯一入口和 B、C 入口的未授权提示。 切自托管只读状态，断开后不得自动切回本地接管。
   - **反例**：退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。
   - **界面对照**：在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 核对 桌面模式与导航，保存操作前后截图、测试视口与状态差异。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：[实验记录](../verification/issue-FM-007/contracts/windows-20261226/results.md)区分隔离实测与正式服务。缺条件标受阻，独立记录本地、CI、合并和关闭。
   - **停止条件**：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。
   - **Outer Loop**：Wave 或大功能收口时按 Source Wave → Live Pass → Triage 复核可启动的 Electron 入口。文档漂移和验证工具缺口分别处理，产品缺陷另起 Issue。

### 版本核对与验收编号

**v2.2.8 修订。** 桌面 OA 导航保留原工作区和返回位置。审批详情不复用设备授权弹窗。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-007-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-007-AC-01 | 可启动的 Electron 入口。断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | U01、U02、U03 · TC-01、TC-20 |
| FM-007-AC-02 | Renderer 不直接获取文件系统或 Docker 权限 | U01 · TC-02、TC-18 |
| FM-007-AC-03 | 桌面重开不会自动启用自托管或迁移事项 | U02 · TC-03、TC-19 |
| FM-007-AC-04 | 只有原写者存在，断开提示可操作 | U03 · TC-04 |
| FM-007-AC-05 | 退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。 | U03 · TC-05 |
| FM-007-AC-06 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 窗口状态与服务状态分别读取，设备能力只经授权桥调用。 | U03 · TC-06 |
| FM-007-AC-07 | 在原业务约束内测量冷启动至首个可交互面板、20 次切换后残留订阅数，对比同场景基线。 | U01、U02、U03 · TC-07 |
| FM-007-AC-08 | 以旧连接回送用户选择，验证新窗口的票据和宿主未改变。断开后写操作不成功。 | U01、U03 · TC-08、TC-11、TC-12 |
| FM-007-AC-09 | 远程选项禁用，切回时恢复本地原阶段，不自动 enable | U01、U03 · TC-09、TC-10 |
| FM-007-AC-10 | 桌面关闭，后台继续 · 自托管已开启时观察设备离线，重连设备。普通桌面进程退出则停下。 | U03 · TC-13 |
| FM-007-AC-11 | 只开桌面、只看历史、反复切换 Workspace · 新提交 0 · 预算仍余 77 s | U03 · TC-14 |
| FM-007-AC-12 | 同名工作区、同号 Work 和同号 Session，依次从本地切到容器再切回 · 两个作用域 · 误合并 0 | U03 · TC-15 |
| FM-007-AC-13 | 不启动自托管，连续做本地业务，再仅开启和停止自托管 · 本地 W41 仍为第 17 阶段 | U03 · TC-16 |
| FM-007-AC-14 | S82 · 只办理个人票据时选本地。需要独立队列与结果交接时启用本机 Docker。 | U03 · TC-17 |
