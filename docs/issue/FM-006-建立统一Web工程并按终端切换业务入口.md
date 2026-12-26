# [Wave-1][Parallel-U] 建立统一 Web 工程并按终端切换业务入口

## 依赖与并行编排
- **前置依赖**：[FM-005](./FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)（共享界面已由 #119 交付）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-007](./FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)**（对方 `apps/desktop/renderer/src/app.tsx`） 分别验证。本项 `apps/web/package.json` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-008](./FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)、[FM-048](./FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) 提供一次 Web 构建和三种路由体验，仍需满足其余门禁。 本版另向 [FM-072](./FM-072-在桌面与 B 端核对审批来源和异常队列.md) [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107) 交接。
- **独占修改边界**：前端协调者（U）独占 `apps/web/package.json`、`apps/web/index.html`、`apps/web/vite.config.ts`、`apps/web/src/main.tsx`、`apps/web/src/navigation/`、`apps/web/src/layout/`、`apps/web/src/account/`、`tests/web/web-navigation.integration.test.ts`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-006 · v2.2.8 · 主线复验通过 · 已交付 · M1 / W1 / U · 推荐第 5 轮** · [GitHub #41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)（Closed） · [PR #120](https://github.com/ChaoDiDiaoAA/Flowmate/pull/120) · bd454b4。静态包分别提供入口，正式 Web 需要一次构建覆盖团队端、经办人电脑端和手机端。

1. **一次 Web 构建和三种路由体验**：
   - 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。
   - 主责入口为 手机·我的。
   - 主验样例为 S56。
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。核对主仓 [`package.json`](../../package.json)。
   - 共用能力或验证。参照[四端演示](https://flowmate.yycai.top/)的实际交互。编译分块不作为组件源码，禁止正式应用运行时依赖演示域名。

### 🚫 明确不做（Non-Goals）
- 不决定后端登录方式、复制静态压缩包或授予角色。
- 公共入口由契约协调者串行注册，迁移由存储负责人统一编号，公共导航和样式由前端协调者收口。未列入独占边界的文件只读。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：复用导航、快捷指令、内容分发和个人设置。统一工程按已验证角色和设备呈现入口。建立有类型的页面注册位置，尚未接入的能力明确不可用。个人外观与业务身份分开。手机分别切换深色外观与精简回答，只改变后续显示或请求，不重写历史和长期偏好。
2. **边界与异常处理**：直达无权入口不能得到业务数据。小屏切换保留返回路径与可见焦点。未知页面可回菜单，不能降级成演示身份。
3. **状态与数据一致性**：同一路径根据角色显示允许操作，不把屏宽当作权限。为后续功能预留已批准的路由契约。
4. **接口提供与消费**：FM-006 负责 界面与桥接，使用方为 B 端、C 端、手机。交接给 [FM-008](./FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)、[FM-048](./FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)。
   - 输入依据为 [FM-005](./FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`package.json`](../../package.json#L7)。拟议签名不代表已实现。
5. **界面与桥接契约**（拟议端口，非已实现声明）
   - `resolveEntry(surface:b/c/mobile, roles:Role[], route:Key) → {view:Key~, canEnter:Bool, returnTo:Key}`
   - 先用 05 视图和获准角色夹具。正式角色由 08 的 GET /me 提供。切换身份丢弃旧栈，未挂载页面明确不可用。
   - 登录能力在 08 接通前只用受控夹具。08 提供 GET /api/v1/me 后再用真实会话联验，不反向阻塞 06。

6. **传输边界**：不新增公开 HTTP 路由。按本项端口、原协议及已列提供方完成交接。不得把桌面能力暴露给网页。

**四端前端交付约束 · Web 入口与手机导航**

| 维度 | 本项交付与通过条件 |
|---|---|
| 组件化 | B 端、C 端、手机 · Web 入口与手机导航。`SurfaceRouter(roles:Role[], route:Key, navigate: (intent) => void)` 是拟议视图边界。路由层持有历史，登出清空受限页面与挂起请求。|
| 性能优化 | 首次启动记录 JS 传输量，切三入口核对按需分块。相同构建、设备和样本分别记录冷启动及热操作原始值，以 Performance 或 Profiler 比较前后分布和副作用，不承诺未测收益。|
| 基础工程化 | apps/web/src/main.tsx、apps/web/src/navigation/。统一 Web 调试与构建由 06 提供，已提供 dev、build 和 preview 脚本。共享导出、主题与主导航由 05–07 串行收口。 复用现有 React 与类型配置。拟建入口不可算作已通过。|
| 接口信息 | 08 登录态 GET /api/v1/me。前期用角色夹具，未接入时禁用受限操作。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 |
| 简单测试 | `tests/web/web-navigation.integration.test.ts`。同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题。用最小交互断言核对实际 DOM、回调和调用次数，另验真实终端。|

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与Web导航集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts`。补齐本项用例后执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。通过标准为命令成功、目标用例无跳过，既有失败与新增回归分别列明。
   - 固定同一输入，逐项覆盖第二节的失败条件。断言返回状态、授权范围及持久结果，核对一次 Web 构建和三种路由体验。
   - **契约断言**：同一构建连续以两种角色访问团队配置深链，未授权场景无组件数据和服务调用。
   - **双方核验**：原实现与拟增端口分别验证。确认错误分支不扩大权限、不产生未授权业务副作用。
2. **实机服务联调举证（B 端财务 Web、C 端经办 Web、手机浏览器，证据存 `docs/verification/issue-FM-006/contracts/`）**：
   - **Inner Loop · launch → doctor**：通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。标清原型、夹具与正式服务的边界。
   - **drive**：在同一构建产物下打开 B、C、手机三个入口，刷新深链接，切主题、返回和缩放。用受控角色夹具核对 B 与 C 菜单差异，验证没有独立 web-b、web-c 产物或 Electron 依赖。真实授权另验。在手机「我的」修改深色模式和精简回答，刷新后核对显示、历史文本与记忆条数。
   - **反例**：在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。
   - **界面对照**：在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 核对 Web 入口与手机导航，保存操作前后截图、测试视口与状态差异。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：[实验记录](../verification/issue-FM-006/contracts/windows-20261226/results.md)区分隔离实测与正式服务。缺条件标受阻，独立记录本地、CI、合并和关闭。
   - **停止条件**：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。
   - **Outer Loop**：Wave 或大功能收口时按 Source Wave → Live Pass → Triage 复核一次 Web 构建和三种路由体验。文档漂移和验证工具缺口分别处理，产品缺陷另起 Issue。

### 版本核对与验收编号

**v2.2.8 修订。** 登记 B、C、手机的 OA 入口。公开包和内网构建隔离，生产不加载模拟决定。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-006-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-006-AC-01 | 一次 Web 构建和三种路由体验。刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | U01、U02、U03 · TC-01、TC-14 |
| FM-006-AC-02 | 一个产物可按三个路径分别打开，无宿主桥依赖 | U01 · TC-02、TC-12 |
| FM-006-AC-03 | 无权深链不返回业务正文或成功示例 | U02 · TC-03、TC-13 |
| FM-006-AC-04 | 手机设置跨刷新保留，历史正文与记忆数量不变 | U03 · TC-04 |
| FM-006-AC-05 | 在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。 | U03 · TC-05 |
| FM-006-AC-06 | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 同一路径根据角色显示允许操作，不把屏宽当作权限。为后续功能预留已批准的路由契约。 | U03 · TC-06 |
| FM-006-AC-07 | 在原业务约束内测量初次 JS 传输字节、深链首屏及重复加载次数，对比同场景基线。 | U01、U02、U03 · TC-07 |
| FM-006-AC-08 | 同一构建连续以两种角色访问团队配置深链，未授权场景无组件数据和服务调用。 | U01、U03 · TC-08 |
| FM-006-AC-09 | 同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题 | U01、U03 · TC-09、TC-10 |
| FM-006-AC-10 | S56 · 外观设置不改历史答案和记忆授权 | U03 · TC-11 |
