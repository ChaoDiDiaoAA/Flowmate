# Flowmate v2.2.8 架构设计与研发计划

> **状态**　v2.2.8 原研发基线与四端 Figma 设计已确认。本次架构同步稿待确认。W0～W9 已交付，新版四端接入尚未获准实施。<br>
> **项目目标**　桌面、B、C 与移动端直接进入各自获准的业务范围。原票经复核后，由本人选择飞书或钉钉送审。按同一申请、版本、实例与会话查回，未知结果不重发。
> **依据**　[四端总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md) · [开发总控 DEVELOP.md](DEVELOP.md) · [交互式任务图](issue-dag.html)。采用 Issue-Driven（任务图驱动）与 pstack 双循环验证，接口契约先行。
> [OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md) · [开发提示词](./GOAL_PROMPTS.md) · [全部计划](../plans/v2.2/)。[四端设计与节点目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) · [验收依据](#surface-evidence)。

## 一、顶层架构

### 1.1 系统总拓扑

默认在 Windows 本地办理。需要独立事项队列和集中复核时，由本人选择本机 Docker 自托管。模式切换只改变查看位置。每项工作始终归原实例、原工作区和原数据根。Cloudflare Pages 仅提供合成演示，生产链路不接入 Pages。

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

| 读图路径 | 谁处理请求 | 哪条记录决定结果 |
|---|---|---|
| 桌面在本机处理单票 | Electron 主进程校验来源，交给选定的 Bun Host 或 ServiceOwner。助手读取关联的原件与解析资料、提取字段、复算金额，复核人员选择版本 | 本机保管原件、证据、候选、人工决定和导出回执。只有用户明确选择的材料才可移交已授权自托管实例 |
| B 端组织批次，C 端和手机接单 | 同源入口核验主体。Web API 按成员、工作区和对象投影。图中通往 Authority 的边表示授权委派，浏览器不能直接访问数据库或控制套接字 | 逐票处置、待办、申请和历史结果分别核对版本。当前页面接线和目标操作见第四章 |
| 自托管事项 | 控制器持有开启权，Bridge 仅转发受限命令。Authority 经 Unix Socket 交接 Worker | PG 记录业务与派发，原生卷保留 Task、Submission 与未确认结果。重投只补原凭证 |
| 助手作答与研究 | 当前宿主核验资料、会话和记忆范围。经授权后调用模型、公开检索和记忆服务 | 保存生成时的消息、资料版本、来源快照和审核记录。再次打开原件或召回偏好时复查当前权限 |
| 运行反馈进入评测 | 评测进程使用隔离试验环境，按版本重放并评分。团队侧如何委托评测待验证 | 评测样本、轨迹、评分和发布记录独立保存。导出观测数据不能修改业务台账 |

**部署边界。** 桌面到 Bridge 的 SSH 边代表主进程委托本机控制器执行，渲染页没有 SSH 权限。[现行 Compose](../../deploy/self-hosted/compose.yaml)只定义 Bridge、Authority 和 Agent Worker，PG 复用外部实例。Worker 独占原生卷。Web 为单一工程，HTTPS 入口和 Web API 的生产挂载待验。OA Connector 表示独立受控的处理职责，不据此推定第四个常驻容器。

**异步与回写。** Authority 写入事项派发与申请意图。Worker 经受限通道领取，按原检查点和代次交付。OA Connector 从 PG 发件箱领取已确认意图，先存通知再查原平台实例。处理器核验组织、原费用、版本和序号后，在同一事务内回写申请、原票项、事项与会话投影。原生平台决定审批结果。

### 架构图构建要求

| 检查项 | 约束与核对方法 |
|---|---|
| 单图与画布 | 仅一个 `flowchart TD`。容器、SVG、集群、边标签与留白统一为白色 `#FFFFFF`。宽度上限 1100 px，高度目标不超过 700 px。用本机 VS Code Office 的 Mermaid 引擎核验实际坐标 |
| 层级与方向 | `client` → `gateway` → `service`，其下依次为 `async`、`datastore`、`external`。实线主链无环，各服务均有输入和输出。唯一的 `~~~` 只约束纵向排版 |
| 节点与连线 | 20 个部署单元、存储边界或外部依赖，22 条带动作的业务边。异步与外部调用使用虚线。模型预算、版本校验和事务写回均在所属服务内 |
| 图的适用范围 | 图与四端方案保持相同层级、节点和方向。Figma 原演示的功能架构浮层用于查阅交互，不能充当部署证据。本次未新建 FigJam 文件 |

### 1.2 核心架构铁律

| 约束 | 理由 | 强制执行方式 |
|---|---|---|
| 一笔业务有且仅有一个最终写入者 | 多个客户端可看同一票，不能各自裁决后覆盖 | 命令携带原目标、请求标识和预期版本。冲突后查原状态。服务模式断线不另起本机写入者 |
| 原件只读，补件和版本另存 | 补充说明不能篡改发票或历史证据 | 按文档 ID 和版本定位原件。补件绑定待办。修改产生新候选，接受绑定确切版本，导出另记回执 |
| 单票处理与事项结项分开 | A 缺件时 B 仍可处理。拒绝候选不意味着该票已最终拒绝 | 票组创建后固定。逐票检查处置、在途写入与执行状态。未满足条件时禁止结项 |
| 免登录界面仍执行授权 | 入口决定布局，不能赋予角色。个人会话和团队台账具有不同范围 | 宿主或服务端提供主体。检查 401、撤权、双角色、过期请求、深链和后退缓存。无主体时清空旧内容，进入受限页 |
| 受理、执行、业务确认与交付分别举证 | 网络可能在写入完成后中断 | 保留原请求，先查回执。未确认时禁止盲重发、自动续跑或重复交付。通知和流式事件只触发按原归属刷新 |
| 运行使用已确认的资源版本 | 变更模型、提示词、技能或扩展会影响可复现性 | 记录本次输入、配置与资源版本。后续配置只影响适用的新请求。撤权立即限制后续读取和执行 |
| 评测结果不能代替产品验收 | 分数、报告、真实副作用的证据不同 | 用例隔离运行，核对指标分母、失败项与未评分项。业务动作另查持久回执 |
| 服务在线不授予执行权 | 旧 epoch、卷或主体可能已失效 | 自托管每次重启为 OFF，启用不自动选择旧事项。本人选中且满足准入条件才允许外发 |
| 断线、停用、停止、取消分开 | 操作影响不同层级 | 断线只失去观察；pa.stop 关执行；C24 核对尝试停稳；C10 取消 Work 后只能另建关联事项 |

## 二、存量代码审计与最小改造

本轮核对本地 `main` 的 `15e969b`。索引定位后直接核对 [Preload](../../apps/desktop/preload/index.ts#L240)、[Host](../../apps/host/dispatch.ts#L556)、[Application](../../packages/core/src/application.ts#L303)、[事项服务](../../packages/core/src/personal-agent/invoice-work.ts#L223)和[处置仓储](../../packages/core/src/personal-agent/repository.ts#L1188)。仓储按 requestId 查原操作，核对 expectedRevision、未决条目和接受回执。复用该凭证，不复用桌面工具审批权限。现有 [OA 连接器](../../apps/oa-connector/boot.ts)和[申请事务](../../packages/core/src/oa/claims.ts)已入库。表内编号表示历史依据，不新建任务。

| 缺陷或契约缺口 | 源码证据 | 最小改造 | 验收 | Issue |
|---|---|---|---|---|
| 统一 Web 已建，部分入口仍为占位 | [菜单](../../apps/web/src/navigation/entries.ts#L13) · [页面分派](../../apps/web/src/layout/workspace.tsx#L79) | 在现有工程挂载有依据的组件。保留个人偏好和服务授权 | 对 42 条路由核对标题、可达组件、返回、权限和回执。16 条挂载视图，26 条显示占位 | 06、08、09 |
| 本机与自托管的数据边界 | [组装](../../apps/composition.ts) · [三服务实测](../verification/issue-FM-051/contracts/windows-20261226/results.md) | 本机 SQLite 与自托管 PG 按实例分开。旧 cloud 标识仅作兼容 | Docker 不可用时本机仍能办理。原卷失效时禁止另起写者 | 50～54 |
| 服务恢复可能触发旧任务 | [发现后恢复](../../apps/cloud-runtime-service.ts#L128) · [resume](../../packages/runtime-durable/src/runtime.ts#L1194) | 旧自动调用逐个加许可与原绑定判断。禁止通过历史读取调用 resume | OFF 零派发，补投零推理 | 24、53–55 |
| 原执行协议和物理部署耦合 | [入口](../../apps/cloud-authority-main.ts) · [SSH](../../apps/desktop/main/cloud-ssh-launch.ts) | 退出独立云端部署，保留 cloud_* 协议兼容名、授权与资源检查，远程选项禁用 | 非本机 context 和未登记地址拨号为零 | 07、51、58、59 |
| 只看 Work 不能恢复原执行 | [原生库](../../apps/cloud-runtime-storage.ts) · [业务迁移](../../packages/core/src/storage/migrations/021_personal_agent.sql#L250) | 保留原模型、停止、阶段绑定和旧凭证，按实例查证 | 异主、缺卷和孤儿引用只读阻塞 | 11、52、53、59 |
| Web 仍显示登录提示和组织切换 | [首屏](../../apps/web/src/main.tsx#L33) · [成员切换](../../apps/web/src/auth/member-switcher.tsx#L72) | 按确认稿移除登录、注册、退出和账号切换 UI。保留后端成员、CSRF 和对象权限 | 401 不弹登录页，撤权后列表、计数、来源及深链不可读 | 06、08～10 |
| 申请入口与组件能力存在差异 | [路由](../../apps/web/src/layout/approval-workspace.tsx#L45) · [申请编辑器](../../packages/ui/src/oa-applicant/claim-editor.tsx#L163) · [团队台账](../../packages/ui/src/oa-finance/approval-ledger.tsx#L130) | 补获准来源选择和连接参数，按角色装配按钮。不得将模拟决定接入生产 | 本人原单可查，送审一次。转交后旧对象失效。独立管理员才可停写 | 62、68、71～73、76 |

### 前端复用边界

[事项入口](../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/widgets.js)、[票面复核](../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/desk.js)和[关联回写](../Flowmate-Cloudflare-Pages-v2.2.8/assets/invoice/bridge.js)提供四端对照。端侧复用交互与样式，按[申请界面](../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/ui.js)、[绑定投影](../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/link.js)与[平台回放](../Flowmate-Cloudflare-Pages-v2.2.8/assets/oa/replay.js)核对状态。真实审批不提供本地模拟决定。用外部虚构样票另测 200 元未税加 18 元税额。合计 200 元时阻止确认，修正到 218 元再人工复核。复核退回只建补件，票号、销售方或金额变更后重做复核。

| 责任 | 数据与事件 | 工程及验证 |
|---|---|---|
| 共享展示 05 | PanelFrame、表格、票据状态、引用、确认框接收有类型 Props 和语义回调。无密钥、无直接服务写入 | React 19.3.0 与现有 TypeScript 优先。至少两个正式入口实测通用性再提取，公共主题与导出单一所有者 |
| 桌面 07、56 | Renderer 管选择与草稿，Preload 白名单传递。本机控制器核实例与许可。文件、设备、凭据仅宿主操作 | [Electron 构建](../../electron.vite.config.ts) · [打包](../../electron-builder.yml)。连接变化释放 IPC 订阅，不能自动恢复 |
| 统一 Web 06 | [单一构建](../../apps/web/package.json)、[同源服务入口](../../apps/web-api/src/entry.ts#L23)。宽屏与窄屏共享契约，B、C 和手机分路由 | Vite 仅提供开发界面。API 不得回退为 HTML。按视图拆包，隔离旧请求，实机核对浏览器导航、触控与弱网 |
| 每个功能责任人 | 数据按主体、位置与对象版本保存。草稿和展示状态归当前页面。在途写入查原键，读取切页可取消 | 逐项定位见 Issue 第二章。先测试最小可观察行为，再用实际终端验收；性能取同负载冷热基线，不因分层加入新依赖 |

[静态站](https://flowmate.yycai.top/)的 HTML、样式与可复用矢量素材用于 1:1 视觉和交互对照。按作用域迁移，保留 React、TypeScript 和现有工程入口。演示脚本、IndexedDB、模拟审批、身份切换和重置只在参考环境运行。设计中保留正式源码已有能力，新增能力以已确认需求为依据。

## 三、统一核心设计

### 3.1 统一入口与数据契约

**同一笔业务由同一份记录裁决。** 客户端提交命令，宿主核验身份、目标、权限与版本。读取页面只查询获准的状态。来自模型的文字、页面提醒和网络超时都不能替代业务回执。下文区分现有接口和目标约束。

**批次 07 的跨端交接。** 下表沿用历史两票验收数据。新版 Figma 工作台另以 A-001 已接受、B-002 待补开场。两者独立初始化，不按演示编号合并。

| 步骤 | 发起方与操作 | 写入者与证据 | 其他终端如何接续 |
|---|---|---|---|
| 1. 固定票组 | B 端登记 A-001、B-002，核对原件与解析版本后创建事项 | 企业协作宿主保存资料引用、事项、条目、目标和创建回执。缺解析或已撤权的材料不得静默纳入 | 桌面联机打开同一事项。后补的新票另建事项，不扩大原票组 |
| 2. 逐票核验 | Agent 核对金额和销售方。A 的 100 + 13 = 113，B 的 200 + 26 = 226 | 运行时分别留存工具证据与检查点。A 缺销售方税号，业务宿主生成待办 71。B 有候选，仍待人工决定 | B 端查总额 339 和税额 39。此时若两票均未接受，可交付金额为 0。C 端只见指派给本人的待办 |
| 3. 补料并查回执 | 经办人在 C 端或手机读取原件，提交销售方税号、来源或授权材料。严禁挪用购买方税号 | 按原待办保存独立说明。响应中断时展示“结果待确认”，按原操作查询。无最终证据前不得生成第二次提交 | 另一获准终端查询同一操作。B 端能看见已收补件，不能读取经办人的私人草稿 |
| 4. 核验续跑资格 | 负责人核对旧尝试、停止回执、权限、预算、材料和审批 | 协调器只推进符合条件的条目。缺条件时记录阻塞原因，不把补件保存当作重新启动命令 | A 可从核实后的步骤继续。B 的已完成核验和已保存候选不重复执行 |
| 5. 人工裁决与处置 | 复核人比对原件、证据和当前版本，保存修改，再明确接受或拒绝 | 接受产生原始决定记录。事项需引用该票对应版本的接受凭据。最终拒绝或排除另填原因 | 若仅 B 被接受且仍有导出权限，示例可交付金额为 226。A 仍待办时，整批不能结项 |
| 6. 交付与结项 | B 端核对每票处置及在途写入。C 端或手机查询本人可领版本 | 业务宿主检查最终处置、执行收口和当前权限。导出副本另有产物标识和记录 | 已保存、已接受、可领取、已导出分别展示。未承诺自动财务入账 |

上述金额是固定样例的验收口径。候选金额只统计每票当前有效候选一次，不能叠加历史版本。可交付金额按有权交付的接受版本统计。若人工修改金额与票面不一致，先标出差异，不能静默改变原件或汇总口径。

**身份、对象与状态所有权**

| 对象与定位 | 有权修改的一方 | 约束、读取与失效 |
|---|---|---|
| Organization、User、Workspace | 可信宿主或服务端会话核实主体与成员关系。目标宿主绑定可用工作空间 | 组织规定业务可见范围，个人工作区组织私人会话。自托管 `workspaceId` 不能直接充当登录用户或文件夹。切换主体后重验搜索、计数、导出和订阅 |
| Document、Job、Candidate | 资料库保存原件 ID、版本和解析关联。复核服务持有任务、候选 ID、序号及人工决定 | 原件只读。同名文件不能作为关联主键。候选可多版，接受必须指向确定版本。隐藏列表项、撤销模型读取和删除原件是三种操作 |
| Work、Item、Todo、Attempt | 事项所有者维护 `workId`、`itemId`、`todoId`、尝试 ID 和修订号 | 逐票区分待补、待查、可续跑、待复核与最终处置。停止尝试保留事项。取消事项保留既有证据。每个待办须限定办理主体 |
| Folder、Session、Message | 目标目录宿主按 `orgId + userId + folderId` 核验归属。再通过 `sessionId` 定位消息 | 文件夹只做一级。名称经 NFKC 规范化、去首尾空格，同一用户内不重名，最多 32 字符。改名保留 ID，同名重建使用新 ID。会话归档或删除解除当前绑定 |
| 草稿、焦点、面板位置 | 客户端保存未提交输入和展开状态 | 草稿按主体、目录与会话寻址。只切功能时保留。取消新建不改原选择。手机返回不卸载已绑定助手。恢复时先验权，不默认同步私有草稿 |
| WorkspaceContext、Input、Run | 应用在输入受理时固定业务引用。运行时持有 `inputId`、`runId`、预算与检查点 | 业务页焦点不决定发送目标。拒绝过期发送。受理后切页仍归原运行。撤权后停止向旧视图投递，禁止改投新会话 |
| ToolCall、Receipt、Artifact | 工具执行器记录调用与脱敏参数。业务宿主提交执行副作用与回执 | 按原请求、工具调用和版本查询。接受凭据、导出记录、补料回执不可互换。重复请求意图不一致时拒绝 |
| Memory、Source、Report | 原有记忆按 Session 或 Work 绑定。研究任务拥有计划版本、采集快照、审核结论与报告版本 | 偏好仅限本人本目录，保存来源会话、来源消息和确认时间。报告保留原生成证据，打开原文仍须复核授权 |
| 配置与评测 | 配置所有者发布新版本。评测侧保存数据集、试验、执行器、评分器和反馈版本 | 历史运行不随默认配置重算。重评生成新结果。反馈经脱敏与审核后才可进入回归集 |

**已有接口及其生产接入点**

- [桌面主进程](../../apps/desktop/main/index.ts#L2158)经 [Host 分发](../../apps/host/dispatch.ts#L1174)把普通 `submit_session_input` 交给 [Application](../../packages/core/src/application.ts#L726)。[SessionService.submitInput](../../packages/core/src/sessions/service.ts#L109) 的签名为 `submitInput(raw: SessionInputRequest, control?: AgentControl): Promise<Result<SessionInputAccepted>>`。返回 `inputId`、`sessionId` 和 `runId` 仅表示受理。遇到 `input_processing_unconfirmed`，先按原会话和 `clientSequence` 或 `inputId` 查询。
- [事项契约](../../packages/contracts/src/personal-agent.ts#L91)的 `InvoiceWorkSupplementRequest` 要求 `workId`、`itemId`、`todoId`、`requestId`、`expectedRevision`，并提供说明或材料。查询使用 `InvoiceWorkQueryOperationRequest` 的 `supplement` 分支。续跑另验 `expectedAttemptId`。接受处置需要 `candidateRef` 与原 `acceptRequest` 一致。不能把待办 71 当成所有组织通用的提交地址。
- [复核服务](../../packages/core/src/invoice-edit/service.ts#L49)按请求校验并提交决定。`InvoiceCandidateDecisionResponse` 含候选、任务和工作区快照。[InvoiceExportReference](../../packages/contracts/src/invoice.ts#L213)另含产物标识、候选、格式和长度。浏览器只应收到获准读取的内容或引用，不直接暴露宿主相对路径。
- **Web 目录契约。** 沿用已确认的目录契约，以 `/api/v1/me/folders` 为目录入口。由服务端会话派生组织和用户。创建及确认写入带 `Idempotency-Key`，变更带 `If-Match`。创建成功返回 201 后再切换。删除返回 202 和操作号，旧目录先失效。无权与不存在均为 404，重名 409，版本冲突 412，非法名称 422。这些接口未在生产网关验证。
- **回答与流式事件。** 目标消息按版本保存 `messageId`、`sessionId`、角色、时间和有序 `blocks[]`。保留模型、真实耗时、用量、可公开步骤、脱敏工具记录及来源引用。缺失信息显示不可用。客户端按主体、目录、会话和运行检查事件，断线后按原标识查持久结果。打开旧回答不调用模型重算。

#### 接口契约与适配规则

**事实边界。** 原有契约已确认，本轮差异待确认。v1 部分保留既有协议目标。v2 以 [Web 分派](../../apps/web-api/src/entry.ts#L37)、[OA 请求契约](../../packages/contracts/src/oa-claim.ts)和各处理器为准。服务已实现、外壳已挂载与生产可达分开判定。FM-022.01 等是文档定位符，运行时采用业务 ID 和原请求键。不得把 Web DTO 原样转发宿主。

**协议与所有权。** [FM-004 实验](../verification/issue-FM-004/contracts/windows-20261226/results.md)中同进程与独立委派三轮热提交 p95 分别为 3.5～4.0 ms 和 3.4～3.9 ms，恢复慢样本随先测组变化。单机可共同重启时优先保留同进程的两个职责，需要独立故障隔离时再评估委派。免登录接入另比较复用 `/api/v1/me` 与同源首屏注入，两者都必须逐请求复权，尚未选定。

| 边界 | 调用及归属 | 成功、冲突与恢复 |
|---|---|---|
| Web → 同源入口 | `GET /api/v1/me` 返回 `orgId,userId,roles,expiresAt`。读取 `X-Flowmate-CSRF`，OA 授权成功才返回 `X-Flowmate-Workspace`。业务写入校验会话、Origin 和 CSRF | 服务端从 `__Host-flowmate` 会话解析主体。[实际校验](../../apps/web-api/src/entry.ts#L53)拒绝伪造角色和越界对象。现有身份接口保留，目标界面不暴露登录或组织切换 |
| Electron → Main → Host | [Preload](../../apps/desktop/preload/index.ts#L430) 按白名单暴露 `window.flowmate` 和独立的 `window.approvalQuery`。主进程复查窗口、组织、角色和连接代次 | [审批桥](../../apps/desktop/main/index.ts#L1097)只允许财务台账、详情、票据追踪、事项详情和有条件的原单核验。禁止在此桥发起、修订、代批或设置连接 |
| 受理 → Application | 09 提供通用受理与查证，10 提供对象判定，11 协调唯一存储入口。业务写入者拥有最后决定。 | 状态变更按旧修订条件更新，成功影响一行。事件只在提交后发布，回执与领域记录同事务或使用已有可恢复投递机制。未知结果禁止换键再次写入。 |
| Runtime → Tool | 运行绑定主体、会话、资料版本、授权工具集、预算及原尝试。工具调用须绑定调用号，执行后确认凭据。 | 读工具不得写候选。写工具、设备动作和审批分别有独立回执。停止确认前不释放占用。运行状态只可从原执行所有者读取。 |
| 外部适配 | 12 解析、33 记忆、36 搜索、38 模型、44 评测、47 观测导出均通过受信宿主。前端提交别名，密钥只在宿主解析。 | 端点失效时停用相应能力，不自动换租户、引擎或生产端点。区分缺凭据、请求被拒与已发送结果未知。第三方回包不直接决定业务版本。 |

**字段记法。** 路径中花括号项必填，按单独路径段编码。字段写作 `名称:类型`，缺省必填且不允许 null。`?` 在字段名后表示可省略，`~` 在类型后表示可为 null，`[]` 表示同一类型的数组。小写值表示字符串字面量，斜线分隔枚举。只接受列明的字段。文中内部端口用“输入 → 成功值”简写，现有异步服务仍按源码使用 Promise 与 Result，不把简写复制为新导出。无输入或 204 以短横线表示。GET、DELETE 的输入走查询字符串，整数与布尔值按十进制和 true/false 解析。其他操作使用 UTF-8 JSON。无请求体不设 Content-Type。上传与二进制下载、SSE 是明确例外。

- 路径参数默认 Id。`requestId clientMessageId operationId promptId skillId extensionId instanceId executionId sampleId` 为 Key，`version` 为 Ver，`purpose` 为 Purpose。主体与外部标识不做数值强转。S2、B-002、E-40 等样例标签不能当作数据库主键。
- v1 的 Page 展开为 `cursor?:Cursor limit?:Limit`，首页不传 cursor。列表按更新时间和 ID 倒序稳定翻页，消息及事件按服务端提交顺序正序。无更新时间的列表按稳定 ID 排序。过滤、主体或目标变化后重置游标。next 为 null 时终止。未指定的可选字段不执行变更，默认无筛选。
- v1 业务写入按端点要求携带 `Idempotency-Key`。有版本条件时用 `If-Match: "1"` 对应对象修订。鉴权与只读请求按各自协议处理。不得假设每个读取接口都返回 ETag。v2 的 K、KV 规则见下表。
- 先重验身份与资源，再查原意图，最后判断新写入的版本。相同主体内请求号不跨操作复用。比对原操作、目标 ID、提交版本、有效负载及材料引用的真实字段。相同意图返回原状态及回执；不得以新版本覆盖原决定。不同意图返回 409。查证仍未知时显示待查，不自动重新发起。查询权不延长原授权。
- `requestId` 标识客户端意图，`operationId` 标识服务端操作。[通用查回](../../apps/web-api/src/dispatch.ts#L16)使用 `GET /api/v1/operations/{requestId}`。[待办补料](../../apps/web-api/src/supplement/handler.ts#L24)使用 `GET /api/v1/works/{workId}/operations/{requestId}`。OA 送审按 FM-069 查询，三种回执不可互换。
- SSE 断线后按已确认序号续读。通用操作的 `/events?after=` 和 [会话事件](../../apps/web-api/src/messages/handler.ts#L24)按 v1 规则读取，OA 的 `/stream?afterSeq=` 仅提示申请变化。乱序不覆盖，缺序查持久详情，失权断流。

**错误投影。** 按接口解析 JSON。通用 [failure](../../apps/web-api/src/dispatch.ts#L12) 返回 `code,traceId,requestId,retryable`，领域错误可另带安全提示。UI 不依赖必有的 message 字段。禁止回显原件、凭据、服务器路径和内部堆栈。

| HTTP / code | 条件 | 客户端与业务行为 |
|---|---|---|
| 400 invalid_request / 422 invalid_input | 协议解析失败 / 类型、枚举、缺字段或业务校验失败 | 无业务写入，修正原输入后再提交 |
| 401 unauthenticated / 403 forbidden | 主体失效或动作未获准 | 清空受限内容。401 静默复核，无法确认时原位重试。403 隐藏无权对象，禁止以重试提升权限 |
| 404 not_found | 对象不存在、异主、指派或引用权限已撤销 | 统一文案及响应结构，清除不可读缓存 |
| 409 intent_conflict / duplicate_name / state_conflict | 同键不同意图、同主重名或目标状态不允许 | 不得覆盖原回执，查当前状态。stop_unconfirmed 归入状态冲突并回查 |
| 412 stale_revision / 428 revision_required | 修订不匹配 / 必要条件头缺失 | 保留草稿并重读。旧回执重放先按原意图判断 |
| 413 too_large / 415 unsupported_media | 材料超限或形式不支持 | 无有效材料绑定 |
| 429 rate_limited / 503 unavailable | 限流、依赖不可用或提交结果不明 | 按服务提示退避。写入结果未知时先查原键，不能从 retryable 直接推导可重发 |
| 504 outcome_unknown | 超时、输入处理或传输结果不确定 | 只重试查询，retryable 为 false。连接直接断开时客户端进入同样的待查状态 |

**类型与复合对象。** 以下是本版审阅的 Web 投影及内部端口记法。正式开发复用现有校验器，领域对象的额外必填字段由适配器提供。时间以服务端为准，成本与使用量缺失不补零。

| 类型 | 语义与约束 |
|---|---|
| `Id` | 正安全整数 1..9007199254740991。领域主键只在获准范围内解释，page 为从 1 开始的显示页。 |
| `Rev` | 0 至最大安全整数。用于修订号、计数、字节、序列位置或毫秒。各对象修订不可互换。 |
| `Key` | 不透明非空字符串，1–128 字符。路径只传编码后的单段；操作号、资源别名和业务 ID 不互换。executionId 限字母数字开头，后续可含点、下划线与连字符。 |
| `Time` | 含时区的 ISO 8601 字符串，服务端产生。示例用 UTC。 |
| `Text` | 非空 UTF-8 文本，最多 22,000 字节。仅允许输出经授权的业务内容。 |
| `Note` | 补料说明，可空字符串。按现有 text 双重限制，最多 22,000 个 UTF-16 单元且最多 22,000 个 UTF-8 字节。 |
| `Prompt` | 非空，最多 65,000 UTF-8 字节。消息正文不得仅含空白。 |
| `Reason` | 去除首尾空白后 1–256 字符。最终拒绝或排除在现有内部契约可达 2,048；Web 首版采用更窄输入，历史值不得截断。 |
| `Title` | 去首尾空白后 1–256 字符的显示名。Name 是目录专用约束。 |
| `Name` | NFKC 后去首尾空白，1–32 字符。重名范围限同组织与本人。 |
| `Ver` | 非空原件版本字符串，最长 512 字符。不得按文件名回推版本。 |
| `Cursor` | 服务端不透明页游标，1–512 字符，绑定主体、过滤条件与排序。末页 next=null。 |
| `Limit` | 1–100 整数。建议缺省 20，超界拒绝，不静默放大。 |
| `Role` | 受信成员角色标识字符串，沿用身份源，不由页面写入。操作表角色指所需能力，不能凭显示名授权。 |
| `Engine` | 枚举 native / openviking。策略指定新绑定的默认提供方。 |
| `Purpose` | 枚举 chat / execution / scoring。普通对话、业务执行、隔离评分各自绑定。 |
| `Format` | 枚举 json / csv / markdown。下载校验实际格式与产物版本。 |
| `Cell` | 字符串，最多 1,024 字符。原件缺失可为空，不得用 0 代替空值。 |
| `Origin` | 原明细行的非负整数索引或 null，新行使用 null。 |
| `Money` | 十进制定点字符串，CNY 样例保留两位小数。金额与币种同行或取同页 totals.currency，禁止二进制浮点汇总。 |
| `Currency` | 三位大写币种代码，示例 CNY。不同币种分别查询。 |
| `Ratio` | 0 至 1 的有限数。坐标相对于原页左上角，x+width、y+height 均不得超过 1。 |
| `Sample` | 字符串 S57–S73，必须与授权技能及版本映射一致。 |
| `Secret` | 获准身份源的一次性凭证，仅回调传输，限于提供方规定的格式和有效期。不得记录明文。 |
| `File` | multipart 中的一份原始文件。类型和大小遵守实际接收端约束，超限 413、类型不支持 415；解析原型未选型前不宣称容量。 |
| `Binary` | 实际下载字节流，Content-Type 取已核验 MIME，按授权发放且禁止外泄宿主路径。示例仅表示测试字节。 |
| `Path` | 隔离环境本地路径，只在内部验证接口使用，禁止进入 Web 响应。 |
| `Principal` | 内部可信上下文 orgId:Key userId:Key roles:Role[]。源自会话，不接受请求体覆盖。 |
| `Size` | 内部视口 width:Id height:Id，单位 CSS 像素。 |
| `Bool` | JSON 布尔值。True、False 为相应布尔常量。Empty 表示固定空数组。 |

| 复合类型 | 字段 |
|---|---|
| `Membership` | `orgId:Key roles:Role[]` |
| `Operation` | `requestId:Key operationId:Key state:pending/committed/rejected/unknown resourceId:Key~ code:Key~` |
| `Notice` | `sequence:Id requestId:Key operationId:Key state:pending/committed/rejected/unknown` |
| `Doc` | `id:Id version:Ver` |
| `Material` | `document:Doc name:Title state:pending/ready/failed` |
| `Box` | `x:Ratio y:Ratio width:Ratio height:Ratio` |
| `Candidate` | `candidateId:Id jobId:Id sequence:Id state:pending/accepted/rejected total:Money currency:Currency` |
| `Draft` | `fields:Fields lines:Line[] notes:Cell[]` |
| `Fields` | `invoiceNumber:Cell issueDate:Cell sellerName:Cell sellerTaxId:Cell buyerName:Cell buyerTaxId:Cell currency:Cell netAmount:Cell taxAmount:Cell totalAmount:Cell` |
| `Line` | `description:Cell quantity:Cell unit:Cell unitPrice:Cell netAmount:Cell taxRate:Cell taxAmount:Cell totalAmount:Cell` |
| `Artifact` | `artifactId:Id candidateId:Id format:Format bytes:Rev createdAt:Time` |
| `LedgerItem` | `jobId:Id candidateId:Id~ invoice:Money tax:Money deliverable:Money` |
| `Totals` | `currency:Currency invoice:Money tax:Money candidate:Money deliverable:Money` |
| `Execution` | `kind:accepted/queued/pending-boundary/existing/waiting/blocked authorizationAccepted:Bool attempt:Attempt~` |
| `Attempt` | `attemptId:Id runId:Id~ runtimeLinked:Bool` |
| `Work` | `workId:Id revision:Rev attemptId:Id~ closed:Bool` |
| `Item` | `itemId:Id document:Doc state:pending/running/waiting/review/disposed` |
| `Todo` | `workId:Id itemId:Id todoId:Id revision:Rev state:open/submitted/closed` |
| `WorkReceipt` | `workId:Id requestId:Key revision:Rev receivedAt:Time operation:supplement/continueWork/disposeItem/cancelWork inputId?:Id itemId?:Id todoId?:Id saved?:True execution?:Execution disposition?:accepted/rejected/excluded cancelled?:True` |
| `Approval` | `actionId:Id attemptId:Id kind:browser/desktop state:pending/approved/denied/expired` |
| `Decision` | `kind:accepted/rejected/excluded decisionRef?:Key reason?:Reason` |
| `Folder` | `id:Id name:Name rev:Rev sessionCount:Rev memoryCount?:Rev` |
| `Session` | `sessionId:Id title:Title archived:Bool updatedAt:Time rev:Rev` |
| `Accepted` | `inputId:Id sessionId:Id runId:Id` |
| `Delta` | `sequence:Id folderId:Id sessionId:Id runId:Id kind:delta/finished/failed text?:Text` |
| `Message` | `messageId:Id sessionId:Id role:user/assistant createdAt:Time rev:Rev blocks:Block[] model:Key~ elapsedMs:Rev~ usage:Usage~ publicSteps:Step[] toolCalls:Call[] sourceRefs:Citation[]` |
| `Block` | `kind:heading/text/table/list/quote text?:Text rows?:Row[]` |
| `Row` | `cells:Cell[]` |
| `Step` | `label:Title stepDurationMs:Rev~` |
| `Usage` | `totalTokens:Rev` |
| `Citation` | `sourceId:Id document:Doc page:Id start:Rev end:Rev` |
| `Memory` | `memoryId:Id rev:Rev text:Text source:Source consentAt:Time` |
| `Source` | `kind:manual/message sourceSessionId?:Id sourceMessageId?:Id` |
| `Report` | `reportId:Id planId:Id revision:Rev state:partial/pending/approved/rejected` |
| `Claim` | `text:Text citations:Citation[] callId:Key` |
| `Profile` | `profile:Key purpose:Purpose model:Key rev:Rev` |
| `PromptVersion` | `version:Key body:Prompt rev:Rev` |
| `Skill` | `skillId:Key version:Key state:ready/partial/unavailable required:Key[] optional:Key[]` |
| `Call` | `callId:Key tool:Key state:running/done/failed elapsedMs:Rev~ input:Text~ output:Text~` |
| `Extension` | `extensionId:Key enabled:Bool instanceId:Key~ state:running/stopping/released rev:Rev` |
| `Child` | `childId:Id state:running/stopping/stopped/done remaining:Rev rev:Rev` |
| `Activity` | `eventId:Id runId:Id sequence:Id occurredAt:Time label:Title` |
| `Evaluation` | `executionId:Key datasetId:Key datasetVersion:Id rev:Rev state:queued/running/stopping/stopped/completed/failed` |
| `Metric` | `name:Key numerator:Rev denominator:Rev unit:Key direction:higher/lower coverage:Ratio state:scored/timeout/unscored/na` |
| `Recall` | `memoryId:Id text:Text sourceSessionId:Id~` |

- Decision 采用互斥分支。accepted 只带 decisionRef；rejected 或 excluded 只带 reason。Source 的 message 分支必须带来源会话和消息，manual 禁止提供两者。Block 的 table 分支使用 rows，其他分支只用 text。消息缺失的列表为空数组。
- WorkReceipt 共有前五个必填字段。supplement 另需 inputId、itemId、todoId、saved 和 execution；continueWork 另需 execution；disposeItem 另需 itemId 和 disposition；cancelWork 另需 cancelled。禁止出现别的分支字段。Execution 在 accepted、queued、pending-boundary 时 authorizationAccepted 为 true，前三种及 existing 须有 attempt。waiting、blocked 不授予新执行授权。
- Draft 使用 [InvoiceFormDraftSchema](../../packages/contracts/src/invoice.ts)。fields 全部键必传，lines 至多 200，notes 至多 20，每项长度按 Cell。日期、金额和税额还需领域校验。引用 start 包含、end 不包含，按该版原始文本的 UTF-16 单元定位。
- 领域请求复用 [InvoiceWorksApi](../../packages/contracts/src/personal-agent.ts)，DTO 只提供外部必需子集，事项载荷上限 262,144 UTF-8 字节。原回执、执行原因、原接受参数、宿主相对路径和长期记忆服务地址均不直接暴露给 Web。各端能力以明确授权为限。
- 31 通过 30 的提交记录查消息，32 和 34 按原操作号查清理结果。06 负责外壳，08 校验主体。既有身份能力不要求新版保留登录设置。

**隔离验证记录。** 同一补件输入直接传入原始 Schema 会因缺少路径与修订被拒，映射后通过。旧示例 note / materialIds 被拒，text / materials 的纯文字与带版本材料均通过。21 项现有 Zod 断言覆盖补件、回执、续跑、决定、导出和输入受理。SQLite 内存实验按序提交、重放、改意图、旧修订、异主、异组织，得到 saved、replay、conflict、stale、deny、deny，最终一个回执、修订 2。优先保留现有 Zod 与薄适配层。此处仅验证结构和顺序模拟，没有真实并发、身份源或生产服务验收。

- WorkMemory 为受限投影 `memoryId:Id workId:Id phaseId:Id itemId:Id text:Text scope:work/location rev:Rev`。区别于文件夹的 Memory，禁止按同名目录跨实例召回。Web 由受信业务入口映射获准命令，不能下发 PG、SSH、设备或 OpenViking 管理凭据。
- 原 v1 投影共 110 个 Method + Path，按 [接口索引](DEVELOP.md)逐项定位。保留旧 101 条，增设事项改名、授权与本人读取、事项记忆。实际受权复核按对象和动作核对，不因 C 端或手机可见就默认授予接受权。

<a id="oa-api"></a>

#### 企业 OA 的受理与回写

[总方案 §1.5](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) 给出 FM22-01 至 08 的交付顺序。[专项 §5 至 §8](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)约束平台协议、失败处理和试点。以下 22 项 v2 契约对应现有处理器。`approvals` 的可选依赖按部署装配，缺少对应处理器不会自动提供相应能力。正式决定只在原生平台办理。

- **入口。** 同源网关先核组织、成员、工作区与权限。v2 的对象 ID 使用 [OperationKey](../../packages/contracts/src/operation-envelope.ts#L3) 对应的受限字符串，禁止以展示别名推导真实 ID。JSON 为默认载荷。上传可用单文件 multipart。浏览器和设计稿不持有平台凭据。
- **条件。** K 要求 `Idempotency-Key`。KV 同时要求带双引号的 `If-Match`。预览、确认、修订的正文还须传匹配的 `expectedRevision`，修订另校验 `expectedSeq`。同主体同键同意图查原回执，换意图冲突。连接版本、票面版本与申请版本分别取值。
- **数据。** `Id,Text,Cursor` 为字符串，`Ticket` 为服务端签发的限时 UUID，`Rev` 为正安全整数，`Seq` 为非负安全整数，`?` 表示可选，`~` 表示可为 null。Provider 限 `feishu`、`dingtalk`。金额为人民币分，展示时除以 100。正式 `purpose` 和修订 `reason` 去首尾空白后为 1～1000，演示审批意见另限 200 个 UTF-16 单元。
- **状态。** 草稿 DRAFT 经本人确认后写 QUEUED，领取时转 SENDING，唯一实例确认后为 PENDING。结果不明进入 UNKNOWN，不能唯一匹配则 HOLD。只有详情核实后进入 APPROVED、REJECTED 或 CANCELED。后两者修订生成新版本。已通过又撤销转 HOLD 并通知财务。审批不触发付款、记账、旧任务续跑或记忆提取。

| 契约与用途 | 方法及路径 | 角色与条件 | 请求 | 成功 | 异常与副作用 |
| --- | --- | --- | --- | --- | --- |
| FM-062.01 · 登记原件 | `POST /api/v2/workspaces/{workspaceId}/invoices` | 本人或财务 · K | `file:File 或 originalId:Id` | `201 invoiceId:Id documentVersion:Rev state:registered` | 单文件 PDF、PNG 或 JPEG，最大 10 MiB。413 超限，415 空文件或类型不符 |
| FM-062.02 · 人工复核 | `POST /api/v2/workspaces/{workspaceId}/invoices/{id}/reviews` | 复核员 · KV | `decision:ACCEPT/RETURN amountMinor:Int taxMinor:Int seller:Text number:Text reason?:Text` | `201 reviewId:Id dispositionRequestId?:Id workId?:Id` | 422 价税不符。RETURN 只返回复核编号。ACCEPT 核对原票并查处置凭证 |
| FM-062.03 · 原票追溯 | `GET /api/v2/workspaces/{workspaceId}/invoices/{id}/trace` | 可见成员 · — | `documentVersion?:Rev` | `200 workId?:Id itemId?:Id claimId?:Id stateSeq:Seq allowed:Action[] state?:pending` | 404 不可见，缺绑定标待查，禁止按金额联想 |
| FM-062.04 · 最小交接 | `POST /api/v2/workspaces/{workspaceId}/oa/transfers` | 本人授权 · K | `transferId:Id documentVersion:Rev dispositionRequestId:Id workId:Id itemId:Id` | `201 receipt:Id expenseId:Id` | 409 同键不同快照，未确认不能申请 |
| FM-062.05 · 查询交接 | `GET /api/v2/workspaces/{workspaceId}/oa/transfers/{transferId}` | 本人 · — | `无` | `200 state:accepted receipt:Id` | 404 未证实，不重复上传 |
| FM-064.01 · 查询可用连接 | `GET /api/v2/workspaces/{workspaceId}/oa/capabilities` | 当前成员 · — | `provider?:Provider` | `200 templates:Id[] provider:Provider read:Bool send:Bool checkedAt:Time` | 403 失权，禁返密钥 |
| FM-064.02 · 只读探测 | `POST /api/v2/workspaces/{workspaceId}/oa/connections/{id}/check` | 管理员 · K | `configRef:Id` | `200 identity:Bool schema:Bool events:Bool quota:Int` | 503 依赖不可达，仅记录探测时间 |
| FM-064.03 · 设置许可 | `PATCH /api/v2/workspaces/{workspaceId}/oa/connections/{id}` | 管理员 · KV | `read:Bool send:Bool scope:Id[] revision:Rev` | `200 revision:Rev read:Bool send:Bool` | 412 陈旧修订，停写立即生效 |
| FM-064.04 · 读取配置范围 | `GET /api/v2/workspaces/{workspaceId}/oa/connections/{id}/templates` | 获准成员，按本人映射 · — | `provider:Provider` | `200 templates:Id[] fields:Field[] binding:active/missing` | 403 非成员，绑定只返回本人可见状态 |
| FM-067.01 · 核对原单 | `POST /api/v2/workspaces/{workspaceId}/oa/claims/{id}/reconcile` | 本人或财务 · KV | `revision:Rev` | `202 operationId:Id state:QUEUED` | 409 already_queued 复用核验任务。只核对原单，不重发 |
| FM-067.02 · 异常核验 | `POST /api/v2/workspaces/{workspaceId}/oa/exceptions/{claimId}/resolve` | 两名不同的获准财务人员 · KV | `evidenceId:Id revision:Rev` | `200 state:HOLD/PENDING` | 只接受最新匹配证据。同人重复拒绝，旧证据 409 |
| FM-068.01 · 申请草稿 | `POST /api/v2/workspaces/{workspaceId}/oa/drafts` | 本人 · K | `workId:Id itemId:Id dispositionRequestId:Id provider:Provider purpose:Text` | `201 claimId:Id sessionId:Id revision:Rev amountMinor:Int` | 409 费用占用，422 未处置 |
| FM-068.02 · 核实预览 | `POST /api/v2/workspaces/{workspaceId}/oa/drafts/{id}/preview` | 本人 · KV | `expectedRevision:Rev` | `200 confirmation:Ticket expiresAt:Time amountMinor:Int` | 412 模板已变，重读快照 |
| FM-068.03 · 提交意图 | `POST /api/v2/workspaces/{workspaceId}/oa/drafts/{id}/confirm` | 本人 · KV | `expectedRevision:Rev confirmation:Ticket` | `202 operationId:Id state:QUEUED` | 403 许可关闭，412 已过期，禁止排队 |
| FM-069.01 · 查回原操作 | `GET /api/v2/workspaces/{workspaceId}/oa/operations/{operationId}` | 本人或获准财务 · — | `无` | `200 operationId:Id state:State instanceId?:Id` | 404 不可见，无创建副作用 |
| FM-069.02 · 按键找回 | `GET /api/v2/workspaces/{workspaceId}/oa/operations/by-key` | 本人 · — | `key:Id` | `200 operationId:Id state:State instanceId?:Id` | 404 待核实，先匹配此固定路由 |
| FM-071.01 · 查询台账 | `GET /api/v2/workspaces/{workspaceId}/oa/claims` | 可见成员 · — | `provider?:Provider state?:State cursor?:Cursor` | `200 items:Claim[] next:Cursor~` | 每页最多 50 条。无权者不可见，不能按本页数推断全量 |
| FM-071.02 · 审批详情 | `GET /api/v2/workspaces/{workspaceId}/oa/claims/{id}` | 可见成员 · — | `revision?:Rev` | `200 claimId:Id revision:Rev state:State stateSeq:Seq history:Event[]` | 旧版只返回该版历史。仅财务且有可读意见引用时投影原文 |
| FM-071.03 · 修订补件 | `POST /api/v2/workspaces/{workspaceId}/oa/claims/{id}/revise` | 本人 · KV | `expectedRevision:Rev expectedSeq:Seq reason:Text` | `201 claimId:Id revision:Rev stateSeq:Seq state:DRAFT itemId:Id sessionId:Id` | 409 非已核实驳回或撤回。保留旧版 |
| FM-071.04 · 回读绑定 | `GET /api/v2/workspaces/{workspaceId}/oa/sessions/{sid}/claim` | 会话与申请均可见 · — | `无` | `200 claimId:Id stateSeq:Seq revision:Rev state:State` | 404 不可见，禁止按名称重绑 |
| FM-071.05 · 补查历史 | `GET /api/v2/workspaces/{workspaceId}/oa/claims/{id}/events` | 可见成员 · — | `afterSeq:Seq cursor?:Seq` | `200 events:Event[] next:Cursor~` | 409 序号缺口，重取快照 |
| FM-071.06 · 授权通知 | `GET /api/v2/workspaces/{workspaceId}/oa/stream` | 当前成员 · — | `afterSeq?:Seq` | `200 text/event-stream claimId:Id stateSeq:Seq` | 已建立的流在撤权后关闭，不广播正文 |

**请求对照。** 下表为合成片段，省略的必填项见上表。按 [原件交接](../../apps/web-api/src/oa/invoices.ts)、[草稿](../../apps/web-api/src/oa/drafts.ts)、[送审查回](../../apps/web-api/src/oa/operations.ts)、[历史](../../apps/web-api/src/oa/history.ts)、[异常复核](../../apps/web-api/src/oa/reconcile.ts)及[连接](../../apps/web-api/src/oa/connections.ts)分别验证。预览与确认每次使用不同操作键，确认引用刚收到的有效确认值。

| 操作 | 输入示例 | 预期回执 | 拒绝或异常 |
| --- | --- | --- | --- |
| FM-062.01 | `file=demo.pdf 或 originalId=demo-1` | `201 invoiceId=demo-1 documentVersion=1` | 413 超限，415 类型不符，不写半份原件 |
| FM-062.02 | `decision=ACCEPT amountMinor=11300 taxMinor=1300 seller=demo number=demo reason=demo` | `201 reviewId=demo-1 dispositionRequestId=demo-1` | 422 价税不符。RETURN 只返回复核编号 |
| FM-062.03 | `documentVersion=1` | `200 workId=demo-1 itemId=demo-1` | 404 不可见，缺绑定标待查，禁止按金额联想 |
| FM-062.04 | `transferId=demo-1 documentVersion=1 dispositionRequestId=demo-1 workId=demo-1 itemId=demo-1` | `201 receipt=demo-1 expenseId=demo-1` | 409 同键不同快照，未确认不能申请 |
| FM-062.05 | `路径按 demo-1 取值` | `200 state=accepted receipt=demo-1` | 404 未证实，不重复上传 |
| FM-064.01 | `provider=feishu` | `200 templates=[] provider=feishu read=false send=false` | 403 失权，禁返密钥 |
| FM-064.02 | `configRef=demo-1` | `200 identity=true schema=true events=true quota=10` | 503 依赖不可达，仅记录探测时间 |
| FM-064.03 | `read=true send=false scope=[u1] revision=1` | `200 revision=2 read=true send=false` | 412 陈旧修订，停写立即生效 |
| FM-064.04 | `provider=feishu` | `200 templates=[] fields=[] binding=missing` | 403 非成员，绑定只返回本人可见状态 |
| FM-067.01 | `revision=1` | `202 operationId=demo-1 state=QUEUED` | 409 已有核验，复用原操作。只查询 |
| FM-067.02 | `evidenceId=demo-1 revision=1` | `200 state=HOLD` | 403 拒绝同人重复确认。无匹配详情维持 HOLD |
| FM-068.01 | `workId=demo-1 itemId=demo-1 dispositionRequestId=demo-1 provider=feishu purpose=demo` | `201 claimId=FM-236 sessionId=S10236 revision=1 amountMinor=11300` | 409 费用占用，422 未处置 |
| FM-068.02 | `expectedRevision=1` | `200 confirmation=<服务端 UUID> expiresAt=<到期时间> amountMinor=11300` | 412 模板已变，重读快照 |
| FM-068.03 | `expectedRevision=1 confirmation=<本次预览返回的 UUID>` | `202 operationId=demo-1 state=QUEUED` | 403 许可关闭，412 已过期，禁止排队 |
| FM-069.01 | `路径按 demo-1 取值` | `200 operationId=demo-1 state=PENDING instanceId=FS-836` | 404 不可见，无创建副作用 |
| FM-069.02 | `key=submit-236` | `200 operationId=demo-1 state=PENDING instanceId=FS-836` | 404 待核实，先匹配此固定路由 |
| FM-071.01 | `provider=feishu state=PENDING` | `200 items=[] next=null` | 403 已撤权，不返回其他租户数量 |
| FM-071.02 | `revision=1` | `200 claimId=demo-1 revision=1` | 404 记录不可见，意见按角色裁剪 |
| FM-071.03 | `expectedRevision=1 expectedSeq=3 reason=demo` | `201 claimId=FM-240 revision=2 stateSeq=4 state=DRAFT sessionId=S102` | 409 非已核实驳回或撤回。保留旧版 |
| FM-071.04 | `路径按 demo-1 取值` | `200 claimId=demo-1 stateSeq=3` | 404 不可见，禁止按名称重绑 |
| FM-071.05 | `afterSeq=3 cursor=3` | `200 events=[] next=null` | 409 序号缺口，重取快照 |
| FM-071.06 | `afterSeq=3` | `200 text/event-stream claimId=demo-1` | 撤权后断流，不广播审批正文 |

#### 原生平台契约和故障隔离

65 维护飞书适配器，66 维护钉钉适配器。它们只返回平台对象或错误。64 调用只读检查，67 查询原单，69 是唯一发送者，70 持久化事件。写权限按组织、应用、成员与模板分别核准。令牌按租户和应用隔离，不出服务端。本轮文档核对不使用真实凭据，不新增平台写入。飞书只引用 FEISHU_ENABLED、FEISHU_APP_ID、FEISHU_APP_SECRET、FEISHU_APPROVAL_CODE。钉钉使用既有 Client ID 和 Client Secret，另核 processCode、UserID、部门与发起范围。应用 ID、模板 ID 和实例 ID 不能互代。

| 编号与调用 | 路径或协议 | 必填输入与输出示例 | 失败处理 |
| --- | --- | --- | --- |
| FS01 应用令牌 | POST /open-apis/auth/v3/tenant_access_token/internal | app_id、app_secret 均为私有字符串引用。成功须有 tenant_access_token 与 expire | 无效凭据停止该连接 |
| FS02 定义 | GET /open-apis/approval/v4/approvals/{approval_code} | 定义编码字符串，读取控件 ID、类型及必填状态 | 缺权限或模板变化禁止旧预览 |
| FS03 发起 | POST /open-apis/approval/v4/instances | approval_code、授权 user_id 或 open_id、form 序列化数组和本次 uuid。code 为 0 且 data.instance_code 非空 | uuid 冲突、应答丢失或缺实例号仅查原单 |
| FS04 详情 | GET /open-apis/approval/v4/instances/{instance_id} | 原实例编码，核对 data.status、任务、意见及流转。如 APPROVED | 节点通过不代表实例通过 |
| FS05 查重 | GET /open-apis/approval/v4/instances | approval_code、start_time、end_time 与分页游标。逐个实例再读详情 | 0 条或多条均不放行 |
| FS06 通知 | POST /open-apis/approval/v4/approvals/{approval_code}/subscribe | 经专门授权订阅定义。长连接接收 approval_instance，保存事件 ID 和实例编码 | 订阅不可用时按许可主动核验，禁止重复订阅试探 |
| DT01 应用令牌 | POST /v1.0/oauth2/accessToken | appKey、appSecret 私有引用。取 accessToken 与 expireIn | 不记录请求体，拒绝失效身份 |
| DT02 模板 | GET /v1.0/workflow/forms/schemas/processCodes | processCode 字符串，核实当前控件、部门和必填值 | 未匹配正式模板停止 |
| DT03 发起 | POST /v1.0/workflow/processInstances | processCode、originatorUserId、deptId、formComponentValues 数组。必须得到 instanceId | HTTP 400、processInstanceStartFailed，保留申请，不自动重发 |
| DT04 详情 | GET /v1.0/workflow/processInstances | processInstanceId 字符串，核对 result.status 和 result.result、节点、意见 | success 单独为真不能认定审批成功 |
| DT05 查重 | POST /v1.0/workflow/processes/instanceIds/query | processCode、起止毫秒、发起人、游标与页大小。读取 result.list，按游标续查 | 列表为空仅表示当前窗口未见实例 |
| DT06 通知 | 受控 Stream 出站长连接 | bpms_instance_change 或该组织正式支持的实例事件，解析组织、事件和实例标识 | 任务事件只触发原单查询，来源错误隔离 |

平台基址分别为 open.feishu.cn、api.dingtalk.com。令牌外分别使用 Authorization 的 Bearer 认证、x-acs-dingtalk-access-token 头。飞书核对[原生创建](https://open.feishu.cn/document/server-docs/approval-v4/instance/create)、[详情](https://open.feishu.cn/document/server-docs/approval-v4/instance/get)、[事件](https://open.feishu.cn/document/server-docs/approval-v4/event/function-introduction)。钉钉核对[模板](https://open.dingtalk.com/document/development/obtain-the-form-schema)、[创建](https://open.dingtalk.com/document/development/create-an-approval-instance)和[详情](https://open.dingtalk.com/document/development/get-details-single-approval-instance)。钉钉既有试点权限记录为 Workflow.Form.Read、Workflow.Instance.Read、Workflow.Instance.Write。逐端复查实际应用权限、SDK 版本、当前字段、频控和订阅能力。官方动态页面未能独立确认的参数及限额以专项为候选，禁止凭经验填值。只读查询鉴权过期最多刷新一次，限流按服务端指示退避，分页保留完成水位，补查旧实例。关闭创建自动重试。事件比定时查询更早触发核验，但不能替代离线补查。

#### 数据归属与恢复

1. SQLite 保留原始会话、票据与 Pi 位置。交接只传本人确认的最小快照。未取得 transferId 对应的 PG 凭证前，不开放该来源。
2. 63 维护 PG 增量迁移。oa_connection、oa_identity 分开管理许可和人员。oa_claim 按租户和受信费用权益唯一，oa_claim_item 引用原票与处置。oa_version 按申请和版本唯一。外部实例按组织、平台与应用隔离。oa_session_bindings 对会话和逻辑申请分别设唯一约束。专项单复数表名是同一职责，只建一套表。
3. 一次确认写 oa_operation 和 oa_outbox。外发前检查开关、模板和人员。领取代次只能阻止本地旧写，不能撤销平台调用。有效事件先入 oa_inbox，再按原单查证。写回的版本和代次必须匹配。原票、事项、当前申请、追加的 oa_claim_events 和通知在业务库内保持一致。四端按 stateSeq 补读，受限意见不进入普通对话、工具或长期记忆。
4. v2.2.8 方案中的内容指纹和摘要字段与用户规则冲突。按受信费用编号、版本及明确字段直接比较，不新增哈希。无法证明等价时阻断对应能力，不能降低原有平台认证或真实性要求。
5. Windows 部署根为 `D:\docker\flowmate-pa`。复用现有编排与 PG，连接器目标是受限出站角色。不开公网数据库和入站回调。Agent、OA 只读、OA 外发分别授权，启动默认关闭。断电后先核身份、原卷与 PG，再由获权人员打开只读核验。失权、错人、错额、重复或未决立即停写。回退不删记录，不撤单，不自动恢复许可。

### 3.2 执行策略与模块

| 模块 | 职责 | 输入输出 | 文件边界 | 失败处理 |
|---|---|---|---|---|
| 桌面接入 | 主进程核验 IPC，向当前宿主发命令。受控设备操作保留桌面确认 | 窗口请求 → 受理结果、查询与审批回执 | [本机入口](../../apps/host/main.ts#L96)、[服务入口](../../apps/service/owner.ts#L291) | 连接代次变化拒收旧响应。服务失联不自动启动另一套宿主 |
| Web 与企业协作 | [统一外壳](../../apps/web/src/layout/workspace.tsx#L64) 管导航和可见状态。[Web API](../../apps/web-api/src/entry.ts#L37) 校验主体并分派。Authority 维护事项和审批事实 | 目录、待办、原申请、修订号与请求键 → 当前可见投影 | `apps/web/`、`apps/web-api/`、[Authority](../../apps/cloud-authority-service.ts#L42) | 路由缺处理器时不得回退至静态站。失权时取消旧请求，移除受限对象 |
| 发票与原件 | 登记解析关联，提取字段、复算、对照证据、比较候选，再人工裁决 | 文档版本、任务、候选 → 保存、决定、导出记录 | [发票工具](../../packages/employee-invoice/src/tools/index.ts#L22)、[人工复核](../../packages/core/src/invoice-edit/service.ts) | 销方缺项不拿购方信息代填。版本冲突刷新。表单填入不能替代保存 |
| 对话与助手 | Pi AgentSession 组织普通问答、单票和研究。资源按原运行约束加载 | 会话输入 → 消息、工具调用、引用与运行结果 | [组装](../../apps/composition.ts#L332)、[会话服务](../../packages/core/src/sessions/service.ts) | 草稿独立。禁止切页改投。历史分支只能使用获准内容 |
| Personal Agent | 固定票组，按票核对依赖、审批、预算、停止状态与恢复资格 | Work 与条目 → 进度、待办、尝试和处置 | [事项协调](../../apps/personal-agent.ts#L396)、[本机归属](../../apps/local-durable-runtime.ts#L6) | A 缺件时 B 可继续。设备不可用时停在对应步骤。子执行未停止时不假定已经释放 |
| 自托管执行 | Authority 保管授权和业务记录。Worker 管理持久队列与执行状态 | 授权任务 → 唤醒、检查点、投递及确认 | [结果投递](../../apps/cloud-runtime-service.ts#L38)、[执行存储](../../apps/cloud-runtime-storage.ts#L147) | 待确认结果留在运行库。重投结果时不能重做已完成的业务写入 |
| 深度研究 | 确认资料范围和计划版本后采集，形成引文、报告和审核依据 | 问题、材料、获准公开查询 → 来源快照与报告版本 | [读取](../../packages/core/src/research/read-tools.ts)、[综合与审核](../../packages/core/src/research/synthesis-tools.ts) | 停止待确认、已中断、审核未过、保存待查分开。缺证据只交付注明缺口的部分报告 |
| 配置、技能与扩展 | 区分普通、评测执行和评分模型。装配提示词、技能、依赖、工具和子助手 | 选定版本与权限 → 本次可用能力、调用记录 | [资源装配](../../apps/composition.ts#L285)、[技能读取](../../packages/core/src/skill-hub/index.ts#L19) | 必需依赖缺失时阻断，可选能力缺失时明示限制。停止、确认与释放分开处理 |
| 观测与评测 | Worker 调度，独立 Trial Host 运行，CLI 复用评分流程 | 轨迹、样例与评分配置 → 分数、反馈、回归结果 | [评测服务](../../agent-eval/src/desktop/service.ts#L35)、[试验目录](../../agent-eval/src/adapters/local-host.ts#L14) | 停止未知不能标完成。未评分不能填零。导出失败保留原报告 |
| OA 接入与回写 | 连接器按许可领取，处理器重验原申请、费用和版本 | 平台详情与核验序号 → 原申请、会话和票项投影 | [派发](../../apps/oa-connector/send-worker.ts)、[投影](../../packages/core/src/oa/projection.ts#L22) | 结果未知只查原实例，重复和迟到事件不得二次入账或覆盖当前版 |

#### 两种运行位置与唯一写者

| 场景 | Local | Self-Hosted · Windows 本机 Docker |
|---|---|---|
| 原始身份 | Host 或明确选择的 ServiceOwner 独占原根。服务断联不回落第二 Host | 锁定 instanceId、workspaceId、cloudRuntimeId 及原卷。远程位置禁用，切页不迁移 Work |
| 事务 | data/app.sqlite 中业务与 fm_durable_* 分表走同库协调器，资料另存。提交后通知，通知失败不回滚事实 | Authority 持有 PG 业务事务，Worker 独占每个绑定的 runtime.sqlite。两侧凭原操作标识对账 |
| 退出客户端 | 普通 Host 随进程停止。显式后台服务仍运行时，合格工作可继续 | 许可有效且服务仍在时，已获准纯计算可继续。设备离线只阻塞对应动作，重连须重绑 |
| 断电与重启 | Windows 停机时全部停止。保留原有本地启动修正，不套用自托管开关 | Windows 停机时全部停止。容器或进程重建均从 OFF 开始；查证、启用、勾选、继续四步分离 |
| 能力边界 | 保留本机填表、多模型、候选反馈与模型观测 | 只用受管模型、授权资料和工作区记忆。拒绝本地表单、非空工作目录、仅本地反馈和未登记模型。禁止隐式转本地 |

**持久化责任。** 原始清单及逐表依据见[专项第 4 章](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md#L382)。本地与自托管可以出现同号 Work。任何定位都要带原执行位置和主体上下文。首期每个 Authority 对应一个工作区。共享 PG 时主外键、唯一性和查询必须包含实例及工作区，不能共享全局助手 1。

| 事实及关键原表 | 写入时点与证据 | 中断后如何判断 |
|---|---|---|
| personal_agents、invoice_works、invoice_work_items、invoice_work_todos、invoice_work_inputs | 创建时保存固定票组、配置、目标、授权和版本。说明独立写入，保存不自动重启 | C04 按 personalAgentId 查证，其余按 Work、操作和请求号。缺件只暂停该票 |
| attempts、phases、invoice_work_model_bindings、invoice_work_attempt_stop_requests | 原事务保存 Attempt、Phase、模型绑定、停止请求与回执。保持原材料、技能和预算 | 原模型不可用先修复。停止要核实根任务、子执行、设备、工具和在途提交。旧 Run 为 cancelled 仍不足以释放名额 |
| 复核、工具、模型、设备和子报告 | 原始版本、调用号、外部效果、审批、originToolCallId、delivery 与父接收分别持久化 | 外发后未知先查原调用，禁止自动重发。W43 补反馈不重做保存。W45 子任务未停稳仍占位 |
| 原生 SQLite | Pi Durable 1.4.0，原生格式 2。保留元数据、文本 next_id、序列、原会话、Entry、Submission、Task、checkpoint、文档修订链及原生绑定 | 校验原卷及独占锁、序列和外键。遍历所有页，缺绑定、版本不兼容、数据丢失均只读阻断。摘要无法重建原始记录 |
| PG 资源与材料 | 业务卷存原字节，PG 存授权、偏移、版本和完成回执。桌面上传会话不是服务端进度 | 先读已确认偏移。C30–37 不用新版本补旧传输，外部解析材料与文件版本对应 |
| 记忆与观测 | PG 保留原 Work 绑定、来源、同意、操作及权限。外部引擎存内容与索引。本地反馈与短期观测分开存放 | 撤权立即影响召回，遗忘查旧操作。只允许获准同位置共享，默认不采集发票。观测过期不得删除业务事实 |

**三类队列与恢复点。** 同一 PG 事务使用同一连接。先锁工作区控制行，核对主体、revision、租约、名额，再以条件更新和 RETURNING 保存决定。RPC 在事务外发起，不能持锁等待模型。新表 pa.workspace_control、pa.dispatch、pa.events 均为提案。

| 队列 | 生产 → 消费 | 原身份与重放边界 |
|---|---|---|
| 55 业务派发 | Authority 接受授权动作 → 原 Worker | 用 dispatchId、owner、claimVersion、epoch、状态与有效期领取，影响零行即失效。PG 已提交而送达未知时，以 phaseRequestId 查原 Pi；已有 Submission 只补关联 |
| 57 原生输入 | 桌面受控命令 → Pi 输入队列 | controlRequestId、expectedVersion、entryId 与原票绑定。Pi 成功但 PG 缺凭证时先查原控制结果，禁止重复注入 |
| 24 结果发件箱 | Worker 保存终态 → Authority 核准入账 | 终态未入队先核对并补入原结果。若 PG 回应丢失，以 deliveryId 和原 receipt 对账。W47 只补投，不重新生成。超限或未决保持阻塞 |

**调度与停稳。** [控制契约](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)由本人通过受限本机控制器调用。OFF → ON 需要手动启用并生成新 epoch。旧事项执行集初始为空。先核验控制版本、实例、工作区、两进程身份、有效期与选择，再核实每票原预算、模型、审批、检查点与未决效果。真正外发前再次检查。首次外发前持久化未正常关闭标记。许可材料只在进程内。休眠、时钟跳变、进程替换或许可失效时停止新派发。pa.stop 先进入 DRAINING，仅允许查证和必要收尾。原生写者确认退出且结果可查后回到 OFF，超时为 BLOCKED。旧 epoch 的迟到回执可核对，不能复活执行。C24 停止一次尝试，C10 取消业务事项。已取消的 Work 只能另建经确认的关联事项。

**Task 恢复判据。** scheduler.open 自身会修改 running 记录。只读检查不能通过打开执行器来做。检查点只代表已提交状态。按[专项 §7.4–7.6](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md#L767)分支处理。

| Pi 状态 | 允许操作与禁止行为 |
|---|---|
| pending | 登记原任务，重验授权与预算。不得新建业务请求 |
| running | 原生打开后回到 pending，保留检查点并增加中断数。先查外部效果，不直接 resume |
| waiting | 保留依赖与 failFast 检查，核实子报告是否已被父任务接收，不重复委派 |
| sleeping | 保留到期点。OFF 不唤醒；许可和选择有效时按原版本去重 |
| completing | 已有结果等待收尾，核对子任务和取消传播，不重做模型生成 |
| terminal | 查 outcome、工具反馈及业务回执。失败与取消不能当成功，缺投递只补投 |

abandonOnRestart 和 abortRequested 走相应中止路径。连续相同检查点无进展达到有效上限且未要求中止时报告 task_parked，示例为 5 次。不得清计数或自动 retryTask。确认可重试的 429、指定 5xx 共享原预算，含首次最多 4 次。401、402、结果未知一律停止自动外发。

#### 兼容命令、内部端口与控制协议

**如何读表。** 旧名称只作为稳定兼容标识。C01–27 由桌面按位置选择本地 Host 或经 Bridge 调 Authority，C28、29 仅本地。C30–68 只在自托管受权范围内使用。[Preload](../../apps/desktop/preload/index.ts) 的 invokeAssembly 将本地命令下划线替换为连字符，使用 flowmate: 前缀。自托管复用 flowmate:cloud-request 的受限请求信封。不能按命令数推断 IPC 数量。表中 P、B、D、H、T 等前缀沿用源码模块别名。校验函数仍须检查原操作与目标是否相符，不能只判断形状。每行的责任 Issue 另列具体输入语义、验收及回执。

| 编号 | 当前源码中的命令 | 可用位置 | 输入定义 | 成功数据类型或检查入口 | 业务责任 |
|---|---|---|---|---|---|
| C01 | [`personal_agent_get`](../../packages/contracts/src/personal-agent-commands.ts#L16) | 共有 | `z.object({}).strict()` | `P.PersonalAgentSnapshotSchema` | [FM-019](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) |
| C02 | [`personal_agent_update`](../../packages/contracts/src/personal-agent-commands.ts#L17) | 共有 | `P.PersonalAgentUpdateRequestSchema` | `P.PersonalAgentSnapshotSchema` | [FM-019](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) |
| C03 | [`personal_agent_open_conversation`](../../packages/contracts/src/personal-agent-commands.ts#L18) | 共有 | `P.PersonalAgentOpenConversationRequestSchema` | `P.PersonalAgentConversationSchema` | [FM-019](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) |
| C04 | [`invoice_work_create`](../../packages/contracts/src/personal-agent-commands.ts#L19) | 共有 | `P.InvoiceWorkCreateRequestSchema` | `P.InvoiceWorkCreateReceiptSchema` | [FM-019](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) |
| C05 | [`invoice_work_list`](../../packages/contracts/src/personal-agent-commands.ts#L20) | 共有 | `P.InvoiceWorkListRequestSchema` | `P.InvoiceWorkListResultSchema` | [FM-019](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) |
| C06 | [`invoice_work_get`](../../packages/contracts/src/personal-agent-commands.ts#L21) | 共有 | `P.InvoiceWorkGetRequestSchema` | `P.InvoiceWorkGetResultSchema` | [FM-019](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) |
| C07 | [`invoice_work_supplement`](../../packages/contracts/src/personal-agent-commands.ts#L22) | 共有 | `P.InvoiceWorkSupplementRequestSchema` | `P.InvoiceWorkSupplementReceiptSchema` | [FM-022](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) |
| C08 | [`invoice_work_dispose_item`](../../packages/contracts/src/personal-agent-commands.ts#L23) | 共有 | `P.InvoiceWorkDisposeItemRequestSchema` | `P.InvoiceWorkDisposeItemReceiptSchema` | [FM-026](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) |
| C09 | [`invoice_work_continue`](../../packages/contracts/src/personal-agent-commands.ts#L24) | 共有 | `P.InvoiceWorkContinueRequestSchema` | `P.InvoiceWorkContinueReceiptSchema` | [FM-023](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) |
| C10 | [`invoice_work_cancel`](../../packages/contracts/src/personal-agent-commands.ts#L25) | 共有 | `P.InvoiceWorkCancelRequestSchema` | `P.InvoiceWorkCancelReceiptSchema` | [FM-023](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) |
| C11 | [`invoice_work_query_operation`](../../packages/contracts/src/personal-agent-commands.ts#L26) | 共有 | `P.InvoiceWorkQueryOperationRequestSchema` | `P.InvoiceWorkOperationReceiptSchema.nullable()` | [FM-022](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) |
| C12 | [`invoice_work_desktop_list`](../../packages/contracts/src/personal-agent-commands.ts#L27) | 共有 | `D.DesktopActionListRequestSchema` | `D.DesktopActionListResultSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C13 | [`invoice_work_desktop_decide`](../../packages/contracts/src/personal-agent-commands.ts#L28) | 共有 | `D.DesktopActionDecisionRequestSchema` | `D.DesktopActionDecisionReceiptSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C14 | [`invoice_work_desktop_rebind`](../../packages/contracts/src/personal-agent-commands.ts#L29) | 共有 | `D.DesktopActionRebindSchema` | `D.DesktopActionViewSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C15 | [`invoice_work_desktop_discard`](../../packages/contracts/src/personal-agent-commands.ts#L30) | 共有 | `D.DesktopActionDiscardSchema` | `D.DesktopActionViewSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C16 | [`invoice_work_desktop_query_decision`](../../packages/contracts/src/personal-agent-commands.ts#L31) | 共有 | `D.DesktopActionDecisionQuerySchema` | `D.DesktopActionDecisionReceiptSchema.nullable()` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C17 | [`invoice_work_browser_list`](../../packages/contracts/src/personal-agent-commands.ts#L32) | 共有 | `B.BrowserReadListRequestSchema` | `B.BrowserReadListResultSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C18 | [`invoice_work_browser_decide`](../../packages/contracts/src/personal-agent-commands.ts#L33) | 共有 | `B.BrowserReadDecisionRequestSchema` | `B.BrowserReadDecisionReceiptSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C19 | [`invoice_work_browser_rebind`](../../packages/contracts/src/personal-agent-commands.ts#L34) | 共有 | `B.BrowserReadRebindSchema` | `B.BrowserReadViewSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C20 | [`invoice_work_browser_revoke`](../../packages/contracts/src/personal-agent-commands.ts#L35) | 共有 | `B.BrowserReadRevokeSchema` | `B.BrowserReadViewSchema` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C21 | [`invoice_work_browser_query_decision`](../../packages/contracts/src/personal-agent-commands.ts#L36) | 共有 | `B.BrowserReadDecisionQuerySchema` | `B.BrowserReadDecisionReceiptSchema.nullable()` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C22 | [`personal_task_list`](../../packages/contracts/src/personal-agent-commands.ts#L37) | 共有 | `P.PersonalTaskListRequestSchema` | `P.PersonalTaskListResultSchema` | [FM-043](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) |
| C23 | [`personal_task_get`](../../packages/contracts/src/personal-agent-commands.ts#L38) | 共有 | `P.PersonalTaskGetRequestSchema` | `P.PersonalTaskGetResultSchema` | [FM-043](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) |
| C24 | [`personal_task_stop`](../../packages/contracts/src/personal-agent-commands.ts#L39) | 共有 | `P.PersonalTaskStopRequestSchema` | `P.PersonalTaskStopReceiptSchema` | [FM-023](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) |
| C25 | [`personal_task_history`](../../packages/contracts/src/personal-agent-commands.ts#L40) | 共有 | `H.PersonalHistoryRequestSchema` | `H.PersonalHistoryPageSchema` | [FM-043](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) |
| C26 | [`personal_task_history_entry`](../../packages/contracts/src/personal-agent-commands.ts#L41) | 共有 | `H.PersonalHistoryEntryRequestSchema` | `H.PersonalHistoryEntrySchema` | [FM-043](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) |
| C27 | [`invoice_work_timeline`](../../packages/contracts/src/personal-agent-commands.ts#L42) | 共有 | `T.InvoiceWorkTimelineRequestSchema` | `T.InvoiceWorkTimelinePageSchema` | [FM-043](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) |
| C28 | [`invoice_work_feedback_get`](../../packages/contracts/src/personal-agent-commands.ts#L43) | 仅本地 | `P.InvoiceWorkFeedbackTargetSchema` | `P.InvoiceWorkFeedbackSchema.nullable()` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C29 | [`invoice_work_feedback_submit`](../../packages/contracts/src/personal-agent-commands.ts#L44) | 仅本地 | `P.InvoiceWorkFeedbackSubmitSchema` | `P.InvoiceWorkFeedbackSchema` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C30 | [`cloud_material_begin`](../../packages/contracts/src/cloud-desktop.ts#L27) | 自托管 | `CloudMaterialManifestSchema` | `parseCloudDesktopResult` | [FM-013](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) |
| C31 | [`cloud_material_append`](../../packages/contracts/src/cloud-desktop.ts#L28) | 自托管 | `CloudMaterialChunkSchema` | `parseCloudDesktopResult` | [FM-013](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) |
| C32 | [`cloud_material_status`](../../packages/contracts/src/cloud-desktop.ts#L29) | 自托管 | `CloudMaterialKeySchema` | `parseCloudDesktopResult` | [FM-013](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) |
| C33 | [`cloud_material_finish`](../../packages/contracts/src/cloud-desktop.ts#L30) | 自托管 | `CloudMaterialKeySchema` | `parseCloudDesktopResult` | [FM-013](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) |
| C34 | [`cloud_resource_begin`](../../packages/contracts/src/cloud-desktop.ts#L34) | 自托管 | `CloudResourceManifestSchema` | `parseCloudDesktopResult` | [FM-058](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) |
| C35 | [`cloud_resource_append`](../../packages/contracts/src/cloud-desktop.ts#L35) | 自托管 | `CloudResourceChunkSchema` | `parseCloudDesktopResult` | [FM-058](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) |
| C36 | [`cloud_resource_status`](../../packages/contracts/src/cloud-desktop.ts#L36) | 自托管 | `CloudResourceKeySchema` | `parseCloudDesktopResult` | [FM-058](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) |
| C37 | [`cloud_resource_finish`](../../packages/contracts/src/cloud-desktop.ts#L37) | 自托管 | `CloudResourceKeySchema` | `parseCloudDesktopResult` | [FM-058](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) |
| C38 | [`cloud_queue_read`](../../packages/contracts/src/cloud-desktop.ts#L41) | 自托管 | `CloudQueueOwnerSchema` | `parseCloudDesktopResult` | [FM-057](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) |
| C39 | [`cloud_queue_control`](../../packages/contracts/src/cloud-desktop.ts#L42) | 自托管 | `CloudQueueControlSchema` | `parseCloudDesktopResult` | [FM-057](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) |
| C40 | [`cloud_queue_query_control`](../../packages/contracts/src/cloud-desktop.ts#L43) | 自托管 | `CloudQueueControlQuerySchema` | `parseCloudDesktopResult` | [FM-057](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) |
| C41 | [`cloud_delivery_status`](../../packages/contracts/src/cloud-desktop.ts#L47) | 自托管 | `CloudRuntimeStatusRequestSchema` | `parseCloudDesktopResult` | [FM-024](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) |
| C42 | [`cloud_delivery_retry`](../../packages/contracts/src/cloud-desktop.ts#L48) | 自托管 | `CloudRuntimeRetryRequestSchema` | `parseCloudDesktopResult` | [FM-024](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) |
| C43 | [`cloud_child_report`](../../packages/contracts/src/cloud-desktop.ts#L56) | 自托管 | `CloudChildReportRequestSchema` | `parseCloudDesktopResult` | [FM-042](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) |
| C44 | [`cloud_progress_wait`](../../packages/contracts/src/cloud-desktop.ts#L69) | 自托管 | `CloudProgressRequestSchema` | `parseCloudDesktopResult` | [FM-043](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) |
| C45 | [`cloud_review_original`](../../packages/contracts/src/cloud-desktop.ts#L104) | 自托管 | `CloudReviewOriginalRequestSchema` | `parseCloudDesktopResult` | [FM-014](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) |
| C46 | [`cloud_review_page`](../../packages/contracts/src/cloud-desktop.ts#L105) | 自托管 | `CloudReviewPageRequestSchema` | `parseCloudDesktopResult` | [FM-014](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) |
| C47 | [`cloud_review_candidate`](../../packages/contracts/src/cloud-desktop.ts#L106) | 自托管 | `CloudReviewCandidateRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C48 | [`cloud_review_open`](../../packages/contracts/src/cloud-desktop.ts#L107) | 自托管 | `CloudReviewCandidateRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C49 | [`cloud_review_accept`](../../packages/contracts/src/cloud-desktop.ts#L108) | 自托管 | `CloudReviewAcceptRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C50 | [`cloud_review_query_accept`](../../packages/contracts/src/cloud-desktop.ts#L109) | 自托管 | `CloudReviewAcceptRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C51 | [`cloud_review_save`](../../packages/contracts/src/cloud-desktop.ts#L110) | 自托管 | `CloudReviewSaveRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C52 | [`cloud_review_query_save`](../../packages/contracts/src/cloud-desktop.ts#L111) | 自托管 | `CloudReviewSaveRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C53 | [`cloud_review_reject`](../../packages/contracts/src/cloud-desktop.ts#L112) | 自托管 | `CloudReviewRejectRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C54 | [`cloud_review_query_reject`](../../packages/contracts/src/cloud-desktop.ts#L113) | 自托管 | `CloudReviewRejectRequestSchema` | `parseCloudDesktopResult` | [FM-016](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) |
| C55 | [`cloud_desktop_attach`](../../packages/contracts/src/cloud-desktop.ts#L124) | 自托管 | `cloudDesktopConnection` | `parseCloudDesktopResult` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C56 | [`cloud_desktop_next`](../../packages/contracts/src/cloud-desktop.ts#L125) | 自托管 | `cloudDesktopConnection` | `parseCloudDesktopResult` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C57 | [`cloud_desktop_detach`](../../packages/contracts/src/cloud-desktop.ts#L126) | 自托管 | `cloudDesktopConnection` | `parseCloudDesktopResult` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C58 | [`cloud_desktop_reply`](../../packages/contracts/src/cloud-desktop.ts#L127) | 自托管 | `cloudDesktopConnection + id + result` | `parseCloudDesktopResult` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) |
| C59 | [`cloud_memory_get_settings`](../../packages/contracts/src/cloud-desktop.ts#L137) | 自托管 | `z.object({}).strict()` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C60 | [`cloud_memory_list_entries`](../../packages/contracts/src/cloud-desktop.ts#L138) | 自托管 | `MemoryEntriesRequestSchema` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C61 | [`cloud_memory_read_entry`](../../packages/contracts/src/cloud-desktop.ts#L139) | 自托管 | `MemoryEntryRequestSchema` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C62 | [`cloud_memory_list_operations`](../../packages/contracts/src/cloud-desktop.ts#L140) | 自托管 | `MemoryOperationsRequestSchema` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C63 | [`cloud_memory_search`](../../packages/contracts/src/cloud-desktop.ts#L141) | 自托管 | `cloudMemorySearch` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C64 | [`cloud_memory_update_policy`](../../packages/contracts/src/cloud-desktop.ts#L142) | 自托管 | `MemoryPolicyUpdateSchema` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C65 | [`cloud_memory_remember`](../../packages/contracts/src/cloud-desktop.ts#L143) | 自托管 | `cloudMemoryRemember` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C66 | [`cloud_memory_reconcile_remember`](../../packages/contracts/src/cloud-desktop.ts#L144) | 自托管 | `cloudMemoryRemember` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C67 | [`cloud_memory_reconcile_remember_by_id`](../../packages/contracts/src/cloud-desktop.ts#L145) | 自托管 | `MemoryRememberRecoveryRequestSchema` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |
| C68 | [`cloud_memory_forget`](../../packages/contracts/src/cloud-desktop.ts#L146) | 自托管 | `MemoryForgetRequestSchema` | `parseCloudDesktopResult` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) |

**命令之外仍须覆盖的交接。** [专项第六章](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md#L627)所列内部通道按职责验收，不注册为公开 API。下表按迁移影响指定复验人，不转移 API 或共享文件所有权。桌面与 B 端的“接口核验”可只读展示语义，不可代执行控制动作。54 的六个私有操作走独立控制通道，不占用 C 编号。

| 通道 | 方法 | 复验责任 | 核对内容 |
|---|---|---|---|
| 桌面材料导出 | `cloud_material_export_prepare`、`cloud_material_export_chunk`、`cloud_material_export_complete` | [FM-013](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | 原件、解析件及版本与上传回执对应。按原偏移分块，确认发布后再结束导出 |
| 桌面资源导出 | `cloud_resource_export_prepare`、`cloud_resource_export_chunk`、`cloud_resource_export_complete` | [FM-058](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) | 精确绑定 kind、id、version 及文件路径，不允许换成最新资源 |
| Authority → Runtime | `openConversation`、`prepareModel`、`restoreModel` | [FM-019](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | 会话与原模型归属，错误位置或缺失绑定时拒绝 |
| Authority → Runtime | `submit`、`getSubmission`、`observeSubmission`、`observeSubagent`、`waitForSubmission` | [FM-055](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | 同一提交去重，区分查询、观察、等待和子任务 |
| Authority → Runtime | `stopAttempt`、`resumeAttempt` | [FM-023](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | 同一 Attempt 传递停止，重启前复核整组资格 |
| Authority → Runtime | `queryHistory`、`queryHistoryPage`、`queryHistoryEntry` | [FM-031](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | 按正确历史归属和游标查询，不唤醒执行 |
| Authority → Runtime | `compact`、`queryCompaction`、`cancelCompaction` | [FM-031](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | 原阶段压缩、查看进度、取消和预算核验 |
| Authority → Runtime | `readQueue`、`controlQueue`、`queryQueueControl` | [FM-057](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | 对照控制版本及原凭证 |
| Authority → Runtime | `resultStatus`、`retryResult` | [FM-024](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | 投递状态与原结果补投权限 |
| Runtime → Authority | `authorize`、`runtimeTools` | [FM-054](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | 运行许可按具体方法和身份判定，工具清单不能附带模型密钥 |
| Runtime → Authority | `readWorkingContext`、`readMemory`、`beginApprovalWait`、`readApprovalWait`、`verifyQueueInputs`、`verifyWorkingContext` | [FM-025](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | 工作上下文、授权记忆、审批等待、原队列输入及上下文版本分别核验 |
| Runtime → Authority | `verifyModelUse`、`verifySchedulingUse` | [FM-038](../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) | 模型准入与只允许处理未决反馈的调度准入分离 |
| Runtime → Authority | `executeTool`、`readToolResult`、`onToolFeedback` | [FM-055](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | 原工具执行、结果读取与反馈凭证不能合并 |
| Runtime → Authority | `awaitDelegation`、`settleDelegation`、`readChildPlan`、`verifyChild`、`adoptChild`、`childConsumed` | [FM-042](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | 委派等待、结算、计划、校验、认领、父任务消费逐步留证 |
| Runtime → Authority | `readCompactionPlan`、`verifyCompaction` | [FM-031](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | 压缩范围和准入与原阶段一致 |
| Runtime → Authority | `runtimeChanged`、`nativeResult` | [FM-024](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | 预览变化与终态接收严格分开 |
| OpenViking 独立管理 | `info`、`execute`、`outcome` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | 固定身份握手、提交和原操作核对，未知结果不能自动再执行 |
| OpenViking 独立管理 | `upload_begin`、`upload_append`、`upload_status`、`upload_finish`、`upload_release` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | 授权范围内分块上传、中断续传、完成和释放 |
| OpenViking 独立管理 | `download_status`、`download_read`、`download_release` | [FM-061](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | 同一身份查状态、分块下载并释放 |

**接口压力与身份边界。** 以专项 §6 为兼容目标。桌面请求上限 1,100,000 字节，响应 14 MiB＋64 KiB，32 个在途位置保留 2 个控制位。模型代理专用 Socket 限 2,300,000 字节，不能转发任意 URL。OpenViking 管理独立使用 P/A/S 身份与命令，分别限定 account/user/peer、account/user 和无上述参数；分块 256 KiB。密钥和权限不随业务 Web 投影传递。实机需逐项测超限、身份切换和连接释放。

### 3.3 横切基础设施

**权限与失效。** 将业务资料读取、模型访问、个人会话、设备审批和导出资格分别检查。列表、搜索、计数、流式事件、引用与后台清理都带原归属。删除目录先撤权并提高版本，再取消旧订阅与在途写入。清理按旧 ID 和版本核实，不能按同名目录查找。独立台账中的原件按业务保留规则处理。

**记忆与研究。** Native 和可选 OpenViking 沿用各自的原绑定。本地与自托管分开保管实例、凭据和数据。变更默认后端仅影响新绑定。未确认的偏好只留在当前对话。召回前限定范围，读取正文与注入前复核来源。暂停、遗忘、撤权或来源失效后禁止继续召回。范围不明时停用记忆，不扩大搜索。Tavily 只接收获准的公开查询。网页内容始终按外部证据处理。

**预算、观测与回归。** 本机推理与 Authority 模型代理分别使用获准连接。引文审核、子执行与工具消耗纳入相应运行预算。设备一次授权不能沿用到其他对象。工具耗时与模型耗时分开计量。通过 `runId` 和调用标识关联快照与回执。不暴露凭据、未授权原文或模型内部推理。Langfuse 只按授权导出脱敏内容。本机也可使用已配置的检索与记忆服务，图中未逐实例重复连线。 [默认配置](../../packages/contracts/src/runtime-config.ts)区分工作区 16 次与纯聊天 12 次模型调用，工具调用 24 次，单工具 10 秒，反馈 8 MiB。Model Gateway & FinOps 按绑定选择 Pi AI 模型并计量，按原运行授权执行。独立 MaxTurns、降级熔断与完整计费能力仍待验证，不把重试次数当成熔断策略。

**前端接入。** 采用 [新版交互与存储边界](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L298)。三栏只替换中栏，手机用单屏路由恢复原列表和助手。草稿与回执分开，处理加载、空、失权、冲突、部分成功、待查与断线。Props 只读，页面容器决定何时查询或提交，卸载时退订事件、终止读取并释放预览。用户切换后严禁迟到结果改投。

**Figma 动态联调。** 当前基线为[四端方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#figma-flows)中的四份已确认文件。01、02 为参考演示，03、04 分别进入角色工作台和 OA，05 为独立管理员，06 为受限访问。原校对板仅用于历史回归。以下步骤用于后续获批的产品接入。

1. 固定同一业务版本、角色、票号、样例或测试数据、主题、视口和缩放。先在静态站重现操作，定位可复用源码和 CSS，缺失时从受信源码重建相同交互。
2. 按设计转代码技能读取对应 Figma 节点、截图、组件变体、变量和布局。只在获准文件内补充缺失状态。缺少 Figma 访问权限时记录节点与截图缺口，不阻塞独立的实机检查。核对默认、悬停、焦点、按下、选中、禁用、加载、空白、错误与成功。对待查回执、停止确认、权限不足、版本冲突和部分成功分别呈现可执行的下一步。
3. 迁移组件后，在真实 Web 和 Electron 上驱动同一操作。用 S10、S28、S36、S50 对照首屏、展开证据、展开工具、收起返回、跨页保持五个状态。UI 对照设计，权限和写入检查真实服务记录。
4. 比较截图与实际边界框。测三栏宽度、横向溢出、焦点顺序、键盘与触控、引用跳转、输入草稿、滚动恢复、底栏与虚拟键盘遮挡。只允许超宽表格自身横向滚动。记录设计、样式、组件、接口或业务状态的差异来源，再修复并复跑同一用例。
5. 每次记录终端、角色、场景、设计节点、数据版本、操作、前后截图、可测差异、回执和清理结果。没有设计权限时先做静态站与真机对照，Figma 项保持待验。不得假定双向自动同步，也不以任意相似度分数判定通过。

参考站按桌面与 Web 1440 × 930、移动 390 × 844 核对。静态页的 SVG 和“功能架构”浮层只作展示。正式工程沿用 React、TypeScript、桌面 IPC 白名单与单一 Web 构建。按角色和路由拆分加载，先测再决定是否使用虚拟列表、预加载或缓存。调试只使用脱敏事件序号、版本与回执。

## 四、业务场景全景清单

本地静态包与[公开站](https://flowmate.yycai.top/)均为合成演示。桌面、B、C、手机分别以 /、/b/、/c/、/mobile/ 进入，支持 #agent。原有 49 个入口加四端各一个 OA 入口。按端统计为桌面 14、B 端 14、C 端 10、手机 15，共 53。原 97 个样例加 6 个个人 OA 样例和 1 个团队样例，共 104 个预置场景。新上传的动态会话不计入固定分母。全部入口、命令索引及专项断言见[任务图](issue-dag.html)及[总控](DEVELOP.md)。W41 是样例事项，W01 是 Windows 验收，W0 才是 Wave。Submission 81 不是会话 S81。

| 场景 | 用户目标 | 复用模块 | 正常路径 | 异常路径 | 实机验收 |
|---|---|---|---|---|---|
| S1、S2、S74–S81 | 复核员查单票并跨页追问 | 会话、原件、证据面板 | 打开 S2，展开核验并写草稿，切研究发送，再切技能返回 | 切票不改投，取消新对话保留原绑定 | B-002、226 元、草稿和展开状态保持。仅 S2 从 2 条变 4 条，S1 仍 2 条，原有 97 个非 OA 样例不变 |
| S3、S4、S18、S33、S42 | 四端创建、选择和管理会话 | 目录、会话列表、助手 | 选择文件夹、命名、关联材料，确认成功才打开。点击标题进入对话，仅浏览详情不改绑定 | 重名、越权、目录删除时不改投。取消保留原草稿 | 归档解除绑定，恢复后可继续。分支、搜索和重命名不改变原样例身份。手机返回原目录 |
| S9、S11、S23、S25、S37、S49 | 查历史会话与活动 | 原会话、工作区活动、处理历史 | 从工作区回看原记录，按待办号追查触发者 | 删除来源或撤权后裁剪内容 | 历史样例可回放。会话、关联会话和活动记录不重复占用一级入口。历史查看不产生新运行 |
| S6–S8、S20、S21、S35、S44、S45、S48 | 各端查原件、台账和复核证据 | 上传队列、原件工作台、版本比较 | 导入或选择材料，定位页码，复算后保存候选。按动作授权复核，v2 票面提交另需 reviewer | 同名文件、金额差异、税号缺失、旧版本、保存回执未知 | 文件选择、接收、解析、绑定各有状态。原件只读。移出台账不删文件。手机可拍照或选文件并回查受理结果 |
| S5、S19、S22、S46 | 财务团队批量交接 | 工作台、Personal Agent、逐票队列 | 固定两票，A 生成待办，B 独立进入复核。桌面受理指定设备的单次审批 | 断线、停止待确认、预算不足、审批拒绝时不得自动续跑 | B 端汇总与逐票处置一致。手机明确转交桌面。取消不删回执，结项不遗漏在途写入 |
| S34、S36、S40、S43、S47、S52 | 经办人补料并领取结果 | 待办、提交预览、回执、结果版本 | 在待办 71 填写来源，提交后按原操作查询。接受后按当前权限领取 | 网络中断、重复点击、撤权、另端已提交 | 同一业务操作只写一次。手机与电脑浏览器读取同一版本。已补料不开放未接受的导出 |
| S10、S24、S38、S50 | 财务人员交叉核验，经办人查看获准摘录 | 研究计划、证据和报告 | 选资料、确认计划、采集、生成、审核和保存。按编号展开原文 | 中断需确认停止与恢复条件。来源失效、审核拒绝、部分报告和保存待查分别处理 | 每条结论可定位材料版本、原文区间和调用。修改计划不改写旧版报告。手机可查两份引用 |
| S17、S32、S41、S53 | 本人跨会话复用偏好 | 目录记忆、来源与后端绑定 | 未确认时仅当前会话可见。明确确认后，同目录新会话可查偏好来源 | 切目录、异主同名、暂停、忘记、删来源、撤权或同名重建 | 双账号检查列表、搜索、计数、引用和真实模型输入。新会话无其他会话全文、草稿、工具回执或检查点 |
| S12、S14–S16、S27、S29–S31、S54 | 配置模型、提示词、技能与扩展 | 资源目录、权限、子助手 | 区分普通、执行、评分用途。预览差异，明确发布新版本 | 必需工具缺失、依赖未解除、未授权写入、子执行未停止 | 旧运行保留原配置。停用影响适用的后续请求。手机只在获准范围试用 |
| S57–S73 | 验证 17 个技能的实际能力 | 技能目录与样例（FM-040） | S57–S64 核验初审、定位、抬头、购销方、日期币种、明细与金额。S65–S73 核验冲突、缺件、候选、填表、审计、保存、交接和研究 | 部分就绪时说明限制。无来源不补造字段，试用不得写原件 | 逐个核对技能 ID、版本、必需和可选能力、输入与真实工具回执。演示输出另列 |
| S13、S26、S28、S39、S51 | 个人看进度，团队看质量与回归 | 时间线、指标、反馈与样本 | 从耗时定位调用。反馈脱敏后形成候选样本，复核、重评、回归后再发布 | 评分超时、样本改版、门禁未过都需保留原因 | 区分工具与模型耗时，核对 T29。候选版本与回归版本不一致不得发布。旧分数保留 |
| S55、S56 | 手机接续助手与管理个人设置 | 底部导航、我的、个人设置 | 从待办查原件，进入助手，返回原办理位置。按需切换主题与动效 | 软键盘遮挡、后台返回、主体失效 | 最后一条工具结果与确认按钮可达。关闭弹层恢复焦点。上一用户内容不可见 |
| S82–S85 | 识别位置、检查环境、创建百票、逐票办理 | 07、19、20、54、56 | B 端登记，确认选中范围 | 跨位置同号、未授权访问 | 模式切换不迁移，原 60 张不重跑 |
| S86–S91 | 开机后继续和核对外部动作 | 23、53–56、60 | 原 Work 41 / 尝试 3 / 阶段 17 / 提交 81 / Task 126 / 余 77 秒 | W43、W45、重复中断、模型未知 | 重启先 OFF；正常 60/10/0/30，首张可推进 FP-071。若 71 未知则 60/10/1/29，新外发 0 |
| S92–S97 | 子执行、对账、补投、记忆与停用 | 24、42、43、52、54、61 | 逐项查原凭证后决定 | 未停稳、旧许可、撤权、投递丢响应 | 只补原结果；同一位置经确认召回；停用不取消 Work |
| F01–16 与 W01–12、M01–12、D01–16 | 区分演示和实机 | 责任任务及 60、49 | 固定每个用例的独立初始状态 | 丢卷、断电、双写者或迟到请求 | 每条都有设备、版本和业务计数。只展开演示卡不通过 |
| S98 至 S103、S10235 | 逐单验证原始绑定 | 71、72、73、74 | S98 与 S102 同为 1286 元，核对 FM-231 和 FM-240 不串单。S99 查 DT-832，S100 验重复事件，S101 验离线回查，S103 验钉钉部门。S10235 对应团队申请 FM-235，仅授权管理视图可见。 | 无授权不能读团队意见 | 同额申请按实例和版本分别核对 |
| OA 送审与核验 | FM22-01 至 08 | 62 至 76，49 总验 | 平台原单、历史版本、原票与会话一一对应 | 失权、跨平台重复、未知、撤销与断电 | 两端独立回查，未知状态只查不发 |

<a id="surface-baseline"></a>

### 4.1 四端设计与现有产品的差异

| 终端 | 按角色办理 | 审批原型 | 管理与异常原型 | 参考画框 | 业务画框 | 合计 | 连线动作 |
|---|---|---|---|---:|---:|---:|---:|
| 桌面端 | [本机工作台](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45&page-id=0%3A1&starting-point-node-id=31%3A45&scaling=scale-down) | [财务核验](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109&page-id=0%3A1&starting-point-node-id=31%3A109&scaling=scale-down) | [连接管理](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-572&page-id=0%3A1&starting-point-node-id=34%3A572&scaling=scale-down) · [受限与恢复](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-515&page-id=0%3A1&starting-point-node-id=34%3A515&scaling=scale-down) | 64 | 282 | 346 | 2931 |
| B 端 | [财务工作台](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45&page-id=0%3A1&starting-point-node-id=24%3A45&scaling=scale-down) | [财务核验](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127&page-id=0%3A1&starting-point-node-id=24%3A127&scaling=scale-down) | [连接管理](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-516&page-id=0%3A1&starting-point-node-id=27%3A516&scaling=scale-down) · [受限与恢复](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-459&page-id=0%3A1&starting-point-node-id=27%3A459&scaling=scale-down) | 62 | 254 | 316 | 2767 |
| C 端 | [我的待办](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37&page-id=0%3A1&starting-point-node-id=25%3A37&scaling=scale-down) | [本人申请](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59&page-id=0%3A1&starting-point-node-id=25%3A59&scaling=scale-down) | [受限与恢复](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=29-353&page-id=0%3A1&starting-point-node-id=29%3A353&scaling=scale-down) | 51 | 196 | 247 | 2311 |
| 移动端 | [我的待办](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48&page-id=0%3A1&starting-point-node-id=24%3A48&scaling=scale-down) | [本人申请](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64&page-id=0%3A1&starting-point-node-id=24%3A64&scaling=scale-down) | [受限与恢复](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=28-388&page-id=0%3A1&starting-point-node-id=28%3A388&scaling=scale-down) | 67 | 218 | 285 | 1987 |
| **四端** | **4 个起点** | **4 个起点** | **6 个起点** | **244** | **950** | **1,194** | **9,996** |

共 22 个播放起点。01、02 保留原演示，03 从业务工作台进入，04 直接定位 OA。05 只供桌面和 B 端的独立连接管理员情景使用，06 展示撤权与恢复。四份文件均保留在 Drafts。画框数包含两种主题、独立弹窗和状态页，不计组件页及 53 条设计依据。

| 终端与业务入口 | 当前产品证据 | 已确认设计及差异 | 放行前需核对 |
|---|---|---|---|
| [桌面工作台](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) · DT-01～14 | [App](../../apps/desktop/renderer/src/app.tsx#L3422) 的工作栏 7 项、配置栏 6 项，另有最近会话、快捷指令与设置 | 原件 DT-05 走 `workspace-detail`，会话 DT-08 走 `chats`。[设置与诊断](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-63)、[检索管理](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-332)保留。当前审批仍由快捷指令弹窗进入 | 本机 IPC、连接代次、位置切换与恢复。旧“云端工作区”文案不证明 Docker 已接通 |
| [B 端](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45) · B-01～14 | 16 条菜单路由。3 条挂载，13 条占位 | `/b/account` 合入[个人偏好](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-47)。`/b/team` 仍占位。B-01、B-04 只承接已授权的[事项指派](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110) | 财务、复核、配置和导出各验权限。不得推导出通讯录权限 |
| [C 端](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37) · C-01～10 | 11 条菜单路由。6 条挂载，5 条占位 | `/c/account` 合入[个人偏好](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39)。C-01、02、05 共用 [WorkHandoff](../../apps/web/src/layout/work-handoff.tsx#L7) | 同一组件分别核对默认筛选、选中对象、原待办与审批修订的分流 |
| [移动端](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48) · M-01～15 | 15 条菜单路由。7 条挂载，8 条占位 | M-01、04、06 复用交接视图。M-08 选择会话再打开 [M-14 助手](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239)。M-15 管本机偏好 | 窄屏切换不改变角色。另验返回原单、软键盘、失权和弱网 |

[导航和角色](../../apps/web/src/navigation/entries.ts#L13)对应 39 个 Web 主入口及 3 个合并路由。实测使用隔离身份、工作区响应头、空列表和正式前端内存构建。42 条中有 16 条挂载视图，26 条显示“此功能尚未接入”。挂载数只描述前端，不代表后端或权限验收通过。

**演示入口**　桌面端 [参考首页](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=4-220&page-id=0%3A1&starting-point-node-id=4%3A220&scaling=scale-down) / [合成票据](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=12-1900&page-id=0%3A1&starting-point-node-id=12%3A1900&scaling=scale-down)　B 端 [参考首页](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=1-35&page-id=0%3A1&starting-point-node-id=1%3A35&scaling=scale-down) / [合成票据](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=5-1900&page-id=0%3A1&starting-point-node-id=5%3A1900&scaling=scale-down)　C 端 [参考首页](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=1-35&page-id=0%3A1&starting-point-node-id=1%3A35&scaling=scale-down) / [合成票据](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=6-1739&page-id=0%3A1&starting-point-node-id=6%3A1739&scaling=scale-down)　移动端 [参考首页](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=1-35&page-id=0%3A1&starting-point-node-id=1%3A35&scaling=scale-down) / [合成票据](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=5-647&page-id=0%3A1&starting-point-node-id=5%3A647&scaling=scale-down)

#### 从业务域定位 53 个主画框

下表直达浅色业务节点。深色、异常和静态对照见[四端主表](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-list)及[业务目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue)。编号 DT、B、C、M 为设计场景号，与历史场景 S 和规格号 FM 分开。

| 业务域 | 桌面端 | B 端 | C 端 | 移动端 | 源码定位 |
|---|---|---|---|---|---|
| 票据与办理 | [DT-04 发票](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-164)<br>[DT-05 原件工作台](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-199)<br>[DT-06 处理历史](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-202) | [B-01 工作台](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45)<br>[B-02 资料库](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-64)<br>[B-03 发票台账](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-69) | [C-01 我的待办](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37)<br>[C-02 我的事项](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-56)<br>[C-04 票据复核](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-124)<br>[C-05 补充材料](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-147)<br>[C-09 处理结果](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-205) | [M-01 待办](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48)<br>[M-02 发票台账](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-53)<br>[M-03 资料库](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-56)<br>[M-04 我的事项](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-61)<br>[M-06 处理](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-129)<br>[M-07 原件](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-160)<br>[M-11 结果](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212) | [复核、交接与来源](../../apps/web-api/src/oa/invoices.ts#L26) · [待办](../../apps/web/src/layout/work-handoff.tsx#L7) |
| 助手与研究 | [DT-01 新建对话](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45)<br>[DT-02 Personal Agent](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-68)<br>[DT-07 深度研究](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-205)<br>[DT-08 工作区](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218) | [B-04 批量事项](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94)<br>[B-06 深度研究](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-182)<br>[B-07 工作区](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-195)<br>[B-08 运行透视](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-226) | [C-06 工作区](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156)<br>[C-07 深度研究](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-187)<br>[C-08 运行记录](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-200) | [M-08 工作区](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163)<br>[M-09 深度研究](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194)<br>[M-10 运行透视](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207)<br>[M-14 助手](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239) | [桌面分派](../../apps/desktop/renderer/src/app.tsx#L3422) · [会话助手](../../apps/web/src/assistant/session-assistant.tsx#L8) |
| 配置与记忆 | [DT-09 模型](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255)<br>[DT-10 评测](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-266)<br>[DT-11 提示词](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-283)<br>[DT-12 技能](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-294)<br>[DT-13 扩展](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-303)<br>[DT-14 长期记忆](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-318) | [B-09 模型](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-231)<br>[B-10 评测](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-242)<br>[B-11 提示词](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-259)<br>[B-12 技能](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270)<br>[B-13 扩展](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-279)<br>[B-14 长期记忆](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-294) | [C-10 长期记忆](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-208) | [M-12 长期记忆](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215)<br>[M-13 技能](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230)<br>[M-15 我的](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) | [桌面设置](../../apps/desktop/renderer/src/app.tsx#L3723) · [Web 偏好](../../apps/web/src/account/preferences.tsx#L3) |
| OA 审批 | [DT-03 OA 审批](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) | [B-05 OA 审批](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127) | [C-03 OA 审批](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59) | [M-05 OA 审批](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) | [财务台账](../../packages/ui/src/oa-finance/approval-ledger.tsx#L84) · [个人申请](../../packages/ui/src/oa-applicant/claim-editor.tsx#L95) |

**前端接入边界。** [申请人组件](../../packages/ui/src/oa-applicant/claim-editor.tsx#L163)在无会话且有来源时才能保存草稿，当前 Web 从既有会话打开。财务台账只有同时取得管理员权限和匹配连接才显示停写。个人端与团队端共用[历史处理器](../../apps/web-api/src/oa/history.ts#L53)，双角色主体必须验证个人视角下他人申请、事件、原件和汇总均不可见。

### 4.2 网页实测与业务接口

| 终端与角色 | 已在登录会话点验的路径 | 界面断言 | 正式接口与独立验收 |
|---|---|---|---|
| [桌面 · 财务](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109&page-id=0%3A1&starting-point-node-id=31%3A109&scaling=scale-down) | [审批工作台](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) → [核验原单](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-125) → 取消。再从 [送审结果待查](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-117) → [原单已找到](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-119) 返回列表 | 取消保留列表。FM-232 只关联 DT-832，金额 ¥384.00 | FM-072、067。桌面桥校验工作区、财务角色和连接代次。取消时无写入，核验不创建第二笔申请 |
| [B 端 · 财务](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127&page-id=0%3A1&starting-point-node-id=24%3A127&scaling=scale-down) | [核验原单](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-143) → [原单核验已受理](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-145) → [杭州客户拜访](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-129) → [会话 S98](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-131) → 关闭 | FM-231 v1 对应 FS-831 和 S98。¥626.00 加 ¥660.00 等于 ¥1,286.00 | FM-067.01、071.02、071.04。202 只表示核验排队，检查原申请、会话权限和实例详情 |
| [C 端 · 申请人](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59&page-id=0%3A1&starting-point-node-id=25%3A59&scaling=scale-down) | [南京项目住宿报销](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-73) → [补充住宿明细](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-77) → [补充说明不能为空](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-79) → 返回填写 → 关闭 | 只显示本人 FM-240。空说明不生成版本，返回后可继续填写 | FM-071.03、073。输入去首尾空白后 1～1000。无效输入零写入，过期重读 |
| [移动端 · 申请人](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64&page-id=0%3A1&starting-point-node-id=24%3A64&scaling=scale-down) | [南京项目住宿报销](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-78) → [补充住宿明细](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-82) → [补件已保存](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-86) → [核对修订版本](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-90) → [修订申请已受理](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-92) → [修订申请已送达](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-94) → [返回新版列表](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=32-396) | S102、FM-240、¥1,286.00 不变。v2 关联 FS-840-v2。S98 仍为 FM-231 v1 | FM-068.02～03、069、071、073。按原键查回，核对一次发送意图、一次版本增长和旧版只读 |

**证据范围。** 上表沿用已确认设计稿的 Figma 网页实测。此次同步通过官方插件重新读取四份文件、图层、起点和动作。私有文件在未登录会话中曾提示无法访问，已登录会话已打开新版四端并完成上表路径。原型使用合成数据，不产生真实送审、付款或入账。

### 4.3 受限操作和恢复路径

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

**验证分层。** 设计节点证明界面和连线存在。网页点验证明选定交互能播放。产品验收还要核对同源请求、权限、持久记录与副作用。静态站用合成样例，Figma 的角色名称不产生服务端授权。 见[四端源码映射](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map)和[逐状态节点目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue)。

## 五、目录规划

审批模块按 [62 至 76 的独占范围](DEVELOP.md#oa-work)分配。现有目录为 packages/core/src/oa、apps/web-api/src/oa、apps/oa-connector 和 packages/data/src/oa。生产 Web 与桌面只使用受限业务接口。

```text
Flowmate/
  apps/desktop/               现有 Electron。主进程、Preload、渲染界面与设备操作
  apps/web/                   统一 Vite 构建，B、C 和移动端共享外壳，按业务分路由
  apps/web-api/src/           主体、通用操作、工作区、OA 及 v1 业务处理器
  apps/oa-connector/          飞书、钉钉、发送与查回
  apps/pa-control/            本机执行许可与控制命令
  apps/host/                  本机命令分发与宿主生命周期
  apps/service/               后台服务、认证管道与桌面连接
  apps/composition.ts         组装业务服务、会话、运行时与工具
  apps/personal-agent.ts      持续事项、审批、预算和恢复
  apps/cloud-*.ts             自托管业务授权、运行、资料传输和回执
  packages/ui/src/            共享布局、组件、申请人编辑器和财务台账
  packages/contracts/         共享请求、响应、错误与运行时校验
  packages/core/              业务服务、存储、记忆、研究、权限与资源
  packages/data/              文档登记与读取
  packages/employee-invoice/  发票工具与证据校验
  packages/runtime-pi/        Pi AgentSession 适配
  packages/runtime-durable/   持续执行与检查点
  packages/logging/           事件、日志与运行轨迹
  packages/shared/            现有宿主共享能力
  resources/                  提示词、技能及扩展资源
  agent-eval/                 评测执行、样本、评分与报告
  deploy/cloud/               现有兼容部署资料，非本期部署入口
  tests/                      主仓契约、集成与端到端验证
  docs/Flowmate-Cloudflare-Pages-v2.2.8/  静态参考、总方案、四端设计和节点索引
  deploy/self-hosted/         Windows 本机 Docker 部署定义、构建和控制脚本
  docs/architecture/          本文与内嵌总图
```

**组件归属。** 共享组件接收可见字段与动作回调。桌面宿主独占文件、窗口、设备许可和凭据。Web 校验可信上下文，客户端按角色渲染。手机复用业务命令，单独处理单屏导航、触控和恢复。

| 共享写入点 | 唯一所有者职责 | 可并行范围与限制 |
|---|---|---|
| 共享契约、命令注册、`apps/composition.ts` | 协调者统一收口接口、错误与注册 | 各端可并行读取和比对。契约尚未批准时不得同时改写共享入口 |
| 存储接口、迁移序列、历史数据映射 | 存储负责人统一核对版本、备份、恢复和兼容 | 可并行准备隔离样本，不允许分别占用同一迁移编号 |
| 公共视图、样式变量、导航入口 | 前端协调者维护复用边界和公共导出 | 独占桌面、Web 各业务区域及验证文件后才能并行写入。不得重复修改公共主题和入口 |
| 四端产品接线 | 桌面负责人维护 `apps/desktop/renderer/src/` 的独占视图。企业负责人维护 `apps/web/src/routes/b/`。个人端负责人维护 `routes/c/` 与 `routes/mobile/` | 协调者独占共享导航、布局、身份、传输层和 API 注册。个人端与手机共享组件串行改动。详见[目录分工](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-ownership) |
| 运行时、业务操作、评测及证据 | 各独占模块一名负责人，集成结果由协调者收口 | 共享夹具和工具清单需单独指定所有者。评测写入与生产数据分开 |

文件边界及候选并行关系见现有 Issue 与总控。具体人员和实施单元仍须在获批 PLAN 中明确。禁止额外 worktree，写入默认串行。

**部署根与持久卷。** 唯一目标为 Windows 本机 Docker，部署根 `D:\docker\flowmate-pa`，源码留在 `D:\code\Flowmate`。按 [FM-051 部署记录](../verification/issue-FM-051/contracts/windows-20261226/results.md)和[安装入口](../../deploy/self-hosted/install.ts)核对环境，固定项目名 flowmate-pa。部署根下按安装版本核对 compose.yaml、config/ 非敏感配置和环境示例、ssh/ 受限已知主机、logs/ 脱敏运维记录。凭据由受信来源在启动时提供，不能进镜像、浏览器或明文日志。检查脚本、预检、升级与回退由 Windows 控制器执行固定操作。禁止网页、模型或容器管理 Docker。

| 单元 / 启动 | 基线配置与可达范围 | 归属、挂载与健康判定 |
|---|---|---|
| Bridge · control | 专属非特权 SSH 账号，仅 127.0.0.1:2222 → 22，核对主机公钥与固定命令，独立 bridge_net | ssh_identity 只读挂 /var/lib/flowmate-ssh，desktop_rpc 只读挂 /run/flowmate-authority。握手与实例匹配才可用。换钥拒连 |
| Authority · control | 自托管专用 Linux 身份，读受限凭据目录。PG 外部网络与获准出站，手动开启前 locked | business → /var/lib/flowmate-authority。持有 desktop_rpc、callback_rpc，仅读 runtime_rpc。核对 PG 角色、schema、材料版本、原实例和历史读取 |
| Agent Worker · execution | 非 root、只读根、无新增权限、去除多余能力，network_mode: none。仅 Unix Socket。无 PG 或模型凭据 | native → /var/lib/flowmate-runtime，runtime_rpc → /run/flowmate-runtime，callback_rpc 只读 → /run/flowmate-authority-runtime。核对绑定、原库、写者和许可，临时文件可重建 |
| 既有 PostgreSQL · 外部维护 | 复用本机现有 Linux 引擎和获准网络别名，专库与最小权限角色，应用与迁移权限分离 | 数据卷归原维护方。Authority 通过容器内实际端口访问。核对主库可写、事务回滚及连接释放。绝不随本项目停用、重建或清空 |

三服务各用固定发布版本的受信镜像，现有 Compose 设置 restart 为 no。引擎、PG 启动不等于控制面已就绪。按[专项 Compose 草案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md#L311)校验 Linux x86_64 构建、UID/GID、目录属主与凭据限制。宿主启动器校验本机 Docker context 与覆盖变量，按控制面 → 只读查证 → 明确许可 → Worker 受限接入顺序放行。模型代理与回调 Socket 按需授权。终止前先撤许可、等待收尾与锁释放，超时按异常退出查证。容器日志按版本及脱敏请求号关联。材料卷、原生卷和主机身份是独立持久对象，不把活跃 SQLite 直接放到 Windows 部署目录。凭据、卷及主机身份异常不自动替换。

**迁移与回退。** 59 只针对已存在的旧服务数据。未部署时用合成工作区，原环境不可达时延期。停止派发并核对旧写者及未决效果，旧根转只读。将业务 SQLite 一致副本迁到专库，校验外键、序列、停止回执、模型绑定、资源与授权。Pi 原生卷只转移写权，不改格式。OFF 核对通过再切换。首笔新写入前可回切旧路由，已有新进度先停止写入并验证增量及反向导入。禁止双写、从本地库隐式迁移或直接用旧副本覆盖。

## 六、分阶段 Coding 研发计划

### 6.1 已交付的 W0～W9

原里程碑保留历史编号及验收要求。状态以 [DEVELOP 第五章](DEVELOP.md#L744)与 GitHub 为准。历史范围不会自动扩大到新画框和新增交互。

| 里程碑 | 目标 | Issue/Wave | 前置依赖 | 验收门禁 |
|---|---|---|---|---|
| M0 | 验证自举与四端基线 | W0 · 01–03 | 合成数据和原测试 | 环境独立、失败可复现、清理后可查 |
| M1 | 主体、两种存储与单票待办 | W1–W3 · 04–16、19–22、28、50–54 | M0 | 原库可读、冷启 OFF、回执唯一、跨组织无泄露 |
| M2 | 跨端任务、恢复、研究与记忆 | W4–W6 · 17–18、23–27、29–43、55–63 | M1 | 两票交接、百票恢复、迁移演练完整，未知效果零重发 |
| M3 | 评测、回归及全量验收 | W7–W9 · 44–49、64–76 | M2 | 脱敏、版本、实机及外环核对。本地检查、OCR 与合并独立，企业签认单列 |


| 阶段 | Scope / Non-Goals | 所有权与文件边界 | 迁移与回滚 | 性能基线及未决事项 |
|---|---|---|---|---|
| M0 | 运行静态站与现有用例。不重写功能，不替换框架 | 验证协调者管理隔离样本与基线。原型目录只读 | 不迁移。清理隔离试验数据，保留失败证据 | 记录设备、构建版本、窗口和测量方法。旧验收结论保留，新增设计状态另测 |
| M1 | 核验身份、目录、候选、补件与回执。排除生产历史批量导入 | 契约与存储负责人分别负责 `packages/contracts`、`packages/core`。协调者收口入口 | 先用副本核对归属。未知主体不自动归入默认目录。冲突时停止写入并恢复原映射 | 对照原型测受理、回查、恢复耗时与重复写入次数。Web 部署及委托路径待验 |
| M2 | 迁移已验证的视图与命令。排除未经授权的历史上传和全量同步 | 各端负责人独占视图，业务负责人维护宿主与运行时。公共入口按第五章收口 | 按场景接入，保留原件、历史版本和旧后端绑定。回退前先核对在途运行和提交 | 同数据量测冷启动、首屏、切页、长列表与弱网恢复。真实渲染成本需实测 |
| M3 | 检查评分、反馈、回归与发布条件。正式发布另核授权 | 评测负责人维护 `agent-eval` 与独占用例。协调者核对跨端证据 | 保留旧样本和成绩，失败停止推广新版本，按已核实版本恢复 | 在相同模型、预算、数据、硬件和网络下比较时延分布、资源占用和覆盖。未实测前不写性能承诺 |

**验证、设计联调与证据。** 本版沿用 `docs/verification/issue-FM-NNN/` 下的分项记录。表内列出复核方法。本次不创建新的任务或持久化证据目录。

| 阶段 | 工程验证入口 | 前端与 Figma 验收 | 证据子目录 |
|---|---|---|---|
| M0 | 静态包 HTTP 驱动、主仓定向测试，核实项目验证技能的启动和 doctor 入口 | 静态站与本地包使用同一账号样例、视口、主题和版本。登记获准的 Figma 节点或访问限制 | `baseline/` 放入口清单、基准截图、环境和失败样例 |
| M1 | 主仓 `bun run typecheck`、`bun run test:unit` 及补件、处置和目录隔离测试 | 对照确认、待查、冲突、撤权和取消变体。分别核对按钮反馈和实际写入次数 | `contracts/` 放脱敏请求、前后版本、回执及负例 |
| M2 | 主仓 `bun run build:desktop`、`bun run test:integration`、`bun run test:e2e`。Web 构建使用 `bun --no-env-file run --cwd apps/web build` | 执行第 3.3 节联调。桌面 1440 × 930、1440 × 900、1280 × 800。手机 390 × 844、360 × 800。检查浅深主题、真实窗口缩放和断点两侧 | `live/` 按终端和样例放录屏或截图、操作、状态、副作用与清理结果 |
| M3 | 主仓 `bun run test`，按获批样本运行隔离回归。CI 未执行，远端结果与本地结果分开记录 | 相同场景复验视觉、键盘、触控与异常恢复。确认差异已修复或明确受阻 | `regression/`、`outer-loop/` 放回归结果、设计差异、验证覆盖与阻塞原因 |

<a id="candidate-phases"></a>

### 6.2 四端专项候选范围

**阶段边界。** W0～W9 属于既有交付。下表的 M0～M7 只在四端专项内使用，必须连同 W10～W17 阅读。FM-077～112 与 G17～G24 均为候选编号，未创建对应 Issue、未批准 PLAN，也未写入 DEVELOP。证据子目录相对未来获准的 `docs/verification/issue-FM-XXX/`，本次不创建目录。

| 里程碑 | 目标 | Issue/Wave | 前置依赖 | 验收门禁 |
|---|---|---|---|---|
| M0 | 静态基线、正式入口、设计和接口盘点 | FM-077 至 080，W10 | 当前基线和本方案确认 | G17，按[专项条件](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#scope-gate)双向核对来源、权限、契约与画框 |
| M1 | 启动、可信上下文、请求层、桌面桥、隔离测试 | FM-081 至 085，W11 | G17 | G18，真实服务返回有效 JSON，四端无登录界面 |
| M2 | 主题、基础控件、外壳、会话、票据和审批组件 | FM-086 至 090，W12 | G18 | G19，浅深色、禁用、焦点、错误和长文案可复用 |
| M3 | 桌面外壳、会话、Agent、发票 OA、研究、配置 | FM-091 至 096，W13 | G19 | G20，真实 Electron 的 14 个入口逐一通过 |
| M4 | B 端三个工作包、C 端两个、移动端三个 | FM-097 至 104，W14 | G19，可与 M3 并行 | G21，39 个主入口与 3 个合并路由分别核对，个人与团队隔离 |
| M5 | 会话连续性、逐票交接、审批、Agent 恢复 | FM-105 至 108，W15 | G20 与 G21 | G22，跨端版本一致、无重复业务效果 |
| M6 | 视觉、性能、可访问性和兼容性 | FM-109 至 111，W16 | G22 | G23，关键区域差异逐一解释，无阻断缺陷 |
| M7 | 正式产品回归与验证地图 | FM-112，W17 | G23 | G24，原型、产品、设备与外部证据分别判定 |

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

**性能与回归。** 记录相同工作区、同一票据版本、设备、冷暖启动及网络条件。Web 的 LCP、INP、CLS 目标分别为 2.5 秒、200 毫秒和 0.1 以内。开发环境和真实用户指标分别报告。桌面另测首窗、票面切换、内存与订阅释放。主题、断点及误差判据见[专项验收](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#scope-gate)。

**双循环。** Inner Loop 依次执行 launch、doctor、drive、evidence、cleanup，核对持久回执与失败副作用。Outer Loop 按 Source Wave、Live Pass、Triage 复核验证地图。已确认的历史任务不重开。新增缺口须先形成独立规格，再由总控编排。

## 七、当前版本详细规划与 Goal 准入

| AS-IS 能力/证据 | TO-BE 契约 | GAP | 保留/改造 | 迁移与回滚 | 验收 |
|---|---|---|---|---|---|
| M0 · 已有隔离测试、静态基准和四份原稿 | 01～03 固定入口与样例 | 新版状态不等同于历史回放 | 保留 244 个参考画框 | 保留原入口和隔离夹具 | 用 53 个菜单和 414 条分端样例验归属 |
| M1 · Host、统一 Web、PG 与控制协议均有源码 | 04～16、19～22、28、50～54 | 可信直达尚未接通，26 条菜单占位 | 复用身份校验、领域命令和原白名单 | 分路由回退，不切换写者 | 无主体不泄露数据，旧请求不得跨角色回写 |
| M2 · 原队列、记忆与恢复证据 | 17～18、23～27、29～43、55～63 | 原任务的隔离验证不能替代新版客户端实机验证 | 保留原始证据、预算和授权范围 | 核对在途意图后恢复旧入口 | D01～16 与跨端业务联合验收，专机用例单列 |
| M3 · [W9 工程回归](../verification/issue-FM-049/regression/windows-20261227/results.md)与双平台自审 | 44～49、64～76 | 生产签认和实体手机仍待独立验证 | 保留本人自审范围与原始实例回查 | 停写后查原单，不重复送审 | 研发验收、原型交互、真实平台和上线许可分开认定 |

<a id="surface-evidence"></a>

### 本次核验结果

**2026-12-27 同步。** [DEVELOP](DEVELOP.md#L748) 与 GitHub 逐号对照，FM-001～076 对应的 76 项均已关闭。W9 通过研发验收。四端设计已经确认，本次只同步两份文档，不授权下一轮实施。

| 层次 | 已核对的证据 | 尚不能据此认定 |
|---|---|---|
| 正式入口 | [统一 Web 实验](../verification/issue-FM-006/contracts/windows-20261226/results.md)、[桌面入口](../verification/issue-FM-007/contracts/windows-20261226/results.md)及本轮 42 条路由检查 | 全部业务已挂载、可信主体已部署或已删除旧登录界面 |
| 当前本地测试 | §6.2 的 A 组 8 项、93 次断言通过，B 组 12 项通过。覆盖连接代次、角色、修订、丢回执、财务核验和静态反例 | 新版完整应用、外部真实审批及远程 CI 通过 |
| 设计与现场 | 官方插件回读 1,194 个界面和状态画框、22 个起点、9,996 个动作。53 个功能分区对应 53 条设计依据。四端网页实测范围见 §4.2 | 每条连线都已手动播放，或全部分辨率、键盘与实体设备验收完成 |
| 原生平台 | [FM-075](../verification/issue-FM-075/oa/windows-20261227/results.md#L5) 保留飞书 ¥0.01、钉钉 ¥0.02 各一次本人自审及按原实例查回。历史授权已用完，未付款、未入账 | 独立财务签认、生产外发许可或继续提交真实申请 |
| 运行与补测 | [FM-063](../verification/issue-FM-063/oa/windows-20261227/results.md)、[停写与重启](../verification/issue-FM-076/oa/windows-20261227/results.md)及 [W9 外环](../verification/issue-FM-049/outer-loop/results.md)保留历史结果 | #89 的 TC-10～12、#95 的 TC-11～13、实体手机与跨设备弱网仍单列补测，不倒推阻塞已关闭任务 |

#### 早期原型与静态演示记录

以下实验保留用于回归，不描述当前部署状态。旧飞书 ¥1,280 与钉钉 ¥3,680 调试样例独立于本人低额自审和 Figma 样例，不能互换实例或复用授权。

| 实验与输入 | 观测 | 设计判断与限制 |
| --- | --- | --- |
| PGlite 内存 PG 19，100 个费用键各两次竞争 | 先查再写会产生 200 次允许判断，唯一键冲突处理只接受 100 行。故意重复插入后前一写入回滚，残留 0 行 | 用业务唯一约束加事务。单会话交错不代表多连接压力实测 |
| 旧代次、SENDING 超时、再次领取、同通知三次 | 影响行数依次为 0、1、0、1 | 未知结果只查原单，收件按平台事件编号去重 |
| Chrome 加载四端静态包，打开 OA，桌面播放飞书记录 | 宽屏 1420、手机 390，外层宽度与视口相等。回放前后 3 项 localStorage 内容一致 | 复用演示交互，不能据此认定生产回写。当时的校对板访问受限，现行四端原型证据见 §4.2 |
| 同一 Chrome 页面合成列表各刷新 16 次，去首轮 | 1000 条与 40 条窗口的 DOM 更新及布局中位数分别为 8.8 ms 和 0.3 ms | 优先试用分页。非正式端性能指标，需按 72、73 重测 |

当时本机 Docker 引擎不可达。之后的三服务与隔离 PostgreSQL 验证见上方 FM-051、063 和 076 的记录。本轮没有启动 Docker 或测试生产平台配额。

**四端实测。** 通过 Playwright 和 Chrome 在同一隔离浏览器上下文依次访问本地静态包的四个 #oa 入口。全新隔离工作区中，用内置合成票核对 FP-1001、W48、113 元、FM-236、FS-836 与 S10236。预置编号只用于演示。生产按显式绑定查原票和原事项，禁止用会话号推算申请号。 桌面确认模拟通过后，B、C 和手机均出现 FM-236、S10236 和相同意见。团队单 FM-235 在 B 端可见，C 和手机未显示。这是浏览器共享存储的演示证据，不代表跨设备或服务端 ACL 已通过。

#### 旧版核验记录（仅供回归定位）

2026-12-23，Windows 本机、Bun 1.4.5、Chrome 159.0.8154.113。核验范围为静态页面、结构、隔离原型与选定测试。完整生产验收另行授权。

- 本地 HTTP 预览四端及线上四条 #agent 入口均可打开，线上 B、C 并行加载超时后逐个访问成功。当时页面标示 2.1.0。核对工作区 97、S82–97、两种模式合计 16 个故障选择、68＋6 个命令展示与 40 张验收卡。没有对公开站提交数据。桌面、B、C、手机各用独立页面，不能据此证明跨机同步。
- 在临时 HTTP 站点按“检查运行环境 → 开启本次执行 → 查看可恢复事项 → 继续所选”操作。只有 W41 可勾选。点击推进一阶段后 FP-071 生成 v1，仍处置 60 张、10 张待补。刷新模拟冷启动后，自托管为 OFF、尝试 3 / 阶段 18 / 余 69 秒，切回本地仍为阶段 17 / 余 77 秒。属于浏览器合成状态验证，不证明数据库或 Windows 断电恢复。
- 桌面静态 W41 每页 8 张共 13 页。1440×930 交替切换全部与待补件，丢弃首次，12 次双动画帧观测中位约 8.2 ms、最高 8.4 ms。六视口均无页面级横向溢出。此数据受无头浏览器计时影响，不作为 SLA。
- esbuild 内存打包 React 19.3.0 生产原型，同一行更新 40 次。全量 100 行、分页 8 行、分页加稳定 Props 与 memo 分别调用行渲染 4000、320、40 次，强制布局 p95 约 0.4、0.1、0.1 ms。合成行不代表正式复杂列表。先分页，实测热点才做 memo，不默认虚拟化。
- 两个独立内存 SQLite 模拟业务与原生记录，旧代次、首次领取、同版本迟到领取影响行数 0/1/0。补投同一结果首次 1、重放 0。控制原型验证六操作，OFF、旧代次、未选中、正常选中、71 未明的可推进数依次为 0、0、0、30、29。原 Zod 拒绝补料中混入 epoch。未验证 PG 真并发、容器重启或外部服务。
- 选定 storage、submission-stop、cloud-storage、cloud-queue、versions 及桌面连接、队列、面板测试共 8 文件，69 通过、3 跳过、0 失败。跳过为 Linux 权限相关的原生目录检查，不能计为通过。未覆盖 03 既有技能故障。
- 部署根存在，检查时未见条目。desktop-linux 指向本机命名管道，无 DOCKER_HOST / DOCKER_CONTEXT 覆盖。Compose v5.8.1，未发现 2222 监听。引擎管道不可达，PG 容器、网络、角色、数据卷及重启策略均待核实。未启动服务、写入部署根或执行迁移。

### Goal 准入与停止条件

W0～W9 共 76 个节点、161 条直接依赖、218 个实施单元、959 项 AC 和 1,432 项 TC。数量表示历史计划规模。G12～G16 记录 OA 交付路径，G8 对应 W9 研发总验。历史批准不覆盖四端专项、企业外发、独立财务签认或生产部署。

**停止条件。** 本次只同步四端方案与本文。设计确认不放行 [候选 G17](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#scope-gate)。须另获授权，先写唯一 Issue 或 SPEC，再由 [DEVELOP](DEVELOP.md) 编排依赖、所有权与门禁。各项 PLAN 独立批准，验证基线和隔离资源齐备后方可启动。缺证据保持待验。本轮不写 Issue、PLAN、TEST 或执行提示词，不运行远程 CI。

#### v2.2.8 任务与 GitHub 对照

FM 编号标识本地任务，GitHub 编号来自原仓库。以下只保留 W0～W9 的 76 组规格、远端与计划链接，状态以[开发总控](DEVELOP.md#L744)及原仓库为准。

| Wave | 任务规格 | GitHub | 实施与测试 |
| --- | --- | --- | --- |
| W0 | [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) | [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) | [计划](../plans/v2.2/FM-001-PLAN.md) |
| W0 | [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) | [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) | [计划](../plans/v2.2/FM-002-PLAN.md) |
| W0 | [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) | [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) | [计划](../plans/v2.2/FM-003-PLAN.md) |
| W1 | [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) | [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) | [计划](../plans/v2.2/FM-004-PLAN.md) |
| W1 | [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) | [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | [计划](../plans/v2.2/FM-005-PLAN.md) |
| W1 | [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) | [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) | [计划](../plans/v2.2/FM-006-PLAN.md) |
| W1 | [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) | [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) | [计划](../plans/v2.2/FM-007-PLAN.md) |
| W1 | [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) | [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) | [计划](../plans/v2.2/FM-008-PLAN.md) |
| W1 | [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) | [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | [计划](../plans/v2.2/FM-009-PLAN.md) |
| W1 | [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) | [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) | [计划](../plans/v2.2/FM-010-PLAN.md) |
| W1 | [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) | [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) | [计划](../plans/v2.2/FM-011-PLAN.md) |
| W1 | [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) | [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) | [计划](../plans/v2.2/FM-012-PLAN.md) |
| W3 | [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) | [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | [计划](../plans/v2.2/FM-013-PLAN.md) |
| W3 | [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) | [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) | [计划](../plans/v2.2/FM-014-PLAN.md) |
| W3 | [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) | [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) | [计划](../plans/v2.2/FM-015-PLAN.md) |
| W3 | [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) | [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | [计划](../plans/v2.2/FM-016-PLAN.md) |
| W4 | [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) | [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) | [计划](../plans/v2.2/FM-017-PLAN.md) |
| W4 | [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) | [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) | [计划](../plans/v2.2/FM-018-PLAN.md) |
| W3 | [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) | [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | [计划](../plans/v2.2/FM-019-PLAN.md) |
| W3 | [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) | [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) | [计划](../plans/v2.2/FM-020-PLAN.md) |
| W3 | [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) | [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) | [计划](../plans/v2.2/FM-021-PLAN.md) |
| W3 | [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) | [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) | [计划](../plans/v2.2/FM-022-PLAN.md) |
| W4 | [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) | [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | [计划](../plans/v2.2/FM-023-PLAN.md) |
| W4 | [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) | [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | [计划](../plans/v2.2/FM-024-PLAN.md) |
| W4 | [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) | [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | [计划](../plans/v2.2/FM-025-PLAN.md) |
| W4 | [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) | [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) | [计划](../plans/v2.2/FM-026-PLAN.md) |
| W4 | [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) | [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) | [计划](../plans/v2.2/FM-027-PLAN.md) |
| W3 | [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) | [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) | [计划](../plans/v2.2/FM-028-PLAN.md) |
| W5 | [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) | [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | [计划](../plans/v2.2/FM-029-PLAN.md) |
| W5 | [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) | [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | [计划](../plans/v2.2/FM-030-PLAN.md) |
| W5 | [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) | [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | [计划](../plans/v2.2/FM-031-PLAN.md) |
| W5 | [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) | [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) | [计划](../plans/v2.2/FM-032-PLAN.md) |
| W5 | [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) | [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) | [计划](../plans/v2.2/FM-033-PLAN.md) |
| W5 | [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) | [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) | [计划](../plans/v2.2/FM-034-PLAN.md) |
| W5 | [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) | [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) | [计划](../plans/v2.2/FM-035-PLAN.md) |
| W5 | [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) | [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) | [计划](../plans/v2.2/FM-036-PLAN.md) |
| W5 | [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) | [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) | [计划](../plans/v2.2/FM-037-PLAN.md) |
| W4 | [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) | [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) | [计划](../plans/v2.2/FM-038-PLAN.md) |
| W4 | [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) | [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) | [计划](../plans/v2.2/FM-039-PLAN.md) |
| W4 | [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) | [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) | [计划](../plans/v2.2/FM-040-PLAN.md) |
| W4 | [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) | [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) | [计划](../plans/v2.2/FM-041-PLAN.md) |
| W5 | [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) | [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | [计划](../plans/v2.2/FM-042-PLAN.md) |
| W5 | [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) | [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) | [计划](../plans/v2.2/FM-043-PLAN.md) |
| W7 | [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) | [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) | [计划](../plans/v2.2/FM-044-PLAN.md) |
| W7 | [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) | [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) | [计划](../plans/v2.2/FM-045-PLAN.md) |
| W7 | [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) | [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | [计划](../plans/v2.2/FM-046-PLAN.md) |
| W7 | [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) | [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) | [计划](../plans/v2.2/FM-047-PLAN.md) |
| W7 | [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) | [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | [计划](../plans/v2.2/FM-048-PLAN.md) |
| W9 | [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) | [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) | [计划](../plans/v2.2/FM-049-PLAN.md) |
| W2 | [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) | [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) | [计划](../plans/v2.2/FM-050-PLAN.md) |
| W2 | [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) | [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) | [计划](../plans/v2.2/FM-051-PLAN.md) |
| W2 | [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) | [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) | [计划](../plans/v2.2/FM-052-PLAN.md) |
| W2 | [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) | [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) | [计划](../plans/v2.2/FM-053-PLAN.md) |
| W2 | [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) | [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | [计划](../plans/v2.2/FM-054-PLAN.md) |
| W4 | [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) | [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | [计划](../plans/v2.2/FM-055-PLAN.md) |
| W4 | [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) | [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) | [计划](../plans/v2.2/FM-056-PLAN.md) |
| W4 | [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) | [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | [计划](../plans/v2.2/FM-057-PLAN.md) |
| W4 | [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) | [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) | [计划](../plans/v2.2/FM-058-PLAN.md) |
| W6 | [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) | [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) | [计划](../plans/v2.2/FM-059-PLAN.md) |
| W6 | [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) | [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) | [计划](../plans/v2.2/FM-060-PLAN.md) |
| W5 | [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) | [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | [计划](../plans/v2.2/FM-061-PLAN.md) |
| W4 | [FM-062 来源资格](../issue/FM-062-按原票和处置凭证核定可报销费用.md) | [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) | [计划](../plans/v2.2/FM-062-PLAN.md) |
| W5 | [FM-063 事务与许可](../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) | [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98) | [计划](../plans/v2.2/FM-063-PLAN.md) |
| W7 | [FM-064 连接与身份](../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) | [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99) | [计划](../plans/v2.2/FM-064-PLAN.md) |
| W8 | [FM-065 飞书适配](../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) | [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) | [计划](../plans/v2.2/FM-065-PLAN.md) |
| W8 | [FM-066 钉钉适配](../issue/FM-066-复核钉钉创建失败并接入实例查重.md) | [#101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101) | [计划](../plans/v2.2/FM-066-PLAN.md) |
| W8 | [FM-067 原单对账](../issue/FM-067-按原平台核实未决申请与离线审批.md) | [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) | [计划](../plans/v2.2/FM-067-PLAN.md) |
| W8 | [FM-068 申请确认](../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) | [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) | [计划](../plans/v2.2/FM-068-PLAN.md) |
| W8 | [FM-069 单次发送](../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) | [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104) | [计划](../plans/v2.2/FM-069-PLAN.md) |
| W8 | [FM-070 事件核验](../issue/FM-070-持久化平台事件并按实例详情确认状态.md) | [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105) | [计划](../plans/v2.2/FM-070-PLAN.md) |
| W8 | [FM-071 结果回写](../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) | [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106) | [计划](../plans/v2.2/FM-071-PLAN.md) |
| W8 | [FM-072 财务审批台](../issue/FM-072-在桌面与 B 端核对审批来源和异常队列.md) | [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107) | [计划](../plans/v2.2/FM-072-PLAN.md) |
| W8 | [FM-073 个人申请](../issue/FM-073-让 C 端和手机从原待办补件并查看回执.md) | [#108](https://github.com/ChaoDiDiaoAA/Flowmate/issues/108) | [计划](../plans/v2.2/FM-073-PLAN.md) |
| W8 | [FM-074 双平台故障](../issue/FM-074-分别验证双平台故障矩阵和会话回归.md) | [#109](https://github.com/ChaoDiDiaoAA/Flowmate/issues/109) | [计划](../plans/v2.2/FM-074-PLAN.md) |
| W8 | [FM-075 授权试点](../issue/FM-075-按平台核实低额试点许可与原生办理证据.md) | [#110](https://github.com/ChaoDiDiaoAA/Flowmate/issues/110) | [计划](../plans/v2.2/FM-075-PLAN.md) |
| W8 | [FM-076 停写恢复](../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) | [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111) | [计划](../plans/v2.2/FM-076-PLAN.md) |
