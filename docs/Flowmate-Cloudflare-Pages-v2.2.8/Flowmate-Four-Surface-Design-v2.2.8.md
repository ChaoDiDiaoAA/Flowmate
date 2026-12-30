# Flowmate v2.2.8 四端免登录工作台架构设计与研发计划

> **状态**　四端方案和 Figma 设计稿已确认。本次文档同步稿待确认。代码基线为 `15e969b`，设计确认不放行 G17。
> **项目目标**　四端直接进入获准的工作台。票据经复核、逐票处置和本人送审后，原票、事项、申请和会话按同一版本查回。
> [产品总方案](Flowmate-Master-Plan-v2.2.8.md) · [双模式](Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md) · [OA 专项](Flowmate-OA-Feishu-DingTalk-v2.2.8.md) · [现行架构](../architecture/ARCHITECTURE_AND_PLAN.md) · [开发总控 DEVELOP.md](../architecture/DEVELOP.md) · [任务图](../architecture/issue-dag.html)

**快速定位**　[四端原型](#figma-flows) · [已点验的交互](#walkthrough) · [画框目录](#frame-catalogue) · [接口与源码](#surface-map) · [实测边界](#checked-routes) · [专项准入](#scope-gate)。

## 一、顶层架构

### 1.1 系统总拓扑

图与[系统架构](../architecture/ARCHITECTURE_AND_PLAN.md)使用相同的业务边界。本机任务由当前 Host 处理，获准的自托管事项由 Authority 持有。Windows Docker 根目录为 `D:\docker\flowmate-pa`。Cloudflare Pages 仅承载合成演示。

<div style="background:#FFFFFF;max-width:1100px;margin:0 auto;padding:0">

```mermaid
%%{init: {"theme":"base","htmlLabels":false,"themeVariables":{"background":"#FFFFFF","primaryColor":"#FFFFFF","primaryTextColor":"#122F47","edgeLabelBackground":"#FFFFFF","clusterBkg":"#FFFFFF","clusterBorder":"#AABFCD","fontFamily":"Microsoft YaHei, sans-serif","fontSize":"12px","lineColor":"#546F83"},"themeCSS":"&,:root,svg,.root,.clusters,.cluster,.edgeLabel,.labelBkg,.edgeLabel p,.edgeLabel span,.edgeLabel div{background:#FFFFFF!important}.cluster rect,.edgeLabel rect{fill:#FFFFFF!important;opacity:1!important}.flowchart-link{stroke-width:1.25px} text,tspan{font-family:Microsoft YaHei,sans-serif!important} .cluster-label text,.edgeLabel text{paint-order:stroke;stroke:#FFFFFF!important;stroke-width:4px;stroke-linejoin:round}","flowchart":{"useMaxWidth":true,"nodeSpacing":13,"rankSpacing":24,"padding":4,"diagramPadding":6,"curve":"basis","defaultRenderer":"dagre-wrapper","htmlLabels":false,"wrappingWidth":198,"subGraphTitleMargin":{"top":1,"bottom":8}},"layout":"dagre"}}%%
flowchart TD
  subgraph client ["01　客户端层 · 四端免登录目标"]
    desk["Electron · React<br/>票据复核 · 对话研究 · Agent"]
    web["统一 Web · React<br/>B 团队台账 · C 本人申请 · 手机补件"]
  end
  subgraph gateway ["02　接入与网关层"]
    ipc["Electron 主进程<br/>Preload 白名单 · 设备许可"]
    bridge["Docker Bridge<br/>受限 SSH · 实例绑定"]
    edge["同源入口＊<br/>可信主体 · Origin · CSRF"]
  end
  subgraph service ["03　应用与领域服务层"]
    host["Bun Host / ServiceOwner<br/>Pi AgentSession · 原件与候选<br/>对话 · 研究 · 工具调用"]
    authority["自托管 Authority<br/>票组 · 逐票处置 · OA 版本回写<br/>Pi AI 选模 · Budget · 用量"]
    portal["Web API<br/>目录 · 消息 · 待办 · 授权投影<br/>按键查回 · SSE 续读"]
    quality["评测进程<br/>隔离试验 · 评分 · 回放"]
  end

  subgraph async ["04　异步基础设施层"]
    worker["Agent Worker<br/>Pi Durable · 领取与恢复"]
    oa["OA Connector<br/>发件箱 · 事件 · 对账"]
  end

  subgraph datastore ["05　数据与知识层"]
    files["本机 SQLite 与原件<br/>会话 · 证据 · 候选版本"]
    volume["Worker 原生卷<br/>检查点 · 待投递结果"]
    ledger["PostgreSQL 17<br/>事项 · 申请 · 收发件箱"]
    memory["OpenViking 可选<br/>授权召回 · 撤权"]
    cases["评测存储<br/>样本 · 报告"]
  end

  subgraph external ["06　外部系统与运营层"]
    search["公开检索<br/>来源与引用"]
    model["模型供应商<br/>流式推理 · 用量"]
    native["飞书 / 钉钉<br/>原生审批 · 实例详情"]
    trace["Langfuse 可选<br/>脱敏观测"]
  end

  desk -->|"IPC 命令"| ipc
  desk -->|"本机 SSH"| bridge
  web -->|"HTTPS"| edge
  ipc -->|"本机办理"| host
  ipc -->|"启动评测"| quality
  bridge -->|"转发命令"| authority
  edge -->|"同源分派"| portal
  edge -->|"授权办理"| authority
  host -->|"保存原件"| files
  portal -->|"授权召回"| memory
  portal -->|"查询投影"| ledger
  authority -->|"事务写回"| ledger
  quality -->|"归档"| cases
  authority -.->|"投递事项"| worker
  worker -.->|"领取后存档"| volume
  authority -.->|"登记发送意图"| oa
  oa -.->|"领取与核验"| ledger
  oa -.->|"送审与查单"| native
  host -.->|"模型推理"| model
  authority -.->|"按绑定选模"| model
  host -.->|"公开取证"| search
  quality -.->|"导出指标"| trace
  %% 隐形线只约束纵向排版，不传输数据
  ledger ~~~ search
  classDef local fill:#FFFFFF,stroke:#506D91,color:#142F49
  classDef remote fill:#FFFFFF,stroke:#00796F,color:#124C49
  classDef pending fill:#FFFFFF,stroke:#B45F10,color:#774413
  class desk,ipc,host,quality,files,cases,search,trace local
  class web,bridge,authority,worker,oa,ledger,volume,model,native,memory remote
  class edge,portal pending
```

</div>

**读图。** 蓝灰色标出本机、评测及相关依赖，绿色标出协作、执行和平台路径，橙色标出仍需完成正式接入的 Web 边界。＊ 表示可信同源接入方案待验证。B、C 和移动共用 Web 工程，分别核验团队、本人和触控流程。图中呈现目标调用关系，部署证据另见第七章。

### 架构图构建要求

| 检查项 | 核验要点 |
|---|---|
| 单图和尺寸 | 一张 `flowchart TD`。根容器、SVG、子图、留白和边标签统一为白色。宽度上限 1100 px，按比例缩放 |
| 层次与方向 | 依次为 client、gateway、service、async、datastore、external。节点只归属一层，实线主链无环。服务都有入口和出口 |
| 边界 | 服务内部策略写在运行单元内。实线为请求或存取，虚线为异步或外部调用。唯一的 `~~~` 只固定数据与外部层的上下位置，不代表接口 |
| 验证 | 检查 20 个节点、22 条业务边及浏览器实际层坐标。既有 Figma 功能架构浮层保留为演示材料，不用它代替本文部署图 |

### 1.2 核心架构铁律

| 约束 | 理由 | 强制执行方式 |
|---|---|---|
| 四端直接打开，不显示登录、注册、退出、账号切换、组织与登录、登录过期跳转 | 启动就能办理获准的工作 | 冷启动、深链、刷新、撤权四种场景检查页面和无障碍树。保留主题、快捷键、模型与记忆偏好 |
| 业务主体和授权范围由宿主或服务端提供 | 改地址或角色字符串不能取得财务权限 | 不信任浏览器提交的身份。分别验证本人、团队、未绑定设备和撤权后的对象访问 |
| 真实业务只认服务端回执 | 受理、执行、审批和付款的含义不同 | 202 显示已受理。未知只查原单。切页、重连、关闭弹窗均不再次外发 |
| 同一事项固定运行位置及原始预算 | 切换本机与自托管不能复制任务或重置预算 | 按实例、工作区、事项、版本查回。停止须有确认。回看历史不重新执行 |
| 公开样例、设计稿和生产数据隔离 | 预置票号、角色和审批动作仅用于演示 | 设计稿只含合成示例。正式前端不引入模拟决定按钮、演示数据库或平台密钥 |

<a id="design-basis"></a>

### 1.3 设计依据及适用范围

本轮基线是 v2.2.8。**静态站按 1:1 核对布局、视觉和交互。正式功能按源码、实际运行结果和已批准需求判定。** 同一控件在演示和生产中的用途不同，画框必须标明适用角色与数据来源。

| 要回答的问题 | 一手依据 | 发生差异时如何处理 |
|---|---|---|
| 用户要完成什么 | [总方案的四端流程](Flowmate-Master-Plan-v2.2.8.md#L155)、[功能覆盖](Flowmate-Master-Plan-v2.2.8.md#L368)、[双模式](Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md#L39)、[OA 专项](Flowmate-OA-Feishu-DingTalk-v2.2.8.md#L453)及已确认的四端免登录要求 | 标明批准依据。仅在演示中出现的动作依 §4.11 处理 |
| 当前能做什么 | [桌面入口](../../apps/desktop/renderer/src/app.tsx#L3422)、[Web 外壳](../../apps/web/src/layout/workspace.tsx#L64)、[服务端分派](../../apps/web-api/src/entry.ts#L37)、契约与 §4.12 实测 | 从入口跟到读取、修改及查回。路由、组件、服务、运行证据分开记录 |
| 画面如何还原 | [四端静态站](https://flowmate.yycai.top/)、本目录同版本页面、§4.1 的四份设计稿 | 保留已确认的视觉和交互。字段、权限及结果逐项回查 §3，演示数据不作为权限依据 |
| 如何定位差异 | §4.2～4.5 按场景号查主画框，§4.8 查业务路径，§4.9 查参考分支，§5.3 查全部业务节点，§4.10 反查实现 | 看不到源码或经批准的依据时标为待验证。不得用模拟回执替代正式业务证据 |

### 1.4 现有能力、目标能力与待验证能力

| 能力 | 当前行为 | 目标和差异 |
|---|---|---|
| 打开四端 | 桌面可进入本机工作台。Web 首屏请求访问上下文，401 仍出现登录提示 | **待实现**。按已确认的四端要求移除登录相关界面。保留主体、对象授权、撤权和会话隔离。接入方式待验证 |
| 票据到 OA | 已有登记、复核、费用交接、草稿和查回处理器。现有四端没有统一的新票送审入口 | **待实现**。按总方案新票流程和 FM-062、068、071～073 串联。各端只能办理获准步骤 |
| 原申请恢复 | 已有补件和按键查回组件，隔离测试覆盖丢回执。团队台账可核验原单 | **已实现到组件或处理器**。四端正式服务联调待验证，不能从演示的“审批中”推断已外发 |
| 模型与运行 | 可选择模型、配置调用预算、读取执行记录 | 独立 MaxTurns、熔断策略和完整计费证据均**待验证**。仅作候选研究，不新增正式控件或必做任务 |

本文的“已实现”限定到所列层次。“待实现”用于已确认目标与现状的差异。“待验证”表示证据不足或方案未定。“仅演示”不进入正式业务范围。图中的免登录直达是目标，带星号的策略不构成实施授权。

## 二、存量代码审计与最小改造

### 2.1 本轮新增的核对工作

1. **专业审计。** 分开核对画面、可达路由、真实请求和业务回执。逐项找出已实现但未挂载的组件，优先复用已验证能力。
2. **一手材料。** 对照[桌面](index.html)、[B](b/index.html)、[C](c/index.html)、[移动](mobile/index.html) 四个入口、[主样式](assets/site.css)、[OA 样式](assets/oa/style.css)、[原始导航与样例断言](../../tests/support/finance-scenarios.ts)及正式处理器。以 v2.2.8 为准。早期校对板的 `1:2`、`2:2` 只保留历史说明。本轮从 §4.1 的四份业务画布进入。
3. **方法。** 用代码索引和源码核实调用链。用隔离静态服务和 Chrome 打开各入口。测量可见元素、文字行框、计算样式、颜色和矢量图标。设计稿沿用原生画框、文本与矢量。图层检查和网页预览分别记录，见 §4.12。
4. **外部判据。** 按入口、角色、视口、主题、状态逐项比对。截图证明视觉，原型证明跳转，接口与持久化结果证明副作用。证据不能互换。

### 2.2 已知缺口

下表使用本地候选编号。尚未创建对应的远程 Issue。

| 缺陷或契约缺口 | 源码证据 | 最小改造 | 验收 | Issue |
|---|---|---|---|---|
| Web 首屏检查失败会显示登录提示 | [main.tsx](../../apps/web/src/main.tsx)、[成员切换](../../apps/web/src/auth/member-switcher.tsx) | 移除登录相关界面与切换入口，保留数据隔离、撤权刷新和过期请求取消 | 私有请求失效时清除旧数据，展示具体原因和重试 | FM-082 |
| Vite 单独启动时身份请求得到 HTML | [Vite 配置](../../apps/web/vite.config.ts)、[Web API](../../apps/web-api/src/entry.ts) | 将既有处理器挂到受控服务。开发反代与生产保持同源语义 | GET 返回正确 JSON 或明确错误。拒绝 HTML 回退冒充成功 | FM-081、082 |
| 部分菜单仅渲染未接入提示 | [Workspace](../../apps/web/src/layout/workspace.tsx)、[路由表](../../apps/web/src/navigation/entries.ts) | 按第 4 章接线。保留必要的管理能力和非登录偏好，不另加顶级入口 | 每个菜单都可直达、返回和刷新，撤权后不泄露摘要 | FM-097 至 104 |
| 桌面与 Web 的能力边界不同 | [桌面入口](../../apps/desktop/renderer/src/app.tsx)、[受限审批查询](../../apps/desktop/renderer/src/desktop-navigation/approval-entry.tsx) | 复用组件与数据类型。分别实现原生文件选择、IPC、浏览器导航和触控 | Web 不需要 Electron。受限本机操作没有桥接时不可执行 | FM-084、091 |
| 静态回放不经过正式接入层 | [隔离服务](../../tests/support/isolated-service.ts)、[回放测试](../../tests/journeys/release-coverage.e2e.test.ts) | 分开保留静态参考和真实产品测试 | 断开正式 API，产品验收必须失败，静态回放仍可用 | FM-085、112 |

<a id="source-diff"></a>

### 2.3 四端正式源码功能清单

| 终端 | 入口和调用路径 | 当前可达范围 |
|---|---|---|
| 桌面 | [App](../../apps/desktop/renderer/src/app.tsx#L3422) → 页面组件 → [Preload](../../apps/desktop/preload/index.ts) → 主进程 → 当前 Host | 工作栏 7 项、配置栏 6 项，另有新建对话、最近会话、快捷指令和设置。OA 从快捷指令进入。目录、历史、原件与会话不能只按静态菜单名称对应 |
| B | [菜单](../../apps/web/src/navigation/entries.ts#L13) → [Workspace](../../apps/web/src/layout/workspace.tsx#L64) → 财务台账、文件夹或偏好 | 16 条注册路由。3 条挂载业务或设置视图，13 条显示占位。宽屏助手独立于主视图 |
| C | 同一外壳 → [WorkHandoff](../../apps/web/src/layout/work-handoff.tsx#L7)、申请详情、文件夹或偏好 | 11 条注册路由。6 条挂载视图，5 条显示占位。待办、事项和补充材料共用交接组件 |
| 移动 | 同一外壳 → 触控导航、交接组件、[移动申请](../../apps/web/src/routes/mobile/oa/claim.tsx)与助手 | 15 条注册路由。7 条挂载视图，8 条显示占位。待办、事项和处理共用交接组件 |

这里的“挂载”指隔离身份下显示了对应视图。列表使用合成响应。正式路由需另验证数据、操作和持久化。宽度小于 724 px 时 Web 切到窄屏布局，访问范围仍由原角色决定。

### 2.4 静态入口与正式入口的差异

| 静态画面或缺口 | 正式源码 | 设计处理 |
|---|---|---|
| 桌面“原件工作台”“工作区” | [workspace-detail](../../apps/desktop/renderer/src/app.tsx#L3599) 展示票据工作区，[chats](../../apps/desktop/renderer/src/app.tsx#L3637) 承载会话目录 | DT-05 对应原件，DT-08 对应目录与历史。最近会话重命名与历史分支要返回原会话。两者不共用选中主键 |
| 静态站将活动、设置和检索管理分散在不同视图 | [活动记录](../../apps/desktop/renderer/src/activity.tsx)、[OpenViking](../../apps/desktop/renderer/src/openviking-management.tsx)、[设置](../../apps/desktop/renderer/src/app.tsx#L3723)已有实现 | DT-08 → [活动记录](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-250)，DT-14 → [OpenViking 连接](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-332)，DT-01 → [工作台设置](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-63) → [运行与后台](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-65)。真实 Electron 返回和连接状态待验 |
| B、C 没有独立“我的” | `/b/account`、`/c/account`、`/mobile/account` 挂载[个人偏好](../../apps/web/src/account/preferences.tsx#L3) | [B 端侧栏](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-47)、[C 端侧栏](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39)与 [M-15](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) 进入偏好。覆盖精简回答和临时存储，按主体隔离 |
| B 端团队管理 | `/b/team` 已注册，仍显示占位 | B-01 仅保留[事项指派](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110)，接续 B-04。完整团队管理范围待确认，未授权读取通讯录 |
| 手机“待办”“结果” | 主标题为“我的待办”“处理结果”。工作区选会话后可进入助手 | 保留 M-01、M-11 短标签。M-08 → M-14 传原目录与会话。窄屏 C 跳转须另验，C 菜单没有 `assistant` 路由 |
| 四端参考页均有模拟决定 | [桌面桥](../../apps/desktop/renderer/src/desktop-navigation/approval-entry.tsx#L56)和 [Web 外壳](../../apps/web/src/layout/approval-workspace.tsx#L45)分派不同业务 | 桌面和 B 端以财务核验为主，C 和移动端办理本人申请。连接管理员从独立起点进入，正式产品移除模拟代批 |

### 2.5 已有组件及未接入能力

- **已接入外壳。** [FolderPanel](../../apps/web/src/folders/folder-panel.tsx#L31) 绑定私人目录和会话。[SessionAssistant](../../apps/web/src/assistant/session-assistant.tsx#L8) 按原输入键查回并接收事件。[AssignedWorks](../../apps/web/src/inbox/assigned-works.tsx) 选择待办后才显示 [SupplementForm](../../apps/web/src/supplement/supplement-form.tsx)。三条菜单复用同一视图时，分别验证默认筛选、选中对象与返回位置。
- **组件有条件可用。** [ClaimEditor](../../packages/ui/src/oa-applicant/claim-editor.tsx#L163) 仅在无会话且传入来源时显示保存草稿。当前 C、手机从列表传入已有 `sessionId`。需要从获准票项补入来源选择。财务台账的停写按钮还依赖管理员和匹配连接，现有外壳未传入该连接。
- **已存在但主视图仍为占位。** §4.10 将票据、批次、研究、运行、模型、评测等组件逐一指回现有文件。先核对业务对象、版本及访问范围，再绑定到路由。服务入口的 `business`、`workspace`、`approvals` 由部署方提供，可选处理器缺失时要保留不可用状态。
- **桌面独有操作。** [位置选择](../../apps/desktop/renderer/src/desktop-navigation/location-picker.tsx#L18)核对宿主模式、连接和代次。当前审批入口只注入已授权的 OA 回调。财务、个人工作台按钮及 Docker 位置选择须分别检查回调和位置摘要，禁用态不算已打通。

## 三、统一核心设计

### 3.1 统一入口与数据契约

**免登录的目标。** 本地工作台使用当前 Windows 用户的数据根。Web 直接进入对应外壳，由可信入口静默解析访问范围。B 端取得服务端财务授权后才加载团队对象。C 端和移动端只加载本人授权数据。入口选择决定布局，不能授予角色。下表是待实现的行为。当前 Web 仍有[登录提示](../../apps/web/src/main.tsx#L67)和[组织切换](../../apps/web/src/auth/member-switcher.tsx#L72)。[主体解析](../../packages/core/src/access-identity/principal.ts#L19)仍需核对有效会话、成员关系和有效期。

| 环境 | 启动时可见 | 失败和恢复 |
|---|---|---|
| 桌面本机 | 首页和本机目录，无账号向导 | Host 未就绪时禁用写入，保留诊断和重试。本机功能不依赖自托管在线 |
| 已绑定的私有服务 | 直接打开 B 工作台、C 待办或移动待办。后台读访问范围，加载期间显示无数据骨架 | 缺少映射时显示“当前设备未获工作区访问权限”。提供重新检查。禁止默认管理员或自动选择其他组织 |
| 公共静态站 | 只读样例与本浏览器内的模拟操作 | 不连接私有服务，不发送票据。正式服务掉线不得自动切到样例 |

**可验证的两种接法。** 方案 A 复用 `GET /api/v1/me`，只调整主体解析与启动接线。方案 B 由同源宿主在首屏注入最小的已核验访问上下文，后台请求重新校验。A 的现有消费者更多，B 可能减少一次往返。先用两套隔离原型测冷启动、撤权、浏览器前进后退缓存和跨标签恢复。丢失主体隔离的候选直接淘汰。其余比较请求数、首屏时间与维护成本。暂不指定胜者。

**访问边界。** 四端直接进入工作台已经确认。私有数据只对获准主体可见。如果部署在没有可信主体来源的公网，默认只能显示不含真实业务数据的界面。不能让所有访客共享一个财务账号。

**路径约定。** 下表的 `W` 表示 `/api/v2/workspaces/{workspaceId}`，`O` 表示 `W/oa`。Web 用同源会话。写请求须通过 Origin 和 `X-Flowmate-CSRF` 校验。业务写入沿用 `Idempotency-Key`，同键不得更改意图。带版本的请求使用包含双引号的 `If-Match`，并按各行要求传正文。下列接口按处理器能力列出，各端的实际接入见 §4.10。

| 动作与画框 | 请求及必填输入 | 成功回执与失败处理 |
|---|---|---|
| 读取上下文 · 四端外壳 | Web `GET /api/v1/me`。客户端不自选角色 | `orgId,userId,roles,expiresAt`，按授权取得工作区及 CSRF 响应头。缺主体不加载私有数据 |
| 登记 · 上传发票 | `POST W/invoices`。只传 `file` 或 JSON 的 `originalId` | 201 返回 `invoiceId,documentVersion,state=registered`。空文件或格式不支持为 415，单文件超过 10 MiB 返回 413。登记不等于通过 |
| 人工复核 · 样例复核、退回补件 | `POST W/invoices/{invoiceId}/reviews`。以原件版本作条件，传 `decision,amountMinor,taxMinor,seller,number`，可带 `reason` | 201。RETURN 返回 `reviewId`，ACCEPT 返回复核编号及可用的事项、处置请求标识。412 重读原件 |
| 回查与交接 · 事项详情 | `GET W/invoices/{invoiceId}/trace` 可带 `documentVersion`。交接用 `POST O/transfers`，传 `transferId,workId,itemId,dispositionRequestId,documentVersion` | 未形成事项和票项时显示待查。交接成功 201 返回 `receipt,expenseId`。用 `GET O/transfers/{transferId}` 查原交接 |
| 草稿 · 申请填写 | `POST O/drafts`，传 `workId,itemId,dispositionRequestId,provider,purpose` | 201 返回 `claimId,sessionId,revision,amountMinor`。金额取自已处置的费用。来源未核验时不能送审 |
| 预览 · 草稿预览 | `POST O/drafts/{claimId}/preview`，版本条件与 `expectedRevision` 一致 | 200 返回 `confirmation,expiresAt,amountMinor`。按当前单据另核本人和平台。金额变化或确认过期时重新预览 |
| 确认 · 二次确认 | `POST O/drafts/{claimId}/confirm`，传 `expectedRevision,confirmation` 和版本条件 | 202 返回 `operationId,state=QUEUED`。只显示已受理，禁用再次发送。丢失响应按原键查回 |
| 查送审操作 · 回执查回 | `GET O/operations/{operationId}`，丢操作号时用 `GET O/operations/by-key?key={原幂等键}` | 按编号限本人或获准财务，按键限本人。返回 `operationId,state` 及可选 `instanceId`。404 不能认定从未发送 |
| 查列表与申请 · OA 主画面 | `GET O/claims` 支持 `provider,state,cursor`。详情 `GET O/claims/{claimId}` 可带 `revision` | 列表返回 `items,next`，每批最多 50 条。按返回的 `sessionId` 决定能否打开会话。历史版本只显示该版可读字段 |
| 回到原会话 · S98 | `GET O/sessions/{sessionId}/claim`。补查用 `GET O/claims/{claimId}/events?afterSeq={序号}`，续页传 `cursor` | 按 `claimId,revision,stateSeq,state` 回读。事件每批最多 50 条，缺序时重读详情。可选 `GET O/stream?afterSeq={序号}` 只通知变更，入口订阅待验证 |
| OA 修订 · [C 端修订](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-77) | `POST O/claims/{claimId}/revise`，版本条件加 `expectedRevision,expectedSeq,reason` | 201 返回 `claimId,revision,stateSeq,state,itemId,sessionId`，新版本回到 DRAFT。保留原申请和会话。409 不可修订或费用变化，412 版本过期。不得自动再次送审 |
| 财务核验 · [核验原单](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-125) | `POST O/claims/{claimId}/reconcile`，版本条件加 `revision` | 202 返回 `operationId,state=QUEUED`，仅表示核验排队。409 `already_queued` 查原任务。按申请详情核验结果，不把核验号当送审号 |
| 异常处置 · [财务复核](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-151) | `POST O/exceptions/{claimId}/resolve`，版本条件加 `revision,evidenceId` | 仅处理 HOLD、UNKNOWN。证据须属于原费用与当前版本。不同财务人员依据同一份最新匹配证据确认，首人确认后仍为 HOLD，第二人确认后可回到 PENDING |
| 连接管理 · [独立管理员](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-159) | `GET O/capabilities`、`GET O/connections/{id}/templates?provider={平台}`。管理员使用 `POST O/connections/{id}/check` 或 `PATCH O/connections/{id}` | 校验工作区及唯一连接。检查时传 `configRef`，不传凭据。检查返回 `identity,schema,events,quota`。停写带 `revision,read,send=false,scope` 和版本条件。停写时保留获准的读取范围，不撤回在途申请 |

[登记与交接](../../apps/web-api/src/oa/invoices.ts#L26) · [草稿和确认](../../apps/web-api/src/oa/drafts.ts#L13) · [送审查回](../../apps/web-api/src/oa/operations.ts#L9) · [历史与修订](../../apps/web-api/src/oa/history.ts#L21) · [核验与异常](../../apps/web-api/src/oa/reconcile.ts#L13) · [连接管理](../../apps/web-api/src/oa/connections.ts#L17)

**三类查回分开。** [通用操作](../../apps/web-api/src/dispatch.ts)使用 `GET /api/v1/operations/{requestId}`。[待办补料](../../apps/web-api/src/supplement/handler.ts#L24)使用 `GET /api/v1/works/{workId}/operations/{requestId}`。OA 送审使用上表两条 v2 路径。[桌面桥](../../apps/desktop/main/index.ts#L1097)的 `window.approvalQuery` 仅开放团队申请列表、详情、原票追踪、事项详情和有版本及请求键的原单核验。桥接范围不含送审操作查询、创建、修订和连接停写。

**失败反馈。** 401 清旧数据并静默复核。403、404 隐藏无权对象，避免暴露对象是否存在。409 按错误码区分冲突、缺序或已排队。412 重读来源或重新预览。422 指明无效字段或版本头。收到 429 时按服务提示等待。503 或超时保留输入，先查原操作。任何一次重连、切页和关闭浮层都不得触发新送审。

**接口索引。** [系统架构的 22 个 v2 契约](../architecture/ARCHITECTURE_AND_PLAN.md#oa-api)逐项给出目标、请求、授权与回执。`If-Match` 是写入条件，`expectedRevision` 是请求正文中的预期版本。预览、确认和修订需要二者一致，修订还须比对 `expectedSeq`。临时预览值不跨申请或版本复用。

### 3.2 执行策略与模块

| 模块 | 职责 | 输入输出 | 文件边界 | 失败处理 |
|---|---|---|---|---|
| 桌面主进程 | 主窗口、原件选择和授权命令 | 受限 IPC 请求，返回作用域内结果 | `apps/desktop/main`、`preload` | 通道断开时禁止重发未决命令 |
| Web 接入 | 同源校验、主体映射、权限过滤 | 请求、Principal、DTO、可取消的事件流 | `apps/web-api/src`、`apps/web/src/transport` | 失权清空旧对象，断流按序号续查 |
| 会话与研究 | AgentSession 处理对话、发票和研究 | 输入、工具调用、证据、引用与报告 | `packages/runtime-pi/src` | 来源不可访问时不展示受限正文 |
| 持续事项 | Pi Durable 保持原运行位置和检查点 | Work、Attempt、预算、逐票处置 | `packages/runtime-durable/src`、`packages/core/src/personal-agent` | 恢复前核对上次操作结果和剩余额度 |
| 模型接入与用量 | Pi AI 根据已选供应商及模型创建运行时 | ProviderConfig、模型 ID、消耗、取消信号 | [模型运行时](../../packages/runtime-pi/src/model-runtime.ts) | 不支持配置时提示修正。计量不全显示未知 |
| OA | 版本确认、发件箱领取、事件核验与投影 | 处置凭证、申请、实例、状态序号 | `packages/core/src/oa`、`apps/oa-connector` | 未知或多重匹配时只查原单。不能跨平台重发 |
| 检索与评测 | 授权召回、用例评测、脱敏输出 | 来源范围、评分维度、Trace | `packages/core/src/memory`、`agent-eval` | 召回失败保留原上下文。观测失败单列，不伪造费用 |

### 3.3 横切基础设施

**Model Gateway & FinOps 的技术含义。** [运行参数](../../packages/contracts/src/runtime-config.ts)中的普通 Run 默认允许工作区 16 次或纯聊天 12 次模型调用、24 次工具调用，单工具 10 秒，反馈上限 8 MiB。默认请求期限 60 秒，Provider 默认重试 0 次。以上是默认配置，运行时以该次授权为准。[事项准入](../../packages/core/src/personal-agent/admission.ts)核对累计消耗。[Durable 契约](../../packages/contracts/src/durable-run.ts)区分运行预算与事项期限。

| 画面术语 | 当前依据 | 设计与验收规则 |
|---|---|---|
| 多模型路由 | Pi AI 适配供应商，按绑定配置选模型 | 展示请求模型、实际执行模型和连接状态。不能把用户选择模型描述为自动智能路由 |
| Budget | 请求、工具、反馈字节及期限 | 按预算维度展示已用、上限和停止原因。历史重开不恢复额度 |
| MaxTurns＊ | 未确认存在独立轮次限制 | 单独定义一轮的范围。多次工具调用不得冒充多轮。没有返回值时不显示猜测数字 |
| 降级熔断＊ | 默认重试次数不能证明熔断已实现 | 先用受控服务原型验证超时、限流、半开探测与恢复。未经许可不换供应商，不回放有副作用的工具 |
| 成本核算 | 有用量记录，收费范围需核实 | 区分输入、输出、计费币种、价格版本及证据完整性。缺价格或用量显示未知，不以 0 代替 |

**状态归属。** UI 保存选中项、筛选、滚动位置与未提交输入。Agent 运行由宿主控制，原始票据由对应存储持有，申请结果由 OA 实例核验后回写。关闭抽屉不停止任务，切换目录不复制会话。请求使用现有业务 ID 追踪，不新增摘要或内容指纹。

#### 角色、权限与操作边界

| 角色和入口 | 可见与可执行 | 禁止或待验证 |
|---|---|---|
| 桌面本机 | 使用当前数据根内的原件、会话和本机设置。宿主可用后才写入 | Windows 用户不自动取得企业角色。财务快捷入口另验组织、工作区、有效期与连接代次 |
| 申请人 `applicant` · C、移动 | 本人或受指派对象。可在获准范围内登记、交接本人费用、预览、确认或修订自己的申请。本人核验原单有服务能力，申请人按钮待核对 | 不展示团队台账、停写和平台决定。没有可读会话时不可跳转。不能用金额反推其他申请 |
| 财务 `finance` · B、获准桌面 | 当前组织、工作区与连接内的团队台账、来源和核验。存在意见引用且读取策略允许时显示意见 | 财务身份本身不授予本人送审、原生决定或连接管理权限。无意见权限不展示原文 |
| 复核员 `reviewer` | 有对象许可才可提交 v2 票面复核及相应的逐票处置 | 不从 B 端入口、视觉勾选或申请人身份推导复核权 |
| 管理员 `admin` | 具备目标连接权限时执行连接检查和变更。财务页面还需财务权限及匹配的连接 | 不因管理角色读取全部申请。停写仅禁止新发送 |
| 飞书或钉钉原生审批人 | 在原生平台办理。Flowmate 核实实例详情后展示允许读取的结果 | 四端不提供模拟代批。历史低额自审只作既有证据，不延续授权 |

**双角色边界待验证。** [Web 入口](../../apps/web/src/navigation/entries.ts#L21)按端检查角色，[历史查询](../../apps/web-api/src/oa/history.ts#L53)对含 `finance` 的主体放宽本人筛选。C 和手机当前按返回的会话筛选申请，不能仅据菜单断言双角色用户在个人端只看到本人数据。需用同一主体兼具两种角色的夹具检查列表、详情、事件、原会话和撤权。涉及他人的对象在个人端均不得回显。

### 3.4 业务状态转换与失败恢复

[九种审批状态](../../packages/contracts/src/oa-state.ts#L2)控制业务动作。[送审事务](../../packages/core/src/oa/claims.ts#L83)记录意图，[平台投影](../../packages/core/src/oa/projection.ts#L9)核验结果。按钮以服务端状态和权限共同判断。静态站的状态筛选项只代表筛选入口。

| 申请状态 | 页面反馈与允许动作 | 已确认的业务节点与验证要点 |
|---|---|---|
| DRAFT | 编辑获准字段，预览后由本人确认。过期清掉旧确认值 | [新建报销申请](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-97) → [办公文具报销](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-99) → [核对报销申请](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-101) → [确认已过期](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-103)。过期需重新核实 |
| QUEUED | 显示已受理，查原操作，禁止再次送审 | [确认送审？](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-110) → [申请已受理](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-112) → [排队列表](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-428)。原键查回 |
| SENDING | 显示发送中，只读查回。离线后先查旧请求 | [正在发送至飞书](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-114) → [未收到发送回执](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-116)。仅查询一次发送意图 |
| PENDING | 仅在确认实例后展示审批中、原单及历史 | [财务详情](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-129)、[修订已送达](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-94)。已送达不代表已通过 |
| UNKNOWN | 结果未知，保留申请和原键。查询原实例，禁止重发或换平台 | [送审结果待查](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-67) → [原操作暂未查到](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-69) → [原单已找到](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-71)。查回 DT-832 |
| HOLD | 信息不匹配或有异常，保留核验来源和受限操作 | [原单信息待核验](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-147) → [证据版本已变化](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-149)。证据不足保留待核验 |
| APPROVED | 核验后只读。后续反转进入核验，不推导付款或入账 | [办公文具报销已通过](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-167) → [原生状态发生变化](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-169)。状态变化后核对原实例 |
| REJECTED | 核实决定后本人可修订。保留原版本，预览新版本 | [南京项目住宿报销](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-73) → [补充住宿明细](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-77) → [补充说明不能为空](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-79)。[意见受限](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-123)时隐藏原文 |
| CANCELED | 核实撤回后按本人、原费用及最新事件判断可否修订 | [采购组样品快递费](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-96) → [原费用已变化](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-98)。原费用不可用时不生成新版 |

**其他关键状态。** 待办补料按指派和待办修订控制，转交或撤权后清除旧详情。票面从登记进入复核，RETURN 保留复核记录，ACCEPT 才能继续核对费用来源。Agent 停止请求须等原尝试确认，恢复沿用原位置和剩余预算。研究报告、记忆与会话历史都要重验来源权限，读取旧版不重跑工具。

### 3.5 合成数据与跨端一致性

| 对象 | 正式字段和断言 | 画框校对 |
|---|---|---|
| 业务标识 | [OperationKey](../../packages/contracts/src/operation-envelope.ts#L3) 为 1～128 字符，禁首尾空白、路径分隔符、控制符及单独的点或双点。不同实体标识分开传递 | 区分票据、事项、票项、费用、申请、会话、平台实例和操作号。演示别名不得填入要求正整数的 v1 路径 |
| 版本 | `documentVersion`、`revision` 为正安全整数，`stateSeq`、`expectedSeq` 为非负安全整数 | 旧版本及乱序事件不可覆盖新投影。补件以原申请、新版本和新实例展示，旧实例可追溯 |
| 票面 | [复核输入](../../packages/contracts/src/oa-source.ts#L10)要求非负整数分、销售方、号码和决定。销售方去首尾空格后 1～256，复核原因可选，填写时 1～2048 | [金额复算](../../packages/core/src/oa/source.ts#L32)按人民币分。20000 + 1800 = 21800，显示 ¥218.00。与 §4.9 的 ¥113.00 样例分开，不能互换 |
| 草稿与修订 | [purpose](../../packages/contracts/src/oa-claim.ts#L5) 与 [reason](../../packages/contracts/src/oa-state.ts#L4) 均必填，去首尾空白后 1～1000。平台枚举 `feishu`、`dingtalk` | 演示审批意见上限 200 个 UTF-16 单元。正式补件按 1000 校验。只展示接口允许的意见，区分未同步、无权限和明确未填写 |
| 同额不同单 | [总方案初始样例](Flowmate-Master-Plan-v2.2.8.md#L231)中 S98 → FM-231 → FS-831，S102 → FM-240 → FS-840，均为 128600 分 | S102 修订到 v2 时只更新 FM-240，对应 FS-840-v2。S98 仍为原版本。平台名、金额、版本和来源在列表、详情与会话一致 |
| 其余初始样例 | S99 → FM-232 → DT-832，38400 分。S100 → FM-233 → FS-833，86000 分。S101 → FM-234 → DT-834，9600 分。S103 → FM-241 → DT-841，6800 分 | 团队样例 S10235 → FM-235 → FS-835，12000 分，仅获准团队视角可见。四端各自上传的样例分别验收 |


**独立测试数据。** [历史两票交接](../verification/issue-FM-049/regression/windows-20261227/results.md#L26)合计 ¥339.00，可交付 ¥226.00。新版[财务工作台](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45)以 A-001 已接受 ¥113.00、B-002 待补为起点。两组情景独立初始化。演示编号相同也不能合并账本或复用回执。
只使用合成数据。禁止将真实企业标识、凭据、个人材料、生产审批意见或可复用的确认值写入画框、截图与调试记录。

## 四、业务场景全景清单

<a id="surface-list"></a>

### 4.1 四端设计基线

| 端与静态入口 | Figma 设计文件 | 静态主入口 | 主画面尺寸 | 特有操作 |
|---|---|---:|---|---|
| [01 桌面端](https://flowmate.yycai.top/) | [打开业务画布](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) | 14 | 1440 × 930 | 原件查看、窗口快捷键、本机与自托管定位 |
| [02 B 端企业工作台](https://flowmate.yycai.top/b/) | [打开业务画布](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45) | 14 | 1440 × 930 | 团队范围、批量处置、对账 |
| [03 C 端个人工作台](https://flowmate.yycai.top/c/) | [打开业务画布](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37) | 10 | 1440 × 930 | 本人待办、补交、个人结果 |
| [04 移动端](https://flowmate.yycai.top/mobile/) | [打开业务画布](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48) | 15 | 390 × 844 | 文件选择、底部返回、随身助手 |

**排版实测。** 桌面与宽屏 Web 的对照视口为 1440 × 930。顶部演示栏高 48，左栏从 (12,60) 起，宽 228。中栏从 (240,48) 起，宽 820。右栏从 (1060,60) 起，宽 368。侧栏高 858，圆角 26。导航项圆角 12，内边距 8 × 11，图文间距 11。正文基准为 14 px，行高约 21.7 px。侧栏列表、中栏内容与右侧消息独立滚动。顶部切端和重置属于展示环境，正式应用不开放模拟写入。

手机视口为 390 × 844。顶部示例条高 41，主内容从 y=94 起，高约 668。底栏从 x=10、y≈768 起，宽 370、高约 66，圆角 26。主入口依次为待办、结果、助手、我的。全部功能单独展开，关闭时回到原位置。操作热区目标至少 44 × 44。底部输入随软键盘和安全区上移，不能遮住最后一行。

| 变量 | 桌面浅色 | Web 浅色 | 深色 |
|---|---|---|---|
| 背景 | `#F8FAFC` | `#F2F4F9` | `#0B0D12` |
| 正文 | `#0F172A` | `#1D1D1F` | 桌面 `#F3F6FA`，Web `#F5F5F7` |
| 强调色 | `#0284C7` | `#0066CC` | 按端读取 `--accent` |
| 面板 | 白色 72% | 白色 72% | 按端读取 `--panel` |
| 字体 | Inter 和系统中文字体 | 系统西文、DM Sans 和系统中文字体 | Figma 以可编辑 Noto Sans SC 承载中文，实机需复核字宽 |

**交互共性。** 首次载入用骨架，无记录给出可执行入口，无匹配保留检索词并提供清空。禁止操作显示原因。办理中只允许一次确认。失败保留可重试输入，失权清除受限内容。弹窗打开时聚焦标题或首个有效字段，Tab 不逸出，Esc 取消并将焦点还给触发器。费用按人民币两位小数右对齐。长标识保留可复制原值。用文本与图标共同标明状态。以下各表的浅、深链接分别直达画框。操作和测试列是工程验收契约，不表示原型已经连接生产接口。

**主表读法。** 每行先列已确认的业务画框，再列同场景的静态参考画框。点击“浅”“深”查看相应主题。业务原型中的示例结果不构成产品接通证据。正式路由的“占位”取自 §4.12 实测，桌面的“源码”表明已有对应实现。按场景号在 §4.10 查处理器，在 §5.3 查子分区和节点号。

### 4.2 桌面端

工作台保留新建对话及最近会话。原型从 DT-01 进入，原件、会话和审批的正式入口见 §2.4。

| 场景与画框 | 正式入口与现状 | 用户目标 | 复用模块 | 正常路径 | 异常路径 | 实机验收 |
|---| --- |---|---|---|---|---|
| DT-01　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-46)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=7-2) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-4131) | `conversation` · 源码 | 新建对话 | 会话创建框 | 选目录、命名、关联票据 | 取消不复制内容 | 从 S2 返回仍为原会话 |
| DT-02　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-68) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-69)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=7-435) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-4572) | `personal` · 源码 | Personal Agent | 事项和执行树 | 选择位置、选票、设置模型与预算 | 停驻后只能按原位置恢复 | 比对 Work 和剩余预算 |
| DT-03　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-110)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=7-849) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-4994) | `快捷指令 → OA` · 源码 | OA 审批 | 申请卡与时间线 | 财务核验原单与来源 | 待核验时禁止重复发起 | 获准财务可查 S10235 |
| DT-04　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-164) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-165)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-2) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-5429) | `workspace` · 源码 | 发票 | 票据筛选与复核 | 上传、对照票面、创建事项 | 金额冲突禁用确认 | 修正后只生成一项 |
| DT-05　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-199) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-200)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-365) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-5800) | `workspace-detail` · 源码 | 原件工作台 | 预览与字段 | 打开原件、切票、定位 | 原件缺失时保留索引 | 核对 A、B 原件不串票 |
| DT-06　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-202) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-203)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-664) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-6107) | `tasks` · 源码 | 处理历史 | 版本列表 | 按原票查看历次处置 | 旧记录只读 | 切页不重新执行 |
| DT-07　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-205) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-206)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-955) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-6406) | `research` · 源码 | 深度研究 | 计划和引用 | 选来源、核对计划、查看报告 | 来源撤权后移除正文 | 重开仍指向原研究 |
| DT-08　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-219)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-1350) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-6809) | `chats` · 源码 | 工作区 | 目录和会话 | 筛选、选会话、展开工具 | 同名目录不得串读 | 返回保持目录与会话 |
| DT-09　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-256)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-1794) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-7261) | `models` · 源码 | 模型 | 模型配置卡 | 按用途查看连接、测试可用性 | 拒绝时不显示凭据 | 检查生效模型 |
| DT-10　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-266) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-267)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-2082) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-7557) | `evaluation` · 源码 | 评测 | 实验与评分 | 选数据集、开维度、查样本 | 未评结果不显示零分 | 核对原运行及评分来源 |
| DT-11　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-283) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-284)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-2462) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-7945) | `prompts` · 源码 | 提示词 | 版本编辑器 | 编辑、试用、核对版本 | 冲突时保留未提交文本 | 旧任务绑定不变 |
| DT-12　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-294) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-295)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-2744) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-8235) | `skills` · 源码 | 技能 | 技能清单 | 按名称或路径查看详情和试用 | 失权时移除调用入口 | 核对作用范围和执行结果 |
| DT-13　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-303) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-304)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-3122) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-8621) | `extensions` · 源码 | 扩展 | 权限面板 | 查看工具范围、启停确认 | 取消不改变授权 | 复查已启用能力 |
| DT-14　业务 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-318) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-319)<br>参考 [浅](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-3412) [深](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-8919) | `settings → Memory` · 源码 | 长期记忆 | 偏好与来源 | 选择范围、检索、暂停召回 | 撤权后旧正文立即隐藏 | 重开确认不跨目录 |

