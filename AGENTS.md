# Flowmate 开发协作规则

## 本轮目标

**开发范式：Issue-Driven（任务图驱动）+ `pstack` 双环自进化验证（Inner Loop 实机举证 + Outer Loop 验证地图自演化）。**

以 Flowmate 为实践项目，从 AiNativeDianping 的开发周期与顺序中学会这套范式。先确定当前版本目标，规划完整的 Issue 与依赖，再按 Wave 领取、实现、实机举证和交付，并维护验证地图。

教学时解释当前动作的目的、输入和完成标准。先示范，再让用户主导任务拆分、方案判断和验收。依据实际成果判断学习进度，不把文件生成或测试通过等同于用户已经掌握。发现用户描述与证据不符时及时纠正。

## 开始任务

1. 阅读 [DEVELOP.md](DEVELOP.md) 第二节的“本轮执行位置”，确认当前 Wave、任务范围和前置证据。已记录的本地验收不因 Issue 仍为 Open 而从头重做。
2. 阅读 [产品范围](docs/public/PRD.zh-CN.md)、[架构](docs/public/architecture.zh-CN.md)及本次涉及的业务文档。
3. 核对 GitHub Issue、当前分支、工作区和实际源码。文档中的旧状态不能代替现场核对。
4. 使用 [Issue 模板](.github/ISSUE_TEMPLATE/task.md)说明目标、范围、依赖、方案和验收。尚未发布的任务使用本地编号，不冒充 GitHub Issue。
5. 遵守用户级和目标目录的适用规则。当前任务的明确授权决定修改与发布范围。

## 桌面端与 Web 端的产品边界

- Electron 桌面客户端保留 B/C 两个入口，按桌面工作流设计，不预设为 Web 页面的承载窗口。
- Web 按 AiNativeDianping 的组织方式使用单一 `apps/web` 工程。B、C & Mobile 是不同业务区域，统一构建和部署；`apps/web-api` 是后端接入层。
- Web 从浏览器用户流程重新设计。B/C 分别组织业务页面，可共用登录、主题、应用框架、基础交互和 API 客户端，不能直接移植 Electron 页面。
- C 电脑浏览器与 Mobile 可复用 C 业务组件，键盘、触控、窄屏和弱网体验分别设计与验收。
- B 泳道独占 `src/routes/b/`、`src/components/b/`；C 泳道独占 `src/routes/c/`、`src/routes/mobile/`、`src/components/c/`。完整范围及测试归属见 DEVELOP 和 Issue。
- 公共入口、布局、主题、登录、API 客户端、配置、构建和跨路由验证由协调员负责。泳道并行期不修改这些文件，也不并发操作同一开发服务器或构建目录。
- Web 标准业务不依赖 Electron 进程，通过服务端核验身份和权限。依赖本机桥的特殊能力明确节点、授权和可用条件。
- #24 先形成分端设计与公共体验规范，#32 准备统一 Web 基础，#21/#22 分泳道实现，#23 集成。#25/#26 打磨各端，#33 统一验收。

## 保持现有职责

- 复用现有 Bun 工作区、Electron 桌面、SQLite 存储及测试入口。
- Chats、Invoices、Deep Research 使用 AgentSession。Personal Agent 使用 Pi Durable。具体职责以当前源码和 [开发指南](docs/public/development.zh-CN.md)为准。
- 修改行为时检查契约、公开 Application、Host、Preload、界面、Runtime 和相关存储消费者。仅检查本次涉及的路径。
- 保留历史查询不重放、停止确认、授权范围、预算和业务回执等既有保证。
- `resources/skills/` 存放产品 Agent 的业务技能。[.agents](.agents/README.md) 直接引入原版 pstack；`verify-flowmate` 是单独的项目验收技能，不属于 pstack 原版。
- 不为建立开发流程重建已有业务，不因发现历史实现就新增哈希机制。

## 按 Wave 执行