### 4.3 B 端企业工作台

只允许在已授权的企业范围办理。批量上传与个人发起使用不同的业务上下文。

| 场景与画框 | 正式入口与现状 | 用户目标 | 复用模块 | 正常路径 | 异常路径 | 实机验收 |
|---| --- |---|---|---|---|---|
| B-01　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-46)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-35) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-4989) | `/b/home` · 占位 | 工作台 | 团队总览 | 按状态进入批次，查看可交付金额 | 部分失败保留成功票 | 合计与逐票金额一致 |
| B-02　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-64) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-65)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-403) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-5365) | `/b/library` · 占位 | 资料库 | 资料列表 | 筛选、预览原件、查看关联 | 不可读文件不泄露摘要 | 返回保持列表位置 |
| B-03　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-69) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-70)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-730) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-5700) | `/b/invoices` · 占位 | 发票台账 | 票据表格 | 按状态筛选、搜索、切票 | 无结果可清空检索 | 保留当前批次与筛选 |
| B-04　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-95)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-1093) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-6071) | `/b/work` · 占位 | 批量事项 | 批次进度 | 导入、分配、逐票跟踪 | 一票待补不阻塞其他票 | 演示每页 8 张，正式按游标核对 |
| B-05　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-128)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-1479) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-6465) | `/b/oa` · 台账 | OA 审批 | 申请卡与时间线 | 按财务权限核对团队申请与原单 | 待核验时禁止重复发起 | 授权范围内查 S10235 |
| B-06　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-182) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-183)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-1906) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-6900) | `/b/research` · 占位 | 深度研究 | 计划和引用 | 选来源、核对计划、查看报告 | 来源撤权后移除正文 | 重开仍指向原研究 |
| B-07　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-195) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-196)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-2301) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-7303) | `/b/workspace` · 目录 | 工作区 | 目录和会话 | 筛选、选会话、展开工具 | 同名目录不得串读 | 返回保持目录与会话 |
| B-08　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-226) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-227)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-2744) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-7754) | `/b/runs` · 占位 | 运行透视 | 时间线 | 按阶段查看工具、期限与回执 | 断流按序续查 | 相同事件只显示一次 |
| B-09　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-231) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-232)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-3049) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-8067) | `/b/models` · 占位 | 模型 | 模型配置卡 | 按用途查看连接、测试可用性 | 拒绝时不显示凭据 | 检查生效模型 |
| B-10　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-242) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-243)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-3337) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-8363) | `/b/evaluation` · 占位 | 评测 | 实验与评分 | 选数据集、开维度、查样本 | 未评结果不显示零分 | 核对原运行及评分来源 |
| B-11　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-259) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-260)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-3716) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-8750) | `/b/prompts` · 占位 | 提示词 | 版本编辑器 | 编辑、试用、核对版本 | 冲突时保留未提交文本 | 旧任务绑定不变 |
| B-12　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-271)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-3999) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-9041) | `/b/skills` · 占位 | 技能 | 技能清单 | 按名称或路径查看详情和试用 | 失权时移除调用入口 | 核对作用范围和执行结果 |
| B-13　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-279) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-280)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-4377) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-9427) | `/b/extensions` · 占位 | 扩展 | 权限面板 | 查看工具范围、启停确认 | 取消不改变授权 | 复查已启用能力 |
| B-14　业务 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-294) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-295)<br>参考 [浅](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-4667) [深](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=1-9725) | `/b/memory` · 占位 | 长期记忆 | 偏好与来源 | 选择范围、检索、暂停召回 | 撤权后旧正文立即隐藏 | 重开确认不跨目录 |

### 4.4 C 端个人工作台

默认进入本人待办，保留补件预览和返回路径。

| 场景与画框 | 正式入口与现状 | 用户目标 | 复用模块 | 正常路径 | 异常路径 | 实机验收 |
|---| --- |---|---|---|---|---|
| C-01　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-38)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-35) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-3198) | `/c/todos` · 交接视图 | 我的待办 | 本人任务卡 | 查看缺项和材料来源 | 已转交任务不可继续写 | 撤权后直达链接拒绝 |
| C-02　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-56) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-57)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-359) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-3530) | `/c/matters` · 交接视图 | 我的事项 | 事项列表 | 查看个人进度和补件记录 | 未知效果只读核验 | 按原事项查回版本 |
| C-03　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-60)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-685) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-3864) | `/c/oa` · 已有申请 | OA 审批 | 申请卡与时间线 | 查本人单，满足条件后修订 | 待核验时禁止重复发起 | 禁止访问团队单 S10235 |
| C-04　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-124) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-125)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-1079) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-4266) | `/c/review` · 占位 | 票据复核 | 个人复核表 | 选票、核对合计，修改须另验授权 | 不一致时标记字段 | 无复核权时禁止提交决定 |
| C-05　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-147) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-148)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-1358) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-4553) | `/c/supplement` · 交接视图 | 补充材料 | 补件表单 | 按指派提交说明和材料，查原回执 | 丢响应不产生第二版 | 原请求键只写一次 |
| C-06　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-157)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-1608) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-4811) | `/c/workspace` · 目录 | 工作区 | 目录和会话 | 筛选、选会话、展开工具 | 同名目录不得串读 | 返回保持目录与会话 |
| C-07　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-187) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-188)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-2021) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-5232) | `/c/research` · 占位 | 深度研究 | 计划和引用 | 选来源、核对计划、查看报告 | 来源撤权后移除正文 | 重开仍指向原研究 |
| C-08　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-200) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-201)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-2385) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-5604) | `/c/history` · 占位 | 运行记录 | 本人进度 | 查看本人任务和反馈 | 团队详情不可见 | 按权限过滤事件 |
| C-09　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-205) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-206)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-2655) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-5882) | `/c/result` · 占位 | 处理结果 | 结果面板 | 查看交付和原件 | 部分成功列出未处理票 | 重开可定位来源 |
| C-10　业务 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-208) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-209)<br>参考 [浅](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-2914) [深](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=1-6149) | `/c/memory` · 占位 | 长期记忆 | 偏好与来源 | 选择范围、检索、暂停召回 | 撤权后旧正文立即隐藏 | 重开确认不跨目录 |

### 4.5 移动端

从全部功能进入 15 个业务页面。底部导航提供四个高频入口。

| 场景与画框 | 正式入口与现状 | 用户目标 | 复用模块 | 正常路径 | 异常路径 | 实机验收 |
|---| --- |---|---|---|---|---|
| M-01　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-49)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-35) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2076) | `/mobile/todos` · 交接视图 | 待办 | 置顶待办与票组 | 进入补料、上传或助手 | 文件选择取消后不创建草稿 | 返回保留当前位置 |
| M-02　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-53) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-54)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-177) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2226) | `/mobile/invoices` · 占位 | 发票台账 | 票据表格 | 触控过滤票组，选票回到原件 | 无结果可清空检索 | 保留当前批次与筛选 |
| M-03　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-56) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-57)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-286) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2343) | `/mobile/library` · 占位 | 资料库 | 资料列表 | 筛选、预览原件、查看关联 | 不可读文件不泄露摘要 | 返回保持列表位置 |
| M-04　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-61) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-62)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-410) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2475) | `/mobile/matters` · 交接视图 | 我的事项 | 事项列表 | 查看个人进度和补件记录 | 未知效果只读核验 | 按原事项查回版本 |
| M-05　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-65)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-535) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2608) | `/mobile/oa` · 已有申请 | OA 审批 | 申请卡与时间线 | 查看本人单与修订，关联助手待接 | 待核验时禁止重复发起 | 禁止访问团队单 S10235 |
| M-06　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-129) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-130)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-681) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2762) | `/mobile/process` · 交接视图 | 处理 | 逐票操作 | 先选票再进入复核 | 未选票提示原因 | 确认前核对单号 |
| M-07　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-160) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-161)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-763) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2852) | `/mobile/original` · 占位 | 原件 | 单页预览 | 选票、查看、返回 | 缺原件显示可恢复入口 | 触控缩放后仍可返回 |
| M-08　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-164)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-840) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-2937) | `/mobile/workspace` · 目录 | 工作区 | 目录和会话 | 筛选、选会话、展开工具 | 同名目录不得串读 | 返回保持目录与会话 |
| M-09　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-195)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-987) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-3092) | `/mobile/research` · 占位 | 深度研究 | 计划和引用 | 选来源、核对计划、查看报告 | 来源撤权后移除正文 | 重开仍指向原研究 |
| M-10　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-208)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-1162) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-3275) | `/mobile/runs` · 占位 | 运行透视 | 时间线 | 按阶段查看工具、期限与回执 | 断流按序续查 | 相同事件只显示一次 |
| M-11　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-213)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-1270) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-3391) | `/mobile/result` · 占位 | 结果 | 结果卡片 | 查看成功与待办项 | 网络中断保留最后确认版本 | 重连按业务号查回 |
| M-12　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-216)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-1362) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-3491) | `/mobile/memory` · 占位 | 长期记忆 | 偏好与来源 | 选择范围、检索、暂停召回 | 撤权后旧正文立即隐藏 | 重开确认不跨目录 |
| M-13　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-231)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-1481) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-3618) | `/mobile/skills` · 占位 | 技能 | 技能清单 | 按名称或路径查看详情和试用 | 失权时移除调用入口 | 核对作用范围和执行结果 |
| M-14　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-240)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-1603) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-3748) | `/mobile/assistant` · 会话助手 | 助手 | 随身会话 | 在会话、工具和申请间切换 | 软键盘不遮挡输入 | 返回原申请和原版本 |
| M-15　业务 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-243)<br>参考 [浅](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-1753) [深](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-3906) | `/mobile/account` · 偏好 | 我的 | 个人偏好 | 外观与精简回答，其他能力待验证 | 未授权入口隐藏 | 无登录设置或账号切换 |

### 4.6 跨端验收与例外

| 场景 | 用户目标 | 复用模块 | 正常路径 | 异常路径 | 实机验收 |
|---|---|---|---|---|---|
| 新票到事项 | 核对合计后办理 | 上传、复核、事项 | 未税 200、税 18，合计应为 218 | 改为 200 时禁用确认并提示差额 | 恢复 218 后勾选人工核对，检查原件与版本 |
| 同额不同单 | 避免错误回写 | 申请、时间线、会话 | 从 S98 查 FM-231，从 S102 查 FM-240 | 旧版、错人或错实例只读隔离 | 两笔 1286 元仍绑定各自的单据 |
| 补件与重连 | 确认只提交一次 | C 端表单、移动回执 | 保存后在另一端查回 | 模拟首次响应丢失，查询原操作 | 两端版本相同，数据只新增一条 |
| OA 退回和重审 | 本人修订原申请 | 详情、预览、确认 | 原生审批人决定。本人在已核实的驳回或撤回后补充说明 | 正式 reason 去空白后 1～1000。仅演示审批意见限 200 个 UTF-16 单元 | 原申请和会话不变，新版重新预览确认。旧意见按授权显示 |
| 历史与权限 | 不泄露其他人的票 | 团队、个人列表 | 授权端可见团队样例 | C 与手机不显示团队单，直接请求也拒绝 | 桌面及 B 各 104，C 及手机各 103，合计 414 条静态样例记录，权限须另测 |
| 登录界面移除 | 启动无阻断 | 四端外壳 | 直接打开业务页，原位切换主题 | 无主体时只显示受限页和重查入口 | 冷启动、深链、过期、后退四种路径均无登录入口 |


### 4.7 已走查的分支和后续核验

前次设计走查在隔离域内按四端分别点击主菜单，切换深色后重新访问。首批 110 个主画框包含 53 个入口的浅色和深色版本、两张桌面首页及两张手机菜单。文字、按钮和图标独立成层。原型内用导航切页，跨端使用演示链接。不能让切端动作变更业务身份。

| 入口 | 触发条件与实际操作 | 静态站结果 | 边界 |
|---|---|---|---|
| 桌面工作区 | 选原会话，切发票，打开新对话再取消 | 右栏保持选中的会话。展开工具核验后可切到研究 | 保留取消路径，不重放原消息 |
| 四端 OA | 展开平台回放、新申请、平台筛选、首张单的退回框，随后查看 S98 | 可见筛选与原会话。退回框有常用原因和取消入口 | 未向真实平台提交。退回只观察表单，未办理真实驳回 |
| 四端新票 | 分别从上传发票、批量上传、个人复核、拍照或上传进入，选内置样例 | 依次出现票面、人工核对、持续事项、详情、申请、草稿、确认与回执 | 单次采样均是隔离案例。不能将这四个实例当作同一笔真实审批 |
| 静态回归 | 运行 6 项基准回放及 6 项发布覆盖检查 | 共 12 项通过。含四端样例、替换旧截图、丢失清理记录的反例 | 不覆盖生产身份和真实服务质量 |

此前走查覆盖静态参考页的菜单与合成案例。当前业务原型的逐步点验见 §4.8。次级菜单、长按、焦点、跨设备恢复、实体手机输入法及真实服务断网仍需逐项验收。

<a id="figma-flows"></a>

### 4.8 设计文件的打开与核对

**先选业务角色，再打开对应原型。** 文件权限由 Figma 管理。Flowmate 免登录不改变私有设计稿的访问范围。设计稿沿用原文件，未移动到团队文件夹。

| 终端 | 按角色办理 | 审批原型 | 管理与异常原型 | 参考画框 | 业务画框 | 合计 | 连线动作 |
|---|---|---|---|---:|---:|---:|---:|
| 桌面端 | [本机工作台](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45&page-id=0%3A1&starting-point-node-id=31%3A45&scaling=scale-down) | [财务核验](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109&page-id=0%3A1&starting-point-node-id=31%3A109&scaling=scale-down) | [连接管理](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-572&page-id=0%3A1&starting-point-node-id=34%3A572&scaling=scale-down) · [受限与恢复](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-515&page-id=0%3A1&starting-point-node-id=34%3A515&scaling=scale-down) | 64 | 282 | 346 | 2931 |
| B 端 | [财务工作台](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45&page-id=0%3A1&starting-point-node-id=24%3A45&scaling=scale-down) | [财务核验](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127&page-id=0%3A1&starting-point-node-id=24%3A127&scaling=scale-down) | [连接管理](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-516&page-id=0%3A1&starting-point-node-id=27%3A516&scaling=scale-down) · [受限与恢复](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-459&page-id=0%3A1&starting-point-node-id=27%3A459&scaling=scale-down) | 62 | 254 | 316 | 2767 |
| C 端 | [我的待办](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37&page-id=0%3A1&starting-point-node-id=25%3A37&scaling=scale-down) | [本人申请](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59&page-id=0%3A1&starting-point-node-id=25%3A59&scaling=scale-down) | [受限与恢复](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=29-353&page-id=0%3A1&starting-point-node-id=29%3A353&scaling=scale-down) | 51 | 196 | 247 | 2311 |
| 移动端 | [我的待办](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48&page-id=0%3A1&starting-point-node-id=24%3A48&scaling=scale-down) | [本人申请](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64&page-id=0%3A1&starting-point-node-id=24%3A64&scaling=scale-down) | [受限与恢复](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=28-388&page-id=0%3A1&starting-point-node-id=28%3A388&scaling=scale-down) | 67 | 218 | 285 | 1987 |
| **四端** | **4 个起点** | **4 个起点** | **6 个起点** | **244** | **950** | **1,194** | **9,996** |

共 22 个播放起点。01、02 保留原演示，03 从业务工作台进入，04 直接定位 OA。05 只供桌面和 B 端的独立连接管理员情景使用，06 展示撤权与恢复。四份文件均保留在 Drafts。画框数包含两种主题、独立弹窗和状态页，不计组件页及 53 条设计依据。

<a id="walkthrough"></a>

#### 已在 Figma 网页中点验的四条路径

| 终端与角色 | 已在登录会话点验的路径 | 界面断言 | 正式接口与独立验收 |
|---|---|---|---|
| [桌面 · 财务](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109&page-id=0%3A1&starting-point-node-id=31%3A109&scaling=scale-down) | [审批工作台](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) → [核验原单](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-125) → 取消。再从 [送审结果待查](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-117) → [原单已找到](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-119) 返回列表 | 取消保留列表。FM-232 只关联 DT-832，金额 ¥384.00 | FM-072、067。桌面桥校验工作区、财务角色和连接代次。取消时无写入，核验不创建第二笔申请 |
| [B 端 · 财务](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127&page-id=0%3A1&starting-point-node-id=24%3A127&scaling=scale-down) | [核验原单](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-143) → [原单核验已受理](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-145) → [杭州客户拜访](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-129) → [会话 S98](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-131) → 关闭 | FM-231 v1 对应 FS-831 和 S98。¥626.00 加 ¥660.00 等于 ¥1,286.00 | FM-067.01、071.02、071.04。202 只表示核验排队，检查原申请、会话权限和实例详情 |
| [C 端 · 申请人](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59&page-id=0%3A1&starting-point-node-id=25%3A59&scaling=scale-down) | [南京项目住宿报销](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-73) → [补充住宿明细](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-77) → [补充说明不能为空](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-79) → 返回填写 → 关闭 | 只显示本人 FM-240。空说明不生成版本，返回后可继续填写 | FM-071.03、073。输入去首尾空白后 1～1000。无效输入零写入，过期重读 |
| [移动端 · 申请人](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64&page-id=0%3A1&starting-point-node-id=24%3A64&scaling=scale-down) | [南京项目住宿报销](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-78) → [补充住宿明细](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-82) → [补件已保存](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-86) → [核对修订版本](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-90) → [修订申请已受理](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-92) → [修订申请已送达](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-94) → [返回新版列表](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-396) | S102、FM-240、¥1,286.00 不变。v2 关联 FS-840-v2。S98 仍为 FM-231 v1 | FM-068.02～03、069、071、073。按原键查回，核对一次发送意图、一次版本增长和旧版只读 |

**证据范围。** 上表沿用已确认设计稿的 Figma 网页实测。此次同步通过官方插件重新读取四份文件、图层、起点和动作。私有文件在未登录会话中曾提示无法访问，已登录会话已打开新版四端并完成上表路径。原型使用合成数据，不产生真实送审、付款或入账。

#### 通过节点和连线核对的其他分支

| 能力 | 原型路径与角色 | 业务边界与反例 |
|---|---|---|
| 访问失效 | [工作区访问权限](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-53) → [受限工作区](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-459)，[设备尚未获授权](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-254) | 无可信主体时清空旧内容，只能重查。兼具财务与申请人角色时，另验个人列表、原件、事件及会话，不通过路由字符串授予权限 |
| 设备与执行 | [Personal Agent · 桌面端](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-68) → [执行位置](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-96) → [自托管恢复中心](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-104) → [原投递已查回](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-106) → [已从原位置继续](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-84) | 选择原实例、原工作区与剩余预算。旧许可不可复用。自托管根为 `D:\docker\flowmate-pa` |
| 待办补料 | [补交原件](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-149) → [正在核对补料结果](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-151) → [材料已补交](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-153) → [更新后的事项](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-400) | B-002 绑定原待办，带 `text,materials` 与版本。按事项内的原请求号查回，不调用 OA 修订 |
| 新票送审 | [选择可报销的票据](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-100) → [新建报销申请](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-102) → [办公文具报销](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-104) → [核对报销申请](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-106) → [确认送审？](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-110) → [申请已受理](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-112) → [正在发送至飞书](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-114) → [未收到发送回执](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-116) → [申请已送达](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-118) | 本人选择可报费用。FM-236 对应 S10236，¥113.00。确认过期需重新预览。操作未知只能查原键 |
| 修订与历史 | [补件已保存](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-81) → [核对修订版本](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-85) → [修订申请已受理](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-87) → [修订申请已送达](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-89) → [S102 原版记录](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-362) | 原票、金额与会话保持不变。旧实例仅回看，不能从旧记录再次送审 |
| 异常复核 | [原单信息待核验](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-147) → [复核原单匹配](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-151) → [等待另一名财务复核](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-153) → [两人核验一致](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-155) | 两名获准财务人员独立核对同一份最新证据。第一个人确认后仍为 HOLD，第二人确认匹配后才可回到 PENDING |
| 停止新发送 | [管理员独立起点](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-572&page-id=0%3A1&starting-point-node-id=34%3A572&scaling=scale-down) → [飞书审批连接](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-141) → [停止新发送？](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-145) → [新发送已停止](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-147) | 只关闭目标连接的新发送。保留获准的原单读取。普通财务主流程不能进入管理员起点 |
| 审批反转 | [历史与在途申请](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-173) → [办公文具报销已通过](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-167) → [原生状态发生变化](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-169) | 原平台通过后又撤销时转入待核验。界面不推断付款、记账或自动恢复任务 |

这些分支以插件回读为依据。浮层用 Open overlay 打开，替换当前内容用 Swap overlay，关闭用 Close overlay。版本或待办变化后导航到更新后的列表。关闭后焦点、滚动、Esc、遮罩和返回历史仍需在运行端验证。

#### 参考演示与共享组件