1. 领取前置条件已满足的任务。每项任务应产生独立可检查的结果。
2. 在原仓库检查工作区，再按用户要求从本地 `main` 建立任务分支。当前本机规则禁止额外 worktree。
3. 先确认现状和最小方案，再修改。共享契约变化须同步必要的调用方与测试。
4. 使用现有验证命令。将失败、跳过、未运行与通过分别报告。
5. 更新本次任务的状态及证据位置。区分本地完成、远端检查通过和已合并。
6. 只在获得相应授权后提交、推送、发布 Issue、创建 PR、评论或合并。本文件不自动授予外部写入权限。

执行采用 **Wave 分波编排 + 串行门禁（Serial-Gate）+ 多泳道无冲突并行（Parallel Lanes）**。按 DEVELOP 的任务图执行，不按 Issue 编号顺序执行。

- 入口门禁先验证公共接口、文件归属和隔离资源，再开放对应泳道。同泳道任务串行，兄弟泳道仅在边界不冲突时并行。
- 泳道执行者只写 Issue 指定的独占文件。共享契约、Application、仓储迁移、注册入口、依赖清单和验证总入口由出口门禁协调员唯一写入。
- 原仓库任务分支由协调员管理。并行执行者不得切换分支、暂存、提交、stash、reset 或清理其他修改；不创建额外 worktree。
- 定向检查使用隔离数据、端口和各自证据目录。共享 out/ 构建、全套测试、Electron/浏览器驱动及环境变更由协调员串行执行。
- 缺少公共前置时交接协调员，停止受影响泳道后补齐并重新验证，不擅自扩大独占范围。
- 所有相关泳道停止写入后才进入出口门禁。协调员统一共享接线、集成实机验收和验证地图总入口维护。
- 区分局部交付就绪与端到端完成。保留原有跨端验收项，未完成部分注明承接门禁；不得提前勾选。Open/Closed 状态不能代替实际证据。

文件分工是协作规则，不是技术性并发拦截。目录不同不证明共享数据和副作用无冲突。原版 pstack 不改写，不新增哈希、锁系统、钩子或永久状态库。

## 使用 pstack

- 非平凡任务读取原版 [poteto-mode](.agents/skills/poteto-mode/SKILL.md)，按任务使用其原有技能与流程。说明见原版 [pstack README](.agents/README.md)。
- `.agents` 中的 pstack 文件按原名、原内容引入，不再用自写技能替代、改名或裁剪。来源与版本见 [DEVELOP.md](DEVELOP.md)。
- 本机实现约束、正式审查入口和实际授权继续服从用户级规则。原版中提到的模型、工具、worktree 和发布动作须核对当前宿主与授权，不因引入文件而自动可用或获准；不为此改写 pstack 原文。
- 行为验证读取 [verify-flowmate](.agents/skills/verify-flowmate/SKILL.md)，同时核对其功能地图与验证状态。需要完整工程基线时仍使用 [工程测试说明](tests/README.md)。
- 创建项目验收技能使用原版 [create-verification-skill](.agents/skills/create-verification-skill/SKILL.md)。
- **Inner Loop 实机举证**：每项行为修改完成后，运行对应工程检查和真实用户路径，核对副作用并保留证据。
- **Outer Loop 验证地图自演化**：每完成一个 Wave 或新增用户可见能力后，使用原版 [maintain-verification-skill](.agents/skills/maintain-verification-skill/SKILL.md)核对并维护验证地图。发现产品缺陷时记录独立修复任务，不通过删断言或放宽预期换取通过。
- 文件引入不证明当前宿主已经自动加载，也不证明所有上游辅助脚本已在 Windows 验证。

## 验证与证据

- 启动、测试和打包命令以 [package.json](package.json)、[开发指南](docs/public/development.zh-CN.md)及实际脚本为准。
- 工程测试复用隔离数据和受控 Provider。实际模型质量、外部服务、安装与恢复另行验证。
- 保存复现步骤、实际命令、结果和必要日志。只记录与任务相关的证据，不保存凭据或正式用户材料。
- 实机验证后清理本次创建的资源，保留必要证据。不能按进程名批量结束应用。
- 文档修改检查链接、命令和内容契约。非平凡代码修改按用户级规则验证并审查。
- 交付时报告当前分支、未提交修改、已检查范围及仍存在的限制。