| 终端 | 预留文件夹 | 01 参考首页 | 02 合成票据 | 组件页中的变体集 |
|---|---|---|---|---|
| 桌面端 | [文件夹](https://www.figma.com/files/team/1666491713345479384/folder/720662911) | [免登录起点](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=4-220&starting-point-node-id=4%3A220&scaling=scale-down) | [合成票据](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=12-1900&starting-point-node-id=12%3A1900&scaling=scale-down) | [功能架构按钮](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=19-25) · [主要操作](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=30-65) · [次要操作](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=30-86) |
| B 端 | [文件夹](https://www.figma.com/files/team/1666491713345479384/folder/720664664) | [免登录起点](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=1-35&starting-point-node-id=1%3A35&scaling=scale-down) | [合成票据](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=5-1900&starting-point-node-id=5%3A1900&scaling=scale-down) | [功能架构按钮](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=12-25) · [主要操作](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=23-65) · [次要操作](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=23-86) |
| C 端 | [文件夹](https://www.figma.com/files/team/1666491713345479384/folder/720666828) | [免登录起点](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=1-35&starting-point-node-id=1%3A35&scaling=scale-down) | [合成票据](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=6-1739&starting-point-node-id=6%3A1739&scaling=scale-down) | [功能架构按钮](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=14-25) · [主要操作](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=24-57) · [次要操作](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=24-78) |
| 移动端 | [文件夹](https://www.figma.com/files/team/1666491713345479384/folder/720668324) | [免登录起点](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=1-35&starting-point-node-id=1%3A35&scaling=scale-down) | [合成票据](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=5-647&starting-point-node-id=5%3A647&scaling=scale-down) | [功能架构按钮](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=10-25) · [主要操作](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=23-68) · [次要操作](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=23-89) |

每端有三个按钮集，每组十个变体，覆盖浅深主题及默认、悬停、选中、禁用、加载。参考页顶部“业务流程”指向新版情景。业务画框的“参考演示”只供对照，不作为产品功能。下表保留原演示分支。


| 原型路径 | 画框或触发方式 | 返回与证据 |
|---|---|---|
| 工作台 → 功能架构 | 在静态站实际打开 dialog。五个标签涵盖端到端分层、业务功能、运行时、工程治理、OA。首项有展开视图 | 原型以 Open overlay 打开、Swap overlay 切页、Close overlay 关闭。静态站四端 Esc 实测均退出。其余行的独立展开和下载仍需核对 |
| OA 审批 → 新建申请 | 仅演示四端同路径。草稿预览、二次确认、返回修改、确认模拟提交、回执查回 | 在合成数据上核对平台、金额、版本和会话。取消和返回不得新建申请 |
| OA 审批 → 审批处理 | 进入首张单的驳回原因浮层，核对原因选项和取消 | 表单与底层列表分离。正式端不开放模拟审批人的决定操作 |
| 手机视口 | 宽屏演示栏的“手机视口”在当前页预览，桌面视口按访问历史返回 | 参考站桌面、B、C 实测可切换返回。独立手机版使用目标文件的原型链接，新标签页行为待逐端实测 |
| 移动待办 → 全部功能 → OA 审批 | 网页端实点汉堡菜单后出现 15 项功能，再选择 OA 审批 | 已看到个人 6 笔审批中，首张为 FM-231。移动票据页另提供查看复核操作和确认操作的下移入口 |

**验证口径。** 连线动作按触发器内的目标动作计数。原演示 4,055 个动作仍保留，另有 191 个业务入口动作与 5,750 个业务原型动作。已检查目标文件、画框、角色可达范围和旧版节点。跨文件实际打开方式、输入焦点和未点验分支单列。原演示架构仅用于走查，部署关系见第 1 章。

<a id="branch-frames"></a>

### 4.9 原型分支索引

**金额复核的实测顺序。** 四端均使用 113 元内置样例。将价税合计改为 200 元并勾选人工核对，按钮仍禁用。改回 113 元后，勾选状态自动清除，按钮继续禁用。重新勾选后才恢复可用。无搜索结果在桌面、B、手机的台账检索框验证，C 的票据复核页没有这个搜索入口。

**原型使用方法。** 打开合成票据流程，点击使用样例发票。点击价税合计切换到冲突状态。再点该字段恢复正确金额，重新核对并继续。手机在票面和二次确认页用下移按钮进入操作区。页面上的草稿、确认和审批状态只切换画面，不会发起企业写入。示例问题、选技能、快捷指令属于辅助菜单，弹层关闭行为需在各端验证。重置会清空演示进度，不将它作为正式业务动作。

下表只索引参考演示的分支，原有主视图的两种主题见 §4.2～4.5 的“参考”链接。新版全部业务画框可从[业务节点目录](#frame-catalogue)打开。长表、时间线与手机操作区分别核对滚动、焦点和返回位置。

| 分支 | 桌面 | B 端 | C 端 | 移动 | 正式功能或排除依据 |
|---|---|---|---|---|---|
| 上传发票 | [12:1900](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-1900) | [5:1900](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-1900) | [6:1739](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-1739) | [5:647](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-647) | DT-04、B-03、C-04、M-01。登记看 §3.1。拍照、选文件及取消按端验证 |
| 样例复核 | [12:2164](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-2164) | [5:2164](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-2164) | [6:1972](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-1972) | [5:721](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-721) | DT-04、B-03、C-04、M-06。内置文件仅演示，按 §3.5 校验票面 |
| 人工核对 | [12:2477](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-2477) | [5:2479](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-2479) | [6:2254](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-2254) | [5:821](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-821) | §3.1 复核 ACCEPT。需 reviewer 及对象许可，个人端的勾选不授予此权 |
| 无搜索结果 | [23:44](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=23-44) | [17:44](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=17-44) | — | [16:47](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=16-47) | DT-04、B-03、M-02。清空检索保留批次。C 无该搜索框 |
| 金额不符 | [23:395](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=23-395) | [17:395](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=17-395) | [18:36](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=18-36) | [16:154](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=16-154) | §3.5 金额不符。禁止继续，改值后重新核对 |
| 退回补件 | [23:708](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=23-708) | [17:710](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=17-710) | [18:318](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=18-318) | [16:242](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=16-242) | §3.1 票面 RETURN。待办补料和 OA 修订另走各自接口 |
| 平台回放 | [12:2](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-2) | [5:2](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-2) | [6:2](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-2) | [5:2](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-2) | 仅演示。平台历史记录不代表当前用户有企业授权 |
| 新申请 | [12:314](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-314) | [5:314](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-314) | [6:283](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-283) | [5:103](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-103) | §3.1 交接 → 草稿。仅本人有权来源可选。四端新建接入待实现 |
| 申请填写 | [12:3389](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-3389) | [5:3397](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-3397) | [6:3072](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-3072) | [5:1109](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-1109) | §3.1 草稿及 §3.5 purpose。金额只读，禁止跨人选票 |
| 草稿预览 | [12:3665](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-3665) | [5:3673](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-3673) | [6:3317](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-3317) | [5:1194](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-1194) | §3.1 预览。校验当前版本和有效期，过期须重新预览 |
| 二次确认 | [12:3970](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-3970) | [5:3978](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-3978) | [6:3586](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-3586) | [5:1298](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-1298) | §3.1 确认。单次意图，202 先显示排队 |
| 平台筛选 | [12:589](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-589) | [5:589](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-589) | [6:527](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-527) | [5:187](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-187) | §3.1 列表。provider、state 变化时清掉旧游标。当前申请人页面未接筛选 |
| 驳回原因 | [12:1016](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-1016) | [5:1016](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-1016) | [6:921](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-921) | [5:333](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-333) | 仅模拟原生审批。不能映射为本人补件、票面退回或财务代批 |
| 原会话 S98 | [12:1473](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-1473) | [5:1473](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-1473) | [6:1345](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-1345) | [5:509](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-509) | §3.1 会话绑定、§3.5 样例。无权限时不可打开 |
| 回执查回 | [12:4279](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-4279) | [5:4287](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-4287) | [6:3858](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-3858) | [5:1404](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-1404) | §3.1 按编号或原键查回。此画框仅展示一个结果，缺丢回执和核验分支 |
| 事项已创建 | [12:2790](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-2790) | [5:2794](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-2794) | [6:2536](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-2536) | [5:909](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-909) | DT-02、B-04、C-02、M-04。按真实 workId 查回，不能按页面切换认定创建 |
| 持续事项详情 | [12:3098](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=12-3098) | [5:3106](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=5-3106) | [6:2813](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=6-2813) | [5:1019](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-1019) | 同上。保留票项、工作区、版本和执行位置，按指派显示 |
| 浅色 · 01 桌面首页 | [4:220](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=4-220) | — | — | — | DT-01 本机首页。建议卡不自动启动任务 |
| 深色 · 01 桌面首页 | [9:3734](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=9-3734) | — | — | — | DT-01 同一业务状态的深色版本 |
| 生成复核晨报 | [21:44](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=21-44) | — | — | — | DT-01、DT-02 的演示建议。无自动定时授权 |
| 核对票面金额 | [21:431](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=21-431) | — | — | — | DT-04、DT-05。示例问题不替代原件复算 |
| 查看依据 | [21:819](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=21-819) | — | — | — | DT-05、DT-06。打开已授权原票或历史来源 |
| 示例问题 | [21:1208](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=21-1208) | — | — | — | DT-01 的演示输入。确认前不发送 |
| 选技能 | [21:1221](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=21-1221) | — | — | — | DT-12。按授权资源清单选取，演示选择不安装技能 |
| 端到端分层架构 | [17:2](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-2) | [9:2](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-2) | [12:2](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-2) | [9:2](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-2) | 仅演示 · 分层。详见 §4.11，排除在业务权限之外 |
| 端到端分层架构明细 | [17:663](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-663) | [9:663](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-663) | [12:663](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-663) | [9:288](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-288) | 仅演示 · 分层展开。详见 §4.11，排除在业务权限之外 |
| 业务功能设计 | [17:247](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-247) | [9:247](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-247) | [12:247](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-247) | [9:60](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-60) | 仅演示 · 业务。详见 §4.11，排除在业务权限之外 |
| 业务功能设计明细 | [17:905](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-905) | [9:905](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-905) | [12:905](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-905) | [9:342](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-342) | 仅演示 · 业务展开。详见 §4.11，排除在业务权限之外 |
| 运行时与执行 | [17:358](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-358) | [9:358](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-358) | [12:358](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-358) | [9:118](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-118) | 仅演示 · 运行。详见 §4.11，排除在业务权限之外 |
| 运行时与执行明细 | [17:1010](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-1010) | [9:1010](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-1010) | [12:1010](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-1010) | [9:399](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-399) | 仅演示 · 运行展开。详见 §4.11，排除在业务权限之外 |
| 工程与治理 | [17:462](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-462) | [9:462](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-462) | [12:462](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-462) | [9:177](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-177) | 仅演示 · 治理。详见 §4.11，排除在业务权限之外 |
| 工程与治理明细 | [17:1109](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-1109) | [9:1109](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-1109) | [12:1109](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-1109) | [9:456](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-456) | 仅演示 · 治理展开。详见 §4.11，排除在业务权限之外 |
| OA 系统接入 | [17:566](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-566) | [9:566](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-566) | [12:566](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-566) | [9:234](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-234) | 仅演示 · OA。详见 §4.11，排除在业务权限之外 |
| OA 系统接入明细 | [17:1208](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-1208) | [9:1208](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-1208) | [12:1208](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-1208) | [9:512](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=9-512) | 仅演示 · OA 展开。详见 §4.11，排除在业务权限之外 |
| 手机视口 | [17:1308](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-1308) | [9:1308](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-1308) | [12:1308](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-1308) | — | 仅演示。页内预览与独立手机原型分开，不能改变主体 |
| 快捷指令 | [17:1464](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW?node-id=17-1464) | [9:1464](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=9-1464) | [12:1464](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=12-1464) | — | 桌面对应 LocationPicker，B、C 对应外壳菜单。候选动作按授权过滤 |
| 创建事项 | — | [15:44](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=15-44) | — | — | B-04。构建票组，核对目标、版本和所选原件 |
| 办理与审批 | — | [15:352](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=15-352) | — | — | B-04 → B-05。由票项定位申请，不能越权送审 |
| 复核与导出 | — | [15:728](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=15-728) | — | [14:672](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=14-672) | B-01、M-01。财务导出与本人领取结果分开，见 §4.10 |
| 待补材料 1 | — | [15:1046](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=15-1046) | [16:326](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=16-326) | [14:272](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=14-272) | B-01、C-01、M-01。按可见待办筛选，数量来自合成数据 |
| 待复核 1 | — | [15:1399](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB?node-id=15-1399) | [16:643](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=16-643) | [14:407](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=14-407) | B-01、C-01、M-01。复核权限由对象和动作决定 |
| 看原件 | — | — | [16:36](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0?node-id=16-36) | [14:150](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=14-150) | C-04、M-07。验证原件版本和可读范围，关闭后恢复选择 |
| 确认操作区 | — | — | — | [5:1512](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-1512) | M-05。二次确认的滚动落点，不产生第二次确认 |
| 我的事项 | — | — | — | [14:542](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=14-542) | M-04。按当前受指派事项定位，返回原待办 |
| 浅色 · 16 全部功能 | — | — | — | [1:1858](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-1858) | M-01。打开全部功能，按角色过滤 |
| 深色 · 16 全部功能 | — | — | — | [1:4019](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=1-4019) | M-01。同一菜单深色状态 |
| 复核操作区 | — | — | — | [5:1610](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=5-1610) | M-06。复核表滚动落点，不另建业务动作 |
| 现在补料 | — | — | — | [14:47](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ?node-id=14-47) | M-01 的补料分支。正式待办补料走 M-06，OA 修订仅从原申请进入 |

参考演示合计 244 个画框。§4.2～4.5 的主表对应 106 个，另有桌面首页与手机菜单 4 个、办理状态 58 个、辅助入口 46 个、首页分支 19 个、校验分支 11 个。空位表示该端未单列参考画框。新版业务画框另计。

<a id="surface-map"></a>

### 4.10 正式功能与 Figma 画框双向映射

**从画框查实现。** 在 §4.2～4.5 读场景号，再查本节同号行。反向从源码、接口或 Issue 编号出发，沿场景号进入 §5.3 的业务分区，核对浅深状态和返回路径。文件与节点号共同标识一个画框。接口存在、外壳挂载、网页点验和实机验收分别记录。

#### 桌面端

入口见 [App 页面分派](../../apps/desktop/renderer/src/app.tsx#L3554)。下表方法由 [Preload 白名单](../../apps/desktop/preload/index.ts#L214)或页面回调提供。桌面源码可达性和审核目标分列。除 §4.12 明示的隔离用例外，正式 Electron 场景仍待实机验证。

| 主画框 · 研发依据 | 当前页面和调用 | 差异与验收重点 |
|---|---|---|
| DT-01 · FM-029、030 | [工作台](../../apps/desktop/renderer/src/app.tsx#L3492) → `createSession`、`renameSession`、`querySessionInput` | 已有会话操作。按目标目录创建及关联票据的完整弹窗待核实。取消不生成会话 |
| DT-02 · FM-019～026、050～061 | [事项](../../apps/desktop/renderer/src/personal-agent.tsx#L129) → `invoiceWorks.create/get/supplement/disposeItem`、`personalTasks.stop` | 按工作区、执行位置、事项和票项查回。现有“云端工作区”与目标 Docker 自托管有差异，须核对实际服务地址、实例与授权，不能改标签后直接验收 |
| DT-03 · FM-072 | [快捷指令](../../apps/desktop/renderer/src/desktop-navigation/approval-entry.tsx#L56) → DesktopFinance → `approvalQuery` | 当前入口是财务对话框。独立导航、个人来源选择与草稿流程未从此桥接通。核验依 §3.1 |
| DT-04 · FM-013～016 | [发票](../../apps/desktop/renderer/src/invoice-page.tsx) → `chooseAndImportInvoices`、`listDocuments`、`queryJobCandidate` | 已有本机文件选择与候选读取。登记到自托管侧须另验原件版本及交接回执 |
| DT-05 · FM-014～016 | [原件与候选](../../apps/desktop/renderer/src/workspace.tsx) → `readDocumentPage`、`saveInvoiceCandidate`、`acceptInvoiceCandidate`、`rejectInvoiceCandidate` | 主键包含原件和候选版本。切票后旧请求不得覆盖新视图 |
| DT-06 · FM-014、017 | [处理历史](../../apps/desktop/renderer/src/processing-history.tsx) → `listJobs`、`listJobCandidates`、`queryInvoiceCandidateOperation` | 区分回看、切换候选、隐藏与重新执行。原件失效时保留受限提示 |
| DT-07 · FM-035～037 | [研究](../../apps/desktop/renderer/src/research.tsx) → `createResearchTask`、`queryResearchPlan`、`listResearchSources`、`listResearchReports` | 补计划冲突、停止确认、恢复和来源撤权。保留研究会话 |
| DT-08 · FM-028～034、043 | [会话目录](../../apps/desktop/renderer/src/session-directory.tsx)、[历史](../../apps/desktop/renderer/src/session-history.tsx) → `querySessionHistory`、`branchSession`、`forkSession` | 工作区内补活动入口、历史分支和删除后的返回。不得绕过当前宿主或跨目录复制授权 |
| DT-09 · FM-038 | [模型](../../apps/desktop/renderer/src/model-manager.tsx) → `listModelCatalog`、`callProvider`、`saveSettings` | 区分模型配置、连接探测和实际执行结果。免登录不删除供应商授权与失效提示 |
| DT-10 · FM-044～047 | [评测](../../apps/desktop/renderer/src/evaluation.tsx) → `previewEvaluation`、`startEvaluation`、`compareEvaluation`、`exportEvaluation` | 补取消、无分数、反馈审批及脱敏导出。示例分数不得写为实测 |
| DT-11 · FM-039 | [业务指令](../../apps/desktop/renderer/src/business-instructions.tsx)、[运行资源](../../apps/desktop/renderer/src/prompt.tsx) → `queryRunResources`、`readRunResourceFile` | 编辑、优化与原运行版本回看分开。新版本不得改变历史输入 |
| DT-12 · FM-040 | [技能](../../apps/desktop/renderer/src/skills.tsx) → `listResources`、`updateResourceSelection` | 区分选择、授权试用和真实调用。按作用域过滤资源 |
| DT-13 · FM-041 | [扩展](../../apps/desktop/renderer/src/extensions.tsx) → `listExtensions`、`updateExtensionSelection`、`disposeSessionExtensions` | 补依赖冲突、仍在使用和实例释放失败。取消不修改启用状态 |
| DT-14 · FM-032、033、061 | [记忆设置](../../apps/desktop/renderer/src/memory.tsx) → `memory.getSettings/search/updatePolicy` | 区分会话偏好、事项记忆和 OpenViking 运维。停用与遗忘分别验收 |

**DT-02 的子流程。** [总方案第 4 节](Flowmate-Master-Plan-v2.2.8.md#L478)列明设备请求、执行、恢复及资源交接。以下为设计目标与现有实现的核对点。

| 源码或契约 | 设计节点与实机验收 |
|---|---|
| [设备请求](../../apps/desktop/renderer/src/personal-desktop-actions.tsx)、[网页读取](../../apps/desktop/renderer/src/personal-browser-actions.tsx) | [原设备授权](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-86) → [允许读取这次内容？](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-88) → [已授权一次](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-90)。查看目标 → 允许一次或拒绝 → 撤销、重绑或核查回执。回原票项，旧许可不得复用 |
| [子助手](../../apps/desktop/renderer/src/subagents.tsx)、[活动](../../apps/desktop/renderer/src/activity.tsx) | [运行与子任务](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-78) → [正在等待停止确认](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-80) → [执行已停止](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-82)。查看父子运行、剩余预算、停止确认与证据。返回原运行，子任务不得取得额外授权 |
| [恢复选择](../../apps/desktop/renderer/src/pa-recovery/recovery-selector.tsx)、[投递回执](../../apps/desktop/renderer/src/pa-delivery/delivery-receipt.tsx) | [执行位置](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-96) → [自托管恢复中心](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-104) → [原投递已查回](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-106)。离线 → 恢复前核验 → 继续或停驻。回执不明先查原投递，禁止重建事项 |
| [资源续传](../../apps/desktop/renderer/src/pa-resource-transfer/resource-transfer.tsx)、[队列](../../apps/desktop/renderer/src/cloud-queue.tsx) | [资源传输已中断](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-98) → [资源版本已变化](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-100)。查已确认偏移、版本不符、撤销及结果补投。回同一工作区和版本。正式挂载位置待验证 |

#### B 端、C 端和移动端

下表无前缀的 HTTP 路径均相对 `/api/v1`。OA 使用 §3.1 的工作区路径。每行同时给出前端组件和服务端依据。菜单挂载结果见各端主表，“占位”表示当前主视图显示“此功能尚未接入”。前端存在同名组件、服务端存在处理器，均不能单独证明正式路由可办理。

| 主画框 · 依据 | 组件与服务入口 | 关键输入、权限和结果 |
|---|---|---|
| B-01、B-03 · FM-018 | [台账](../../apps/web/src/ledger/ledger-summary.tsx) → [GET /ledger](../../apps/web-api/src/ledger/handler.ts#L8) | finance。必传币种，可传工作编号、检索词和游标。总额与列表使用同一范围。首页汇总卡待接 |
| B-02、M-03 · FM-013 | [材料](../../apps/web/src/materials/material-intake.tsx) → [GET / POST /documents](../../apps/web-api/src/materials/handler.ts#L80)，`POST /documents/{id}/versions/{v}/parse` | 区分材料登记与 v2 发票登记。个人端受待办与原件权限限制。已登记不等于解析完成 |
| B-03、C-04、M-07 · FM-014 | [原件](../../apps/web/src/evidence/reader.tsx) → [GET /documents/{id}/pages/{page} 或 /original](../../apps/web-api/src/evidence/handler.ts#L30)，`GET /jobs/{id}/history` | 按原件和页码取证，失权清正文。原件追踪摘要不能代替可下载原件 |
| B-03、C-04、M-06 · FM-015、016、062 | [单票检查](../../apps/web/src/invoice-check/invoice-check.tsx) → [POST /jobs/{job}/checks](../../apps/web-api/src/invoice-check/handler.ts#L56)。[候选差异](../../apps/web/src/candidate-decision/candidate-diff.tsx) → [候选处理](../../apps/web-api/src/candidate-decision/handler.ts#L23) | 非财务的检查仅允许 `goalMode=answer` 且须对象许可。候选路径 `/jobs/{job}/candidates/{id}` 用 GET 读取，POST 子路径 `revisions`、`accept`、`reject` 要求动作许可及版本。正式 OA 票面复核另验 reviewer |
| B-04 · FM-019、020、026 | [建组](../../apps/web/src/works/work-composer.tsx) → [POST /works](../../apps/web-api/src/works/handler.ts#L72)，`GET /works/{id}`、[POST /works/{id}/items/{item}/disposition](../../apps/web-api/src/disposition/handler.ts#L43) | 财务提交 `personalAgentId,expectedAgentRevision,goal,documents`，票据不重复，不能覆盖预算。逐票处置另需 reviewer。批次收口按 `GET /works/{id}/closure` 核对 |
| B-04、C-01/02、M-01/04 · FM-021 | [指派清单](../../apps/web/src/inbox/assigned-works.tsx) → [GET /me/todos、/me/works](../../apps/web-api/src/assignments/handler.ts#L24)，详情追加编号 | 当前事项及待办由服务端按指派范围返回。管理操作 `PUT /works/{id}/access`、`PATCH /works/{id}/items/{item}/todos/{todo}` 需版本及动作许可。撤权后旧链接不可读 |
| C-05、M-06 · FM-022 | [补料](../../apps/web/src/supplement/supplement-form.tsx) → [POST /works/{id}/items/{item}/todos/{todo}/supplements](../../apps/web-api/src/supplement/handler.ts#L35) | 受指派的经办人传 `text,materials`、版本和请求键。财务终端不能代办。超时查原操作，成功刷新原待办。区别于 OA 的 `revise` |
| B-04、B-08 · FM-023、042 | [尝试操作](../../apps/web/src/attempts/attempt-actions.tsx) → [GET /works/{id}/attempts/{attempt}](../../apps/web-api/src/attempts/handler.ts#L27)。[子运行](../../apps/web/src/delegation/child-run-tree.tsx) → [委派](../../apps/web-api/src/delegation/handler.ts) | 财务对原尝试 POST `stop`，对原事项 POST `continue` 或 `cancel`。子运行核对父运行、预算与授权，断线保留待确认 |
| B-05、C-03、M-05 · FM-062～076 | [WebFinance](../../apps/web/src/routes/b/oa/finance.tsx)、[ApplicantClaim](../../apps/web/src/routes/c/oa/claim.tsx)、[MobileClaim](../../apps/web/src/routes/mobile/oa/claim.tsx) → [统一入口](../../apps/web-api/src/entry.ts#L43) | B 走财务台账。C、手机取申请列表后按可用会话打开原申请。新草稿、核验和异常处置见 §3.1～3.4。角色不同，按钮按能力重建 |
| B-06、C-07、M-09 · FM-035～037 | [研究计划](../../apps/web/src/research-plan/plan-editor.tsx) → [POST /research](../../apps/web-api/src/research-plans/handler.ts#L12)，[进度](../../apps/web-api/src/research-progress/handler.ts)，[报告](../../apps/web/src/research-reports/reports.tsx) → [GET /research/{id}/reports](../../apps/web-api/src/research-reports/handler.ts#L39) | researcher 才能改计划及驱动运行。GET 或 PATCH `/research/{id}/plan`，POST 其 `confirm`。按运行编号停止、恢复。阅读报告另验来源，失败保留计划版本 |
| B-07、C-06、M-08 · FM-028、029、034 | [目录](../../apps/web/src/folders/folder-panel.tsx) → [GET / POST /me/folders](../../apps/web-api/src/folders/handler.ts#L9) → [会话](../../apps/web-api/src/folder-sessions/handler.ts#L29) | 本人目录按 id 选取。会话集合 `/me/folders/{folder}/sessions` 支持 GET、POST。按会话编号查看、改名、删除。目录清理和分支操作须补二次确认及冲突画面 |
| B-07、C-06、M-14 · FM-030、031 | [助手](../../apps/web/src/assistant/session-assistant.tsx#L8) → [消息](../../apps/web-api/src/messages/handler.ts#L24)、[历史及来源](../../apps/web-api/src/history/handler.ts) | 在 `/me/folders/{folder}/sessions` 后追加 `/{session}`。POST `messages`，GET `inputs/{key}` 查回，GET `runs/{run}/events?after={序号}` 续读。历史 GET 不重新发送 |
| B-08、C-08、M-10 · FM-043 | [时间线](../../apps/web/src/timeline/run-timeline.tsx) → [GET /activity、/runs/{id}/timeline](../../apps/web-api/src/timeline/handler.ts#L15) | 按角色和可见运行过滤。缺证据时只显示已知进度。个人入口不得展示团队运行明细 |
| C-09、M-11、B-01 导出 · FM-017 | [交付列表](../../apps/web/src/results/delivery-list.tsx) → [GET /me/results、/me/results/{id}/content](../../apps/web-api/src/results/handler.ts#L59) | 财务按已接受候选 POST `/candidates/{id}/exports`。本人仅领取有权结果，按制品编号读取内容时必传 `candidateId`。回执未知查通用操作，不重复导出 |
| B-09 · FM-038 | [模型探测](../../apps/web/src/model-settings/profile-probe.tsx) → [GET /model-profiles](../../apps/web-api/src/model-profiles/handler.ts#L42) | configurator。POST 子路径 `probe`，PUT `chat`、`execution` 或 `scoring`。探测成功和配置生效分别展示 |
| B-10 · FM-044～047 | [评测](../../apps/web/src/evaluation/evaluation-metrics.tsx) → [GET / POST /evaluations](../../apps/web-api/src/evaluations/route.ts#L49)、[导出](../../apps/web-api/src/evaluation-export/route.ts)、[样本审核](../../apps/web-api/src/regression/samples.ts) | evaluator 可发起和取消，导出另需 exporter 及对象许可。缺样本、部分评分、已取消和无导出权限分别展示 |
| B-11 · FM-039 | [版本](../../apps/web/src/prompts/prompt-versions.tsx) → [GET / POST /prompts/{id}/versions](../../apps/web-api/src/prompts/handler.ts#L47)，`POST /prompts/{id}/preview` | configurator。按版本读取和提交意图，预览不发布。冲突保留编辑文本，重查服务器版本 |
| B-12、M-13 · FM-040 | [技能试用](../../apps/web/src/skills/skill-trial.tsx) → [GET /skills](../../apps/web-api/src/skills/handler.ts#L105)，`POST /skills/{id}/trials` | 仅可读资源及许可版本。按试用编号读取结果。合成票据试用不产生生产处置 |
| B-13 · FM-041 | [扩展管理](../../apps/web/src/extensions/extension-manager.tsx) → [GET /extensions、PATCH /extensions/{id}](../../apps/web-api/src/extensions/handler.ts#L21) | configurator。释放实例要对指定实例 POST `/extensions/{id}/instances/{instance}/dispose`。拒绝或失败不显示已释放 |
| B-14、C-10、M-12 · FM-032、033、061 | [记忆绑定](../../apps/web/src/memory-policy/memory-binding.tsx) → [目录策略](../../apps/web-api/src/memory-policy/handler.ts#L13)、[私人偏好](../../apps/web-api/src/folder-preferences/handler.ts#L18)、[事项策略](../../apps/web-api/src/work-memory/handler.ts) | GET 或 PATCH `/me/folders/{id}/memory-policy`。偏好按目录，事项记忆按 `/works/{id}/memories`。暂停、删除、召回按作用域区分，禁止自动吸收审批意见 |
| M-15、B/C 偏好缺口 · FM-006、008 | [Preferences](../../apps/web/src/account/preferences.tsx) → [usePreferences](../../apps/web/src/account/use-preferences.ts) | 主题和精简回答写当前主体的浏览器偏好。存储失败仅本页生效。记忆授权、模型设置和运行控制分别核实，不共用此开关 |

以上编号引用 [DEVELOP 的历史规格](../architecture/DEVELOP.md#L744)，不改变原状态。[FM-072](../issue/FM-072-在桌面与%20B%20端核对审批来源和异常队列.md) 和 [FM-073](../issue/FM-073-让%20C%20端和手机从原待办补件并查看回执.md) 分别约束财务和个人视图。历史任务关闭不代表新画框与这些行为已经逐项一致。

#### 复用组件与子画框验收

复用组件按业务入口归组。下表列出正式实现的验收条件。设计状态在 §5.3 中按主功能和子分区定位，存在组件或画框均不足以证明端到端行为。

| 关联主画框 | 可复用的源码 | 需要单独核验的状态 |
|---|---|---|
| DT-01、DT-08、B-07、C-06、M-14 | 桌面[快捷输入](../../apps/desktop/renderer/src/input-commands.tsx)、[回答呈现](../../apps/desktop/renderer/src/copilot-message.tsx)、[上下文整理](../../apps/desktop/renderer/src/session-compaction.tsx)、[资料详情](../../apps/desktop/renderer/src/session-details.tsx)，Web [历史回答](../../apps/web/src/history/history.tsx) | 快捷输入取消保留草稿。历史按当次资料读取，整理失败不得丢失原记录或重放 |
| DT-08、B-07、C-06、M-08 | [私人目录](../../apps/desktop/renderer/src/folders/private-folders.tsx)、[会话列表](../../apps/web/src/session-directory/folder-sessions.tsx)、[删除确认](../../apps/web/src/folder-removal/removal.tsx)、[清理回执](../../apps/web-api/src/folder-operations/handler.ts#L11) | DELETE `/me/folders/{id}` 后立即失效。GET `/me/cleanup/{id}` 查清理结果。删除前后与同名目录分别验证 |
| DT-02、B-04 | [助手设置](../../apps/desktop/renderer/src/personal-configuration.tsx)、[配置摘要](../../apps/web/src/work-config/work-profile.tsx)、[子助手定义](../../apps/desktop/renderer/src/subagent-definitions.tsx)、[批次控制](../../apps/web/src/batch-controls/batch-controls.tsx) | 核对位置、模型、思考级别、预算、子任务上限和设备。未保存退出、模型失效、停止待确认均缺专门状态 |
| DT-02、B-04、C-02、M-04 | [桌面进度](../../apps/desktop/renderer/src/item-progress/invoice-progress.tsx)、[Web 进度](../../apps/web/src/item-progress/work-item-page.tsx)、[财务处理器](../../apps/personal-agent.ts#L480)、[撤销访问](../../apps/desktop/renderer/src/work-access/revoke-access.tsx) | GET `/works/{id}/items/{item}/progress` 只给有权财务。个人端走受指派的 `/me/works`。一票待补不影响其他票 |
| DT-02、B-04、B-08 | [设备授权状态](../../apps/web/src/approval-status/approval-status.tsx)及[查询](../../apps/web/src/approval-status/server.ts#L15)、[处置面板](../../apps/web/src/disposition/disposition-panel.tsx) | 财务 GET `/works/{id}/approvals` 查询原设备许可。待办、已批一次、已拒、已过期与 OA 审批分开。原设备许可不构成执行回执 |
| DT-04～06、B-01～03、C-04、M-07 | [汇总](../../apps/desktop/renderer/src/invoice-ledger/ledger-totals.tsx)、[候选反馈](../../apps/desktop/renderer/src/personal-candidate-feedback.tsx)、[原件列表](../../apps/web/src/evidence/evidence-list.tsx)、[远端票据复核](../../apps/desktop/renderer/src/cloud-invoice-review.tsx)、[结果送达](../../apps/desktop/renderer/src/cloud-delivery.tsx) | 汇总切换到同一批次。拒绝候选不等于 OA 驳回。旧远端路径与本机 Docker 的等价性待验证，不能沿用云端产品假设 |
| DT-09～11、B-09～11 | [模型用时](../../apps/desktop/renderer/src/model-timing.tsx)、[评测模型](../../apps/desktop/renderer/src/evaluation-models.tsx)、[分项指标](../../apps/desktop/renderer/src/evaluation-metrics.tsx)、[评测维护](../../apps/desktop/renderer/src/evaluation-loop.tsx)、[提示词优化](../../apps/desktop/renderer/src/prompt-optimizer.tsx)、[回放审核](../../apps/web/src/regression/replay-approval.tsx)、[导出回执](../../apps/web/src/evaluation-export/export-receipt.tsx) | 区分评测执行、评分、审核、回放、发布和导出。POST `/evaluations/{id}/exports` 后只按操作号 GET 原回执。无数据不造分数 |
| DT-14、B-14、C-10、M-12、M-15 | [运维输入](../../apps/desktop/renderer/src/openviking-operation-form.tsx)、[运维结果](../../apps/desktop/renderer/src/openviking-workbench-results.tsx)、[桌面事项授权](../../apps/desktop/renderer/src/work-memory/consent.tsx)、[Web 事项授权](../../apps/web/src/work-memory/work-memory.tsx)、[目录偏好](../../apps/web/src/preferences/preferences.tsx) | 运维、记忆授权和浏览器个人偏好属于三种操作。单独验证授权前、暂停后、遗忘和检索不可用 |
| 四端公共入口 | [桌面布局](../../apps/desktop/renderer/src/panel-layout.tsx)、[设置分类](../../apps/desktop/renderer/src/settings-workbench.tsx)、[Web 导航图标](../../apps/web/src/navigation/entry-icon.tsx)、[可见字段](../../apps/web-api/src/access/visible.ts#L12) | 桌面可调整栏宽。窄屏收起后的返回、快捷键、键盘焦点和无权限入口逐端验收。过滤后再搜索，不能泄露隐藏字段 |

### 4.11 演示专用功能及排除理由

| 画框或操作 | 正式端如何处理 | 依据 |
|---|---|---|
| 审批通过、驳回原因、平台回放、模拟断线及故障注入 | 保留演示说明。产品移除代批和制造结果的控件。生产页面只读获准的实例结论 | [总方案 §1.4](Flowmate-Master-Plan-v2.2.8.md#L380)和 §3.3。四份 OA 主画框都包含模拟决定文案 |
| 顶部切端、重置、手动切换示例身份、手机视口 | 只供讲解与预览。保留业务内的主题、快捷入口和正确的返回路径 | 切换布局不会改变访问主体。演示重置不映射为删除业务数据 |
| 功能架构五个标签、明细和下载 | 留在参考与设计说明。正式业务内不自动增加架构查看器 | [总方案的演示说明](Flowmate-Master-Plan-v2.2.8.md#L690)。第 1 章为本专项技术视图 |
| 示例问题、预置分数、固定数量、浏览器中的审批回放和模拟队列 | 保留排版、空态及错误演练。正式值由授权查询返回。外部设备许可、首次送审与投递须有独立回执 | [页面边界](Flowmate-Master-Plan-v2.2.8.md#L478)和[模拟存储](Flowmate-Master-Plan-v2.2.8.md#L687)。刷新只查真实状态 |

<a id="checked-routes"></a>

### 4.12 已核对的证据和待验证路径

| 检查 | 本轮结果 | 证据边界 |
|---|---|---|
| 线上静态站 | Chrome 分别点击桌面 14、B 14、C 10、移动 15 个主菜单。对能直接对应本目录的响应逐字节比较，分别有 39、41、36、37 次相同，未见差异 | 仅同源 GET。按响应次数统计，含跨端重复资源。未逐个验证所有子菜单及下载 |
| 正式 Web 菜单 | Vite 在内存构建。Chrome 使用隔离身份和空列表，按 [menus](../../apps/web/src/navigation/entries.ts#L13) 直接访问全部 42 条路径。B 用财务角色，C、手机用申请人。检查主标题与 `.work-content .unavailable`，16 条挂载视图，26 条占位 | 宽屏 1440 × 930，手机视口 390 × 844。传入合成工作区和 CSRF 响应头。该检查不证明后端部署或双角色隔离 |
| 桌面导航、Web 与 OA | [桌面导航](../../tests/desktop/desktop-navigation.integration.test.ts)、[Web 导航](../../tests/web/web-navigation.integration.test.ts)、[申请人](../../tests/oa/applicant-view.integration.test.ts)、[财务台账](../../tests/oa/finance-view.integration.test.ts)共 8 项通过，93 次断言 | 使用隔离浏览器或组件。覆盖断连、主体变化、补件、丢回执查回、财务核验。现有 Web 测试仍断言 401 出现“请先登录”，免登录目标待实现 |
| 边界输入 | 直接调用草稿及修订契约。两个字段的长度 0、1001 被拒，200、201、1000 通过 | 只验证字段契约。未向平台提交 |
| 静态回放与发布覆盖 | 以 §6.2 命令运行，12 项通过。包含历史样例、跨页面选择保持及无效证据反例 | 这 12 项与上文的 8 项分开统计。历史覆盖不作为 G17 的自动放行结果 |
| Figma 结构 | 官方插件回读 4 份文件。保留参考画框 244 个，新增业务画框 950 个。共 22 个起点、9,996 个动作、1,620 个业务组件实例 | 逐文件检查节点归属、可达性、字体载入、文字边界和目标。未发现孤立业务画框、断链、越界文本或从普通业务入口进入管理员流程的路径。跨端授权须独立实测 |
| Figma 网页播放 | 已登录会话分别打开桌面、B、C 和移动原型，核对[四条路径](#walkthrough)。修订回执关闭后，手机列表为 FM-240 v2、FM-231 v1 | 其余连线采用插件结构检查，未逐条点验。审批、文件选择、设备授权和网络反馈为合成情景，未向企业写入 |

**既有验收证据。** [FM-072 财务台账](../verification/issue-FM-072/oa/windows-20261227/results.md)及 [FM-073 申请人](../verification/issue-FM-073/oa/windows-20261227/results.md)用于复核原组件。[双平台本人自审](../verification/issue-FM-075/oa/windows-20261227/results.md#L5)仅覆盖飞书 ¥0.01、钉钉 ¥0.02 各一笔，授权已使用，未付款、未入账。不能用自审替代生产前的独立财务签认。[W9 外环](../verification/issue-FM-049/outer-loop/results.md)保留 Windows 专机和实体手机补测范围。

**产品侧待验。** 设计确认不改变以下项目的实测状态。

1. 桌面从快捷指令进入财务台账，检查主机切换和回执失效。分别走查设置、活动、设备许可、恢复及原生文件窗口。记录真实 Electron 与 Windows 验收结果。
2. B 端从批次追踪原票和申请。单独核验重入、异常处置、连接停写、权限撤销和双角色访问。状态与节点见 §3.4。
3. C 和移动从原待办选材料，核对普通补料和 OA 修订各自的版本。手机返回、输入法、安全区、弱网和实体机验收单列。不得使用一个端的回放替代另一端的实测。
4. 同一页面的每个浮层核对打开、替换、取消、确认、遮罩、Esc、返回父层和输入保留。对原型不能模拟的行为，记录目标端、触发条件、实际结果和限制。生产审批与独立财务签认不在本次验收范围内。

## 五、目录规划

### 5.1 四端工程与共享模块

从仓库根目录 `D:\code\Flowmate` 查找正式产品入口。桌面端使用独立的 Electron 渲染进程。B 端、C 端和移动端共用 `apps/web`，各端路由分别挂载业务页面。下列目录树只列本专项相关路径。标注“规划”的路径尚未创建。

```text
Flowmate/
├── apps/
│   ├── desktop/                         # Electron 桌面端
│   │   ├── main/                        # 窗口、原生资源和受控调用
│   │   ├── preload/                     # 暴露给渲染进程的受限接口
│   │   └── renderer/src/
│   │       ├── main.tsx                 # 渲染入口
│   │       ├── app.tsx                  # 工作台与页面装配
│   │       ├── desktop-navigation/       # 位置选择和审批入口
│   │       ├── invoice-ledger/           # 发票台账
│   │       ├── oa/                       # 桌面审批
│   │       ├── personal-agent.tsx        # 持续事项
│   │       └── research.tsx              # 深度研究
│   ├── host/                            # 本机命令与业务分派
│   ├── web/                             # 三端共用的 Web 工程
│   │   ├── vite.config.ts
│   │   └── src/
│   │       ├── main.tsx                 # 启动与访问上下文
│   │       ├── layout/                  # 工作台、事项交接与审批装配
│   │       ├── navigation/              # 入口、菜单和页面访问规则
│   │       ├── transport/               # 请求与操作回执
│   │       ├── routes/
│   │       │   ├── b/oa/finance.tsx     # B 端团队审批
│   │       │   ├── c/oa/claim.tsx       # C 端本人申请
│   │       │   └── mobile/oa/claim.tsx  # 移动端申请
│   │       ├── components/              # 规划，按需容纳端专属组件
│   │       │   ├── b/                   # 规划，企业工作台
│   │       │   └── c/                   # 规划，个人与移动端共用
│   │       ├── assistant/               # 会话助手
│   │       ├── ledger/                  # 票据列表
│   │       ├── works/                   # 事项
│   │       └── supplement/              # 补充材料
│   ├── web-api/src/
│   │   ├── entry.ts                     # 同源请求入口
│   │   ├── identity/                    # 访问主体与权限上下文
│   │   └── oa/                          # 草稿、确认、查回与对账
│   └── oa-connector/                    # 飞书和钉钉适配
└── packages/
    ├── ui/src/
    │   ├── theme/                       # 颜色、字体与主题
    │   ├── primitives/                  # 基础控件
    │   ├── layout/                      # 共享布局
    │   ├── assistant/                   # 助手界面
    │   ├── evidence/                    # 证据展示
    │   ├── oa-finance/                  # 财务审批组件
    │   └── oa-applicant/                # 申请人组件
    ├── contracts/src/                   # DTO、事件与错误契约
    ├── core/src/                        # 业务规则与状态归属
    ├── data/src/                        # 持久化与迁移
    ├── runtime-pi/src/                  # AgentSession
    └── runtime-durable/src/             # Pi Durable
```

### 5.2 静态参考、研发文档与测试

从 [静态参考包](./) 查页面样式，从 [研发总控](../architecture/DEVELOP.md) 查任务归属。`docs/tests/` 存放拟新增的测试计划，仓库根目录的 `tests/` 存放可执行测试。下图中的 `XXX` 和“名称”表示任务占位符。

```text
Flowmate/
├── docs/
│   ├── Flowmate-Cloudflare-Pages-v2.2.8/
│   │   ├── Flowmate-Four-Surface-Design-v2.2.8.md  # 本方案
│   │   ├── Flowmate-Master-Plan-v2.2.8.md
│   │   ├── Flowmate-OA-Feishu-DingTalk-v2.2.8.md
│   │   ├── Flowmate-Personal-Agent-v2.1.0.md
│   │   ├── Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md
│   │   ├── index.html                            # 桌面参考
│   │   ├── b/index.html                          # B 端参考
│   │   ├── c/index.html                          # C 端参考
│   │   ├── mobile/index.html                     # 移动端参考
│   │   ├── _headers                              # 静态站访问策略
│   │   └── assets/
│   │       ├── main.js                           # 演示入口
│   │       ├── site.css                          # 布局、主题和断点
│   │       ├── invoice/                          # 发票演示
│   │       └── oa/                               # 审批样式、回放与矢量图
│   ├── architecture/
│   │   ├── ARCHITECTURE_AND_PLAN.md
│   │   ├── DEVELOP.md
│   │   ├── GOAL_PROMPTS.md
│   │   └── issue-dag.html
│   ├── issue/FM-XXX-名称.md                       # 每项任务一份规格
│   ├── plans/v2.2/FM-XXX-PLAN.md                  # 实施计划平铺
│   ├── tests/v2.2/FM-XXX-TEST.md                  # 规划，测试计划平铺
│   └── verification/issue-FM-XXX/                 # 分任务保存实测证据
├── scripts/verification/doctor.ts               # 环境检查
├── tests/
│   ├── desktop/                                 # 桌面测试与静态基准
│   ├── web/                                     # Web 三端测试
│   ├── contracts/                               # 接口契约
│   ├── oa/                                      # 审批集成
│   ├── support/                                 # 隔离服务和合成数据
│   ├── verification/                            # 验证环境自检
│   ├── journeys/release-coverage.e2e.test.ts      # 四端入口和样例回归
│   └── visual/                                  # 规划，正式产品视觉回归
└── .agents/skills/verify-flowmate/
    ├── SKILL.md                                 # 项目验证入口
    └── features/showcase.md                      # 四端参考站回放步骤
```

### 5.3 Figma 四端文件与图层目录

<a id="frame-catalogue"></a>

**业务节点目录。** 四份网页设计稿保存在 Drafts。按主功能展开下表，首行是对应场景的主画框，随后列出子分区与状态。每个分区还标明代码入口、需求出处和接入进度。两列分别直达浅色与深色节点。475 对业务画框共 950 个，包含新建、异常、修订后列表和只读历史。

<details>
<summary>01 桌面端 · 14 个主功能 · 141 对业务画框</summary>

| 主功能或子分区 | 画框 | 浅色节点 | 深色节点 |
|---|---|---|---|
| **DT-01 新建对话** | 新建对话 · 桌面端 | [31:45](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) | [31:46](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-46) |
| 业务流程 · 新建对话 | 个人偏好 | [31:47](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-47) | [31:48](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-48) |
| 业务流程 · 新建对话 | 已开启精简回答 | [31:49](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-49) | [31:50](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-50) |
| 业务流程 · 新建对话 | 仅本次有效 | [31:51](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-51) | [31:52](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-52) |
| 业务流程 · 新建对话 | 工作区访问权限 | [31:53](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-53) | [31:54](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-54) |
| 业务流程 · 新建对话 | 正在检查访问范围 | [31:55](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-55) | [31:56](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-56) |
| 业务流程 · 新建对话 | 设备尚未获授权 | [31:57](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-57) | [31:58](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-58) |
| 业务流程 · 新建对话 | 当前访问权限已失效 | [31:59](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-59) | [31:60](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-60) |
| 业务流程 · 新建对话 | 无法连接工作区 | [31:61](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-61) | [31:62](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-62) |
| 业务流程 · 新建对话 | 工作台设置 | [31:63](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-63) | [31:64](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-64) |
| 业务流程 · 新建对话 | 运行与后台 | [31:65](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-65) | [31:66](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-66) |
| 工作区访问与恢复 | 受限工作区 | [34:515](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-515) | [34:516](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-516) |
| **DT-02 Personal Agent** | Personal Agent · 桌面端 | [31:68](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-68) | [31:69](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-69) |
| 业务流程 · Personal Agent | 新建票据事项 | [31:70](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-70) | [31:71](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-71) |
| 业务流程 · Personal Agent | 事项已创建 | [31:72](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-72) | [31:73](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-73) |
| 业务流程 · Personal Agent | 事项指派 | [31:74](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-74) | [31:75](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-75) |
| 业务流程 · Personal Agent | 确认撤销访问？ | [31:76](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-76) | [31:77](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-77) |
| 业务流程 · Personal Agent | 运行与子任务 | [31:78](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-78) | [31:79](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-79) |
| 业务流程 · Personal Agent | 正在等待停止确认 | [31:80](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-80) | [31:81](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-81) |
| 业务流程 · Personal Agent | 执行已停止 | [31:82](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-82) | [31:83](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-83) |
| 业务流程 · Personal Agent | 已从原位置继续 | [31:84](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-84) | [31:85](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-85) |
| 业务流程 · Personal Agent | 原设备授权 | [31:86](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-86) | [31:87](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-87) |
| 业务流程 · Personal Agent | 允许读取这次内容？ | [31:88](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-88) | [31:89](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-89) |
| 业务流程 · Personal Agent | 已授权一次 | [31:90](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-90) | [31:91](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-91) |
| 业务流程 · Personal Agent | 许可已关闭 | [31:92](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-92) | [31:93](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-93) |
| 业务流程 · Personal Agent | 重新绑定目标 | [31:94](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-94) | [31:95](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-95) |
| 业务流程 · Personal Agent | 执行位置 | [31:96](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-96) | [31:97](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-97) |
| 业务流程 · Personal Agent | 资源传输已中断 | [31:98](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-98) | [31:99](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-99) |
| 业务流程 · Personal Agent | 资源版本已变化 | [31:100](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-100) | [31:101](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-101) |
| 业务流程 · Personal Agent | 资源传输完成 | [31:102](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-102) | [31:103](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-103) |
| 业务流程 · Personal Agent | 自托管恢复中心 | [31:104](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-104) | [31:105](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-105) |
| 业务流程 · Personal Agent | 原投递已查回 | [31:106](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-106) | [31:107](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-107) |
| **DT-03 OA 审批** | OA 审批 · 桌面端 | [31:109](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) | [31:110](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-110) |
| 业务流程 · OA 审批 | 杭州客户拜访 | [31:111](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-111) | [31:112](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-112) |
| 业务流程 · OA 审批 | 会话 S98 | [31:113](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-113) | [31:114](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-114) |
| 业务流程 · OA 审批 | 票据与处置凭证 | [31:115](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-115) | [31:116](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-116) |
| 业务流程 · OA 审批 | 送审结果待查 | [31:117](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-117) | [31:118](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-118) |
| 业务流程 · OA 审批 | 原单已找到 | [31:119](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-119) | [31:120](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-120) |
| 业务流程 · OA 审批 | 南京项目住宿报销 | [31:121](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-121) | [31:122](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-122) |
| 业务流程 · OA 审批 | 审批意见受限 | [31:123](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-123) | [31:124](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-124) |
| 业务流程 · OA 审批 | 核验原单 | [31:125](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-125) | [31:126](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-126) |
| 业务流程 · OA 审批 | 原单核验已受理 | [31:127](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-127) | [31:128](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-128) |
| 业务流程 · OA 审批 | 原单信息待核验 | [31:129](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-129) | [31:130](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-130) |
| 业务流程 · OA 审批 | 证据版本已变化 | [31:131](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-131) | [31:132](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-132) |
| 业务流程 · OA 审批 | 复核原单匹配 | [31:133](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-133) | [31:134](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-134) |
| 业务流程 · OA 审批 | 等待另一名财务复核 | [31:135](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-135) | [31:136](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-136) |
| 业务流程 · OA 审批 | 两人核验一致 | [31:137](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-137) | [31:138](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-138) |
| 业务流程 · OA 审批 | 连接管理权限 | [31:139](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-139) | [31:140](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-140) |
| 业务流程 · OA 审批 | 飞书审批连接 | [31:141](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-141) | [31:142](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-142) |
| 业务流程 · OA 审批 | 模板不可用 | [31:143](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-143) | [31:144](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-144) |
| 业务流程 · OA 审批 | 停止新发送？ | [31:145](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-145) | [31:146](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-146) |
| 业务流程 · OA 审批 | 新发送已停止 | [31:147](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-147) | [31:148](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-148) |
| 业务流程 · OA 审批 | 办公文具报销已通过 | [31:149](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-149) | [31:150](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-150) |
| 业务流程 · OA 审批 | 原生状态发生变化 | [31:151](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-151) | [31:152](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-152) |
| 业务流程 · OA 审批 | 筛选申请 | [31:153](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-153) | [31:154](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-154) |
| 业务流程 · OA 审批 | 历史与在途申请 | [31:155](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-155) | [31:156](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-156) |
| 业务流程 · OA 审批 | 采购组样品快递费 | [31:157](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-157) | [31:158](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-158) |
| 业务流程 · OA 审批 | 办公文具报销 | [31:159](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-159) | [31:160](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-160) |
| 业务流程 · OA 审批 | 向飞书发送中 | [31:161](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-161) | [31:162](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-162) |
| 连接管理 · 独立管理员情景 | 审批连接管理 | [34:572](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-572) | [34:573](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-573) |
| **DT-04 发票** | 发票 · 桌面端 | [31:164](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-164) | [31:165](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-165) |
| 业务流程 · 发票 | 选择原始票据 | [31:166](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-166) | [31:167](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-167) |
| 业务流程 · 发票 | 原件已登记 | [31:168](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-168) | [31:169](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-169) |
| 业务流程 · 发票 | 无法读取文件 | [31:170](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-170) | [31:171](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-171) |
| 业务流程 · 发票 | 办公文具 · A-001 | [31:172](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-172) | [31:173](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-173) |
| 业务流程 · 发票 | 票面金额一致 | [31:174](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-174) | [31:175](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-175) |
| 业务流程 · 发票 | 价税合计不一致 | [31:176](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-176) | [31:177](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-177) |
| 业务流程 · 发票 | 当前仅可核对票面 | [31:178](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-178) | [31:179](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-179) |
| 业务流程 · 发票 | 候选版本 v2 | [31:180](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-180) | [31:181](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-181) |
| 业务流程 · 发票 | 没有匹配的票据 | [31:182](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-182) | [31:183](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-183) |
| 业务流程 · 发票 | 复核报告 · 第 2 版 | [31:184](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-184) | [31:185](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-185) |
| 业务流程 · 发票 | 当前对象已不可访问 | [31:186](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-186) | [31:187](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-187) |
| 业务流程 · 发票 | 复核决定 | [31:188](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-188) | [31:189](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-189) |
| 业务流程 · 发票 | 已接受候选 v2 | [31:190](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-190) | [31:191](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-191) |
| 业务流程 · 发票 | 退回票据补件 | [31:192](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-192) | [31:193](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-193) |
| 业务流程 · 发票 | 已发出补件待办 | [31:194](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-194) | [31:195](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-195) |
| 业务流程 · 发票 | 生成复核报告 | [31:196](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-196) | [31:197](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-197) |
| **DT-05 原件工作台** | 原件工作台 · 桌面端 | [31:199](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-199) | [31:200](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-200) |
| **DT-06 处理历史** | 处理历史 · 桌面端 | [31:202](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-202) | [31:203](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-203) |
| **DT-07 深度研究** | 深度研究 · 桌面端 | [31:205](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-205) | [31:206](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-206) |
| 业务流程 · 深度研究 | 确认研究计划 | [31:207](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-207) | [31:208](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-208) |
| 业务流程 · 深度研究 | 计划已有新版本 | [31:209](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-209) | [31:210](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-210) |
| 业务流程 · 深度研究 | 正在核对来源 | [31:211](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-211) | [31:212](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-212) |
| 业务流程 · 深度研究 | 采集已停止 | [31:213](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-213) | [31:214](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-214) |
| 业务流程 · 深度研究 | 研究报告 · 第 1 版 | [31:215](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-215) | [31:216](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-216) |
| **DT-08 工作区** | 工作区 · 桌面端 | [31:218](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218) | [31:219](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-219) |
| 业务流程 · 工作区 | 管理私人目录 | [31:220](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-220) | [31:221](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-221) |
| 业务流程 · 工作区 | 重命名目录 | [31:222](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-222) | [31:223](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-223) |
| 业务流程 · 工作区 | 名称已更新 | [31:224](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-224) | [31:225](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-225) |
| 业务流程 · 工作区 | 删除此目录？ | [31:226](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-226) | [31:227](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-227) |
| 业务流程 · 工作区 | 目录已失效 | [31:228](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-228) | [31:229](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-229) |
| 业务流程 · 工作区 | 目录清理已完成 | [31:230](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-230) | [31:231](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-231) |
| 业务流程 · 工作区 | 新建对话 | [31:232](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-232) | [31:233](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-233) |
| 业务流程 · 工作区 | 采购发票复核 | [31:234](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-234) | [31:235](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-235) |
| 业务流程 · 工作区 | 原始回答与来源 | [31:236](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-236) | [31:237](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-237) |
| 业务流程 · 工作区 | 从这条消息创建分支？ | [31:238](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-238) | [31:239](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-239) |
| 业务流程 · 工作区 | 已创建会话分支 | [31:240](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-240) | [31:241](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-241) |
| 业务流程 · 工作区 | 来源已不可用 | [31:242](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-242) | [31:243](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-243) |
| 业务流程 · 工作区 | 上下文整理未完成 | [31:244](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-244) | [31:245](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-245) |
| 业务流程 · 工作区 | 核对本次差旅金额 | [31:246](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-246) | [31:247](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-247) |
| 业务流程 · 工作区 | 继续接收回答 | [31:248](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-248) | [31:249](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-249) |
| 业务流程 · 工作区 | 活动记录 | [31:250](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-250) | [31:251](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-251) |
| 业务流程 · 工作区 | 整理对话上下文 | [31:252](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-252) | [31:253](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-253) |
| **DT-09 模型** | 模型 · 桌面端 | [31:255](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255) | [31:256](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-256) |
| 业务流程 · 模型 | 连接测试通过 | [31:257](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-257) | [31:258](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-258) |
| 业务流程 · 模型 | 连接超时 | [31:259](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-259) | [31:260](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-260) |
| 业务流程 · 模型 | 配置已保存 | [31:261](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-261) | [31:262](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-262) |
| 业务流程 · 模型 | 本次运行用量 | [31:263](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-263) | [31:264](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-264) |
| **DT-10 评测** | 评测 · 桌面端 | [31:266](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-266) | [31:267](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-267) |
| 业务流程 · 评测 | 评测运行中 | [31:268](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-268) | [31:269](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-269) |
| 业务流程 · 评测 | 试验已取消 | [31:270](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-270) | [31:271](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-271) |
| 业务流程 · 评测 | 暂无可评样本 | [31:272](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-272) | [31:273](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-273) |
| 业务流程 · 评测 | 样本审核 | [31:274](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-274) | [31:275](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-275) |
| 业务流程 · 评测 | 回放核对完成 | [31:276](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-276) | [31:277](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-277) |
| 业务流程 · 评测 | 导出脱敏证据 | [31:278](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-278) | [31:279](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-279) |
| 业务流程 · 评测 | 导出回执已查回 | [31:280](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-280) | [31:281](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-281) |
| **DT-11 提示词** | 提示词 · 桌面端 | [31:283](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-283) | [31:284](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-284) |
| 业务流程 · 提示词 | 发票复核指令 | [31:285](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-285) | [31:286](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-286) |
| 业务流程 · 提示词 | 预览草稿 | [31:287](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-287) | [31:288](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-288) |
| 业务流程 · 提示词 | 新版本已保存 | [31:289](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-289) | [31:290](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-290) |
| 业务流程 · 提示词 | 版本冲突 | [31:291](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-291) | [31:292](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-292) |
| **DT-12 技能** | 技能 · 桌面端 | [31:294](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-294) | [31:295](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-295) |
| 业务流程 · 技能 | 试用发票金额核对 | [31:296](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-296) | [31:297](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-297) |
| 业务流程 · 技能 | 金额核对通过 | [31:298](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-298) | [31:299](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-299) |
| 业务流程 · 技能 | 技能访问范围 | [31:300](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-300) | [31:301](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-301) |
| **DT-13 扩展** | 扩展 · 桌面端 | [31:303](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-303) | [31:304](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-304) |
| 业务流程 · 扩展 | 停用原件预览？ | [31:305](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-305) | [31:306](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-306) |
| 业务流程 · 扩展 | 已停止新调用 | [31:307](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-307) | [31:308](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-308) |
| 业务流程 · 扩展 | 暂时无法启用 | [31:309](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-309) | [31:310](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-310) |
| 业务流程 · 扩展 | 释放此会话实例？ | [31:311](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-311) | [31:312](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-312) |
| 业务流程 · 扩展 | 实例正在使用 | [31:313](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-313) | [31:314](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-314) |
| 业务流程 · 扩展 | 实例已释放 | [31:315](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-315) | [31:316](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-316) |
| **DT-14 长期记忆** | 长期记忆 · 桌面端 | [31:318](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-318) | [31:319](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-319) |
| 业务流程 · 长期记忆 | 已授权的偏好 | [31:320](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-320) | [31:321](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-321) |
| 业务流程 · 长期记忆 | 召回已暂停 | [31:322](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-322) | [31:323](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-323) |
| 业务流程 · 长期记忆 | 保存事项偏好？ | [31:324](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-324) | [31:325](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-325) |
| 业务流程 · 长期记忆 | 事项偏好已保存 | [31:326](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-326) | [31:327](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-327) |
| 业务流程 · 长期记忆 | 遗忘这项偏好？ | [31:328](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-328) | [31:329](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-329) |
| 业务流程 · 长期记忆 | 已移除偏好 | [31:330](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-330) | [31:331](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-331) |
| 业务流程 · 长期记忆 | OpenViking 连接 | [31:332](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-332) | [31:333](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-333) |
| 业务流程 · 长期记忆 | 检索实例已连接 | [31:334](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-334) | [31:335](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-335) |

</details>

<details>
<summary>02 B 端 · 14 个主功能 · 127 对业务画框</summary>

| 主功能或子分区 | 画框 | 浅色节点 | 深色节点 |
|---|---|---|---|
| **B-01 工作台** | 工作台 · 企业工作台 | [24:45](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45) | [24:46](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-46) |
| 业务流程 · 工作台 | 个人偏好 | [24:47](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-47) | [24:48](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-48) |
| 业务流程 · 工作台 | 已开启精简回答 | [24:49](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-49) | [24:50](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-50) |
| 业务流程 · 工作台 | 仅本次有效 | [24:51](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-51) | [24:52](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-52) |
| 业务流程 · 工作台 | 工作区访问权限 | [24:53](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-53) | [24:54](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-54) |
| 业务流程 · 工作台 | 正在检查访问范围 | [24:55](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-55) | [24:56](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-56) |
| 业务流程 · 工作台 | 设备尚未获授权 | [24:57](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-57) | [24:58](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-58) |
| 业务流程 · 工作台 | 当前访问权限已失效 | [24:59](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-59) | [24:60](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-60) |
| 业务流程 · 工作台 | 无法连接工作区 | [24:61](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-61) | [24:62](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-62) |
| 工作区访问与恢复 | 受限工作区 | [27:459](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-459) | [27:460](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-460) |
| **B-02 资料库** | 资料库 · 企业工作台 | [24:64](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-64) | [24:65](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-65) |
| 业务流程 · 资料库 | 住宿清单.pdf | [24:66](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-66) | [24:67](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-67) |
| **B-03 发票台账** | 发票台账 · 企业工作台 | [24:69](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-69) | [24:70](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-70) |
| 业务流程 · 发票台账 | 选择原始票据 | [24:71](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-71) | [24:72](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-72) |
| 业务流程 · 发票台账 | 原件已登记 | [24:73](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-73) | [24:74](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-74) |
| 业务流程 · 发票台账 | 无法读取文件 | [24:75](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-75) | [24:76](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-76) |
| 业务流程 · 发票台账 | 办公文具 · A-001 | [24:77](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-77) | [24:78](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-78) |
| 业务流程 · 发票台账 | 票面金额一致 | [24:79](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-79) | [24:80](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-80) |
| 业务流程 · 发票台账 | 价税合计不一致 | [24:81](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-81) | [24:82](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-82) |
| 业务流程 · 发票台账 | 当前仅可核对票面 | [24:83](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-83) | [24:84](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-84) |
| 业务流程 · 发票台账 | 候选版本 v2 | [24:85](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-85) | [24:86](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-86) |
| 业务流程 · 发票台账 | 没有匹配的票据 | [24:87](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-87) | [24:88](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-88) |
| 业务流程 · 发票台账 | 复核报告 · 第 2 版 | [24:89](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-89) | [24:90](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-90) |
| 业务流程 · 发票台账 | 当前对象已不可访问 | [24:91](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-91) | [24:92](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-92) |
| **B-04 批量事项** | 批量事项 · 企业工作台 | [24:94](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94) | [24:95](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-95) |
| 业务流程 · 批量事项 | 复核决定 | [24:96](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-96) | [24:97](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-97) |
| 业务流程 · 批量事项 | 已接受候选 v2 | [24:98](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-98) | [24:99](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-99) |
| 业务流程 · 批量事项 | 退回票据补件 | [24:100](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-100) | [24:101](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-101) |
| 业务流程 · 批量事项 | 已发出补件待办 | [24:102](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-102) | [24:103](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-103) |
| 业务流程 · 批量事项 | 生成复核报告 | [24:104](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-104) | [24:105](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-105) |
| 业务流程 · 批量事项 | 新建票据事项 | [24:106](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-106) | [24:107](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-107) |
| 业务流程 · 批量事项 | 事项已创建 | [24:108](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-108) | [24:109](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-109) |
| 业务流程 · 批量事项 | 事项指派 | [24:110](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110) | [24:111](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-111) |
| 业务流程 · 批量事项 | 确认撤销访问？ | [24:112](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-112) | [24:113](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-113) |
| 业务流程 · 批量事项 | 运行与子任务 | [24:114](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-114) | [24:115](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-115) |
| 业务流程 · 批量事项 | 正在等待停止确认 | [24:116](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-116) | [24:117](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-117) |
| 业务流程 · 批量事项 | 执行已停止 | [24:118](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-118) | [24:119](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-119) |
| 业务流程 · 批量事项 | 已从原位置继续 | [24:120](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-120) | [24:121](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-121) |
| 业务流程 · 批量事项 | 原设备授权 | [24:122](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-122) | [24:123](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-123) |
| 业务流程 · 批量事项 | 原设备许可已到期 | [24:124](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-124) | [24:125](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-125) |
| **B-05 OA 审批** | OA 审批 · 企业工作台 | [24:127](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127) | [24:128](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-128) |
| 业务流程 · OA 审批 | 杭州客户拜访 | [24:129](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-129) | [24:130](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-130) |
| 业务流程 · OA 审批 | 会话 S98 | [24:131](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-131) | [24:132](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-132) |
| 业务流程 · OA 审批 | 票据与处置凭证 | [24:133](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-133) | [24:134](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-134) |
| 业务流程 · OA 审批 | 送审结果待查 | [24:135](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-135) | [24:136](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-136) |
| 业务流程 · OA 审批 | 原单已找到 | [24:137](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-137) | [24:138](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-138) |
| 业务流程 · OA 审批 | 南京项目住宿报销 | [24:139](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-139) | [24:140](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-140) |
| 业务流程 · OA 审批 | 审批意见受限 | [24:141](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-141) | [24:142](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-142) |
| 业务流程 · OA 审批 | 核验原单 | [24:143](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-143) | [24:144](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-144) |
| 业务流程 · OA 审批 | 原单核验已受理 | [24:145](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-145) | [24:146](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-146) |
| 业务流程 · OA 审批 | 原单信息待核验 | [24:147](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-147) | [24:148](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-148) |
| 业务流程 · OA 审批 | 证据版本已变化 | [24:149](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-149) | [24:150](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-150) |
| 业务流程 · OA 审批 | 复核原单匹配 | [24:151](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-151) | [24:152](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-152) |
| 业务流程 · OA 审批 | 等待另一名财务复核 | [24:153](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-153) | [24:154](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-154) |
| 业务流程 · OA 审批 | 两人核验一致 | [24:155](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-155) | [24:156](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-156) |
| 业务流程 · OA 审批 | 连接管理权限 | [24:157](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-157) | [24:158](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-158) |
| 业务流程 · OA 审批 | 飞书审批连接 | [24:159](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-159) | [24:160](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-160) |
| 业务流程 · OA 审批 | 模板不可用 | [24:161](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-161) | [24:162](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-162) |
| 业务流程 · OA 审批 | 停止新发送？ | [24:163](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-163) | [24:164](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-164) |
| 业务流程 · OA 审批 | 新发送已停止 | [24:165](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-165) | [24:166](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-166) |
| 业务流程 · OA 审批 | 办公文具报销已通过 | [24:167](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-167) | [24:168](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-168) |
| 业务流程 · OA 审批 | 原生状态发生变化 | [24:169](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-169) | [24:170](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-170) |
| 业务流程 · OA 审批 | 筛选申请 | [24:171](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-171) | [24:172](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-172) |
| 业务流程 · OA 审批 | 历史与在途申请 | [24:173](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-173) | [24:174](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-174) |
| 业务流程 · OA 审批 | 采购组样品快递费 | [24:175](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-175) | [24:176](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-176) |
| 业务流程 · OA 审批 | 办公文具报销 | [24:177](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-177) | [24:178](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-178) |
| 业务流程 · OA 审批 | 向飞书发送中 | [24:179](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-179) | [24:180](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-180) |
| 连接管理 · 独立管理员情景 | 审批连接管理 | [27:516](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-516) | [27:517](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-517) |
| **B-06 深度研究** | 深度研究 · 企业工作台 | [24:182](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-182) | [24:183](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-183) |
| 业务流程 · 深度研究 | 确认研究计划 | [24:184](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-184) | [24:185](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-185) |
| 业务流程 · 深度研究 | 计划已有新版本 | [24:186](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-186) | [24:187](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-187) |
| 业务流程 · 深度研究 | 正在核对来源 | [24:188](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-188) | [24:189](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-189) |
| 业务流程 · 深度研究 | 采集已停止 | [24:190](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-190) | [24:191](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-191) |
| 业务流程 · 深度研究 | 研究报告 · 第 1 版 | [24:192](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-192) | [24:193](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-193) |
| **B-07 工作区** | 工作区 · 企业工作台 | [24:195](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-195) | [24:196](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-196) |
| 业务流程 · 工作区 | 管理私人目录 | [24:197](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-197) | [24:198](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-198) |
| 业务流程 · 工作区 | 重命名目录 | [24:199](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-199) | [24:200](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-200) |
| 业务流程 · 工作区 | 名称已更新 | [24:201](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-201) | [24:202](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-202) |
| 业务流程 · 工作区 | 删除此目录？ | [24:203](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-203) | [24:204](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-204) |
| 业务流程 · 工作区 | 目录已失效 | [24:205](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-205) | [24:206](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-206) |
| 业务流程 · 工作区 | 目录清理已完成 | [24:207](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-207) | [24:208](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-208) |
| 业务流程 · 工作区 | 新建对话 | [24:209](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-209) | [24:210](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-210) |
| 业务流程 · 工作区 | 采购发票复核 | [24:211](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-211) | [24:212](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-212) |
| 业务流程 · 工作区 | 原始回答与来源 | [24:213](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-213) | [24:214](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-214) |
| 业务流程 · 工作区 | 从这条消息创建分支？ | [24:215](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-215) | [24:216](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-216) |
| 业务流程 · 工作区 | 已创建会话分支 | [24:217](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-217) | [24:218](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-218) |
| 业务流程 · 工作区 | 来源已不可用 | [24:219](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-219) | [24:220](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-220) |
| 业务流程 · 工作区 | 核对本次差旅金额 | [24:221](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-221) | [24:222](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-222) |
| 业务流程 · 工作区 | 继续接收回答 | [24:223](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-223) | [24:224](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-224) |
| **B-08 运行透视** | 运行透视 · 企业工作台 | [24:226](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-226) | [24:227](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-227) |
| 业务流程 · 运行透视 | 活动记录 | [24:228](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-228) | [24:229](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-229) |
| **B-09 模型** | 模型 · 企业工作台 | [24:231](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-231) | [24:232](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-232) |
| 业务流程 · 模型 | 连接测试通过 | [24:233](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-233) | [24:234](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-234) |
| 业务流程 · 模型 | 连接超时 | [24:235](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-235) | [24:236](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-236) |
| 业务流程 · 模型 | 配置已保存 | [24:237](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-237) | [24:238](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-238) |
| 业务流程 · 模型 | 本次运行用量 | [24:239](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-239) | [24:240](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-240) |
| **B-10 评测** | 评测 · 企业工作台 | [24:242](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-242) | [24:243](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-243) |
| 业务流程 · 评测 | 评测运行中 | [24:244](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-244) | [24:245](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-245) |
| 业务流程 · 评测 | 试验已取消 | [24:246](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-246) | [24:247](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-247) |
| 业务流程 · 评测 | 暂无可评样本 | [24:248](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-248) | [24:249](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-249) |
| 业务流程 · 评测 | 样本审核 | [24:250](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-250) | [24:251](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-251) |
| 业务流程 · 评测 | 回放核对完成 | [24:252](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-252) | [24:253](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-253) |
| 业务流程 · 评测 | 导出脱敏证据 | [24:254](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-254) | [24:255](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-255) |
| 业务流程 · 评测 | 导出回执已查回 | [24:256](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-256) | [24:257](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-257) |
| **B-11 提示词** | 提示词 · 企业工作台 | [24:259](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-259) | [24:260](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-260) |
| 业务流程 · 提示词 | 发票复核指令 | [24:261](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-261) | [24:262](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-262) |
| 业务流程 · 提示词 | 预览草稿 | [24:263](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-263) | [24:264](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-264) |
| 业务流程 · 提示词 | 新版本已保存 | [24:265](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-265) | [24:266](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-266) |
| 业务流程 · 提示词 | 版本冲突 | [24:267](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-267) | [24:268](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-268) |
| **B-12 技能** | 技能 · 企业工作台 | [24:270](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270) | [24:271](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-271) |
| 业务流程 · 技能 | 试用发票金额核对 | [24:272](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-272) | [24:273](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-273) |
| 业务流程 · 技能 | 金额核对通过 | [24:274](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-274) | [24:275](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-275) |
| 业务流程 · 技能 | 技能访问范围 | [24:276](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-276) | [24:277](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-277) |
| **B-13 扩展** | 扩展 · 企业工作台 | [24:279](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-279) | [24:280](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-280) |
| 业务流程 · 扩展 | 停用原件预览？ | [24:281](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-281) | [24:282](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-282) |
| 业务流程 · 扩展 | 已停止新调用 | [24:283](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-283) | [24:284](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-284) |
| 业务流程 · 扩展 | 暂时无法启用 | [24:285](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-285) | [24:286](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-286) |
| 业务流程 · 扩展 | 释放此会话实例？ | [24:287](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-287) | [24:288](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-288) |
| 业务流程 · 扩展 | 实例正在使用 | [24:289](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-289) | [24:290](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-290) |
| 业务流程 · 扩展 | 实例已释放 | [24:291](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-291) | [24:292](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-292) |
| **B-14 长期记忆** | 长期记忆 · 企业工作台 | [24:294](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-294) | [24:295](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-295) |
| 业务流程 · 长期记忆 | 已授权的偏好 | [24:296](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-296) | [24:297](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-297) |
| 业务流程 · 长期记忆 | 召回已暂停 | [24:298](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-298) | [24:299](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-299) |
| 业务流程 · 长期记忆 | 保存事项偏好？ | [24:300](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-300) | [24:301](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-301) |
| 业务流程 · 长期记忆 | 事项偏好已保存 | [24:302](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-302) | [24:303](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-303) |
| 业务流程 · 长期记忆 | 遗忘这项偏好？ | [24:304](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-304) | [24:305](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-305) |
| 业务流程 · 长期记忆 | 已移除偏好 | [24:306](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-306) | [24:307](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-307) |

</details>

<details>
<summary>03 C 端 · 10 个主功能 · 98 对业务画框</summary>

| 主功能或子分区 | 画框 | 浅色节点 | 深色节点 |
|---|---|---|---|
| **C-01 我的待办** | 我的待办 · 个人工作台 | [25:37](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37) | [25:38](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-38) |
| 业务流程 · 我的待办 | 个人偏好 | [25:39](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39) | [25:40](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-40) |
| 业务流程 · 我的待办 | 已开启精简回答 | [25:41](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-41) | [25:42](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-42) |
| 业务流程 · 我的待办 | 仅本次有效 | [25:43](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-43) | [25:44](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-44) |
| 业务流程 · 我的待办 | 工作区访问权限 | [25:45](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-45) | [25:46](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-46) |
| 业务流程 · 我的待办 | 正在检查访问范围 | [25:47](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-47) | [25:48](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-48) |
| 业务流程 · 我的待办 | 设备尚未获授权 | [25:49](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-49) | [25:50](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-50) |
| 业务流程 · 我的待办 | 当前访问权限已失效 | [25:51](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-51) | [25:52](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-52) |
| 业务流程 · 我的待办 | 无法连接工作区 | [25:53](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-53) | [25:54](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-54) |
| 工作区访问与恢复 | 受限工作区 | [29:353](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=29-353) | [29:354](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=29-354) |
| **C-02 我的事项** | 我的事项 · 个人工作台 | [25:56](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-56) | [25:57](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-57) |
| 补料回执与待办更新 | 补交材料 · 已收件 | [33:400](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-400) | [33:401](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-401) |
| **C-03 OA 审批** | OA 审批 · 个人工作台 | [25:59](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59) | [25:60](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-60) |
| 业务流程 · OA 审批 | 杭州客户拜访 | [25:61](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-61) | [25:62](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-62) |
| 业务流程 · OA 审批 | 会话 S98 | [25:63](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-63) | [25:64](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-64) |
| 业务流程 · OA 审批 | 票据与处置凭证 | [25:65](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-65) | [25:66](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-66) |
| 业务流程 · OA 审批 | 送审结果待查 | [25:67](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-67) | [25:68](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-68) |
| 业务流程 · OA 审批 | 原操作暂未查到 | [25:69](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-69) | [25:70](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-70) |
| 业务流程 · OA 审批 | 原单已找到 | [25:71](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-71) | [25:72](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-72) |
| 业务流程 · OA 审批 | 南京项目住宿报销 | [25:73](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-73) | [25:74](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-74) |
| 业务流程 · OA 审批 | 会话 S102 | [25:75](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-75) | [25:76](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-76) |
| 业务流程 · OA 审批 | 补充住宿明细 | [25:77](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-77) | [25:78](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-78) |
| 业务流程 · OA 审批 | 补充说明不能为空 | [25:79](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-79) | [25:80](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-80) |
| 业务流程 · OA 审批 | 补件已保存 | [25:81](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-81) | [25:82](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-82) |
| 业务流程 · OA 审批 | 当前版本已变化 | [25:83](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-83) | [25:84](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-84) |
| 业务流程 · OA 审批 | 核对修订版本 | [25:85](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-85) | [25:86](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-86) |
| 业务流程 · OA 审批 | 修订申请已受理 | [25:87](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-87) | [25:88](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-88) |
| 业务流程 · OA 审批 | 修订申请已送达 | [25:89](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-89) | [25:90](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-90) |
| 业务流程 · OA 审批 | 采购组样品快递费 | [25:91](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-91) | [25:92](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-92) |
| 业务流程 · OA 审批 | 原费用已变化 | [25:93](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-93) | [25:94](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-94) |
| 业务流程 · OA 审批 | 选择可报销的票据 | [25:95](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-95) | [25:96](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-96) |
| 业务流程 · OA 审批 | 新建报销申请 | [25:97](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-97) | [25:98](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-98) |
| 业务流程 · OA 审批 | 办公文具报销 | [25:99](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-99) | [25:100](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-100) |
| 业务流程 · OA 审批 | 核对报销申请 | [25:101](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-101) | [25:102](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-102) |
| 业务流程 · OA 审批 | 确认已过期 | [25:103](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-103) | [25:104](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-104) |
| 业务流程 · OA 审批 | 确认送审？ | [25:105](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-105) | [25:106](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-106) |
| 业务流程 · OA 审批 | 申请已受理 | [25:107](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-107) | [25:108](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-108) |
| 业务流程 · OA 审批 | 正在发送至飞书 | [25:109](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-109) | [25:110](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-110) |
| 业务流程 · OA 审批 | 未收到发送回执 | [25:111](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-111) | [25:112](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-112) |
| 业务流程 · OA 审批 | 申请已送达 | [25:113](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-113) | [25:114](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-114) |
| 业务流程 · OA 审批 | 等待核验 | [25:115](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-115) | [25:116](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-116) |
| 业务流程 · OA 审批 | 办公文具报销已通过 | [25:117](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-117) | [25:118](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-118) |
| 业务流程 · OA 审批 | 原生状态发生变化 | [25:119](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-119) | [25:120](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-120) |
| 业务流程 · OA 审批 | 筛选申请 | [25:121](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-121) | [25:122](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-122) |
| 送审进度与版本回查 | 新版本 · 审批中 | [33:361](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-361) | [33:374](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-374) |
| 送审进度与版本回查 | S102 原版记录 | [33:362](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-362) | [33:375](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-375) |
| 送审进度与版本回查 | 修订申请 · 已受理 | [33:387](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-387) | [33:388](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-388) |
| 送审进度与版本回查 | 新申请 · 已送达 | [33:389](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-389) | [33:390](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-390) |
| 送审进度与版本回查 | 办公文具 · 已通过 | [33:391](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-391) | [33:392](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-392) |
| 送审进度与版本回查 | 新申请 · 已受理 | [33:393](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-393) | [33:394](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-394) |
| 送审进度与版本回查 | 新申请 · 发送中 | [33:395](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-395) | [33:396](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-396) |
| 送审进度与版本回查 | 新申请 · 结果未知 | [33:397](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-397) | [33:398](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=33-398) |
| **C-04 票据复核** | 票据复核 · 个人工作台 | [25:124](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-124) | [25:125](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-125) |
| 业务流程 · 票据复核 | 选择原始票据 | [25:126](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-126) | [25:127](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-127) |
| 业务流程 · 票据复核 | 原件已登记 | [25:128](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-128) | [25:129](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-129) |
| 业务流程 · 票据复核 | 无法读取文件 | [25:130](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-130) | [25:131](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-131) |
| 业务流程 · 票据复核 | 办公文具 · A-001 | [25:132](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-132) | [25:133](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-133) |
| 业务流程 · 票据复核 | 票面金额一致 | [25:134](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-134) | [25:135](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-135) |
| 业务流程 · 票据复核 | 价税合计不一致 | [25:136](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-136) | [25:137](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-137) |
| 业务流程 · 票据复核 | 当前仅可核对票面 | [25:138](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-138) | [25:139](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-139) |
| 业务流程 · 票据复核 | 候选版本 v2 | [25:140](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-140) | [25:141](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-141) |
| 业务流程 · 票据复核 | 复核报告 · 第 2 版 | [25:142](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-142) | [25:143](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-143) |
| 业务流程 · 票据复核 | 当前对象已不可访问 | [25:144](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-144) | [25:145](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-145) |
| **C-05 补充材料** | 补充材料 · 个人工作台 | [25:147](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-147) | [25:148](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-148) |
| 业务流程 · 补充材料 | 补交原件 | [25:149](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-149) | [25:150](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-150) |
| 业务流程 · 补充材料 | 正在核对补料结果 | [25:151](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-151) | [25:152](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-152) |
| 业务流程 · 补充材料 | 材料已补交 | [25:153](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-153) | [25:154](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-154) |
| **C-06 工作区** | 工作区 · 个人工作台 | [25:156](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156) | [25:157](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-157) |
| 业务流程 · 工作区 | 管理私人目录 | [25:158](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-158) | [25:159](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-159) |
| 业务流程 · 工作区 | 重命名目录 | [25:160](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-160) | [25:161](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-161) |
| 业务流程 · 工作区 | 名称已更新 | [25:162](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-162) | [25:163](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-163) |
| 业务流程 · 工作区 | 删除此目录？ | [25:164](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-164) | [25:165](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-165) |
| 业务流程 · 工作区 | 目录已失效 | [25:166](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-166) | [25:167](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-167) |
| 业务流程 · 工作区 | 目录清理已完成 | [25:168](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-168) | [25:169](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-169) |
| 业务流程 · 工作区 | 新建对话 | [25:170](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-170) | [25:171](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-171) |
| 业务流程 · 工作区 | 采购发票复核 | [25:172](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-172) | [25:173](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-173) |
| 业务流程 · 工作区 | 原始回答与来源 | [25:174](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-174) | [25:175](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-175) |
| 业务流程 · 工作区 | 从这条消息创建分支？ | [25:176](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-176) | [25:177](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-177) |
| 业务流程 · 工作区 | 已创建会话分支 | [25:178](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-178) | [25:179](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-179) |
| 业务流程 · 工作区 | 来源已不可用 | [25:180](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-180) | [25:181](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-181) |
| 业务流程 · 工作区 | 核对本次差旅金额 | [25:182](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-182) | [25:183](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-183) |
| 业务流程 · 工作区 | 继续接收回答 | [25:184](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-184) | [25:185](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-185) |
| **C-07 深度研究** | 深度研究 · 个人工作台 | [25:187](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-187) | [25:188](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-188) |
| 业务流程 · 深度研究 | 确认研究计划 | [25:189](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-189) | [25:190](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-190) |
| 业务流程 · 深度研究 | 计划已有新版本 | [25:191](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-191) | [25:192](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-192) |
| 业务流程 · 深度研究 | 正在核对来源 | [25:193](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-193) | [25:194](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-194) |
| 业务流程 · 深度研究 | 采集已停止 | [25:195](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-195) | [25:196](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-196) |
| 业务流程 · 深度研究 | 研究报告 · 第 1 版 | [25:197](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-197) | [25:198](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-198) |
| **C-08 运行记录** | 运行记录 · 个人工作台 | [25:200](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-200) | [25:201](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-201) |
| 业务流程 · 运行记录 | 活动记录 | [25:202](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-202) | [25:203](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-203) |
| **C-09 处理结果** | 处理结果 · 个人工作台 | [25:205](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-205) | [25:206](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-206) |
| **C-10 长期记忆** | 长期记忆 · 个人工作台 | [25:208](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-208) | [25:209](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-209) |
| 业务流程 · 长期记忆 | 已授权的偏好 | [25:210](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-210) | [25:211](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-211) |
| 业务流程 · 长期记忆 | 召回已暂停 | [25:212](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-212) | [25:213](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-213) |
| 业务流程 · 长期记忆 | 保存事项偏好？ | [25:214](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-214) | [25:215](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-215) |
| 业务流程 · 长期记忆 | 事项偏好已保存 | [25:216](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-216) | [25:217](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-217) |
| 业务流程 · 长期记忆 | 遗忘这项偏好？ | [25:218](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-218) | [25:219](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-219) |
| 业务流程 · 长期记忆 | 已移除偏好 | [25:220](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-220) | [25:221](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-221) |

</details>

<details>
<summary>04 移动端 · 15 个主功能 · 109 对业务画框</summary>

| 主功能或子分区 | 画框 | 浅色节点 | 深色节点 |
|---|---|---|---|
| **M-01 待办** | 待办 · 移动端 | [24:48](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48) | [24:49](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-49) |
| 业务流程 · 待办 | 全部功能 | [24:50](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-50) | [24:51](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-51) |
| 工作区访问与恢复 | 受限工作区 | [28:388](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=28-388) | [28:389](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=28-389) |
| **M-02 发票台账** | 发票台账 · 移动端 | [24:53](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-53) | [24:54](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-54) |
| **M-03 资料库** | 资料库 · 移动端 | [24:56](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-56) | [24:57](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-57) |
| 业务流程 · 资料库 | 住宿清单.pdf | [24:58](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-58) | [24:59](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-59) |
| **M-04 我的事项** | 我的事项 · 移动端 | [24:61](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-61) | [24:62](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-62) |
| 补料回执与待办更新 | 补交材料 · 已收件 | [32:435](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-435) | [32:436](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-436) |
| **M-05 OA 审批** | OA 审批 · 移动端 | [24:64](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) | [24:65](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-65) |
| 业务流程 · OA 审批 | 杭州客户拜访 | [24:66](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-66) | [24:67](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-67) |
| 业务流程 · OA 审批 | 会话 S98 | [24:68](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-68) | [24:69](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-69) |
| 业务流程 · OA 审批 | 票据与处置凭证 | [24:70](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-70) | [24:71](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-71) |
| 业务流程 · OA 审批 | 送审结果待查 | [24:72](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-72) | [24:73](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-73) |
| 业务流程 · OA 审批 | 原操作暂未查到 | [24:74](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-74) | [24:75](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-75) |
| 业务流程 · OA 审批 | 原单已找到 | [24:76](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-76) | [24:77](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-77) |
| 业务流程 · OA 审批 | 南京项目住宿报销 | [24:78](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-78) | [24:79](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-79) |
| 业务流程 · OA 审批 | 会话 S102 | [24:80](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-80) | [24:81](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-81) |
| 业务流程 · OA 审批 | 补充住宿明细 | [24:82](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-82) | [24:83](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-83) |
| 业务流程 · OA 审批 | 补充说明不能为空 | [24:84](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-84) | [24:85](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-85) |
| 业务流程 · OA 审批 | 补件已保存 | [24:86](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-86) | [24:87](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-87) |
| 业务流程 · OA 审批 | 当前版本已变化 | [24:88](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-88) | [24:89](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-89) |
| 业务流程 · OA 审批 | 核对修订版本 | [24:90](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-90) | [24:91](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-91) |
| 业务流程 · OA 审批 | 修订申请已受理 | [24:92](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-92) | [24:93](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-93) |
| 业务流程 · OA 审批 | 修订申请已送达 | [24:94](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-94) | [24:95](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-95) |
| 业务流程 · OA 审批 | 采购组样品快递费 | [24:96](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-96) | [24:97](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-97) |
| 业务流程 · OA 审批 | 原费用已变化 | [24:98](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-98) | [24:99](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-99) |
| 业务流程 · OA 审批 | 选择可报销的票据 | [24:100](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-100) | [24:101](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-101) |
| 业务流程 · OA 审批 | 新建报销申请 | [24:102](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-102) | [24:103](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-103) |
| 业务流程 · OA 审批 | 办公文具报销 | [24:104](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-104) | [24:105](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-105) |
| 业务流程 · OA 审批 | 核对报销申请 | [24:106](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-106) | [24:107](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-107) |
| 业务流程 · OA 审批 | 确认已过期 | [24:108](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-108) | [24:109](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-109) |
| 业务流程 · OA 审批 | 确认送审？ | [24:110](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-110) | [24:111](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-111) |
| 业务流程 · OA 审批 | 申请已受理 | [24:112](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-112) | [24:113](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-113) |
| 业务流程 · OA 审批 | 正在发送至飞书 | [24:114](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-114) | [24:115](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-115) |
| 业务流程 · OA 审批 | 未收到发送回执 | [24:116](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-116) | [24:117](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-117) |
| 业务流程 · OA 审批 | 申请已送达 | [24:118](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-118) | [24:119](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-119) |
| 业务流程 · OA 审批 | 等待核验 | [24:120](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-120) | [24:121](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-121) |
| 业务流程 · OA 审批 | 办公文具报销已通过 | [24:122](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-122) | [24:123](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-123) |
| 业务流程 · OA 审批 | 原生状态发生变化 | [24:124](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-124) | [24:125](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-125) |
| 业务流程 · OA 审批 | 筛选申请 | [24:126](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-126) | [24:127](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-127) |
| 送审进度与版本回查 | 新版本 · 审批中 | [32:396](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-396) | [32:409](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-409) |
| 送审进度与版本回查 | S102 原版记录 | [32:397](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-397) | [32:410](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-410) |
| 送审进度与版本回查 | 修订申请 · 已受理 | [32:422](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-422) | [32:423](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-423) |
| 送审进度与版本回查 | 新申请 · 已送达 | [32:424](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-424) | [32:425](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-425) |
| 送审进度与版本回查 | 办公文具 · 已通过 | [32:426](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-426) | [32:427](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-427) |
| 送审进度与版本回查 | 新申请 · 已受理 | [32:428](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-428) | [32:429](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-429) |
| 送审进度与版本回查 | 新申请 · 发送中 | [32:430](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-430) | [32:431](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-431) |
| 送审进度与版本回查 | 新申请 · 结果未知 | [32:432](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-432) | [32:433](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-433) |
| **M-06 处理** | 处理 · 移动端 | [24:129](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-129) | [24:130](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-130) |
| 业务流程 · 处理 | 选择原始票据 | [24:131](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-131) | [24:132](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-132) |
| 业务流程 · 处理 | 原件已登记 | [24:133](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-133) | [24:134](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-134) |
| 业务流程 · 处理 | 无法读取文件 | [24:135](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-135) | [24:136](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-136) |
| 业务流程 · 处理 | 办公文具 · A-001 | [24:137](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-137) | [24:138](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-138) |
| 业务流程 · 处理 | 票面金额一致 | [24:139](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-139) | [24:140](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-140) |
| 业务流程 · 处理 | 价税合计不一致 | [24:141](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-141) | [24:142](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-142) |
| 业务流程 · 处理 | 当前仅可核对票面 | [24:143](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-143) | [24:144](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-144) |
| 业务流程 · 处理 | 候选版本 v2 | [24:145](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-145) | [24:146](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-146) |
| 业务流程 · 处理 | 没有匹配的票据 | [24:147](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-147) | [24:148](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-148) |
| 业务流程 · 处理 | 复核报告 · 第 2 版 | [24:149](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-149) | [24:150](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-150) |
| 业务流程 · 处理 | 当前对象已不可访问 | [24:151](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-151) | [24:152](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-152) |
| 业务流程 · 处理 | 补交原件 | [24:153](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-153) | [24:154](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-154) |
| 业务流程 · 处理 | 正在核对补料结果 | [24:155](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-155) | [24:156](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-156) |
| 业务流程 · 处理 | 材料已补交 | [24:157](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-157) | [24:158](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-158) |
| **M-07 原件** | 原件 · 移动端 | [24:160](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-160) | [24:161](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-161) |
| **M-08 工作区** | 工作区 · 移动端 | [24:163](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163) | [24:164](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-164) |
| 业务流程 · 工作区 | 管理私人目录 | [24:165](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-165) | [24:166](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-166) |
| 业务流程 · 工作区 | 重命名目录 | [24:167](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-167) | [24:168](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-168) |
| 业务流程 · 工作区 | 名称已更新 | [24:169](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-169) | [24:170](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-170) |
| 业务流程 · 工作区 | 删除此目录？ | [24:171](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-171) | [24:172](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-172) |
| 业务流程 · 工作区 | 目录已失效 | [24:173](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-173) | [24:174](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-174) |
| 业务流程 · 工作区 | 目录清理已完成 | [24:175](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-175) | [24:176](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-176) |
| 业务流程 · 工作区 | 新建对话 | [24:177](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-177) | [24:178](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-178) |
| 业务流程 · 工作区 | 采购发票复核 | [24:179](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-179) | [24:180](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-180) |
| 业务流程 · 工作区 | 原始回答与来源 | [24:181](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-181) | [24:182](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-182) |
| 业务流程 · 工作区 | 从这条消息创建分支？ | [24:183](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-183) | [24:184](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-184) |
| 业务流程 · 工作区 | 已创建会话分支 | [24:185](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-185) | [24:186](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-186) |
| 业务流程 · 工作区 | 来源已不可用 | [24:187](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-187) | [24:188](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-188) |
| 业务流程 · 工作区 | 核对本次差旅金额 | [24:189](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-189) | [24:190](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-190) |
| 业务流程 · 工作区 | 继续接收回答 | [24:191](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-191) | [24:192](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-192) |
| **M-09 深度研究** | 深度研究 · 移动端 | [24:194](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194) | [24:195](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-195) |
| 业务流程 · 深度研究 | 确认研究计划 | [24:196](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-196) | [24:197](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-197) |
| 业务流程 · 深度研究 | 计划已有新版本 | [24:198](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-198) | [24:199](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-199) |
| 业务流程 · 深度研究 | 正在核对来源 | [24:200](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-200) | [24:201](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-201) |
| 业务流程 · 深度研究 | 采集已停止 | [24:202](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-202) | [24:203](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-203) |
| 业务流程 · 深度研究 | 研究报告 · 第 1 版 | [24:204](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-204) | [24:205](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-205) |
| **M-10 运行透视** | 运行透视 · 移动端 | [24:207](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207) | [24:208](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-208) |
| 业务流程 · 运行透视 | 活动记录 | [24:209](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-209) | [24:210](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-210) |
| **M-11 结果** | 结果 · 移动端 | [24:212](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212) | [24:213](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-213) |
| **M-12 长期记忆** | 长期记忆 · 移动端 | [24:215](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215) | [24:216](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-216) |
| 业务流程 · 长期记忆 | 已授权的偏好 | [24:217](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-217) | [24:218](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-218) |
| 业务流程 · 长期记忆 | 召回已暂停 | [24:219](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-219) | [24:220](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-220) |
| 业务流程 · 长期记忆 | 保存事项偏好？ | [24:221](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-221) | [24:222](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-222) |
| 业务流程 · 长期记忆 | 事项偏好已保存 | [24:223](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-223) | [24:224](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-224) |
| 业务流程 · 长期记忆 | 遗忘这项偏好？ | [24:225](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-225) | [24:226](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-226) |
| 业务流程 · 长期记忆 | 已移除偏好 | [24:227](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-227) | [24:228](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-228) |
| **M-13 技能** | 技能 · 移动端 | [24:230](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230) | [24:231](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-231) |
| 业务流程 · 技能 | 试用发票金额核对 | [24:232](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-232) | [24:233](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-233) |
| 业务流程 · 技能 | 金额核对通过 | [24:234](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-234) | [24:235](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-235) |
| 业务流程 · 技能 | 技能访问范围 | [24:236](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-236) | [24:237](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-237) |
| **M-14 助手** | 助手 · 移动端 | [24:239](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239) | [24:240](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-240) |
| **M-15 我的** | 我的 · 移动端 | [24:242](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) | [24:243](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-243) |
| 业务流程 · 我的 | 个人偏好 | [24:244](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-244) | [24:245](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-245) |
| 业务流程 · 我的 | 已开启精简回答 | [24:246](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-246) | [24:247](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-247) |
| 业务流程 · 我的 | 仅本次有效 | [24:248](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-248) | [24:249](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-249) |
| 业务流程 · 我的 | 工作区访问权限 | [24:250](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-250) | [24:251](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-251) |
| 业务流程 · 我的 | 正在检查访问范围 | [24:252](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-252) | [24:253](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-253) |
| 业务流程 · 我的 | 设备尚未获授权 | [24:254](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-254) | [24:255](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-255) |
| 业务流程 · 我的 | 当前访问权限已失效 | [24:256](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-256) | [24:257](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-257) |
| 业务流程 · 我的 | 无法连接工作区 | [24:258](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-258) | [24:259](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-259) |

</details>

#### 参考演示的原始目录

以下目录保留 244 个参考画框的归属。四份文件另有上方的业务流程与共享组件，原型起点见 §4.8。

<details>
<summary>01 桌面端 · 14 个主功能 · 64 个参考画框</summary>

```text
Flowmate v2.2.8 · 01 桌面端
├── 01 桌面端 · 画面与交互
│   ├── 01 新建对话
│   │   ├── 起始工作台  ·  桌面首页（浅色、深色）
│   │   ├── 创建对话框  ·  新建对话（浅色、深色）
│   │   ├── 对话与依据
│   │   │   ├── 生成复核晨报
│   │   │   ├── 核对票面金额
│   │   │   └── 查看依据
│   │   └── 助手菜单
│   │       ├── 示例问题
│   │       └── 选技能
│   ├── 02 Personal Agent
│   │   ├── Personal Agent主视图  ·  Personal Agent（浅色、深色）
│   │   └── 逐票处置
│   │       ├── 事项已创建
│   │       └── 持续事项详情
│   ├── 03 OA 审批
│   │   ├── 申请列表  ·  OA 审批（浅色、深色）
│   │   ├── 平台回放
│   │   │   └── 平台回放
│   │   ├── 新建申请
│   │   │   ├── 新申请
│   │   │   ├── 申请填写
│   │   │   ├── 草稿预览
│   │   │   └── 二次确认
│   │   ├── 审批处理
│   │   │   ├── 平台筛选
│   │   │   └── 驳回原因
│   │   └── 回执与原会话
│   │       ├── 原会话 S98
│   │       └── 回执查回
│   ├── 04 发票
│   │   ├── 发票主视图  ·  发票（浅色、深色）
│   │   ├── 上传与复核
│   │   │   ├── 上传发票
│   │   │   ├── 样例复核
│   │   │   └── 人工核对
│   │   ├── 搜索与清空
│   │   │   └── 无搜索结果
│   │   └── 校验与补件
│   │       ├── 金额不符
│   │       └── 退回补件
│   ├── 05 原件工作台
│   │   └── 原件工作台主视图  ·  原件工作台（浅色、深色）
│   ├── 06 处理历史
│   │   └── 处理历史主视图  ·  处理历史（浅色、深色）
│   ├── 07 深度研究
│   │   └── 深度研究主视图  ·  深度研究（浅色、深色）
│   ├── 08 工作区
│   │   └── 工作区主视图  ·  工作区（浅色、深色）
│   ├── 09 模型
│   │   └── 模型主视图  ·  模型（浅色、深色）
│   ├── 10 评测
│   │   └── 评测主视图  ·  评测（浅色、深色）
│   ├── 11 提示词
│   │   └── 提示词主视图  ·  提示词（浅色、深色）
│   ├── 12 技能
│   │   └── 技能主视图  ·  技能（浅色、深色）
│   ├── 13 扩展
│   │   └── 扩展主视图  ·  扩展（浅色、深色）
│   ├── 14 长期记忆
│   │   └── 长期记忆主视图  ·  长期记忆（浅色、深色）
│   └── 工具栏 · 功能架构与预览
│       ├── 端到端分层架构
│       │   ├── 端到端分层架构
│       │   └── 端到端分层架构明细
│       ├── 业务功能设计
│       │   ├── 业务功能设计
│       │   └── 业务功能设计明细
│       ├── 运行时与执行
│       │   ├── 运行时与执行
│       │   └── 运行时与执行明细
│       ├── 工程与治理
│       │   ├── 工程与治理
│       │   └── 工程与治理明细
│       ├── OA 系统接入
│       │   ├── OA 系统接入
│       │   └── OA 系统接入明细
│       └── 视口与快捷指令
│           ├── 手机视口
│           └── 快捷指令
└── 组件 · 主题和状态
    └── 公共工具栏
        └── 功能架构 · 按钮状态
            └── 功能架构按钮  ·  浅色、深色 × 默认、悬停、选中、禁用、加载
```

</details>

<details>
<summary>02 B 端企业工作台 · 14 个主功能 · 62 个参考画框</summary>

```text
Flowmate v2.2.8 · 02 B 端企业工作台
├── 02 B 端企业工作台 · 画面与交互
│   ├── 01 工作台
│   │   ├── 工作台主视图  ·  工作台（浅色、深色）
│   │   ├── 原件与核对
│   │   │   └── 复核与导出
│   │   └── 票据筛选
│   │       ├── 待补材料 1
│   │       └── 待复核 1
│   ├── 02 资料库
│   │   └── 资料库主视图  ·  资料库（浅色、深色）
│   ├── 03 发票台账
│   │   ├── 发票台账主视图  ·  发票台账（浅色、深色）
│   │   ├── 上传与复核
│   │   │   ├── 上传发票
│   │   │   ├── 样例复核
│   │   │   └── 人工核对
│   │   ├── 搜索与清空
│   │   │   └── 无搜索结果
│   │   └── 校验与补件
│   │       ├── 金额不符
│   │       └── 退回补件
│   ├── 04 批量事项
│   │   ├── 批量事项主视图  ·  批量事项（浅色、深色）
│   │   ├── 逐票处置
│   │   │   ├── 事项已创建
│   │   │   └── 持续事项详情
│   │   └── 发起与跟进
│   │       ├── 创建事项
│   │       └── 办理与审批
│   ├── 05 OA 审批
│   │   ├── 申请列表  ·  OA 审批（浅色、深色）
│   │   ├── 平台回放
│   │   │   └── 平台回放
│   │   ├── 新建申请
│   │   │   ├── 新申请
│   │   │   ├── 申请填写
│   │   │   ├── 草稿预览
│   │   │   └── 二次确认
│   │   ├── 审批处理
│   │   │   ├── 平台筛选
│   │   │   └── 驳回原因
│   │   └── 回执与原会话
│   │       ├── 原会话 S98
│   │       └── 回执查回
│   ├── 06 深度研究
│   │   └── 深度研究主视图  ·  深度研究（浅色、深色）
│   ├── 07 工作区
│   │   └── 工作区主视图  ·  工作区（浅色、深色）
│   ├── 08 运行透视
│   │   └── 运行透视主视图  ·  运行透视（浅色、深色）
│   ├── 09 模型
│   │   └── 模型主视图  ·  模型（浅色、深色）
│   ├── 10 评测
│   │   └── 评测主视图  ·  评测（浅色、深色）
│   ├── 11 提示词
│   │   └── 提示词主视图  ·  提示词（浅色、深色）
│   ├── 12 技能
│   │   └── 技能主视图  ·  技能（浅色、深色）
│   ├── 13 扩展
│   │   └── 扩展主视图  ·  扩展（浅色、深色）
│   ├── 14 长期记忆
│   │   └── 长期记忆主视图  ·  长期记忆（浅色、深色）
│   └── 工具栏 · 功能架构与预览
│       ├── 端到端分层架构
│       │   ├── 端到端分层架构
│       │   └── 端到端分层架构明细
│       ├── 业务功能设计
│       │   ├── 业务功能设计
│       │   └── 业务功能设计明细
│       ├── 运行时与执行
│       │   ├── 运行时与执行
│       │   └── 运行时与执行明细
│       ├── 工程与治理
│       │   ├── 工程与治理
│       │   └── 工程与治理明细
│       ├── OA 系统接入
│       │   ├── OA 系统接入
│       │   └── OA 系统接入明细
│       └── 视口与快捷指令
│           ├── 手机视口
│           └── 快捷指令
└── 组件 · 主题和状态
    └── 公共工具栏
        └── 功能架构 · 按钮状态
            └── 功能架构按钮  ·  浅色、深色 × 默认、悬停、选中、禁用、加载
```

</details>

<details>
<summary>03 C 端个人工作台 · 10 个主功能 · 51 个参考画框</summary>

```text
Flowmate v2.2.8 · 03 C 端个人工作台
├── 03 C 端个人工作台 · 画面与交互
│   ├── 01 我的待办
│   │   ├── 我的待办主视图  ·  我的待办（浅色、深色）
│   │   ├── 原件与核对
│   │   │   └── 看原件
│   │   └── 票据筛选
│   │       ├── 待补材料 1
│   │       └── 待复核 1
│   ├── 02 我的事项
│   │   ├── 我的事项主视图  ·  我的事项（浅色、深色）
│   │   └── 逐票处置
│   │       ├── 事项已创建
│   │       └── 持续事项详情
│   ├── 03 OA 审批
│   │   ├── 申请列表  ·  OA 审批（浅色、深色）
│   │   ├── 平台回放
│   │   │   └── 平台回放
│   │   ├── 新建申请
│   │   │   ├── 新申请
│   │   │   ├── 申请填写
│   │   │   ├── 草稿预览
│   │   │   └── 二次确认
│   │   ├── 审批处理
│   │   │   ├── 平台筛选
│   │   │   └── 驳回原因
│   │   └── 回执与原会话
│   │       ├── 原会话 S98
│   │       └── 回执查回
│   ├── 04 票据复核
│   │   ├── 票据复核主视图  ·  票据复核（浅色、深色）
│   │   ├── 上传与复核
│   │   │   ├── 上传发票
│   │   │   ├── 样例复核
│   │   │   └── 人工核对
│   │   └── 校验与补件
│   │       ├── 金额不符
│   │       └── 退回补件
│   ├── 05 补充材料
│   │   └── 补充材料主视图  ·  补充材料（浅色、深色）
│   ├── 06 工作区
│   │   └── 工作区主视图  ·  工作区（浅色、深色）
│   ├── 07 深度研究
│   │   └── 深度研究主视图  ·  深度研究（浅色、深色）
│   ├── 08 运行记录
│   │   └── 运行记录主视图  ·  运行记录（浅色、深色）
│   ├── 09 处理结果
│   │   └── 处理结果主视图  ·  处理结果（浅色、深色）
│   ├── 10 长期记忆
│   │   └── 长期记忆主视图  ·  长期记忆（浅色、深色）
│   └── 工具栏 · 功能架构与预览
│       ├── 端到端分层架构
│       │   ├── 端到端分层架构
│       │   └── 端到端分层架构明细
│       ├── 业务功能设计
│       │   ├── 业务功能设计
│       │   └── 业务功能设计明细
│       ├── 运行时与执行
│       │   ├── 运行时与执行
│       │   └── 运行时与执行明细
│       ├── 工程与治理
│       │   ├── 工程与治理
│       │   └── 工程与治理明细
│       ├── OA 系统接入
│       │   ├── OA 系统接入
│       │   └── OA 系统接入明细
│       └── 视口与快捷指令
│           ├── 手机视口
│           └── 快捷指令
└── 组件 · 主题和状态
    └── 公共工具栏
        └── 功能架构 · 按钮状态
            └── 功能架构按钮  ·  浅色、深色 × 默认、悬停、选中、禁用、加载
```

</details>

<details>
<summary>04 移动端 · 15 个主功能 · 67 个参考画框</summary>

```text
Flowmate v2.2.8 · 04 移动端
├── 04 移动端 · 画面与交互
│   ├── 01 待办
│   │   ├── 待办主视图  ·  待办（浅色、深色）
│   │   ├── 全部功能  ·  全部功能（浅色、深色）
│   │   ├── 上传与复核
│   │   │   ├── 上传发票
│   │   │   ├── 样例复核
│   │   │   ├── 人工核对
│   │   │   └── 复核操作区
│   │   ├── 原件与核对
│   │   │   ├── 现在补料
│   │   │   ├── 看原件
│   │   │   └── 复核与导出
│   │   └── 票据筛选
│   │       ├── 待补材料 1
│   │       └── 待复核 1
│   ├── 02 发票台账
│   │   ├── 发票台账主视图  ·  发票台账（浅色、深色）
│   │   ├── 搜索与清空
│   │   │   └── 无搜索结果
│   │   └── 校验与补件
│   │       ├── 金额不符
│   │       └── 退回补件
│   ├── 03 资料库
│   │   └── 资料库主视图  ·  资料库（浅色、深色）
│   ├── 04 我的事项
│   │   ├── 我的事项主视图  ·  我的事项（浅色、深色）
│   │   ├── 逐票处置
│   │   │   ├── 事项已创建
│   │   │   └── 持续事项详情
│   │   └── 发起与跟进
│   │       └── 我的事项
│   ├── 05 OA 审批
│   │   ├── 申请列表  ·  OA 审批（浅色、深色）
│   │   ├── 平台回放
│   │   │   └── 平台回放
│   │   ├── 新建申请
│   │   │   ├── 新申请
│   │   │   ├── 申请填写
│   │   │   ├── 草稿预览
│   │   │   ├── 二次确认
│   │   │   └── 确认操作区
│   │   ├── 审批处理
│   │   │   ├── 平台筛选
│   │   │   └── 驳回原因
│   │   └── 回执与原会话
│   │       ├── 原会话 S98
│   │       └── 回执查回
│   ├── 06 处理
│   │   └── 处理主视图  ·  处理（浅色、深色）
│   ├── 07 原件
│   │   └── 原件主视图  ·  原件（浅色、深色）
│   ├── 08 工作区
│   │   └── 工作区主视图  ·  工作区（浅色、深色）
│   ├── 09 深度研究
│   │   └── 深度研究主视图  ·  深度研究（浅色、深色）
│   ├── 10 运行透视
│   │   └── 运行透视主视图  ·  运行透视（浅色、深色）
│   ├── 11 结果
│   │   └── 结果主视图  ·  结果（浅色、深色）
│   ├── 12 长期记忆
│   │   └── 长期记忆主视图  ·  长期记忆（浅色、深色）
│   ├── 13 技能
│   │   └── 技能主视图  ·  技能（浅色、深色）
│   ├── 14 助手
│   │   └── 助手主视图  ·  助手（浅色、深色）
│   ├── 15 我的
│   │   └── 我的主视图  ·  我的（浅色、深色）
│   └── 工具栏 · 功能架构与预览
│       ├── 端到端分层架构
│       │   ├── 端到端分层架构
│       │   └── 端到端分层架构明细
│       ├── 业务功能设计
│       │   ├── 业务功能设计
│       │   └── 业务功能设计明细
│       ├── 运行时与执行
│       │   ├── 运行时与执行
│       │   └── 运行时与执行明细
│       ├── 工程与治理
│       │   ├── 工程与治理
│       │   └── 工程与治理明细
│       └── OA 系统接入
│           ├── OA 系统接入
│           └── OA 系统接入明细
└── 组件 · 主题和状态
    └── 公共工具栏
        └── 功能架构 · 按钮状态
            └── 功能架构按钮  ·  浅色、深色 × 默认、悬停、选中、禁用、加载
```

</details>

<a id="surface-ownership"></a>

### 5.4 文件归属与并行边界

| 路径 | 唯一写入方 | 并行边界 |
|---|---|---|
| `apps/desktop/renderer/src/` | 桌面负责人 | 只写独占页面，Preload 和 Host 由协调员串行接线 |
| `apps/web/src/routes/b/`、`apps/web/src/components/b/`（规划） | B 端负责人 | 不改个人路由与公共导航 |
| `apps/web/src/routes/c/`、`apps/web/src/components/c/`（规划）、`apps/web/src/routes/mobile/` | C 与移动端负责人 | 沿用同泳道。共享业务组件串行写入，独立设备检查可并行 |
| `packages/ui/src/`、`packages/contracts/src/` | 公共组件及契约负责人 | 先交付主题、组件状态和 DTO。各端仅消费 |
| `apps/web/src/main.tsx`、`apps/web/src/layout/`、`apps/web/src/transport/`、`apps/web-api/src/` | 集成协调员 | 统一处理免登录启动、同源服务和请求取消 |
| `tests/`、`.agents/skills/verify-flowmate/features/` | 验收协调员 | 使用隔离数据和端口。共享构建、浏览器和 Electron 驱动串行运行 |

设计文件按端分开维护。各画框保留主内容、导航、控件及可编辑文本。组件复制前先比对语义和数据范围。静态 CSS 按作用域复用，SVG 保留矢量。构建后的 JS 用于核对行为，正式页面使用有类型的组件和受控适配器。禁止将演示站作为运行依赖。

## 六、分阶段 Coding 研发计划

### 6.1 候选 Wave 与串行门禁

**阶段边界。** W0～W9 属于既有交付。下表的 M0～M7 只在四端专项内使用，必须连同 W10～W17 阅读。FM-077～112 与 G17～G24 均为候选编号，未创建对应 Issue、未批准 PLAN，也未写入 DEVELOP。证据子目录相对未来获准的 `docs/verification/issue-FM-XXX/`，本次不创建目录。

| 里程碑 | 目标 | Issue/Wave | 前置依赖 | 验收门禁 |
|---|---|---|---|---|
| M0 | 静态基线、正式入口、设计和接口盘点 | FM-077 至 080，W10 | 当前基线和本方案确认 | G17，按[双向核对条件](#scope-gate)核对来源、权限、契约与画框 |
| M1 | 启动、可信上下文、请求层、桌面桥、隔离测试 | FM-081 至 085，W11 | G17 | G18，真实服务返回有效 JSON，四端无登录界面 |
| M2 | 主题、基础控件、外壳、会话、票据和审批组件 | FM-086 至 090，W12 | G18 | G19，浅深色、禁用、焦点、错误和长文案可复用 |
| M3 | 桌面外壳、会话、Agent、发票 OA、研究、配置 | FM-091 至 096，W13 | G19 | G20，真实 Electron 的 14 个入口逐一通过 |
| M4 | B 端三个工作包、C 端两个、移动端三个 | FM-097 至 104，W14 | G19，可与 M3 并行 | G21，39 个主入口与 3 个合并路由分别核对，个人与团队隔离 |
| M5 | 会话连续性、逐票交接、审批、Agent 恢复 | FM-105 至 108，W15 | G20 与 G21 | G22，跨端版本一致、无重复业务效果 |
| M6 | 视觉、性能、可访问性和兼容性 | FM-109 至 111，W16 | G22 | G23，关键区域差异逐一解释，无阻断缺陷 |
| M7 | 正式产品回归与验证地图 | FM-112，W17 | G23 | G24，原型、产品、设备与外部证据分别判定 |

#### 阶段责任与验证

| 候选阶段 | 范围及排除项 | 唯一责任与迁移、回滚 | 验证入口与证据 | 性能基线及未决项 |
|---|---|---|---|---|
| W10 · M0 | 盘点 53 个设计入口、42 条正式 Web 路由和桌面入口。不分配新任务 | 设计与验收协调者维护映射。原参考画框和链接保持可查 | A、B，按终端保留 `baseline/` 中的节点、视口和差异 | 固定版本、设备和样本。仍需覆盖次级交互 |
| W11 · M1 | 免登录外壳及主体识别。不得默认授予企业角色 | 接入协调者独占入口、同源分派和 IPC。失效返回受限空态 | A、C，`contract/` 记录 401、撤权、串号和冲突 | 比较首屏请求、冷启动及过期缓存。可信主体来源待验 |
| W12 · M2 | 浅深主题与共享控件。禁止在展示组件内写业务数据 | 组件负责人按语义迁移。旧控件保留到交互核验通过 | A、C，`component/` 记录变体、焦点和失败反馈 | 记录重渲染次数、长文本及溢出。先验证再选择缓存策略 |
| W13 · M3 | 桌面页、原件、Agent 和审批。不迁移旧数据根 | 桌面负责人只改独占视图。按页面回退，保留操作号 | A、D，`live/desktop/` 保留真实窗口、连接代次和回执 | 冷启动、切票、订阅释放。Docker 与旧入口的等价性待验 |
| W14 · M4 | B、C、手机接线。排除新增通讯录权限 | B 与个人端负责人分目录迁移，协调者串行收口共享入口。逐路由回退 | A、C，`live/web/` 核对 39 个主入口及 3 个合并路由 | 分端测首屏和交互延迟。双角色隔离、软键盘待验 |
| W15 · M5 | 跨端恢复和版本查回。排除新增真实送审 | 集成负责人核对原申请与原票项。超时转只查，禁改键重发 | A、D，`integration/` 记录请求键、版本、状态序号及写入次数 | 同负载比较断线恢复、重复事件和分页延迟 |
| W16 · M6 | 视觉、性能、无障碍。不以截图代替权限断言 | 验收协调者固定设备与主题，保留修改前后的对照 | B、C、D，`visual/` 记录视口、截图、焦点与滚动 | 实测 LCP、INP、CLS。实体手机单列，阈值见性能条款 |
| W17 · M7 | 回归与双环核对。不扩展为发布或企业试点 | 验收协调者复查旧场景。失败时停止放行，保留原验证入口 | A～D，`regression/`、`outer-loop/` 记录失败、复验及清理 | 按同一基线比较回归，外部平台和财务签认单独判断 |

<a id="scope-gate"></a>

**G17 的双向核对条件。** 已确认方案与设计稿。当前文档不批准任务、实施计划或门禁。逐条按下表检查，未通过项保持原状态。

| 方向 | 核对内容和通过条件 |
|---|---|
| 源码与需求 → 画框 | 四端入口、已有子功能、非登录偏好、独占权限与恢复分支均能定位画框。合并时说明新入口和返回路径。缺稿、未批准项和未验证项不得计入已覆盖 |
| 画框 → 源码或需求 | 每项正式动作都能定位组件、接口或 IPC、角色、业务状态、字段单位、失败与恢复路径。待实现项注明批准依据。仅演示的动作有排除理由 |
| 数据及副作用 | 同一单据跨端核对来源、金额、版本和回执。验证未授权、双角色、重复提交、乱序和撤权。不用样例数、截图或连线总数替代 |
| 交互及交付 | 逐项验证分支、变体、浮层与返回，区分插件检查、原型点验、正式产品及实体设备。记录未通过原因与承接范围，不宣称完整交付 |

### 6.2 启动和验证

从 `D:\code\Flowmate` 分终端运行。B、C 和移动共用一个 Vite 进程。静态参考服务只暴露允许的网页和资源。不要直接共享含内部方案的目录。 Vite 单独启动只提供界面。正式联调须有同源 Web API、可信主体和获准工作区，身份请求返回 HTML 时停止正式验收。

```powershell
Set-Location D:\code\Flowmate
bun --no-env-file run dev
```

```powershell
Set-Location D:\code\Flowmate
bun --no-env-file run --cwd apps/web dev --host 127.0.0.1 --port 5173 --strictPort
```

```powershell
Set-Location D:\code\Flowmate
node --import tsx --input-type=module -e "import {startStaticSite} from './tests/support/isolated-service.ts'; await startStaticSite(4173)"
```

| 入口 | 正式研发 | 本地参考 |
|---|---|---|
| 桌面 | Electron 独立窗口 | `http://127.0.0.1:4173/` |
| B | `http://127.0.0.1:5173/b/` | `http://127.0.0.1:4173/b/` |
| C | `http://127.0.0.1:5173/c/` | `http://127.0.0.1:4173/c/` |
| 手机 | `http://127.0.0.1:5173/mobile/` | `http://127.0.0.1:4173/mobile/` |

**命令索引。** 在仓库根目录执行。A 为隔离组件，B 为静态回放及发布覆盖，C 为 Web 构建，D 为桌面构建与诊断。本次只复跑 A、B，并在内存构建下检查菜单。C、D 是后续获准实施后的本地检查，不能代替真实页面操作。

```powershell
# A
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-navigation.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/oa/applicant-view.integration.test.ts ./tests/oa/finance-view.integration.test.ts
# B
node node_modules/@playwright/test/cli.js test showcase-baseline tests/journeys/release-coverage.e2e.test.ts --workers=1 --reporter=list
# C
bun --no-env-file run --cwd apps/web build
# D
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts desktop
```

首次实机取证前另用 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts` 检查隔离环境。

### 6.3 实施与回滚

- **原型优先。** 对布局、按需加载、虚拟化、请求合并和启动接法，用相同输入、配置和预热策略对比原型。至少记录冷启动、点击延迟、内存和网络次数。候选若遗漏权限或回执断言，直接淘汰。没有对照数据不宣称性能提升。
- **内环。** 每项依次启动、检查环境、操作、取证和清理。先记录原行为，再做契约、组件、集成、实机和回归检查。非平凡变更完成后执行 OCR。证据放入 `docs/verification/issue-FM-XXX/` 下本次运行的子目录，使用合成数据及脱敏请求。
- **外环。** 每波执行 Source Wave、Live Pass、Triage。修复验证工具后重跑，产品缺陷独立提项。静态回放与产品实测分开统计。
- **迁移。** 先接新入口，再逐页替换。失败时按页面恢复原实现，保留已有业务对象，不重放旧命令。无可信上下文时保持只读或不可用。禁止回退到共享高权账号。
- **测试范围。** 视口至少覆盖 1920×1080、1440×930、1440×920、1280×800、1090×920、768×1024、390×844、360×800、320×568。追加 723 与 724、1199 与 1200 两侧，以及 OA 的 365、480、550 px。长意见、按钮遮挡、软键盘、弱网和前后台切换分别记录。
- **放行。** 实测 LCP、INP、CLS，目标分别为 2.5 秒、200 毫秒、0.1 以内。区分实验室与真实用户数据。视觉差异先固定设备、字体、像素比和动画，再对同版本重复采样。1 CSS px 和 0.5% 只作为候选阈值。金额、审批状态、错误操作、越权或遮挡不因全图相似而放行。

## 七、当前版本详细规划与 Goal 准入

**确认范围。** 四端设计已确认，以下差异留给后续独立任务。历史 [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107) 和 [#108](https://github.com/ChaoDiDiaoAA/Flowmate/issues/108) 维持关闭。[W9 外环结果](../verification/issue-FM-049/outer-loop/results.md)保留原有实测边界。

| AS-IS 能力/证据 | TO-BE 契约 | GAP | 保留/改造 | 迁移与回滚 | 验收 |
|---|---|---|---|---|---|
| 四端静态资源与预置案例 | 正式工作台直接可用 | Web 独立启动缺业务上下文 | 保留角色与数据归属，移除登录入口 | 先接入隔离环境，按路由切回 | 冷启动无登录页，越权读取被拒 |
| 既有 UI 和接口 | 可编辑画框、组件和正式处理器逐项对应 | 26 条 Web 菜单路由仍显示占位，OA 新建来源及异常操作仍需接线 | 按 §4.10 补接，按 §4.12 验证 | 按页面交付与复验 | 两种主题、控件状态和返回路径可复现 |
| 原生 OA 已有自审记录 | 安全查回原单 | 新设计未联生产 | 只读核对已授权数据 | 停写后只查原单 | 不重发，不付款，不入账 |
| 原有 W9 外环 | 新增正式产品验收 | 静态检查不证明正式可用 | 沿用既有测试，补充业务证据 | 保留历史实测 | 独立财务签认留在生产上线前，实体手机单列 |

**启动条件。** 本次文档确认后仍需单独授权下一阶段。届时逐项形成 `docs/issue/FM-XXX-名称.md`、扁平的 `docs/plans/v2.2/FM-XXX-PLAN.md` 和 `docs/tests/v2.2/FM-XXX-TEST.md`。TEST 展开 PLAN 中的输入、预期、异常和证据。架构、DEVELOP、任务图和 Goal 同步真实依赖后才解锁对应实施单元。没有正式批准、依赖或验证基线时保持待评审。不得新增远程 CI、支付、企业外发或生产部署。

### 7.1 下一阶段任务提示词

> 仅在用户确认本版方案并授权下一阶段后，按已确认的 v2.2.8 基线准备研发文档。先从源码与批准需求逐项核对 §4 的主画框和分支，再从每个字段、操作、权限与状态反查入口、处理器、运行结果或批准依据。静态站用于 1:1 视觉与交互对照。保留正式端已有的范围内能力，排除演示写入。分别列出现状、目标、差异及已实现、待实现、待验证状态。按 §6.1 核对 G17，缺口未关闭不得宣称通过。按用户级模板依次编制 Issue、DEVELOP、依赖图、PLAN、TEST 与 Goal，保留原 76 项历史。每项明确四端组件归属、接口字段、权限、副作用、性能、工程化、调试、验证与回滚。可实验的技术选型先以相同输入做隔离原型，依据实测推荐。仅将实验无法判断的产品与体验取舍交给用户。未经授权不编码、不发布、不触发远程 CI，不复用历史审批授权。
