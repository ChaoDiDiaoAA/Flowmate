# Flowmate Personal Agent v1.8｜双模式功能审计、持久化与任务恢复方案

**方案 A · 2026-12-22 · 源码审计、实施设计与发布验收**

> **本期只运行在你的 Windows 电脑上。** 日常使用本地模式。需要独立工作区、服务端队列和集中复核时，手动开启自托管，部署位置选“本机 Docker”。远程服务器仍是自托管的另一种部署位置，当前不启用。Windows 关机后两边都停止执行。
>
> **进度写在哪里**　本地助手把业务表与 Pi 原生表写入同一个 `data/app.sqlite`，文件资料仍由产品目录管理。自托管改造的目标是既有 PostgreSQL 专库保存业务事实、每个运行时独立持有 Pi SQLite、持久卷保存材料。自托管重启后默认禁止执行，由本人核对后选定事项。本地保留原有启动恢复行为。
>
> **恢复有边界。** 必须能读到原库、原会话及必要资料。介质损坏、误删数据卷或丢失原件后，系统无法凭聊天记录或任务摘要重建丢失的数据。无法确认的外部操作保持待核验，禁止自动重复执行。

**审计结论**　v1.7 列全了本次核对的 68 个桌面命令，但不足以判定迁移后功能完整。原表清单没有明确列出停止请求回执、固定模型绑定和助手配置等关键数据。它也没有给出本地启动修正与 Pi 任务图逐状态验收。漏迁任意一项，都可能出现“能查到 Work，却无法安全继续”的情况。

**当前决策**　保留原本地入口和原服务器协议。按本方案开发并在隔离环境验证自托管后再切换。当前仓库中的服务器业务路径仍使用 SQLite。PG 仓储、三服务部署、关机后禁止自动执行和跨库对账是本版要求，未在你的电脑上部署。

### v1.7 逐项复核结果

| 核查项 | v1.7 判定 | v1.8 补全及验收位置 |
|---|---|---|
| 两个入口、两种自托管位置 | 保留 | 第 1 节明确独立写入者、位置冻结、禁用远端 |
| 配置、逐票工作、复核、设备、反馈、历史、记忆等 14 组命令 | 命令覆盖，缺跨重启判据 | 第 5 节逐条列出 68 项，第 6.2 节逐组核对重启后的业务结果 |
| 本地存储和退出 | 未交代同一文件的事务边界 | 第 1.8 节按打开、写入、关闭和冷启动验收 |
| 本地与自托管的启动修正 | 缺设备、记忆、模型发送中的处理 | 第 1.9 节按原状态迁移，区分只读、修复与执行 |
| 服务器业务库 | 原表清单不足 | 第 4.3 节补充关键表、客户端专属数据与多工作区约束 |
| Pi 文件与 PG 业务账 | 有分层，缺少逐个中断点的判据 | 第 4.4–4.5 节规定绑定检查和两侧不一致时的处理 |
| 服务重开与任务继续 | 需区分初始化、实际调度、业务继续 | 第 7.4–7.6 节覆盖 6 种任务状态、前置检查和停止证明 |
| 完整保留的证据 | 缺实机对照 | 第 10.5 节列出 16 个阻断发布的专项用例，第 11.4 节记录本次实测范围 |

**快速导航**

| 你要判断的事 | 阅读位置 |
|---|---|
| 两个模式怎么选，哪些功能只能在其中一边使用 | 第 1.1–1.3 节 |
| 同一台机器如何隔离，未来怎么接远程服务器 | 第 1.4–1.7 节 |
| 现有 PG 如何复用，哪些需要付费，容器怎么分 | 第 2–4 节 |
| 每条命令如何保留，Pi 恢复会不会重跑 | 第 5–7 节 |
| 业务样例、重启规则和恢复操作 | 第 8–9 节 |
| 实施顺序、回归用例、实测与未测范围 | 第 10–11 节 |

## 01　产品决策与两种模式

### 1.1 看谁持有任务，再看服务运行在哪里

| 选择 | 本地模式 | 自托管 · 本机 Docker | 自托管 · 远程服务器 |
|---|---|---|---|
| 本期状态 | 保留现有实现，建议新用户默认 | 本期唯一自托管部署目标，待改造 | 支持同一部署规范，当前禁用 |
| 执行主体 | Windows Bun Host 或明确启用的 ServiceOwner | 本机 Linux 容器内的 Authority 和 Agent Worker | 远端同版本 Authority 和 Worker |
| 主要数据 | 产品目录的 `data/app.sqlite` 内分表保存业务和 Pi，文件单独管理 | 现有 Docker PG 专库、Pi SQLite 卷、材料卷 | 服务器可独立访问的 PG 和专属持久卷 |
| 完全退出桌面 | 普通 Host 退出后停止。若独立服务已启用且运行，合格任务可继续，须实机验证 | 服务仍运行、许可有效时可继续，依赖桌面的动作等待 | 同左，运行不依赖本机 Docker |
| 退出本机 Docker | 不依赖它的任务可继续，另行部署在 Docker 的外部依赖可能不可用 | 执行中断，重开后先对账 | 服务端独立运行，设备工具按实际连接决定 |
| Windows 关机 | 停止 | 停止，重启默认关闭 | 将来若启用，已授权的纯服务端阶段可继续。需本机的步骤等待 |
| 重启后 | 原 Host 或 ServiceOwner 按原规则核验任务 | 执行关闭，核对原进度后手动选择事项 | 同样要求服务器重启后重新授权 |
| 适合的工作 | 个人处理、使用本机模型配置、表单及反馈 | 独立保管资料、管理队列和结果投递、验证脱离桌面的服务 | 将来确实需要电脑关机后仍执行时再启用 |

**同机运行的实际价值**　例如只需复核三张票并在 Windows 表单填入已确认字段，直接用本地模式。要把一批已批准材料交给独立服务，关掉桌面后继续处理其余票，稍后重连检查队列、候选与投递回执，才值得开自托管。只为关窗口后继续运行，也可先验收本地 Windows 服务。自托管带来的成本包括独立资料存储、凭据管理与版本维护，同机部署无法抵御整机停电。

### 1.2 源码基线和保留口径

- [Flowmate main](https://github.com/ChaoDiDiaoAA/Flowmate/tree/a2b9159822076305d595dfe120436709f5009665) 本次核对提交 `a2b9159822076305d595dfe120436709f5009665`。依据[使用手册](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/docs/public/personal-agent.zh-CN.md)、[桌面入口](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-agent.tsx)、[原服务器部署说明](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/deploy/cloud/README.zh-CN.md)、契约、服务实现与测试进行对照。
- [Flowmate 依赖](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/package.json#L6-L12)和[锁文件](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/bun.lock)指定 `@earendil-works/pi-durable@1.4.0`。以 [Pi 1.4.0 代码快照](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/package.json) `4a080252f06caf63a525d7873c5d94d3c23887e0` 为审计对象。本次另行查看的 [Pi main](https://github.com/earendil-works/pi/blob/49ed1efcd9722f9f941d1c8300f82349c64ede3b/packages/durable/package.json) 已标为 1.11.0。此次不升级 Pi，不把新版本行为推定给旧库。
- AiNativeCrm 上传包 `AiNativeCrm-main(1).zip` 为部署参照。`docker-compose.prod.yml:92–107`、`workers/agent-worker/main.ts:281–354,611–681`、`lib/agent-engine/queue/queue.ts:132–182` 分别提供独立 Worker、启停和领取方式。`supabase/migrations/*_0400_*` 与 `*_0413_*` 提供审批凭证和事件序号思路。移植行为，保留 Flowmate 已有的业务语义和进程隔离。

[页面入口](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-agent.tsx#L124-L133)已经分为 `local` 和 `cloud`。[应用组装](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/personal-agent.ts#L374-L411)共用模型服务、任务服务、协调器和事项服务，但选择不同的 Durable 端口。[本地包装器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/local-durable-runtime.ts#L6-L35)先查原 Session，只放行 `runtimeKind=durable` 且 `durableRuntimeId=local`。[准入](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/admission.ts#L280-L286)另按运行位置复核。即便两个进程在同一台机器上，也不能互读对方的任务文件并续跑。

**覆盖口径**　以下“共有”表示两个原入口存在对应能力，“本地专有”和“自托管专有”保留原差异，“改造”是拟实施行为。原自托管列以源码的 cloud 分支为基线，本期与未来两种部署目标遵守同一能力边界。合成示例使用虚构 ID。文中“工作区”表示运行位置和授权范围，聊天文件夹只负责界面组织，不能作为权限证据。Chats、Invoices、Deep Research 的普通 AgentSession 路径保持原样。

### 1.3 功能保留矩阵

| 能力 | 本地模式 | 自托管模式 | 回归判据 |
|---|---|---|---|
| 助手模型、偏好与思考级别 | 选择已配置且 Durable 支持的模型与级别 | [入口](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-main.ts#L78-L96)绑定已配置 DeepSeek，初始思考级别 off，由 Authority 代理 | 不把桌面模型密钥复制到 Worker，不私自替换旧模型。两边都可能调用付费外部模型 |
| 办理文件夹、工具、扩展 | 可选本机工作目录，按配置授权工具 | 目录必须为 null，工具受服务能力限制 | [配置页](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-configuration.tsx#L314-L405)按能力显示。两边保留可用 Skill，所选扩展无 Durable 适配时拒绝，不能把 Skill 和扩展混为一类 |
| Prompt、Skill 与资源 | 从原资源库按版本冻结 | 先导出并上传选定版本，再保存引用 | 断线核对原上传，不能改用最新版本 |
| 发票和补充材料 | 使用已登记原件、外部解析件和许可引用 | 仅上传明确选择的版本，换成服务端材料引用 | 上传成功不等于事项受理，不自动同步整个发票库 |
| 创建时限 | 使用本机 runtimeDefaults.timeoutMs，缺省回退 120 秒，拒收 cloudTimeoutMs | 允许 cloudTimeoutMs，缺省 120 秒，上限 24 小时 | [预算冻结](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts#L621-L634)后不得套用普通 Run 的时限。首次创建要测试无填值、边界和超限 |
| 目标、票集、逐票 Todo | 固定集合，独立推进 | 规则相同，增加服务端材料授权 | A 缺件时 B 可继续。新增票另建 Work |
| 补料和继续 | 活动阶段按准入消费，停止或失败后先保存 | 同左，并受本次执行许可约束 | 原请求可回查，不篡改在途参数，不因补料绕过显式继续 |
| 关联新事项 | 由已结束事项准备新目标 | 同位置核对来源及材料授权 | 新建须确认，不继承旧处置和执行权 |
| 停止、取消和恢复 | 由原拥有者核实 Attempt | Authority、Worker 和原生记录交叉核实 | 停止尝试、取消整个事项、关闭服务是三个动作 |
| 原票、候选、编辑及接受 | Invoices 面板对照原件，接受结果 | 专用复核面板读原件和页，保存、接受或拒绝并查询原凭证 | 已接受再关联处置。普通拒绝仍可待处理 |
| 独立复核 | 选择未处置候选并确认共享范围 | 同样绑定候选版本和 reviewer 阶段 | 建议不能代替本人接受，过期版本不能覆盖新决定 |
| **本机表单协助** | [观察、填写工具](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/personal-agent.ts#L70-L82)在有适配器并授权时可用，还应保留手选 AgentSession 的 Fill 路径 | 不注册这组本地工具，即使部署在本机也不开放 | 保留两条[表单测试路径](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/desktop/personal-agent.e2e.test.ts#L953-L1040)，不能用通用桌面能力伪装支持 |
| Windows 桌面动作 | 本机选窗、观察，点击或输入逐次审批 | 通过受限中继请求已连接 Windows 桌面 | 验证原窗口与控件，换连接需重绑，未知结果先查证 |
| 浏览器读取 | 未通过服务入口启动时需手动准备 WebBridge | 原入口可尝试在桌面启动或复用桥，失败只降级设备能力 | 逐票选专用页、一次授权一次同源读取。不能改为容器内任意爬取 |
| 子代理 | 授权后用 Durable 只读取证 | 同一预算与并发规则，另有子报告协议 | 四个子执行中有一个停止未确认，第五个不能进入。回查父任务消费证据 |
| 会话、历史、时间线和压缩 | 本地原生记录、逐票历史和旧根会话 | 远端原生分段读取，区分预览、已存结果和投递 | 兼容旧历史，查看不增加模型调用。压缩继续使用原预算 |
| **候选反馈与模型观测** | Helpful / Not helpful、原执行定位、受限模型观测 | 两个反馈命令明确拒绝。保留服务端业务时间线和模型尝试账本 | [反馈挂载](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/personal-agent.ts#L450-L455)及[拒绝分支](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-service.ts#L133-L140)均保留，界面不伪造成功 |
| 输入队列、实时预览、结果补投 | 保留原协调和任务查询，无跨服务投递面板 | 按票读取和控制原生输入，查看预览、结果投递及受限补投 | 已投递响应丢失只能查原凭证，不新跑模型 |
| 长期记忆 | 本地位置的策略和原 Work 绑定 | 连接的工作区及其账号、用户、peer，独立管理桥 | 获准跨 Work，禁止跨位置默认共享。保留手动确认、检索、遗忘、未知写入对账，关闭发票自动采集 |
| 进程、断线与设备 | Host 与 ServiceOwner 互斥，显式选择服务后失联不回退 | 桌面通过 SSH Bridge 连接，无可用服务时显示离线 | 两边都保留断线重查。在线、执行许可、设备可用、未决操作分别显示 |
| 数据持久化与任务恢复 | 原产品数据根、原 Session 和本地 Durable 适配器 | PG 业务记录、原生 SQLite 检查点与受管文件分别核对 | 已完成事项只读，待审批不跳过，故障后只继续合格的原任务 |

**完整保留的含义**　例如已有本地表单事项升级后继续在原本地入口使用，已有服务器事项仍可在验证过的服务器入口查证。把本地表单、任意供应商或候选反馈强行开放给服务器会改变现有授权和功能边界，本版不做这种扩权。

### 1.4 两个入口与部署配置

```mermaid
flowchart TD
    U["Personal Agent"] --> L["本地模式"]
    U --> S["自托管模式"]
    L --> H{"谁持有本地 Application"}
    H --> B["Bun Host"]
    H --> O["Windows ServiceOwner"]
    B --> D["本地产品目录与 Pi 存储"]
    O --> D
    S --> T{"已验证的部署配置"}
    T --> W["本机 Docker · 本期"]
    T -.-> R["远程服务器 · 本期禁用"]
    W --> A["本机 Authority 与 Worker"]
    A --> P["本机 PG 专库与 Pi 卷"]
    R -.-> F["独立服务器栈与独立数据"]
```

**界面交互**

1. 仅在 Personal Agent 中显示“本地模式 / 自托管模式”两个选项。选本地时显示“桌面进程”或“Windows 后台服务”和实际状态。自托管展开“部署位置、工作区、连接、执行、设备”五项，当前明确显示“本机 Docker · 电脑关机后停止”。远程选项显示“未配置”，本期不发起连接。其余工作区入口沿用原定义。
2. 本地主操作为“新建事项、查看已保存事项、助手配置”。自托管离线时提供“检查环境、连接工作区”，只读时可以查历史，执行关闭时不能用新建或继续偷偷启动。开启后显示“新建事项、继续所选、停止自托管执行”。断开连接与停止服务使用不同按钮。服务已开启、界面离开时明确提示哪些任务仍可执行。
3. 已保存事项保留逐票、任务、历史、时间线、独立复核、补料和回执入口。选中事项时显示来源、最后核验时间、预算与所需设备。仅本地显示表单和反馈，仅自托管显示队列、补投和服务启停。两边都有的工具在缺依赖时显示原因。切换模式先处理未保存表单，右侧已有对话不因切换左侧栏目而被模拟回答覆盖。
4. 连接、执行、设备、未决操作单独取状态。示例为“本机 Docker 已连接 · 执行已关闭 · 浏览器未连接 · 1 项待核验”。SSH 中断时显示“执行状态未知”，不得报告“已停止”。公共演示只加载合成数据，四端路由不下发真实凭据。

**交互验收**　桌面保留三栏。中栏承载模式选择与当前事项，右栏保持原会话和所属工作区，不能把左侧切换当成会话切换或授权。若右栏属于其他位置，禁止将其附件、上下文和记忆自动用于当前 Work。组件拆为模式选择、部署配置、实例状态、事项操作与回执面板。按完整归属缓存，离开页面取消轮询，历史分页、原件按需读取。用 Figma 原型调试明暗主题、离线、审批中、只读、停止未确认、原生卷不可用及手机窄屏状态。工程验收复用严格契约、组件测试和桌面 E2E，记录请求 ID、视图代次与耗时，调试日志不复制票面、密钥或模型正文。

**配置兼容**　[当前应用默认值](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/app.tsx#L201-L214)在没有本地选择时偏向 `cloud`，还有单独的 `flowmate.workbench-location`。v1.8 **建议仅全新安装默认本地**。升级保留原用户显式选择，将原 `cloud` 标签显示为“自托管”，不批量重写数据库、错误码、SSH 命令或记忆环境。已有服务器事项即使本期禁用远程也保留记录和原连接配置，提示“原实例未启用”，绝不改指 localhost。

[旧连接](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/cloud-connection-state.ts#L3-L16)只保存一份 `flowmate.personal-agent.cloud-connection.v1`，16 KiB 上限。[连接结构](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L115-L121)采用严格校验。新增版本化配置清单由桌面主进程管理，旧配置只读导入并待确认，校验通过后再切换。损坏时保留原值并给出修复入口。不能把新增字段直接塞进旧 Zod 命令。

下面是拟新增的**安装策略**，不含可复用密钥。`profileId` 是本机配置索引。`instanceId` 是安装时登记并由受信端核实的稳定实例标识。工作区 ID 取实际部署值，不靠随机填表猜测。

```json
{
  "schemaVersion": 2,
  "defaultModeForNewInstall": "local",
  "allowedTargets": ["localDocker"],
  "activeSelfHostedProfile": "win-main",
  "profiles": [
    {
      "profileId": "win-main",
      "targetKind": "localDocker",
      "host": "127.0.0.1",
      "port": 2222,
      "instanceId": "6b1b88fe-d08e-44ff-bdec-66c80abf785e",
      "workspaceId": "f36f6aee-131c-4bc0-afa2-be03b5dae348",
      "sshCredentialRef": "win-main-bridge",
      "autoEnable": false
    }
  ]
}
```

### 1.5 运行归属与切换协议

- **外层路由**用 `mode + instanceId + workspaceId + workId`，再按原契约带上 item、session、attempt、participant 和 request。对本地历史，实例为当前产品数据根的稳定 ID，工作区使用经授权的原归属或本地命名空间映射，不能发明可互换的 cloud ID。身份必须由服务端绑定已认证主体。地址、标签、目录名和 UI 文件夹都不能授予权限。
- **连接握手**先核实 SSH 主机公钥与角色，再通过新增受限管理操作 `pa.describe` 读取实例、工作区、协议版本、能力、控制代次和存储版本。旧服务尚无该操作时只允许显式验证过的旧版兼容路径，不允许启动新 PG 写者。映射后继续使用原 `local/cloud` 协议，安装策略中的目标枚举为 `localDocker` 和 `remoteServer`，本期只允许前者。当前安装的远程禁令在主进程与控制器共同执行。仅允许已登记的回环端点及本机引擎，不接收页面传入的任意主机或 Compose 参数。
- **切换展示**先保存或放弃草稿，递增视图代次，取消订阅并清空旧的敏感视图，再核对新位置快照。缓存、游标、上传断点、原请求、复核目标、设备决定、记忆和草稿按完整归属分开。旧响应仅可归档到旧身份，不能改变当前 UI。已派发工作不会因切页取消。未确认的原操作必须回原所有者查证。
- **禁止热迁移**。本地事项不能直接换成自托管执行。确需重建时，经明确选择和授权复制指定材料，生成新 Work，单独计费，保留来源说明，不继承原处置、凭据、审批或原生提交。跨位置不得伪造同工作区的 `source`。同一批发票若要交接，先停稳旧执行、核实在途效果并提示重复处理风险。
- **故障默认拒绝**。ServiceOwner 断线禁止第二个 Host，同机服务断线禁止用本地库代写，远端不可达禁止转本机。两种模式可持有各自不同的 Work，设备操作仍遵循同一 Windows 桌面的串行约束。禁止让同一原生库拥有两个写者。

### 1.6 远程服务器部署规范

本期实现配置类型、共用客户端和隔离测试，**不在远程安装、迁移数据或开端口**。下表是后续部署所需的差异清单。远程发布需要独立验收，不影响首期 Windows 交付。

| 部件 | 本机 Docker | 未来远程服务器 |
|---|---|---|
| 部署与启动 | 本机控制器选择本机 Docker context | 在服务器上部署同版本 Linux 镜像和独立管理进程。客户端只连接固定 SSH 命令，不控制远端 Docker API |
| 网络 | 仅回环地址发布 Bridge | 独立 Compose 覆盖文件替换本机端口映射，仅在受控私网地址提供 SSH Bridge。防火墙限制来源，单独验主机密钥。PG 和内部 Socket 不对公网开放 |
| 在线依赖 | 已有本机 PG、专用卷和本地凭据 | 服务器内网 PG、独立卷、模型与记忆凭据。拔掉 Windows 网络也可完成非设备步骤，不回连家中 PG |
| 许可和操作 | 由本机签发本次许可 | 由远端管理进程签发和撤销。保留手动启用、到期停发、重启默认 OFF。关闭笔记本不撤销远端仍有效的授权 |
| 运维 | 检查挂载、磁盘与执行状态，由本人启动或停止 | 服务器独立提供日志、磁盘告警、预算上限、停止与原任务对账入口 |
| Windows 设备 | 桌面连接、逐票授权 | 同样需要已连接的真实设备。Windows 离线时不假造网页读取、输入或审批结果 |

**部署文件边界**　拟在仓库新增 `deploy/self-hosted/compose.yaml`，共用 Authority、Bridge、Worker 三个服务定义。本机使用 `overlays/windows-docker.yaml` 注入本机网络、回环端口和卷名，远程使用 `overlays/remote-linux.yaml` 注入远端内网地址、专库、独立密钥及卷名。第 3.2 节展示本机配置合并后的效果。公共定义不发布端口，每次只加载一个覆盖文件。安装器对渲染结果检查唯一 Bridge 地址、镜像摘要、外部卷及目标实例，拒绝重复发布和不同环境混用。

**两种开通方式**　新环境使用新实例和新工作区，旧环境保持不变。迁移既有自托管工作区时按第 10.3 节冷迁移，保留原工作区和业务 ID，记录经授权的旧、新实例映射。先冻结旧端、撤销凭据和网络写权，再登记新实例、核对迁移结果、更新主机信任并手动启用。两个独立数据库中的 epoch 无法互相排斥，旧端状态不明就不得接管。验收时让旧端恢复联网，确认其不能再外发。

### 1.7 本期自托管的实际开关

| 操作或状态 | 自托管执行 | 数据与展示 |
|---|---|---|
| Windows 已关机或断电 | 本机没有运行中的 Worker，不能推进下一轮、调工具或接收新任务 | 本机 PG 与原生历史离线。Pages 静态演示仍可用 |
| Windows 开机，Docker Desktop 未启动 | 保持关闭 | 显示服务离线，不自动创建空工作区 |
| Docker 启动，已有 PG 自动启动 | 不启动执行。哪怕 PG 留有上次 ON 记录也无效 | 可以先核对数据库与卷，再开只读服务 |
| 只打开 Flowmate 或点击查看历史 | 不调模型，不重投，不恢复调度 | 可在只读服务就绪时查看保存记录。连接按钮不能触发执行 |
| 手动开启并提交或继续事项 | 仅处理本人这次授权的任务 | 进度、原始结果、待办和凭证落在本机 |
| 只关 Flowmate 窗口或断开 SSH | 默认允许已开启的后台任务在本机继续，直到明确停用或授权到期 | KimiCU、WebBridge 等需要在线桌面连接的步骤等待或受阻 |
| 锁屏、合盖、睡眠或休眠 | 锁屏可能仍运行，合盖取决于系统电源设置。对睡眠与休眠设计挂起与唤醒复核 | 不能把这些状态等同于关机。需要确定停止时先点“停止自托管执行” |
| 点击“停止自托管执行” | 禁止新派发，收尾在途工作，确认 Worker 退出 | 保留已提交状态，不取消整个 Work，不停止共享 PG |
| Docker 引擎停止或异常重启 | 本机执行中断。恢复后按异常退出核对，禁止自动恢复上次许可 | 未提交的写入可能丢失，不自动重放外部动作 |

**验收口径**　“关机即停”指这台电脑无法再发起新的 Agent 执行。已经离开本机的模型请求、已批准并已发出的操作、独立外部系统正在进行的工作可能产生迟到结果。Windows 关机不会自动取消整个发票事项，也不能证明外部操作失败。

[Windows 电源状态与快速启动](https://learn.microsoft.com/en-us/windows/win32/power/system-power-states)说明睡眠、休眠、快速启动与完整关机的差异。方案不依赖系统开机时间、最后一条日志或正常退出回调判断能否续跑。即使系统恢复了部分状态，执行许可也必须经过核验。

**适用范围**　下文第 2–4、9 节均为自托管本机 Docker 目标。保留本地模式原有符合条件的恢复语义，单独记录其真实行为。第 5–8 节用“本地 / 自托管”标识能力归属。

### 1.8 本地持久化与进程生命周期

**先确定谁拥有数据库。** 同一本地产品根只能有一个写入者。桌面连独立服务时，客户端断开不触发换主。开发时可用产品根相对路径定位数据，不能假定所有账户使用同一条 Windows 绝对路径。

| 阶段 | 固定源码事实 | 必须保留的行为 |
|---|---|---|
| 选择产品根 | [路径定义](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/shared/src/paths.ts#L76-L94) 将数据库放在 `data/app.sqlite`。[启动逻辑](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/bootstrap.ts#L254-L286) 可以创建文件，使用外键、1000 ms 忙等待、DELETE 日志与 EXCLUSIVE 锁 | 新装允许初始化。已登记的根若缺库、权限不符或打开了空目录，v1.8 增加启动前检查，拒绝以新库代替旧库。任务库与 [受管文件](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/managed-file-contents.ts) 分别查验 |
| 组装 | [两种端口的选择](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/personal-agent.ts#L374-L385) 仅本地将业务库 coordinator 传入 [Pi 存储适配](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/storage.ts#L18-L36)，原生表前缀 `fm_durable_` | 本地不额外启动服务器 Worker，不为每张发票另建 SQLite 文件。不同票的原生 Conversation 必须继续分开授权 |
| 业务写入 | [写入协调器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/write-coordinator.ts#L43-L128) 串行排队，事务使用 `BEGIN IMMEDIATE`。提交后才通知，回滚失败则报错并禁用后续排队操作 | 禁止在回调中重入队列、泄漏 executor 或把网络请求放进长事务。`read` 是排队入口，未强制 SQL 只读，不能用作权限边界 |
| 原生写入 | 适配器把 Pi 事务委托给同一 coordinator。已提交的业务记录与下一次原生提交之间仍有进程退出窗口 | 按原 Phase、请求键和会话对账。已有提交时认领原身份，未确定是否存在时阻断。禁止将“同文件”解释为“一次事务” |
| 关闭 | [Personal Agent 关闭](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/personal-agent.ts#L455-L465) 先撤销激活，发起协调器关闭，等待原生关闭和协调器返回。Pi 门面关闭后共享连接仍由 [产品拥有者](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/composition.ts#L454-L500) 释放 | 先禁止新增业务，保留在途提交结果。ServiceOwner 仍存活时只断开客户端。进程真正退出才释放锁。超时或关闭错误不得写成用户取消 |
| 再次启动 | [装配](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/composition.ts#L676-L706) 后启动协调器。[扫描](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/coordination.ts#L115-L168) 按未停止 Attempt 和 Session 位置取数，本地逐一推进，原服务端还有按代次和 Attempt 的并发控制 | 打开桌面可能启动原 Host，Host 启动可恢复合格工作。已启动后单独查看历史不得发起模型调用。测试把启动阶段和历史查询的调用数分开统计 |

**本地真实例子**　业务已经写入阶段 P17，Pi 也接受了提交 S81，尚未来得及回填阶段关联时进程退出。重开同一产品根后，根据原 Work、Attempt、阶段请求、逐票会话及参与者校验 S81，补齐关联后再观察它的状态。若 S81 已有候选，回查原工具提交，不能再保存一张候选。若只有 P17，先证明原生检索完整且确实没有提交，再按原资格和原请求决定是否提交。所有 ID 均为合成示例。

### 1.9 服务启动时必须保留的状态修正

[本地启动事务](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/bootstrap.ts#L261-L278) 包含七个更新。原服务器业务层迁入 PG 后，要把适用操作改成针对确切实例、工作区和已退出拥有者的条件更新。仅在获得独占修复资格后执行，避免一个进程误判另一个活进程。只读查询和 UI 重连不得执行修正。

| 原记录 | 启动后的事实 | 用户后续动作 |
|---|---|---|
| `invoice_work_desktop_actions.claimed` | `unknown` | 查原窗口、动作与回执，未核清前不再点击或输入 |
| `invoice_work_browser_reads.claimed` | `unknown` | 校验原页与授权消费状态，不自动复用一次性许可 |
| `memory_recalls.pending` | `unavailable` 且 entries 清空 | 本轮无可用结果，禁止拿旧候选冒充成功召回 |
| `memory_bindings.remote_state=creating` | `unknown` | 依原绑定查远端身份，不另建同名空间 |
| `memory_sync.sending` | `unknown` | 查原同步请求，防止重复写入 |
| `memory_remember_requests.sending` | `unknown` | 比对原请求和已存事实，禁止静默二次记忆 |
| `memory_forget_requests.sending` | `unknown` | 保持遗忘限制，不能因重启恢复可见性 |
| 自托管另有 `cloud_model_attempts.sending` | [启动前处理](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-service.ts#L43-L55) 调用 [recoverSending](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/cloud-model-attempts.ts#L161-L168) 转 `uncertain` | 保留费用不确定性和原请求身份，禁止用新 ID 自动重发 |

**防止误伤其他执行引擎。** [legacyRecoverySessionIds](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/sessions/input-ledger.ts#L406-L414) 在有运行时字段时仅选 `agent_session`，未知种类报错。无该列的旧表有单独兼容分支。[failInterrupted](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/repositories.ts#L4567-L4583) 和 [inspectRuntimeRecovery](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/repositories.ts#L4685-L4696) 还处理无 Session 的 Run。不得把所有 Durable Run 批量置失败。若数据库报告 `recoveryError`，协调器须保留阻断并给出原因。PG 改造后重放启动修正应影响零条已修正记录。

## 02　接入现有 Windows Docker PostgreSQL

本方案按 Windows 11、[Docker Desktop 的 WSL 2 后端](https://docs.docker.com/desktop/features/wsl/)与 Linux 容器编写。已知 PG 在本机 Docker 中。实际引擎、容器名、端口、网络、卷、数据库名和角色尚未连接核实。若使用 WSL 中独立 Docker Engine，保持所有服务在同一个本机引擎内，按实际引擎检查启动策略。

### 2.1 仅检查，不改变现有部署

在 Windows PowerShell 中运行。确认当前 context 指向本机 Docker，特别检查是否设置 DOCKER_HOST 或 DOCKER_CONTEXT 覆盖默认连接。以下命令不创建、不停止、不删除容器。

```powershell
docker context show
docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)
docker info --format 'Engine={{.Name}} OS={{.OSType}}'
docker compose version
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Ports}}"
$PgContainer = "替换为现有 PostgreSQL 容器名"
docker port $PgContainer
docker inspect --format '{{range .Mounts}}{{println .Type .Destination}}{{end}}' $PgContainer
docker inspect --format '{{range $k, $v := .NetworkSettings.Networks}}{{println $k}}{{end}}' $PgContainer
docker inspect --format '{{.HostConfig.RestartPolicy.Name}}' $PgContainer
$PgRole = "替换为已有的授权检查账号"
$PgDatabase = "替换为已存在的数据库名"
docker exec -it $PgContainer psql -X -U $PgRole -d $PgDatabase -c "SELECT current_database(), current_user, current_setting('server_version'), current_setting('port'), pg_is_in_recovery();"
```

确认引擎为本机、OSType 为 linux，PG 数据目录持久挂载，业务目标是可写主库。只看到 psql 成功还不够，需从 Authority 所在网络用专用角色测试读写回滚、授权、连接释放和断网。无需展示数据库密码或完整 docker inspect 输出。

### 2.2 连接方式

优先在同一 Docker 引擎内为现有 PG 和 Authority分配一个专用用户定义网络，由原 PG 的维护配置加入并设置唯一别名。Flowmate 将该网络声明为 external。若原有用户定义网络已经满足隔离要求，可以直接复用。不要为了加网络重建现有数据库或改写数据库目录。参考 [Compose 网络](https://docs.docker.com/compose/how-tos/networking/)与 [Docker Desktop 网络](https://docs.docker.com/desktop/features/networking/)。

| 调用方 | 目标示例 | 注意事项 |
|---|---|---|
| Windows 管理工具 | `127.0.0.1:实际宿主端口` | 只有 PG 原本发布该端口时才可用。无需新增公网映射 |
| Authority 容器 | `pg-flowmate:5432/flowmate_pa` | pg-flowmate 为建议的已配置别名，5432 为例子，按 PG 真实容器内端口填写 |
| Docker Worker | 只连指定 Unix Socket | 容器内 localhost 指向自身。不持有 PG 连接或供应商密钥 |
| Windows Flowmate | `127.0.0.1:2222` → 本机受限 SSH Bridge | 端口冲突可换，known_hosts 同步按实际端口设置。不得绑定全部网卡 |
| Cloudflare Pages | 无真实 PG 连接 | 公众浏览器中的 localhost 指向访问者自己，不可能用它访问你的电脑 |

### 2.3 复用现有 PG

[PostgreSQL 许可](https://www.postgresql.org/about/licence/)允许免许可费用使用。沿用原实例，在其中隔离 Flowmate 数据。

1. 使用 [独立数据库](https://www.postgresql.org/docs/current/sql-createdatabase.html) `flowmate_pa` 和私有 schema `pa`。检查现有库是否同名，绝不覆盖。若现有 PG 供 Langfuse 或其他项目使用，不迁移其业务表、修改其挂载或复用其超级用户。
2. 分离无登录 owner、受控迁移、运行身份。核对已有数据库的 PUBLIC CONNECT、schema 默认权限和 search_path。新角色只获本项目权限。不要为隔离新库直接撤销其他项目的合法访问。
3. 所有跨表约束含 workspace_id。启用 [RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)，运行角色非表主、无 BYPASSRLS。由服务端授权后在当前事务设置工作区，连接复用后重新绑定。RLS 不能替代服务器的成员和票据授权。
4. 试点连接池上限建议从 3 开始，按原服务峰值、保留连接、任务并发和磁盘 I/O 验证。先评估可用空间、卷是否持久、原 PG 版本和应用兼容性。停用 Flowmate 只释放自己的连接。**不停止共享 PostgreSQL、其他容器或其他项目。**

### 2.4 增量账单

| 项目 | 常态新增费用 | 何时增加 |
|---|---|---|
| 现有自管 PostgreSQL | 软件许可 $0 | 业务数据增长和磁盘扩容 |
| Docker Agent Worker | 本机运行，无新增服务器月租 | 额外计算、存储、流量、日志及实际环境许可 |
| 模型、外部记忆 | 关闭新执行并排空后无本方案新增模型请求 | 使用时按提供商计费。独立服务原有固定费用仍在 |
| Supabase Pro、Workers Paid | 本方案无需新增订阅 | 已有其他项目订阅不会因本方案自动取消 |

本期无需为数据持久化开通额外的云存储服务。按实际增长监测 PG、Pi 原生库、受管文件与日志的磁盘占用。空间不足时先限制新上传和新任务，保留查询、停止及必要收尾能力，禁止自动清除在用的材料或任务记录。

## 03　自托管的 Windows 单机架构

```mermaid
flowchart TD
    V["公开访客"] --> P["Cloudflare Pages 静态演示"]
    subgraph PC["用户的 Windows 电脑"]
        C["Flowmate 桌面与本机控制器"] --> L["受限 SSH Bridge"]
        L --> A["Authority 业务与模型代理"]
        A --> DB["现有 Docker PostgreSQL"]
        A <-->|Unix Socket| W["Agent Worker 与 Pi Durable"]
        W --> Q["Pi SQLite 持久卷"]
        A --> F["材料与版本资源卷"]
        DB --> G["现有 PostgreSQL 数据卷"]
    end
    A --> M["外部模型和已授权服务"]
```

本期自托管执行进程都在上图 Windows 边界内。本地模式单独运行。**不另设云上 Worker、定时器或故障接管机。** 如果旧部署曾真实运行，必须先验证其派发已停、凭据与所有权已撤销，不能留第二个执行者。

### 3.1 进程与凭据

- **桌面与启动控制器**。由本人在 Windows 上显式开启。打开桌面、切换功能、自动重连只允许读取状态。控制器由受信任的本机入口调用固定 Compose 项目，不能把 Docker 管理权限交给网页、模型或任一容器。
- **SSH Bridge**。独立 Linux 容器，仅[发布](https://docs.docker.com/engine/network/port-publishing/) `127.0.0.1:2222`。按 [桌面启动器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/main/cloud-ssh-launch.ts#L8-L39)使用专属用户和 Windows 绝对路径私钥，严格核对 `[127.0.0.1]:2222` 的服务器公钥。持久化服务器主机密钥并通过可信渠道核对，禁止每次重建自动替换信任。只允许固定命令和桌面 Socket。OpenViking 管理桥另设对应角色和目录。
- **Authority**。保留 [Linux 入口](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-main.ts#L35-L76)中的凭据、属主和目录检查。容器替换原 systemd 的 LoadCredential、StateDirectory、tmpfiles 和组初始化。凭据从单独的安全源放入容器内仅授权 UID 可读的临时目录，设置 CREDENTIALS_DIRECTORY，不能为兼容 Windows 文件权限而关闭源码校验。只给它业务 PG 角色和所需外部密钥。
- **Worker**。按[原入口](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-main.ts)在 Linux 容器内运行 Bun，获取受限工具清单。按[仓库打包基线](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/scripts/package-cloud.ts)验证 Linux x86_64 和 Bun 1.4.4。只挂载原生数据和所需 Runtime、Authority 回调与模型 Socket 目录。保持非 root、只读根文件系统、删除多余 capabilities、禁止新增权限。network_mode 为 none，另验 AF_UNIX 限制，不能以网络隔离取代系统调用验证。
- **卷与文件**。Pi 数据库与锁放在 Docker Linux [命名卷](https://docs.docker.com/engine/storage/volumes/)，跨容器 Socket 使用分开的 Linux 共享目录，重启时先核对旧所有权再清理失效 Socket。不让两个进程同时写原生库。不将活跃 SQLite 放在 Windows 同步盘或跨电脑共享目录。资料与 Pi 原生库分别持久化，临时目录只保存可以重建的运行文件。

### 3.2 Compose 接线草案

以下是开发规格，展示生命周期、隔离和卷归属。示例镜像和入口需要实现，未提供可直接启动的生产包。首次初始化单独创建命名卷、设置 UID 与组、导入可信配置并生成主机密钥。日常启动必须验证实际卷身份，拒绝自动创建空库。示例未在 YAML 放入任何密钥，需单独覆盖凭据、权限、健康检查和配置。

```yaml
name: flowmate-pa
services:
  authority:
    image: "${PA_AUTHORITY_IMAGE:?set pinned authority image}"
    restart: "no"
    profiles: [control]
    networks: [pg_access, outbound]
    environment:
      PGHOST: "${PA_PG_ALIAS:?set verified PG network alias}"
      PGPORT: "${PA_PG_PORT:?set actual PG port}"
      PGDATABASE: flowmate_pa
      PA_START_MODE: locked
    volumes:
      - business:/var/lib/flowmate-authority
      - desktop_rpc:/run/flowmate-authority
      - callback_rpc:/run/flowmate-authority-runtime
      - runtime_rpc:/run/flowmate-runtime:ro
  bridge:
    image: "${PA_BRIDGE_IMAGE:?set pinned bridge image}"
    restart: "no"
    profiles: [control]
    ports: ["127.0.0.1:2222:22"]
    networks: [bridge_net]
    volumes:
      - desktop_rpc:/run/flowmate-authority:ro
      - ssh_identity:/var/lib/flowmate-ssh:ro
  agent-worker:
    image: "${PA_WORKER_IMAGE:?set pinned worker image}"
    restart: "no"
    profiles: [execution]
    init: true
    user: "${RUNTIME_UID:?}:${RUNTIME_GID:?}"
    group_add: ["${CALLBACK_GID:?}"]
    read_only: true
    network_mode: none
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    stop_grace_period: 120s
    tmpfs: ["/tmp:rw,nosuid,nodev,size=64m"]
    volumes:
      - native:/var/lib/flowmate-runtime
      - runtime_rpc:/run/flowmate-runtime
      - callback_rpc:/run/flowmate-authority-runtime:ro
networks:
  pg_access:
    external: true
    name: "${PA_PG_NETWORK:?set existing private network}"
  outbound: {}
  bridge_net: {}
volumes:
  native: {external: true, name: flowmate_pa_native}
  business: {external: true, name: flowmate_pa_business}
  ssh_identity: {external: true, name: flowmate_pa_hostkeys}
  desktop_rpc: {}
  callback_rpc: {}
  runtime_rpc: {}
```

**持久化配置**　[Compose 外部卷](https://docs.docker.com/reference/compose-file/volumes/#external)由部署环境管理，首次安装时显式准备。日常启动缺失则报错。除检查卷名外，还要核对实例、工作区、格式版本和原生绑定。现有 PG 继续沿用自己的数据目录，本项目只通过专用数据库连接访问。示例新定义的三个服务不包含现有 PG。

[Compose profiles](https://docs.docker.com/compose/how-tos/profiles/)用于选择启动哪些服务，显式指定服务仍可启动它。[restart 策略](https://docs.docker.com/engine/containers/start-containers-automatically/)只控制容器重启。`PA_START_MODE` 为拟新增启动配置。即使容器被外部启动，进程也必须从无执行许可状态进入。控制器只在 PG 业务连接可用且 Authority 回调探针已通过之后启动 Worker。PG 不属于本工程，不能仅依靠 [Compose 启动顺序](https://docs.docker.com/compose/how-tos/startup-order/)判断其可用性。禁止为图方便给任一服务挂载 docker.sock。

### 3.3 运行与读历史分离

服务停止后，PG 业务记录只在专用授权查询路径可用时显示。所有容器关闭且没有查询服务时，界面显示“未连接”，不得宣称刚读到最新数据。原生历史优先使用现有持有者的授权读取端口。离线时只读取已批准的投影并显示最后确认版本，无法查原文时注明“原生历史暂不可读”。[当前运行服务](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-service.ts#L111-L137) 会尝试恢复所有 ready 绑定。不能为浏览而启动它，也不能让第二个读者强开独占库。

## 04　自托管业务库迁移与一致性

| 数据域 | 新位置和关键约束 | 完整保留条件 |
|---|---|---|
| 工作区、Agent、会话 | PG。稳定 workspaceId、Agent ID、根/逐票/复核/子会话归属，cloudRuntimeId 映射 | 同号跨工作区访问拒绝，旧根会话可查。新配置不影响旧 Work |
| 文档、受管文件、资源 | PG 存权限与不可变引用，文件保留实际字节 | 上传状态、偏移、导入回执、Prompt/Skill 原版本、文件与外部解析证据一致。Flowmate 不新增 OCR |
| 事项、票、Todo | PG 保存目标、既定票集、来源、处置、补料、决定、revision | A 等待不阻止 B。补料保存、授权和开跑分开记。已完成或取消不可复活 |
| 发票复核 | PG 保留发票 Job、候选历史、每个版本、当前选择、人工编辑、接受及拒绝凭证 | 发票业务 Job 与调度派发任务不能共用含义。打开候选更新 workspaceRevision，接受后仍须关联处置 |
| 执行与预算 | PG 保存 Attempt、Phase、Run、父子归属、停止事实、模型和工具调用、反馈、审批、工作上下文与授权版本 | 停止未确认不能释放名额。回查原工具结果，不以新 Run 伪造原结果 |
| 命令和派发 | PG 保存原输入、回执、按票派发、租约、控制代次、输入控制凭证与决策 | 创建去重按 personalAgentId，其他按 Work 和操作。含原请求与目标身份，异内容冲突 |
| 原生记录 | 每个原生绑定保留 runtime.sqlite，含 Pi 元数据、Task、Entry、Submission、Document、版本与 checkpoint | 不把摘要或 SSE 当作检查点。保留 flowmate_cloud_binding、wake、results 与 result_attempts |
| 结果和观测 | PG 保留接收回执、业务时间线、必要审计及新增可回放事件 | 接收回执与最终业务处置分别核验。临时流、持久事件、原生历史三者分开 |
| 记忆 | PG 保存 Work 绑定、策略、操作与授权引用。OpenViking 保存真实内容、索引和权限 | 不自动采集发票。普通用户凭据与 P/A/S 管理身份隔离，重启时校验原 OpenViking 实例和授权 |

[同步数据库协调器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/write-coordinator.ts)、[数据库组装](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/database.ts)、[业务仓储](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts)均不能仅替换连接串。先提取可等待的自托管业务端口，保留本地 SQLite 路径。移植直接 SQL、条件索引、时间和 JSON 处理、操作重放、撤销路径、事务后通知和外键。所有 PG 事务固定同一连接，外部 RPC 不占数据库锁。旧事务回调里同步检查与写入要么整组迁移，要么暂不切换。

**最小完整切面**　先在独立合成工作区跑通“上传 → 创建 → A 缺件/B 出候选 → 保存/接受 → 关联处置 → 停止服务 → 复用原卷启动 → 对账 → 手动继续”。迁移时禁止一部分业务仍可写旧 Authority SQLite、另一部分可写 PG。Pi 原生 SQLite 继续保留。

### 4.1 PG 迁移首先要核对的实际表名

下面按 [业务仓储](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts)、[执行准入](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/admission.ts)、[自托管服务](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-service.ts)及其调用文件中直接出现的 SQL 整理。用于避免仅迁 Work 主表。最终迁移脚本还要从实际 schema 递归检查外键、索引、触发器、经其他仓储间接访问的表和文件，不能把这份清单当作完整 DDL。

| 迁移组 | 已识别的源表 | 对账重点 |
|---|---|---|
| 业务主链 | `invoice_works`、`invoice_work_items`、`invoice_work_todos`、`invoice_work_inputs`、`invoice_work_operations` | 主外键、原始请求内容、处置与补件链、下一 ID |
| 任务归属 | `sessions`、`runs`、`invoice_work_attempts`、`invoice_work_phases`、`invoice_work_peer_reviews` | 根与逐票的兼容归属、复核身份、未停稳与检查点关系 |
| 上下文与证据 | `context_snapshots`、`invoice_work_context_snapshots`、`tool_calls`、`invoice_work_tool_calls`、`business_events` | 原输入与原结果、事件来源、历史引用、模型反馈是否已消费 |
| 执行与设备 | `invoice_work_model_reservations`、`cloud_model_attempts`、`invoice_work_desktop_actions`、`invoice_work_browser_reads` | 预算占用、模型尝试身份、已发与待批准状态 |
| 材料 | `documents`、`invoice_candidates`、`cloud_workspace_documents`、`cloud_material_uploads`、`cloud_material_chunks` | 原版本、页数、内容摘要、上传进度、候选身份与操作凭证 |
| 资源 | `cloud_workspace_resources`、`cloud_resource_uploads`、`cloud_resource_chunks` | 资源引用与真实文件、原始版本及上传凭证 |
| 异步回执 | `cloud_queue_controls`、`cloud_native_result_receipts` | 控制请求、原生结果、重复投递比对和未决身份 |

新增的 `pa.dispatch`、`pa.workspace_control`、`pa.events` 为 v1.7 提出、v1.8 沿用的目标表，不能覆盖原有 `business_events` 和 `cloud_queue_controls`。必须明确哪些数据只做读投影。首轮采用同输入、两个隔离测试库差分验证，禁止生产双写。

### 4.2 进度在什么时候落盘

| 时点 | 必须已经持久化的事实 | 中断后的处理 |
|---|---|---|
| 客户端收到受理 | 目标、固定票集、授权、配置版本、业务请求与需要的派发意图已在同一 PG 事务提交 | 按原请求查回执，未查清前不重新创建 |
| 材料变为可用 | 按受管路径写完文件，落盘并核实长度、摘要与版本，再在 PG 标记可引用 | 磁盘有文件但元数据未发布时隔离。元数据存在但文件丢失时阻断相关阶段 |
| Pi 接收阶段 | 验证绑定后在原生库提交 Submission、Task、Entry、Document 变化及对应序号 | PG 记录落后时按原生身份对账。只能认领已经存在的提交或经核实后交付尚未发出的意图 |
| 即将执行外部动作 | 保存调用 ID、原审批、目标与可核验的发送状态，按原预算预留 | 发出与回执之间中断时查原动作，不能凭模型输出判断成功或失败 |
| 收到工具结果 | 原始结果和调用归属可读，反馈交付状态单独记录 | 只补缺失的反馈，保留同一工具调用 ID |
| 产生原生终态 | 原生终态、投递事件和接收凭证按第 7.2 节核对 | 只补交已存在的终态，最终业务处置仍由用户明确完成 |

**数据库重启检查**

1. 在 Flowmate 专用连接检查 `SHOW fsync`、`SHOW synchronous_commit` 与 `SHOW full_page_writes`，确认关键写入使用可靠的提交设置。复用现有 PG 数据目录和 [WAL 崩溃恢复](https://www.postgresql.org/docs/current/wal-intro.html)。不修改共享集群的全局参数。若[持久化设置](https://www.postgresql.org/docs/current/runtime-config-wal.html)无法满足要求，记录问题并阻止启用真实写入。
2. [服务器原生存储](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-storage.ts#L136-L188)在 `sessions/<cloudRuntimeId>/runtime.sqlite` 核对工作区、运行时、Work、Session 四项归属，使用 `journal_mode=DELETE` 与 `locking_mode=EXCLUSIVE`。整个目录保留在同一持久卷。禁止清理可能用于[崩溃恢复的 SQLite 回滚日志](https://www.sqlite.org/lockingv3.html)。发现热日志时由持有独占资格的存储组件按 SQLite 机制处理，纯只读路径无法处理时报告待核验。本地产品库也设置 DELETE 与 EXCLUSIVE，路径及写入者见第 1.8 节。
3. 数据库事务恢复负责使各自的记录一致。Pi 任务检查点保存任务可以从哪里继续。业务对账决定能否继续。三者分别检查。PG 和 SQLite 不共享事务，磁盘上已有检查点也不会授予设备操作或模型调用权限。
4. 数据卷已有身份而文件为空、损坏、格式过新或校验不符时禁止自动初始化。只有首次创建明确登记的新实例或新原生绑定，才允许创建缺失的存储。不要在运行中的实例上手工删除日志、改写任务状态或替换数据库文件。

### 4.3 原表清单的补项与实际归属

| 证据与源表 | 本地 | 自托管目标与阻断条件 |
|---|---|---|
| [助手配置](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/agent-repository.ts#L21-L70) `personal_agents` | 当前产品库的固定行 `id=1`，按 revision 更新 | 首期每个 Authority 服务一个工作区。PG 若容纳多工作区，所有键、查询和唯一约束包含实例及工作区，禁止全局共用 ID 1。Work 保留接受时配置 |
| [停止请求](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/attempts.ts#L82-L155) `invoice_work_attempt_stop_requests` | 工作、尝试、请求三者定位原请求和收据 | 迁入 PG，保留 `request_json`、`receipt_json` 和时间。收到请求与实际停稳分别查证。同键异参冲突，同键同参返回旧回执 |
| [原模型](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/model-bindings.ts#L23-L86) `invoice_work_model_bindings` | 固定绑定事实与受管凭据分开保存 | PG 保留 Work 归属、初始 Attempt 关系、模型 ID 与绑定 JSON。按原仓储的 Work 查找和 Attempt 校验实现。凭据未能解析时阻断，不切换到当前默认模型 |
| [反馈](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/feedback.ts) 与 [模型观测](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/observations.ts#L28-L73) | 保留 `invoice_work_feedback`、`personal_model_observations`、`personal_tool_model_sources`。观测最近七天、最多一万条，读查询有 100 条限制 | 保留两条本地反馈命令的远端拒绝。观测过期可显示关联不可用，不能删除候选业务回执。服务端模型尝试有独立账本 |
| [材料导出](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-material-export.ts)、[资源导出](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-resource-export.ts) | 桌面端的 `cloud_desktop_material_uploads`、`cloud_desktop_resource_uploads` 保留上传会话与进度 | 服务器的 upload、chunk 与已导入引用仍分开保留。重连先查服务端确认偏移和原版本，禁止把客户端表当成服务端已经收齐的证明 |
| [记忆仓储](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/openviking/repository.ts) 与第 1.9 节 | 配置、身份、授权、绑定、输入绑定、召回、同步、记住与遗忘请求依原策略保存 | 迁移服务端所属的 `memory_config`、`memory_identities`、`memory_grants`、`memory_bindings`、`memory_input_bindings`、`memory_recalls` 及相关同步与请求表。外部服务状态必须独立核验，不从 Pi 历史重造授权 |
| [子报告证据](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/candidate-evidence.ts#L12-L61) | 子 Run、来源工具、原票上下文、交付及父接收各有证据 | PG 保留 `parent_run_id`、`origin_tool_call_id`、`delivery_json`、`parent_received_at` 和原来源引用。子报告已生成不等于父任务已收到 |

**实现办法。** PostgreSQL 仓储不能直接套用同步 SQLite 接口。将原 service 的一次业务事务作为最小迁移单元。事务内所有读取、锁定、版本校验、回执和事件均由同一连接完成，写后通知在提交成功后发送。把 `lastInsertRowid` 换成 `RETURNING`，对旧的 JSON 条件做缺字段、显式 null、布尔和数值差分测试。PG 大整数进入现有数字契约前做安全范围校验。对原表中有条件唯一约束、触发器和应用内检查分别记录 PG 对应机制。旧数据进入新库前比对主键集合、未决状态分布、孤儿引用、请求内容、文件摘要、事件顺序及下一个可用 ID。未映射的原表逐一写明归属并阻止遗漏上线。

### 4.4 Pi 库的兼容检查

两种模式使用同一 [表名定义](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/storage/sqlite/schema.ts#L9-L19) 和 [迁移序列](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/storage/sqlite/migrations.ts#L91-L123)。依赖版本 `1.4.0` 与原生数据库格式 `2` 是两个独立版本号。v2 表新增 sleeping 状态。不要把业务库的迁移版本写进 Pi 版本表。

| 原生表，统一加 `fm_durable_` 前缀 | 需要保留的数据 |
|---|---|
| `durable_schema`、`durable_metadata`、`record_ids` | 版本行、全局类型与 ID、`next_id` 和 `next_seq`。`next_id` 使用文本保存，不能先转为 JS 浮点数 |
| `conversations`、`entries`、`submissions` | 原 Conversation、所有者、条目顺序、输入状态与请求键。请求索引按会话查找，不替代业务幂等检查 |
| `tasks` | 位置、种类、状态、检查点、任务版本、依赖、取消标志、后台属性及原记录内容。不直接修改内部 JSON |
| `documents`、`document_revisions` | 原生绑定、上下文文档及修订链。[读取实现](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/storage/sqlite/storage.ts#L630-L656) 依赖基准版本和后续增量，不能只迁最后一条增量 |

自托管每个绑定还需 `flowmate_cloud_binding`、`flowmate_cloud_results`、`flowmate_cloud_result_attempts`、`flowmate_cloud_wake`、`flowmate_cloud_observation`。PG 端的 `cloud_native_result_receipts` 证明接收，不能替代 Worker 投递记录。按 [服务端打开逻辑](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-storage.ts#L182-L222) 核对以下分支。

1. 对照 workspace、runtime、work、session 四项。ready 必须存在九张 Pi 表，版本行恰有一条且为 2，并核对会话、条目、提交、任务、文档所有者与修订引用。原检查覆盖部分引用，v1.8 另查绑定归属、关键文档可读性与原生 ID 映射。
2. allocated 必须回到原创建流程才能继续。出现已有原生 ID 的未确认绑定时停止初始化。ready 缺表、版本不兼容或错卷时保留错误并阻断。只有原始新建流程获准创建文件。
3. 历史读取也需谨慎。现有打开函数会创建缺失的 wake 或 observation 辅助结构，且存储层可能执行迁移。需要严格只读时分离只读查询和独占初始化。禁止在 PG 中另建一套可写 Pi 状态机。
4. 本地走业务库共用连接，不要求本地存在上述五张服务器专属表。既有本地原生数据缺表时先识别原库及格式。不得直接调用初始化逻辑掩盖数据丢失。

### 4.5 两次提交之间发生中断时如何处理

本表中“业务侧”在本地指 app.sqlite 的业务表，在自托管目标中指 PG。两边均以原始请求和实际记录为准。跨进程执行前先核对原写入者已退出或已失去权限。

| 已确认的最后一步 | 中断后读取的证据 | 允许的后续处理 |
|---|---|---|
| 操作已受理，回复未到桌面 | Work 操作表或停止请求表，同键同输入 | 返回原回执。找不到或内容不同先查明，不能以新键重建 Work |
| 阶段已冻结，未记录提交 ID | 阶段 basis、原票、请求键及原生 Conversation | 对照 `[attemptId, requestId]` 在原会话查询。命中则核验关联，确实未发且授权有效才提交。队列追加输入使用自身的键 |
| 原生提交已存在，业务关联为空 | 比对会话归属、逐票或 reviewer 身份和已有输入内容 | 只修复关联并观察原任务。多个候选或缺少内容证据时拒绝猜测 |
| 工具已提交，Pi 尚无最终反馈 | 原工具调用、候选、审批、Task 及 Entry | 仅处理原反馈。缺少可信结果时留待核验，不能重做设备操作 |
| Pi 终态已提交，结果尚未入投递队列 | 原生终态、原业务范围、已有事件身份 | 自托管重新扫描原终态，按原身份登记未存在的结果。本地由阶段观察器收尾，不走服务器补投 |
| PG 已收结果，Worker 尚未确认 delivered | 终态事件、原收据、尝试记录 | 按原事件核验并确认，重复接收返回同一收据。内容不一致时阻断 |
| 材料只剩数据库引用或临时文件 | 文件版本、长度、摘要、导入凭证及原授权 | 不完整材料不供模型使用，未完成上传从原进度核验。已提交引用缺原件时提示缺失 |
| PG 失联或控制代次变化 | 旧任务身份、最后有效授权、待核验外部请求 | 拒绝新增执行和外发。恢复连接后先查原结果，不能认领新身份替旧任务收尾 |

每次对账都应能重复运行。第二次执行同一检查后，业务版本、候选数、模型发送数和设备动作次数不得无故增加。检查和修复分开授权，`pa.reconcile` 只返回差异。必要写入由原有命令或持有合法写权的受控修复步骤完成。

## 05　桌面协议逐条审计

下表由两个固定版本的 Zod 命令声明提取名称与行号，再为每条指定必须通过的行为。共 **29 个 Personal Agent 命令 + 39 个自托管专属命令**。其中两项 feedback 在自托管明确拒绝。其余 66 个也受连接、角色、资源与配置条件约束。编号指向声明，分组标题链接指向相关实现。每一项都是迁移后的验收目标，尚未在新栈跑通。

**如何读表**　“共有”由[本地应用分派](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/application.ts#L293-L337)、[Authority 分派](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-service.ts#L109-L141)与[工作区授权](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-authority.ts#L78-L100)交叉核对。“自托管”仅指该专用协议。桌面本地仍有原件复核、长期记忆等自身入口，不会因没有 cloud 消息而失去对应功能。C28 和 C29 既要在本地验证成功，也要在自托管验证拒绝。

### 5.1　[助手设置与会话](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-configuration.tsx)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C01](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L16) | `personal_agent_get` | 共有 | 读取当前助手配置、原模型、思考级别和资源 | 切换工作区后不得沿用另一位置的配置 |
| [C02](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L17) | `personal_agent_update` | 共有 | 按版本保存偏好、模型和工具，自托管目录为 null，校验资源 | 并发旧版本拒绝，已有 Work 配置不变 |
| [C03](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L18) | `personal_agent_open_conversation` | 共有 | 按 workId 返回相符的会话归属 | 冒用另一 Work 或会话时拒绝，不重发旧输入 |

### 5.2　[事项与操作回执](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C04](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L19) | `invoice_work_create` | 共有 | 冻结目标、票集、模型、工具、授权与预算，支持 source 关联 | 同 requestId 重试只产生一个事项，关联新事项不继承旧处置 |
| [C05](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L20) | `invoice_work_list` | 共有 | 按当前 Agent 与授权范围读取已存事项 | 分页重读不启动 Runtime，跨区同号不可见 |
| [C06](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L21) | `invoice_work_get` | 共有 | 读取单项快照、逐票 Todo、处置、Attempt 和复核状态 | 受理、运行、等待、阻断、完成分别展示 |
| [C07](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L22) | `invoice_work_supplement` | 共有 | 核对 revision、itemId、todoId 与材料版本 | 停止或失败后只保存。运行中在允许边界消费，不能改已启动工具 |
| [C08](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L23) | `invoice_work_dispose_item` | 共有 | 关联已确认接受回执，或带原因最终拒绝、排除 | 仅普通拒绝候选不能关闭该票。另一候选的凭证拒绝 |
| [C09](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L24) | `invoice_work_continue` | 共有 | 核对 expectedAttemptId、revision、剩余预算与 peerReview | 区分原尝试、新尝试、排队、等待、阻断，已结束 Work 不复活 |
| [C10](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L25) | `invoice_work_cancel` | 共有 | 取消整个 Work，另查原执行是否停稳 | 重复取消查原回执，未确认停止不可强制清理 |
| [C11](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L26) | `invoice_work_query_operation` | 共有 | 按 create 或 continueWork、supplement、disposeItem、cancelWork 的原归属回查 | 响应丢失后回查不再提交。查不到时不显示已成功 |

### 5.3　[桌面动作](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-desktop-actions.tsx)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C12](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L27) | `invoice_work_desktop_list` | 共有 | 列出本 Work 的原桌面请求、目标与审批状态 | 断线重读不得触发操作或重新选择窗口 |
| [C13](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L28) | `invoice_work_desktop_decide` | 共有 | 核对票、目标窗口、原工具和具体动作后保存决定 | 同一决定只执行一次。未知结果禁止自动点击或输入 |
| [C14](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L29) | `invoice_work_desktop_rebind` | 共有 | 批准后派发前换连接，确认原窗口再绑定 | 新窗口身份不符时拒绝，不扩大原授权 |
| [C15](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L30) | `invoice_work_desktop_discard` | 共有 | 按原请求丢弃不能继续的桌面动作 | 保留已发生或效果不明的凭证，不视为撤销外部写入 |
| [C16](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L31) | `invoice_work_desktop_query_decision` | 共有 | 按原决定标识查保存结果 | 重连只核对，不重新派发 |

### 5.4　[网页读取](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-browser-actions.tsx)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C17](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L32) | `invoice_work_browser_list` | 共有 | 逐票返回原专用标签页读取申请 | 另一票的标签页不能代用 |
| [C18](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L33) | `invoice_work_browser_decide` | 共有 | 核对协议、主机、端口和专用标签后批准一次或拒绝 | 跨源正文拒绝。一次批准不能变成持续抓取 |
| [C19](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L34) | `invoice_work_browser_rebind` | 共有 | 换连接时确认原审批同源目标 | 身份不符先重新选择，禁止替换成任意页面 |
| [C20](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L35) | `invoice_work_browser_revoke` | 共有 | 撤销后续读取权限并记录状态 | 不得宣称已经发送的材料被撤回 |
| [C21](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L36) | `invoice_work_browser_query_decision` | 共有 | 核对原读取决定 | 未知结果先查证，不盲目再次抓取 |

### 5.5　[任务、历史和时间线](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/tasks.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C22](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L37) | `personal_task_list` | 共有 | 返回尝试和归属子任务列表 | 旧根任务与按票任务可区分，不混入另一工作区 |
| [C23](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L38) | `personal_task_get` | 共有 | 按原任务查看详情与关联状态 | 父子任务、票据和来源引用一致 |
| [C24](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L39) | `personal_task_stop` | 共有 | 停止当前 Attempt 并传递到归属子任务 | 请求成功不代表已停稳。未确认时保留名额且拦截危险续跑 |
| [C25](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L40) | `personal_task_history` | 共有 | 按授权 owner 分页读取原生记录，兼容旧根会话 | 按票、子任务和 reviewer 分开，查询不触发模型 |
| [C26](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L41) | `personal_task_history_entry` | 共有 | 按 entryId、快照上界和 offset 读取原文 | 多字节截断后能按返回游标拼回，不串会话 |
| [C27](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L42) | `invoice_work_timeline` | 共有 | 区分业务凭证、阶段、工具引用与模型观测 | 观测过期不删除业务事实。不可把预览当最终答案 |

### 5.6　[本地候选反馈](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-authority.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C28](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L43) | `invoice_work_feedback_get` | 仅本地 | 仅本地保留候选版本反馈读取 | 自托管按原授权拒绝，前端不伪造空结果 |
| [C29](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L44) | `invoice_work_feedback_submit` | 仅本地 | 本地保留 Helpful / Not helpful 与原执行关联 | 自托管继续拒绝，不增加公开写入口 |

### 5.7　[发票材料](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-material-upload.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C30](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L27) | `cloud_material_begin` | 自托管 | 验证工作区、来源版本、清单和上传 ID | 一个原件，必须含 parsed.json，2–6 文件，每个不超 10 MiB，总计不超 32 MiB |
| [C31](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L28) | `cloud_material_append` | 自托管 | 按原文件和偏移上传，单块 256 KiB 上限 | 重传核对已写字节，错位、越界或异内容不覆盖 |
| [C32](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L29) | `cloud_material_status` | 自托管 | 查当前接收状态及各文件进度 | 断线后按服务器确认的位置续传 |
| [C33](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L30) | `cloud_material_finish` | 自托管 | 校验文件与清单并发布服务端文档身份及凭证 | 未完成材料不能创建 Work，响应丢失查原发布结果 |

### 5.8　[Prompt 与 Skill](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-resource-upload.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C34](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L34) | `cloud_resource_begin` | 自托管 | 核对 Prompt 或 Skill 的 kind、id、version 与清单字节 | 同名不同版本不能静默替换，依赖不可用不能假报可用 |
| [C35](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L35) | `cloud_resource_append` | 自托管 | 按已授权清单内相对路径、偏移和分块写入 | 越界、清单外和目录穿越路径均拒绝 |
| [C36](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L36) | `cloud_resource_status` | 自托管 | 读取资源上传进度及已完成凭证 | 断点重连不重新选择最新版本 |
| [C37](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L37) | `cloud_resource_finish` | 自托管 | 完成校验，发布原 ref 并授予该工作区使用 | 已使用的旧包仍按原版本读取，缺失时阻断 |

### 5.9　[原生输入队列](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-queue-authority.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C38](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L41) | `cloud_queue_read` | 自托管 | 按 Work、Session、Attempt、票读取原生队列、版本及活动阶段 | 旧根归属与逐票归属分离，不能用 PG 派发表替代 |
| [C39](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L42) | `cloud_queue_control` | 自托管 | 分别保留 cancel、edit、mode、reorder、enqueue | 测试 steer 与 followUp、旧版本冲突、乱序、重复 ID 和跨票拒绝 |
| [C40](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L43) | `cloud_queue_query_control` | 自托管 | 按 controlRequestId 核对原输入和 applied 或 conflict 回执 | 原生已成功、PG 回执未写时补查，不重复入队 |

### 5.10　[投递](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-delivery-authority.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C41](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L47) | `cloud_delivery_status` | 自托管 | 按原归属和游标查原生提交、wake 和投递详情 | 校验返回会话、阶段、票、participant，区分重试耗尽与超限 |
| [C42](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L48) | `cloud_delivery_retry` | 自托管 | 只重投原本被允许补投的 blocked 结果 | 重置原投递计数，不再调模型。超限仍阻断并保留原文 |

### 5.11　[报告与进度](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-authority.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C43](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L56) | `cloud_child_report` | 自托管 | 核对 childRunId、originToolCallId、父 Work 和尝试 | 报告未生成可为空，不能据此认定父任务已采纳 |
| [C44](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L69) | `cloud_progress_wait` | 自托管 | 使用 generation 和 sequence 长轮询，返回前复核授权 | 预览代次变更或落后时丢弃碎片并重读快照 |

### 5.12　[原件与复核](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-review.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C45](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L104) | `cloud_review_original` | 自托管 | 按票及原件页读取受控图像 | 只能取当前文档版本，错误页码和跨票拒绝 |
| [C46](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L105) | `cloud_review_page` | 自托管 | 按文档身份查看解析页和复核依据 | 原件与解析材料版本相符，来源变化不得沿用旧证据 |
| [C47](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L106) | `cloud_review_candidate` | 自托管 | 读取指定 Job 下候选与版本 | 不可把另一票或旧 Job 的候选混进当前面板 |
| [C48](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L107) | `cloud_review_open` | 自托管 | 写入当前工作区 Job 选择，返回候选 sequence 和 workspaceRevision | 已处置、关闭、非当前候选均拒绝，不能当作普通 GET |
| [C49](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L108) | `cloud_review_accept` | 自托管 | 核对批准目标、文档、Job、候选，持久化接受凭证 | 接受后票仍需明确关联处置，两个操作分开查询 |
| [C50](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L109) | `cloud_review_query_accept` | 自托管 | 以原完整请求查询接受结果 | 返回原 accepted 版本，查无原操作不替用户接受 |
| [C51](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L110) | `cloud_review_save` | 自托管 | 保存人工修改的候选，校验原请求与当前版本 | 返回 changed 与 sequence，已处置不能新增修改 |
| [C52](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L111) | `cloud_review_query_save` | 自托管 | 核对原人工保存回执 | 响应丢失不新增版本，内容不同不能复用原凭证 |
| [C53](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L112) | `cloud_review_reject` | 自托管 | 拒绝指定候选并保存原决定 | 拒绝候选后票未最终拒绝，不自动关闭 Work |
| [C54](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L113) | `cloud_review_query_reject` | 自托管 | 用原请求核对拒绝结果 | 查证期间不能再次修改当前候选 |

### 5.13　[设备中继](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-relay.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C55](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L124) | `cloud_desktop_attach` | 自托管 | 绑定当前桌面连接标识，隔离旧连接 | 重连不能继承已失效的设备控制权 |
| [C56](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L125) | `cloud_desktop_next` | 自托管 | 仅向原连接派发待执行请求，等待可取消 | 普通网页客户端不能拉取设备指令 |
| [C57](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L126) | `cloud_desktop_detach` | 自托管 | 断开同一 connectionId，处理未决等待 | 断开设备不取消整个云 Work |
| [C58](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L127) | `cloud_desktop_reply` | 自托管 | 按连接、动作 UUID 和结果回填 | 迟到、重复、错误连接返回不可污染新请求 |

### 5.14　[自托管工作区记忆](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-gateway.ts)

| 编号 | 命令 | 适用模式 | 保留行为 | 边界验收 |
|---|---|---|---|---|
| [C59](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L137) | `cloud_memory_get_settings` | 自托管 | 读取当前自托管工作区记忆后端和策略 | 未配置时显示真实状态，不静默回退到本地 |
| [C60](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L138) | `cloud_memory_list_entries` | 自托管 | 按授权范围读取可见条目 | 其他账号、用户、工作区不允许枚举 |
| [C61](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L139) | `cloud_memory_read_entry` | 自托管 | 读取获准的指定记忆正文 | 不能拿列表中的旧 ID 绕过撤权 |
| [C62](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L140) | `cloud_memory_list_operations` | 自托管 | 展示操作凭证与未确认状态 | 操作状态独立于模型回答和搜索结果 |
| [C63](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L141) | `cloud_memory_search` | 自托管 | 只接收 Work 来源，核对票与阶段 | 跨 Work 只返回同一位置授权共享的内容 |
| [C64](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L142) | `cloud_memory_update_policy` | 自托管 | 修改策略及新 Work 默认后端 | 已有 Work 保留原绑定，撤权即时生效 |
| [C65](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L143) | `cloud_memory_remember` | 自托管 | 核对 Work 来源和用户明确确认的文本、范围 | 禁止自动采集发票。同一操作重放不写两次 |
| [C66](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L144) | `cloud_memory_reconcile_remember` | 自托管 | 按原保存请求核对未知结果 | 返回证据或待核验，不能盲目重复写 |
| [C67](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L145) | `cloud_memory_reconcile_remember_by_id` | 自托管 | 通过原操作标识恢复核对 | 跨账号操作不可查，未知不显示成功 |
| [C68](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L146) | `cloud_memory_forget` | 自托管 | 按授权目标执行遗忘并保留最小操作证据 | 核验后续召回和重启后的删除记录，防止忘记的内容被旧索引重新召回 |

## 06　68 项之外的协议与执行依赖

以下清单按源码声明抽取，分别按通道验收。它们是内部端口和独立身份协议，不能相加后对外宣传为同等数目的用户功能，更不能全部变成可匿名调用的 HTTP API。

| 通道 | 方法 | 迁移后必须验证 |
|---|---|---|
| [桌面材料导出](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-material.ts) | `cloud_material_export_prepare`、`cloud_material_export_chunk`、`cloud_material_export_complete` | 原件、解析件及版本与上传回执对应。按原偏移分块，确认发布后再结束导出 |
| [桌面资源导出](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-resource.ts) | `cloud_resource_export_prepare`、`cloud_resource_export_chunk`、`cloud_resource_export_complete` | 精确绑定 kind、id、version 及文件路径，不允许换成最新资源 |
| [Authority → Runtime](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-rpc.ts) | `openConversation`、`prepareModel`、`restoreModel` | 会话与原模型归属，错误位置或缺失绑定时拒绝 |
| [Authority → Runtime](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-rpc.ts) | `submit`、`getSubmission`、`observeSubmission`、`observeSubagent`、`waitForSubmission` | 同一提交去重，区分查询、观察、等待和子任务 |
| [Authority → Runtime](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-rpc.ts) | `stopAttempt`、`resumeAttempt` | 同一 Attempt 传递停止，重启前复核整组资格 |
| [Authority → Runtime](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-rpc.ts) | `queryHistory`、`queryHistoryPage`、`queryHistoryEntry` | 按正确历史归属和游标查询，不唤醒执行 |
| [Authority → Runtime](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-rpc.ts) | `compact`、`queryCompaction`、`cancelCompaction` | 原阶段压缩、查看进度、取消和预算核验 |
| [Authority → Runtime](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-rpc.ts) | `readQueue`、`controlQueue`、`queryQueueControl` | 对照控制版本及原凭证 |
| [Authority → Runtime](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-rpc.ts) | `resultStatus`、`retryResult` | 投递状态与原结果补投权限 |
| [Runtime → Authority](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-rpc.ts) | `authorize`、`runtimeTools` | 运行许可按具体方法和身份判定，工具清单不能附带模型密钥 |
| [Runtime → Authority](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-rpc.ts) | `readWorkingContext`、`readMemory`、`beginApprovalWait`、`readApprovalWait`、`verifyQueueInputs`、`verifyWorkingContext` | 工作上下文、授权记忆、审批等待、原队列输入及上下文版本分别核验 |
| [Runtime → Authority](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-rpc.ts) | `verifyModelUse`、`verifySchedulingUse` | 模型准入与只允许处理未决反馈的调度准入分离 |
| [Runtime → Authority](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-rpc.ts) | `executeTool`、`readToolResult`、`onToolFeedback` | 原工具执行、结果读取与反馈凭证不能合并 |
| [Runtime → Authority](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-rpc.ts) | `awaitDelegation`、`settleDelegation`、`readChildPlan`、`verifyChild`、`adoptChild`、`childConsumed` | 委派等待、结算、计划、校验、认领、父任务消费逐步留证 |
| [Runtime → Authority](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-rpc.ts) | `readCompactionPlan`、`verifyCompaction` | 压缩范围和准入与原阶段一致 |
| [Runtime → Authority](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-rpc.ts) | `runtimeChanged`、`nativeResult` | 预览变化与终态接收严格分开 |
| [OpenViking 独立管理](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-openviking-management.ts) | `info`、`execute`、`outcome` | 固定身份握手、提交和原操作核对，未知结果不能自动再执行 |
| [OpenViking 独立管理](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-openviking-management.ts) | `upload_begin`、`upload_append`、`upload_status`、`upload_finish`、`upload_release` | 授权范围内分块上传、中断续传、完成和释放 |
| [OpenViking 独立管理](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-openviking-management.ts) | `download_status`、`download_read`、`download_release` | 同一身份查状态、分块下载并释放 |

| 额外边界 | 要求 |
|---|---|
| [受限 SSH](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/main/cloud-ssh-launch.ts)、[桥](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-bridge.ts) | 仍用校验过的 known_hosts、受限非 root 账户及固定强制命令。请求上限 1,100,000 字节，响应上限 14 MiB + 64 KiB。[原协议](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L22-L24)限制 32 个在途、保留 2 个控制位置、单连接 4096 请求。达到上限重连并查原凭证 |
| [桌面准备](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/cloud-personal-bridge.ts)、[草稿与回查](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-state.ts) | 原文件引用先走本地导出，再走自托管导入。检查 workspaceId、文档 ID 与版本，创建和补料用自托管引用。关联事项按来源语义，不能盲目二次上传。上传完成但提交前断线，保留原请求和上传凭证 |
| [模型 Socket](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-model-socket.ts)、[模型代理](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-deepseek-proxy.ts) | 独立域套接字，模型请求封包上限 2,300,000 字节。Runtime 无模型密钥。不允许把代理替换为任意 URL 转发。代理断线保留原 transport 身份 |
| [OpenViking 管理桥](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-openviking-bridge.ts)、[文件传输](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-openviking-transfer.ts) | P/A/S 各自强制命令、SSH 身份、密钥和套接字，P 绑定 account/user/peer，A 为 account/user，S 不携带这三者。管理请求不自行提权。256 KiB 一块、文件上限 256 MiB，核验偏移、释放和操作未知后的原 ID 查询 |
| [本地反馈](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-candidate-feedback.tsx)与[本地服务边界](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/docs/public/personal-agent.zh-CN.md#L133-L139) | 继续由本地 Host 或获选的独立 Windows 服务负责。服务不可用时不启动第二个 Host。反馈按候选版本保存，能唯一定位时关联原执行。手册限定的本地观测最近 7 天、最多 10,000 条，观测过期不删除业务凭证 |

**OpenViking 的恢复边界**　普通记忆按已绑定的自托管位置、账号、用户与 peer 验证。允许在同一位置、授权范围内跨 Work 使用。运行时不能因为换了机器就改连另一实例。原 Work 绑定了 OpenViking 时，需恢复同一身份和数据或标明不可用。管理传输临时文件、未释放文件、原始操作凭证须纳入核对。重启后按原操作标识核对 OpenViking 的实际结果。服务失联时不自动换记忆后端，不重发结果未知的写入。

### 6.1 命令矩阵之外的恢复和本地能力

| 源码入口 | 当前行为和拟保留规则 |
|---|---|
| [Application.personalTasks.resume](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/application.ts#L323-L338) → [PersonalTasksService.resume](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/tasks.ts#L195-L209) | 独立 API，未列在 29 条消息里。校验原任务、当前 Attempt、Work open、无停止请求或未确认停止、无需显式继续、Run 为 created/running、已绑定 Runtime。恢复原模型、验证额度后才可 resumeAttempt。不可开放为跳过人工继续的通用按钮 |
| [本地 Durable 适配](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/local-durable-runtime.ts#L6-L35) | 16 个按 Session 校验的方法覆盖会话、准备与恢复模型、提交、查询、观察父子、等待、停止与恢复、三种历史、压缩查询和取消。close 单独走生命周期。读不到归属不得下发给原生端口 |
| [应用退出](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/application.ts#L205-L218) | closing 时拦截原有写命令及有副作用的决定。解析与结果归属核对仍要保留，Personal Agent 一般返回受 [262,144 UTF-8 字节限制](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent-commands.ts#L9-L15) |
| [本地桌面测试](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/desktop/personal-agent.e2e.test.ts#L231-L240) | 合成 12 票场景应显示 7 项复核、3 项补料、2 项字段冲突，重连不产生额外模型请求。在两种模式用相同合成材料复跑，不复制真实票据 |
| [Windows 后台服务](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/docs/public/packaging-and-recovery.zh-CN.md#L16-L20) | 保留准备、启用、停止、恢复和原服务管理入口。准备好不等于已启用。原 Owner 退出前拒绝第二个写者。安装、开机恢复和关界面后的持续运行必须在真实 Windows 验证 |

**自托管的授权要覆盖所有入口**　[网关](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-desktop-gateway.ts#L30-L130)先分流记忆、中继、进度、子报告、投递、复核、队列、材料和资源，随后才对通用命令走 `options.authorize`。迁移不能只改最后这处授权。九类专用处理器应各自校验主体、实例、工作区、目标及动作，长轮询在返回前复核撤权。只读和执行许可分开判定。例如允许查询既有候选，禁止通过带写入的“打开候选”刷新版本。接口名中的 get 或 open 不能单独决定权限。

### 6.2 按功能逐组检查重启后的行为

第 5 节检查每条命令的功能。此处增加第二轮验证，在正常关闭、进程突退和客户端重连后分别观察。命令组不自动赋予访问另一模式的权限。

| 覆盖命令 | 保留的业务事实 | 重开后可见结果和禁止行为 |
|---|---|---|
| C01–C03 | 助手配置、修订号、原会话及位置 | 旧 Work 使用冻结配置。用户再次查看旧会话不增加第二条根会话 |
| C04–C11 | 原目标、票集、Todo、补件、处置、授权与回执 | A 等补件、B 可推进。已接受材料不重复上传。取消后不能恢复原 Work |
| C12–C16 | 桌面提议、决定、窗口绑定与消费状态 | 已取走的动作转待核验。原批准未派发但窗口变化时先重绑，弃用仍有效 |
| C17–C21 | 浏览器专页、来源、一次授权及撤销记录 | 原页变化或授权已用时不能再读。撤销后重连仍拒绝 |
| C22–C27 | 原 Attempt、停止凭证、历史分页、原生条目和时间线 | 逐票、旧根、reviewer 和子执行只能按原归属读取。停止回执丢失时查原请求与当前任务 |
| C28–C29 | 本地候选版本、评价、原执行与模型来源 | 观测清理后评价仍在。自托管拒绝这两个命令 |
| C30–C33 | 服务端材料上传 ID、区块、摘要及完成回执 | 最后一块成功但客户端未收到响应时先查进度，不产生第二份材料 |
| C34–C37 | Prompt、Skill 版本、区块与资源引用 | 新版本上线后，已受理 Work 仍能核对旧资源。缺版本时明确阻断 |
| C38–C40 | 输入身份、编辑或取消命令和控制回执 | 乱序到达的旧命令不得覆盖新编辑。取消的输入不得复活 |
| C41–C42 | 结果身份、重试次数、阻断原因与已接收事实 | 只补交同一个终态。模型与工具调用增量为零 |
| C43–C44 | 子报告、父接收、原生关联、进程代次与观测版本 | 断线后重读已确认进度，旧代次的迟到预览不覆盖新状态 |
| C45–C54 | 原件、分页、候选版本、打开、保存、接受、拒绝及各自凭证 | 打开候选可能写版本。只读核查不调用它。保存成功但回复丢失时查旧操作 |
| C55–C58 | 设备会话、已领取动作与回复归属 | 重连后重新建立中继。旧连接不得领取或回复新连接的命令 |
| C59–C68 | 工作区记忆策略、列表、读取、检索、操作、写入核对及遗忘 | 按原身份读取未决操作，禁止重发未知请求。已撤权条目在重开后仍不可见 |

**计算验收覆盖时按模式拆分。** 本地适用 29 条，自托管适用 66 条，合计 95 个“命令 × 适用模式”组合。每组至少做一次成功和一次失败对照。其余 41 个组合检查未暴露或明确拒绝。这里统计的是待测范围。

第 6 节的内部通道同样需要做断连试验。桌面导出看断点偏移，Runtime 看绑定和原生记录，Authority 回调看二次授权与实际回执，记忆管理看记录归属与撤权。不得把内部方法和面向用户的 68 条命令相加后当成功能数。

## 07　Pi Durable 源码审计与兼容性

| 核查位置 | 源码行为 | v1.8 要保留的约束 |
|---|---|---|
| [Pi 导出](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/package.json)、[Flowmate 适配](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/storage.ts) | 当前依赖提供 SQLite 等入口，未发现可直接换用的 PostgreSQL 存储导出 | 不拆写 Pi 私有表，不升级依赖，不把原生库转 JSON 代替可执行任务 |
| [Session 提交](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/session/session.ts#L735-L764)、[SQLite commit](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/storage/sqlite/storage.ts#L187-L215) | 检查全局 ID、文档动作和元数据，在原生事务内提交写入及序号 | next_id、next_seq、历史版本和关联文档须一起恢复。PG 事务不包含这个提交 |
| [Submission](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/submissions.ts#L196-L261) | 按 conversationId 与 requestId 查已有提交，处理 busy、steer 和 followUp | 原生去重范围不同于业务命令。相同请求 ID 还需在 Authority 比较完整原输入和归属 |
| [Harness](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/harness.ts#L224-L252)、[Scheduler](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L380-L433) | 注册调度、唤醒到期睡眠任务。运行、等待、睡眠、收尾均有不同语义 | 保存阶段和任务图。业务层不得批量重置 Run。Pi 对遗留 running Task 的转移见第 7.4 节。只读路径不得创建能恢复调度的 Harness |
| [Scheduler 阻断](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L56-L104) | 缺任务定义、版本过旧、迁移失败、重启次数超限为不同原因 | 对 missing_task、task_too_old、migration_failed、restart_limit 分别记录和验收。启动前验证代码兼容存量任务的定义与版本 |
| [生成阶段](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/generation.ts#L126-L261) | 模型准备、上下文和提交存在分界，恢复会遇到先前准备的请求 | 恢复原模型、预算、输入和调用身份。Pi 可恢复不等于供应商未收到上一请求 |
| [原生存储](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-storage.ts#L147-L175) | 绑定只能按受控状态前进，保存原生结果及投递尝试 | 校验 workspace、cloudRuntimeId、work、session 的不可变归属。allocated 与 ready 不可混用 |
| [运行服务](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-service.ts#L75-L128)、[唤醒](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-wake-scheduler.ts) | 调度前 arm，按绑定登记原生唤醒，启动时发现 ready 记录并尝试恢复 | 启动先核对控制状态。按 revision 与原到期点条件更新，旧回调不得覆盖新计划。恢复派发与原生唤醒不能各跑一次 |
| [恢复准入](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/runtime.ts#L1173-L1196) | 检查正在停止、整个 Attempt 的原生记录、仍活着的任务、模型绑定和调度资格，必要时核对未反馈结果 | 未确认停止、缺模型、无合格提交、预算未知均不可直接调用 resume。原始授权和反馈对账通过后才交给 Harness |
| [压缩](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/compaction.ts)与[配置](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/runtime-config.ts) | 长上下文压缩有独立计划、操作和原阶段归属 | 读取、校验、执行、查询、取消分别保留。测试 reserveTokens 16,384 与 keepRecentTokens 20,000 的默认配置。摘要不取代原证据与审批 |

### 7.1 三种队列的边界

| 对象 | 唯一职责 | 发生崩溃时 |
|---|---|---|
| PG 新增 pa.dispatch | 保证已受理、获准执行的业务动作能够移交给原 Runtime | 回查原提交。未能证明未发出时，不重新投放 |
| [Pi 输入控制](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-queue-authority.ts)及[契约](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-queue.ts) | 编辑、取消、模式切换、重排、追加。最多 100 条，用户指令上限 22,000 UTF-8 字节，使用 expectedVersion | 先查 controlRequestId，必要时查询原生控制回执。核对 phaseRequestId、submissionId、entryId、用户来源和顺序，防止重复注入 |
| 原生结果发件箱 | 将原有终态结果交给 Authority，保留 receipt 与 deliveryId | 仅重投原结果，不重新执行模型。投递失败计数和生成次数分离 |

沿用 [AiNativeCrm 式领取所需的 PG 锁语义](https://www.postgresql.org/docs/current/sql-select.html)。在短事务内先锁工作区控制行，再按统一锁顺序检查业务版本、可用名额和当前票的原始归属。只领取可执行且未受阻的通道。使用 FOR UPDATE SKIP LOCKED、来源唯一约束与条件更新。事务外再调 Runtime。建议 guard 条件为 workspaceId、dispatchId、owner、claimVersion、epoch、state、有效期全部匹配。更新零行表示该执行者已失效。原生终态和外部迟到凭证另行核验，不能丢弃。

派发成功后将原绑定和提交身份保存为已移交。派发锁释放不代表该票空闲。旧控制者租约、派发租约、用户启用窗口和 Work 预算是四个不同的时钟。[既有部署](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/deploy/cloud/README.zh-CN.md)采用 20 秒重启间隔覆盖 15 秒控制者租约。v1.8 禁止崩溃后自动拉起执行。本人重新启用时仍须先核对旧控制者租约。时间等待之外还要核对原所有权及停止事实。

### 7.2 结果交付的完整证据链

```mermaid
sequenceDiagram
    participant A as Authority
    participant P as PostgreSQL
    participant W as Agent Worker
    participant S as Pi SQLite
    A->>P: 原命令、业务决定与必要派发同事务
    A->>W: 按原绑定及代次派发
    W->>S: 按原请求核对或提交
    W-->>A: 返回原生身份
    A->>P: 条件确认已移交
    W->>S: 原生完成并登记待投递结果
    W->>A: 交付原生终态
    A->>W: 核对提交、观察状态和历史正文
    A->>P: 保存匹配的接收凭证
    A-->>W: 返回同一凭证
    W->>S: 标记 delivered
```

1. 原生提交已完成但发件箱没写时，按绑定、原生提交与终态补扫，不能重新生成答案。
2. [接收器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-native-result-receiver.ts#L46-L111)先校验归属和已有事件。对新事件比较 getSubmission 与 observeSubmission，检查票、角色、提交、消费位置、回答和执行已关闭。若有答案 Entry，按 16,384 字节请求分段校验 owner、上界、偏移、类型与总量，重组可见文本并比较原答。源码在该处检查 14 MiB 上界，不应把它当成所有接口的统一大小限制。
3. PG 在短事务内复核 owner 与原事件，唯一身份至少包含 workspaceId、cloudRuntimeId、nativeSubmissionId。相同事件返回原 receiptId，内容不同报冲突。**接收成功只证明收到了原生结果**。继续由业务协调器确认待办、候选、终态，不自动接受发票。
4. [投递与重试](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-storage.ts#L430-L486)按 deliveryId 去重。连续第 8 次失败进入 blocked。可重投的原记录恢复 pending，计数归零。超限记录含 answerBytes 或 reasonLength 时返回 cloud_result_too_large，保留原生证据，不循环重试。
5. 结果已保存但确认丢失时重查原凭证。模型发送、设备写入或记忆修改结果未知时只允许查证，绝不更换 ID 当作新操作。

### 7.3 启动、恢复与重复执行的关键改造点

| 代码路径 | 风险 | v1.8 必须如何处理 |
|---|---|---|
| [应用启动](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/composition.ts#L676-L706) → [startRecovery](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/personal-agent.ts#L455-L465) → [协调器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/coordination.ts#L90-L121) | 应用装配后可能直接启动恢复。记忆同步另有 wake | 仅对自托管加锁定启动分支，延迟激活协调器与外部同步。保留本地原有装配。状态查询使用独立只读路径 |
| [Runtime 启动与定时器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-service.ts#L75-L128) | 发现 ready 绑定后逐一 recover，建立运行通道时注册 wake、启动投递。补投也可能重新建立通道 | 关机重开不得直接按旧清单唤醒。每个绑定检查本次许可和 Work 选择。查询和只重投既有结果独立于执行调度 |
| [Runtime Router](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-router.ts#L115-L166) 和 [wakeSession](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-router.ts#L329-L337) | recoverSession 借助 queryHistory 操作打开绑定，wakeSession 走 resumeAttempt 且不重新登记派发意图 | 既要守住首次打开也要守住实际外发，覆盖 submit、waitForSubmission、resumeAttempt、compact、controlQueue 及旧定时器。不能仅拦新建 Work |
| [Pi 初始化与 resume](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L384-L426) | Pi 在原生事务中对原 running 记录保留 checkpoint、增加重启次数并转 pending，部分任务可停驻。resume 会激活调度、唤醒到期项 | 由 Pi 处理原生状态，业务层不批改任务表。OFF 状态不创建会改变该库的活动 Harness。不能为查看历史消耗重启次数 |
| [Pi 的 admitSubmission](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/submissions.ts#L201-L218) | 同会话同 requestId、同类型命中旧提交时直接返回旧身份。此分支没有比较完整新正文，unanswered 在返回值中映射为 done | Authority 持久化规范化原输入、业务版本和作用域。异内容同键拒绝，同内容丢回执重查，不把 done 当作回答或票据已接受 |
| [子代理真实路径测试](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/personal-subagents.integration.test.ts#L346-L408) | 子任务接受停止、父任务收到反馈及原始结果交付时间不同 | 对比共享额度、根停止、并行归属和服务中断后的原始 Agent 回执。保留所有停止未确认占位，不能仅依赖父 Run 终态 |

**两个防重边界**　业务提交先保存原请求和派发意图，Pi 提交前先查原会话和请求，原生结果用独立事件身份交付。若请求已发给模型或外部表单、响应丢失，跨系统无法凭本地事务保证恰好一次。对无法证明结果的操作保持“待核验”，不自动换 ID。

### 7.4 从 Pi 的 Task 状态判断下一步

**容易混淆的四个层次**　Work 决定业务能否继续，Attempt 记录某轮授权和停止事实，Submission 表示输入是否已被处理，Task 表示原生计算走到了哪里。已提交的检查点只记录任务定义愿意持久化的状态，不包含进程栈、未提交的流式片段或真实窗口句柄。

| Pi 1.4.0 状态或标记 | 原生行为 | 在 Flowmate 中的处理 |
|---|---|---|
| `pending` | 启动扫描登记，等待调度 | 查原工作范围、旧阶段、预算和权限，不能因为 pending 就新建业务请求 |
| `running` | 打开时保留原 checkpoint，改为 pending，restarts 加一 | 原生记录已变化，尚未证明业务可继续。先核验上一次外部动作，再决定能否调度 |
| `waiting` | 保留依赖，failFast 等待会登记复查 | 查原子任务是否真正返回、父任务是否收到证据，不重新委派同一取证请求 |
| `sleeping` | 保留到期时间，resume 可唤醒已到期项 | 自托管到期但许可关闭时只能等。再次启用后用原 revision 和到期点去重 |
| `completing` | 任务已有结果，可能仍等所属工作结束 | 对账子任务和取消传播，保留结果，不重做原模型生成 |
| `terminal` | 不在五种活跃状态扫描中 | 读取 outcome、原工具反馈及业务接收凭证。故障、取消等终态不能当成业务成功 |
| `abandonOnRestart`、`abortRequested` | 前者在首轮保留重启中止意图，后者仍需按中止路径处理 | 不把中止处理当成业务重试。后台任务和普通子任务不能一概视作已被父任务取消 |
| 连续无进展中断 | 默认上限为 5，实际读取有效设置。到上限且无中止请求时报告 `task_parked` | 显示任务 ID、原因和重启次数。禁止后台反复开关或改表清零。已核验的原生 `retryTask` 需独立授权，当前 68 条命令中没有通用强制重试按钮 |

源码依据包括 [五种扫描状态与页长](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L66-L67)、[open 与 resume](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L370-L441)、[默认上限](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/agent.ts#L55-L62)、[重启中止处理](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L1463-L1482) 和 [进展判定](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L1950-L1963)。重复提交相同检查点不算新进展。有效状态变化会重置连续重启计数。任务定义缺失、版本过旧、迁移失败要先修复原定义或版本，不用重试掩盖。

**正常关闭与异常退出的差别。** [join](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/scheduler.ts#L516-L537) 向在途调用发停止信号，等待退出，尝试把仍在 running 的调用写回 pending 并保留检查点。写入成功后下次打开不因此多算一次重启。写入失败或强杀仍可能留下 running。打开 Harness 会执行状态整理和收尾安排，单独 open 不等价于启动业务调度。[等待任务和等待空闲](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/harness.ts#L339-L352) 也会启用调度。查看历史时禁止用等待任务来“刷新”。

### 7.5 三条恢复入口及其先后顺序

| 入口 | 源码判定 | 两种模式的接入要求 |
|---|---|---|
| 应用启动后的协调 | [advance](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/coordination.ts#L196-L267) 先核对子执行，处理停止或取消、原 Attempt、复核和剩余时间。恢复 running 阶段时找已提交未关闭的阶段，再还原原模型 | 本地保留既有启动扫描。自托管先进入 OFF，控制许可与选中 Work 通过后才能按绑定扫描。无 Run 的合法排队项重新评估准入，不调用要求已链接 Runtime 的接口 |
| 恢复同一 Attempt | [PersonalTasksService.resume](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/tasks.ts#L195-L209) 和 [restoreAttempt](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/personal-agent.ts#L386-L397) 核对业务状态、已提交阶段、模型与额度，成功后通知协调器 | 此路径不能越过 stop、`requiresContinue` 或未确认停止。自动协调器还有直接调用 Runtime 的路径，不能只改这个方法 |
| 用户明确继续 | [continueWork](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts#L711-L732) 先查原请求，再比 Work revision、预期 Attempt 与独立复核授权，交给 [decision](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts#L529-L567) | 无新授权时可返回 existing。已有尝试可在阶段边界消费输入。按准入返回 waiting、blocked、pending-boundary、queued 或 accepted，只有 relation=new 才建立关联新尝试 |

**原生调度的最后一道检查**

1. [恢复冻结阶段](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/phase-context.ts#L69-L106) 核对 Work、Attempt、request、item、原 basis、Session 和材料权限。独立复核使用 reviewer 专属上下文。[恢复模型](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/models.ts#L78-L92) 必须取得原绑定。缺失时不能按当前设置重建旧阶段。
2. [resumeAttempt](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/runtime.ts#L1173-L1195) 扫描同一 Attempt 的原提交。已停止中、缺原模型、无合格提交或任一 unanswered 仍有活任务时拒绝。仅 queued、placed 或 done 且仍有活任务可成为候选。
3. [assertSchedulable](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/runtime.ts#L544-L629) 先恢复子代理与压缩状态。每页 100 条遍历 queued 和 placed，核对队列正文与授权，再分页扫描仍拥有活任务的 Conversation。已结束输入也可能拥有活任务。不能只验第一张票或第一屏。
4. [工具反馈](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/runtime.ts#L769-L789) 在被动核验时不主动等待。预算未知或准入等待仅能依已有反馈的特例继续核查。已提交且获准等待的原工具仍需核对 Task、Entry 与产品调用。模型调用重新验权。[运行时设置](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/runtime.ts#L130-L134) 中流重试上限为 0，通用重试关闭，容器外层禁止添加无条件重发。独立的[自托管模型传输账本](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/cloud-model-attempts.ts#L87-L100) 仅在前次失败已确认、状态允许且原参数一致时接受下一序号。它和 Pi 的任务重启次数、结果补投次数分别记账。
5. `harness.resume()` 对整个 Harness 生效。本地多个事项共享原生存储，必须保留全范围预检。一个旧阶段无法还原时要指出其归属，不能略过后强行放行。自托管按 `cloudRuntimeId` 限定实例，再按 Attempt、原生会话、票和参与者核对。相同绑定若混入不合格执行则拒绝调度并显示阻断对象。
6. [Runtime Router](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-router.ts#L132-L167) 打开后重验授予，调度意图写入后再次确认。`recoverSession` 使用 invoke 打开运行通道，[wakeSession](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-router.ts#L333-L334) 走不重新登记意图的 resume 路径。必须覆盖首次打开、原定时器、补投、队列控制、提交、等待、压缩、子代理与真实模型和设备外发。选中 Work 不授权该 Work 下已经终止的 Attempt。

### 7.6 停止何时才算完成

[工作视图](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts#L218-L245) 对仍未停稳且已有停止请求、failed 或 cancelled 的尝试显示 stopUnconfirmed。open 的 Work 在已有停止请求或失败、取消后需要显式继续。即使 Run 为 completed，旧 Attempt 仍无停止时间时也可能被底层决定逻辑拒绝。界面不得只看一个布尔值。

依据 [Attempt.finish](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/attempts.ts#L156-L196) 的顺序验收。先匹配原 Run 和原生停止结果身份，再核对以下各项。任何一项未通过，保持原归属和占位。

| 阻断原因 | 必须取得的事实 |
|---|---|
| `run-active` | 根 Run 不再处于 created 或 running |
| `root-stop-unconfirmed` | 有可信的停止与清理证据且无需迟到观察，或原生停止结果明确确认 |
| `phase-unclosed` | 原 Attempt 没有未关闭的阶段 |
| `owned-execution-unclosed` | 所属子执行都已停稳，不再等待迟到观察 |
| `tool-execution-unclosed` | 工具结束、停止与清理得到确认，相关原生进程也已停止 |
| `effects-unconfirmed` | 未知提交按效果类别判定。纯计算和读取按原规则处理，保存发票候选可查询原提交。其他未证实写入保持阻断，最终仍须整体确认 effectsReconciled |

只有原记录核验通过才写 `stopped_at`。已经写过时返回原结果。**补料、停止回执、进程退出和业务处置都不能单独证明 Attempt 已停稳。**

## 08　原有业务行为的逐场景验收

### 8.1 两票、补件和最终处置

使用两张带外部解析件的合成票。A 缺审批依据，B 证据齐全。先冻结票集和资源版本。A 生成 Todo 后 B 可以继续生成候选。让 A 的旧尝试明确停止，再从已授权设备提交以下输入并模拟断网。

```json
{
  "type": "invoice_work_supplement",
  "input": {
    "workId": 41,
    "itemId": 7,
    "todoId": 23,
    "expectedRevision": 8,
    "requestId": "supp-41-7-23-01",
    "text": "已确认出差审批单 DEMO-371，附件待补。",
    "materials": []
  }
}
```

已授权的桌面客户端查询同一动作，无需重新提交。

```json
{
  "type": "invoice_work_query_operation",
  "input": {
    "operation": "supplement",
    "workId": 41,
    "requestId": "supp-41-7-23-01"
  }
}
```

若最后收到事件 17，重连后只补发其后可见事件。下方为拟议事件格式，事件内容不记录发票正文、身份凭据或模型内部推理。

```text
id: 18
event: supplement.saved
data: {"workId":41,"itemId":7,"revision":9,"requestId":"supp-41-7-23-01","saved":true}

id: 19
event: execution.waiting
data: {"workId":41,"itemId":7,"reason":"explicit_continue_required"}

```

上方两条 SSE 为拟新增的可见业务事件，并非当前 SSH 协议原生报文。此处的显式继续只适用于已停止等需要授权的分支。普通活动阶段按[原补料事务](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/repository.ts#L1145-L1170)的准入结果处理。补料不会修改已启动工具参数。

- **B 的确认路径**。打开原件与解析页，查看候选，人工保存后按新版本接受，再用 `invoice_work_dispose_item` 携带 candidateRef 与 acceptRequest 关联已确认接受。缺少最后一步，B 不应自动标成 accepted。
- **A 的拒绝路径**。普通拒绝候选后 A 仍未处置。用户填写原因最终 rejected 或 excluded，业务写入和执行收尾后，才可能完成 Work。验证 open、completed、cancelled 和 unresolved、accepted、rejected、excluded 两组状态互不混用。
- **独立复核**。初次尝试结束、候选仍有效、票未处置且证据可用时，用户先查看并确认共享内容。通过 [continue 的 peerReview](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/personal-agent.ts#L27-L48)提供候选版本、票 revision、来源阶段与共享信息。单独 reviewer 身份、历史与结果，不能读取越权输入。共享内容和完成回答各受 8,192 UTF-8 字节限制。建议不会自动替代处置。
- **关联新事项**。已结束事项只可准备新目标并明确提交。原权限和处置不能继承。任何位置切换、查看历史或重连都不能创建新 Work。

### 8.2 授权、预算和委派

| 场景 | 必须复测的行为 |
|---|---|
| 模型请求与成本 | 参照[模型尝试账本](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/cloud-model-attempts.ts)和[自托管说明](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/deploy/cloud/README.zh-CN.md#L61-L65)。针对已确认的 429、500、502、503、504，同一检查点最多四次模型请求，包含首次。每次独立身份且扣同一预算。401、402 不自动重试，传输未知时禁止盲发 |
| 工具与反馈 | 区分工具已执行、结果已持久化、反馈已交给模型。反馈前崩溃先查 readToolResult。原预算、工具额度、模型次数、反馈总字节与时间都要保存，不能只记 token。不得把普通 Run 默认值硬套在已经冻结的 Work 上 |
| 只读子代理 | [委派](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/subagents.ts)保留 invoice-evidence-checker，父子共享预算，不可递归委派、后台模式或业务写入。最多四个子执行。第四个取消但停止未确认时第五个仍不可进入。核对原调用、报告、采纳与父任务实际收到的记录 |
| 取消与停止 | [准入](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/admission.ts)区分请求停止、真正停止、晚到观察与业务取消。父任务传递停止后须复核子任务与外部效果。禁止仅凭 cancelled 状态释放名额 |
| 资源与工具 | 原模型、思考级别、允许工具、Prompt 和 Skill 版本随 Work 保留。依赖扩展且 Durable 没有相应适配的 Skill 继续不可用。不能把 Chats 的 AgentSession 扩展当作 Personal Agent 已支持 |
| 执行时限 | 自托管创建默认 120 秒，上限 86,400,000 ms。审批等待计入原墙钟预算，超时后需重新授权。机器关机、容器重建、重复请求均不刷新原预算 |

### 8.3 设备、展示和四端

- **Windows KimiCU**。用户为一张票选定窗口后，按原规则读取无障碍文本。点击和输入每次核对动作。批准后派发前重连，需要确认原窗口再恢复。已派发但结果不明不得自动重做。
- **Windows Kimi WebBridge**。[网页读取规则](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/docs/public/personal-agent.zh-CN.md#L49-L65)保留本机启动、专用标签页自检、每票绑定、一次批准一次读取、同源约束与撤销。正文最多 22,000 UTF-8 字节并提示截断。不得开放模型自主导航、注入脚本、填表或截图。与 KimiCU 在同一新 Work 互斥。设备失联不等于整个自托管服务失效。
- **桌面**。当前[工作区入口](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/desktop/renderer/src/personal-agent.tsx)有自托管重连行为。自托管 v1.8 允许恢复连接和只读状态，不因打开应用启动计费任务。保留本地切换、独立草稿、错误提示、相关事项、原配置及可信 SSH 主机校验。切换左侧功能不能替换右侧 Session。
- **B / C / 手机**。这是新增网关工作。B 管理授权范围内的事项、卡点、投递及异常状态。C 只操作本人获准的补件和候选。手机从后台回来先查原凭证与快照，不能自动重发。设备中继、PG、原生数据卷和 OpenViking 管理端口均不对公共浏览器暴露。公开演示不配置真实密钥。
- **实时与回放**。[进度协议](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/cloud-desktop.ts#L58-L69)使用 generation、sequence、resync，单片最多 1,024 UTF-8 字节，每次最多 64 片。原生 observation、Work revision 和新增 SSE seq 独立。重连必须重读快照。新增按 Work 的 SSE 只投影已提交业务事件，Last-Event-ID 优先，分页每批至多 100 条。重新授权后再发下一批。

### 8.4 专项回归样例

| 已有测试或实现 | PG 与容器版需要复现的结果 |
|---|---|
| [字段缺失、来源冲突、算术冲突](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/invoice-work-coordination.integration.test.ts#L385-L475) | 字段缺失的 Todo 带上原字段及来源。可选字段的来源不明也能独立待办。两行触发同一规则，保留各自行号、实际值和预期值，不能只按 ruleId 去重 |
| [多次补料与创建顺序](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/invoice-work-coordination.integration.test.ts#L474-L518) | 两次说明都保留关联。字段仍缺失时重新核查，不能因为收到补料就勾选完成。一个 Work 进入人工复核等待后，合格后续 Work 仍可按原规则推进 |
| [初始配置](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-authority-main.ts#L78-L94) | 当前入口采用配置指定的 DeepSeek 模型，初始思考级别 off、空扩展、空工作目录。不能因本地有多个供应商就假设自托管可任意切换。原模型不可用时保留恢复意图 |
| [复核预算](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/coordination.ts#L366-L376) | reviewer 的阶段运行预算为一次模型调用、零工具。不得沿用普通执行阶段的完整工具权限。供应商传输尝试另按原账本约束 |
| [超长回答边界](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/contracts/src/runtime-config.ts#L39-L48) | 分开验证 262,144 字节模型输出文字、524,288 字节单条原生 Assistant 内容与 8,388,608 字节工作区模型上下文保护。不能拿 SSH 接收上限替代业务限制 |
| [子任务和压缩异常](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/invoice-work-coordination.integration.test.ts#L1200-L1288) | 摘要同样走 Authority 和原 Work 预算。可确认的可重试失败沿用原摘要任务。丢失父任务或子任务模型响应后重启，不自动重发请求 |
| [冷启动与补料](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/invoice-work-coordination.integration.test.ts#L1299-L1456) | 原生分配前重启、模型绑定临时失败、已受理输入、正常结束后新补料、失败后补料、用户停止后补料分别验证。一个事项恢复成功不得清除另一个事项的异常 |
| [输入结束但原生任务仍活跃](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/invoice-work-coordination.integration.test.ts#L1486-L1526) | 提交 done 不代表全部归属任务执行结束。在途原生任务仍占用准入并受原截止时间限制。停机期间已过期时先处理到期，再判断是否可恢复 |

## 09　自托管的 Windows 关机、开机与恢复

### 9.1 用户界面与操作

自托管工作区独立显示“执行已关闭”“工作区已连接”“上次中断有 1 项待核验”。按票显示最近已提交的进度、最后一次原生状态和当前阻断原因。连接可用时也要单独检查执行许可。

| 操作 | 预期结果 |
|---|---|
| 查看上次进度 | 只读打开 PG 业务快照与已验证的原生历史。没有授权新任务 |
| 开启自托管执行 | 本机控制器核对 PG 和卷，启动受限 Worker，签发本次运行许可。历史任务默认不重新派发 |
| 继续所选事项 | 显示对应工作区、票、剩余预算、上次中断位置和需要再次确认的项目。通过准入后按原身份恢复 |
| 停止自托管执行 | 关闭新派发，核实在途动作并等待 Worker 退出。仍保留独立只读入口。停止未确认时显示原因 |
| 停止当前尝试 | 针对所选 Attempt 及其归属子任务请求停止，保留原停止凭证和显式继续限制，不影响其他 Work |
| 取消整个事项 | 保留原有的明确业务操作，需单独确认。系统关机绝不隐式调用它 |

### 9.2 执行许可与业务进度分开管理

```mermaid
stateDiagram-v2
    [*] --> OFF
    OFF --> CHECKING: 本人请求开启
    CHECKING --> ON: 核对通过并签发新许可
    CHECKING --> BLOCKED: 存在未确认影响
    ON --> DRAINING: 停用或明确结束本次执行
    DRAINING --> OFF: Worker 已停稳
    DRAINING --> BLOCKED: 停止或结果未确认
    BLOCKED --> OFF: 人工核验并关停
    ON --> OFF: 进程消失后下一次冷启动
```

图中冷启动进入 OFF 仅表示新执行被禁止。突然断电时无法保证任何最后写入，所以磁盘上的上次状态可能仍为 ON。实际启动时要覆盖旧许可并检查未完成记录。执行已关闭与数据待核验可以同时存在。

| 建议字段 | 归属 | 规则 |
|---|---|---|
| instanceId、workspaceId | PG 与本机配置 | 确认连接了正确的实例、工作区和卷。克隆到其他机器后必须完成迁移审批 |
| epoch、controlRevision | PG 控制记录 | 事务内递增，拦截旧执行者。不能只依赖时间戳或容器名称 |
| authorityInstance、workerInstance、runPermit | 本次进程内存 | 两个进程建立新随机身份，本人明确启用后绑定许可。重建、重启、开启只读模式都不能复用旧许可 |
| admittedWorks | 本次授权及 PG 审计记录 | 冷启动前的 Work 不自动进入可执行集合。新建事项及明确恢复的原任务按准入加入 |
| lastCleanStop、pendingEffects | PG 与原生回执对账 | 首次允许外发前先持久化“尚未正常关闭”。上次异常、请求未知或停止未确认时必须核对 |
| workId、attemptId、sessionId、nativeSubmissionId | 原业务记录与原生绑定 | 启动后逐票核对归属及已受理提交，禁止仅凭 Work 为 open 就调用模型 |

**准入条件**　只有本次许可有效、绑定和代次一致、控制状态为 ON、原工作区授权仍有效、该 Work 获准执行、原预算充足且没有未确认副作用时，才能新增模型调用、工具执行或派发。恢复前校验一次，在真正外发前再次校验。终止、查询原凭证、迟到证据入账使用独立的受限通道，避免停用后无法收尾。

Linux 容器收到 [Docker stop](https://docs.docker.com/reference/cli/docker/container/stop/) 后通常先收到 SIGTERM，宽限结束后可能被 SIGKILL。`restart: "no"` 禁止 Docker 自动重启该服务，但 [Compose profile](https://docs.docker.com/compose/how-tos/profiles/) 允许显式点名启动。控制策略必须在应用内生效。参见 [Docker 重启策略](https://docs.docker.com/engine/containers/start-containers-automatically/)和[登录启动设置](https://docs.docker.com/desktop/settings-and-maintenance/settings/)。即使用户重开 Docker Desktop、点容器 Start、Windows 登录自启或手动运行 Compose，也不得凭历史记录自动执行。

### 9.3 停止服务、停止尝试和取消事项

| 用户意图 | 对应操作 | 持久状态与恢复语义 |
|---|---|---|
| 退出自托管执行，稍后再办 | 拟新增 `pa.stop` | 停止本实例获授权范围内的调度，保留原任务状态。再次启动需手动选择。不能批量写入用户取消或业务停止 |
| 停止某一次执行 | C24 `personal_task_stop` | 原停止请求传给相应子任务，停止未确认时仍占位，停稳后依原业务准入决定是否允许新 Attempt |
| 放弃整个事项 | C10 `invoice_work_cancel` | 将 Work 置为 cancelled，单独跟踪执行是否停稳。终态事项不可复活 |

**正常停用顺序**

1. 控制器核对实例、工作区、请求 ID 和控制版本，持久化 DRAINING，关闭新增提交、领取、原生唤醒与外发。停止请求丢回执时按原 ID 查询。
2. 让已提交的回执、工具结果和停止事实完成必要写入。记录模型请求、设备操作及外部写入是否已派发。无法确认时保存原请求身份并标记待核验，禁止推定操作失败。
3. 按[协调器关闭逻辑](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/personal-agent/coordination.ts#L102-L109)停止定时调度并等待在途处理结束。[Durable 适配器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/runtime.ts#L139-L147)停止变更观察、等候结果扫描并关闭 Harness。[Pi 的 beforeClose](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/harness/harness.ts#L396-L399)等待任务调用退出，关闭本身不写任务终态。
4. 确认 Worker 退出、原生写锁释放并记下停止结果。未能确认则进入 BLOCKED。超时被强制结束按异常退出处理。不得删除任何持久卷或停止共享 PostgreSQL。

**无需关机前手动保存进度。** 持久化发生在执行过程中。正常停用能减少未决项，但断电或强制关机可能发生在任意一次写入之间。下次启动以存储中的提交事实为准。系统退出通知和容器信号只能辅助收尾。

### 9.4 异常断电后的第一次开机

```mermaid
flowchart TD
    A["Windows 与 Docker 重新启动"] --> B["执行锁定，读取本机数据"]
    B --> C{"本机数据完整且身份匹配？"}
    C -->|否| D["阻止执行，检查原库和挂载"]
    C -->|是| E{"原请求和副作用能核实？"}
    E -->|否| F["列出待核验项，禁止重复外发"]
    E -->|是| G["显示已保存进度，不执行"]
    F -->|核验完成| G
    G --> H{"本人明确继续并通过准入？"}
    H -->|是| I["按准入结果恢复或显式继续"]
    H -->|否| J["保持等待"]
```

| 断电发生的位置 | 重新开机后怎么处理 |
|---|---|
| 业务命令未确认是否提交 | 按原作用域和 requestId 查 PG 回执。不能在页面加载时重新发出写请求 |
| PG 已保存、Pi 尚未确认 | 核对原生提交是否已存在。确认未发出的意图也需本人允许继续，不能因已排队自动执行 |
| Pi 已执行、PG 未收到结果 | 比较原生记录与接收凭证。核验后只补交原结果，不第二次调用模型 |
| 第三方模型或工具已收到请求 | 供应商仍可能完成并收费。按原身份查证。无证据时后续工作受阻，禁止自动重发 |
| 用户刚批准 Windows 动作 | 旧窗口、标签页和连接身份全部重新核对。原派发不明时先核验实际应用，禁止自动重复点击 |
| 处于等待审批、定时唤醒或长任务 | 检查原截止时间、授权、停止事实和合格任务。过期后按原规则重新授权，关机时长不能当作免费的预算延长 |
| 已保存工具结果但模型还未消费 | 核对原工具、调用身份和反馈凭证。只交付缺失的反馈，不重新执行工具 |
| 某张票等待审批，其他票可处理 | 保留原审批、目标和截止时间。用户授权后只推进同一 Work 内符合条件的其他票，不跳过审批 |
| Docker 卷丢失、数据库损坏或身份不符 | 停止对应执行，检查原引擎和挂载。原数据不可用时报告无法恢复，禁止创建同名空库冒充原库 |

睡眠与休眠可能恢复原进程。建议本机控制器在收到挂起、恢复或会话结束信号时使本次许可失效。执行侧在请求前复核控制器代次、最近活动和时间异常。检测到时钟跳变或状态无法确认时只允许核对。电源事件在不同机器上的行为需实测，不能承诺合盖必定停止。

### 9.5 服务控制接口草案

本期仅限本机受信控制器，复用认证的本机管道或受限管理通道。以下为拟新增操作，不在现有 68 条桌面命令中，也不对 Pages 公开。所有写请求使用 requestId 与预期版本，重复开启请求不得刷新权限或延长期限。

| 操作 | 返回内容或动作 |
|---|---|
| pa.describe | 只读握手，核对实例、工作区、协议、存储版本和能力 |
| pa.status | 返回可达性、控制代次、实际执行状态、上次停用结果、待核验数和各存储的可用性 |
| pa.enable | 复核环境并签发本次许可，返回 epoch 与可用能力，不恢复旧任务 |
| pa.reconcile | 只查已存在的状态与凭证，给出哪些项可继续、哪些项需人工核对 |
| pa.continueSelected | 由本人指定旧事项，已提交但中断的按原身份恢复。如须显式继续，则返回 requiresContinue，用户确认后单独调用原 invoice_work_continue |
| pa.stop | 关闭本次自托管执行，按原 requestId 回查是否停稳。响应包含控制版本、停止状态及未决项 |

合成示例。界面应显示“执行已关闭 · 数据可读 · 1 项外部操作待核验”，不能因数据库在线就显示运行中。

```json
{
  "execution": "OFF",
  "previousShutdown": "unclean",
  "pendingEffects": 1,
  "autoResume": false,
  "stores": {"business": "ready", "native": "ready", "materials": "ready"},
  "selectedWorkIds": []
}
```

### 9.6 只恢复本人选中的任务

**重启后的操作路径**　打开自托管 → 连接原工作区 → 查看已保存事项 → 核对未决项 → 开启本次执行 → 勾选事项 → 继续所选。前四步仅查证原事实。“开启”建立本次许可，“继续”才把指定旧事项加入可执行集合。原本地模式不经过这组控制接口。

```mermaid
flowchart TD
    S["读取原 Work 与逐票记录"] --> A{"原库与身份一致？"}
    A -->|否| B["阻断并报告缺失项"]
    A -->|是| C{"业务或执行状态"}
    C -->|已结束| D["只读查证及收尾"]
    C -->|停止未确认或外部效果未知| E["查原凭证，禁止重发"]
    C -->|有原生结果待交付| F["核验并补交原结果"]
    C -->|仍可推进| G{"本人已选且授权有效？"}
    G -->|否| H["等待许可、补件或审批"]
    G -->|是| I{"执行资格"}
    I -->|原尝试已链接且仍可恢复| J["恢复原绑定并通过调度预检"]
    I -->|仍在业务队列| Q["重评准入，保留排队身份"]
    I -->|需显式继续| K["走原 continueWork 业务准入"]
    I -->|缺少模型或已过期| H
```

**具体恢复规则**

- 每个 Work 在同一控制版本下逐票核对，检查旧根会话、票据会话、独立复核阶段和归属子任务。等待补件的票保留 Todo，其他合格票可继续。涉及共享预算、父任务或停止未确认时，按原作用域阻断，不以其他票可执行为由绕过准入。
- 已有合格的原 Attempt 时，[Flowmate 恢复分支](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/runtime.ts#L1173-L1196)会检查停止状态和原生提交。`queued`、`placed` 或仍有活跃任务的 `done` 可以成为候选。`unanswered` 同时存在活跃任务时冲突。模型绑定和调度资格未通过前禁止调用 `harness.resume()`。
- 预算未知或准入等待时，仅在原逻辑允许的情况下核对未交付工具反馈。受限的反馈调度不能直接批准下一次模型调用。每次外发前仍由原业务权限、控制代次和剩余额度共同约束。
- 启用服务必须避免 [Runtime 的启动扫描](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-service.ts#L110-L143)提前激活未选中绑定。不能用“先全部 resume，再过滤 UI”的方法隔离工作。若无法在同一调度器内隔离不同 Work，先按绑定分隔调度器并透过 Authority 再次验权，未完成前拒绝继续。
- 用户已明确停止、执行失败或业务要求重新授权时，按 C09 `invoice_work_continue` 判定返回原尝试、创建新尝试、等待或拒绝。禁止靠新建相同目标绕过旧任务。已有结果待投递时按 C41/C42 处理，不生成第二份答案。

**验收样例 · 同一批 100 张合成发票**

关机前，60 张完成最终处置、10 张等待补件、30 张尚未开始。重开后这三组数量应与最后成功提交的记录一致。仅查看不产生新模型请求。本人选择这个 Work 并通过准入后，60 张不重复办理，10 张保留原 Todo，剩余 30 张按各自的设备、证据与预算条件进入调度。另一个未选中的 Work 不得执行。

再做一次故障注入，把第 71 张改为工具已发送、结果未知，此时为 60 已处置、10 待补件、1 待核验、29 未开始。重启后先核验第 71 张原调用，在确认结果之前同一操作的新增外发次数必须为 0。无法证明旧动作已停止时保留原占位。

### 9.7 自托管控制契约补充

| 操作 | 新增约束 |
|---|---|
| `pa.describe`、`pa.status` | 仅建立可信连接并读取身份与状态，不能签发执行许可。连接前没有已验证的状态时返回 unknown |
| `pa.enable` | 请求带 instanceId、workspaceId、requestId、expectedControlRevision 与用户授权的有效期。返回新 epoch 和有效期，许可材料只在进程内。不能用配置文件永久开启 |
| `pa.continueSelected` | 按每个 Work 分别校验 revision、原 Attempt 和待核验项，返回 selected、requiresContinue、blocked、expired 等逐项结果，部分失败不能把整批标为成功 |
| `pa.stop` | 先撤销新派发权，再等待已有执行退出。响应丢失按原 requestId 读取最终状态。不得代替停止某次尝试或取消业务事项 |
| `pa.reconcile` | 只读取既有凭证并返回核验结论，不能授权执行。补投原有结果走 C42，执行关闭时若无法隔离调度则明确拒绝 |

建议新增错误 `owner_mismatch`、`profile_disabled`、`stale_control_revision`、`execution_off`、`effect_unknown`，分别引导回原实例、检查配置、刷新、手动开启或核实外部结果。旧接口保留原错误码，新增状态在控制层映射。禁止前端自动重试能扩大权限、增加费用或产生重复写入的操作。

## 10　实施顺序与验收

PA18-00 冻结原行为，01 至 03 验证基础环境、存储和所有权。04 和 05 完成业务迁移与受控恢复后重跑 03。06 至 09 通过后才切换正式工作区。

| Issue | 实施目标 | 退出条件 |
|---|---|---|
| PA18-00 | 锁定版本、原两端基线、身份映射、配置导入和两个入口 | 导入旧配置不产生连接或执行。固定原生依赖，留存同输入差分样本，验证 M01–M04 |
| PA18-01 | 核对 Windows 本机引擎、原 PG、专库与角色、原数据卷和局域网端口边界 | 同一台电脑完成业务连接和回滚测试，其他项目未改动 |
| PA18-02 | Linux 容器化 Authority、Bridge、Worker，按原身份与 Socket 路径组装 | SSH 主机信任不丢、Worker 无外网、PG 与密钥隔离，全部默认禁止执行 |
| PA18-03 | 核实 PG、原生卷、材料卷和主机密钥的生命周期 | 在合成环境重建容器后原身份、记录与版本不变。错误挂载被拒绝，原请求不重发 |
| PA18-04 | PG 异步仓储、原生适配及业务回执 | 同输入对比旧仓储输出，覆盖第 4–8 节接口、错误路径和内部调用 |
| PA18-05 | 启停控制、当次许可、断电对账、只读历史 | 登录、重连、Docker 重启、旧 wake、打开历史均不调用模型 |
| PA18-06 | 桌面状态展示与用户授权 | 本人能够分辨服务是否在线、任务是否执行、上次执行是否停稳，并能单独继续某个 Work |
| PA18-07 | 设备、记忆、四端与迁移验收 | 通过下面的 Windows 实机测试和原故障清单，再在新工作区试用。真实 Web 网关独立排期 |
| PA18-08 | 实现本机与远程配置适配、共用镜像和加载策略 | 本期通过 M09、隔离模拟及部署配置检查。远程真实执行仍禁用 |
| PA18-09 | 按模式逐项验收，验证首次安装、存量切换与恢复 | C01–C68、内部通道、W01–W12、M01–M12 和故障清单有证据后才允许导入真实材料 |

### 10.1 Windows 专项验收

优先使用合成数据、计数模型代理和模拟设备。异常退出只在隔离测试环境内模拟，使用测试虚拟机或测试进程终止，不在正在使用的电脑上物理拔电。检查重启前后同一请求的外发计数、PG 操作回执、Pi 提交、原生任务检查点与反馈记录和独立观察时间。

| 编号 | 操作 | 通过条件 |
|---|---|---|
| W01 | Windows 启动且 Docker 登录自启，PG 随之启动 | Worker 未自动执行。首次新启用前新增模型与设备调用均为 0 |
| W02 | 只开桌面、只看历史、反复切换 Workspace | 无新提交，无自动重投，无预算扣减，授权隔离 |
| W03 | 运行两张票，关窗口后再连接 | 关闭窗口并不取消事项。获准的纯计算可继续，需要 Windows 设备的步骤等待 |
| W04 | 点击停止自托管执行，再正常关闭 Windows | 原生写者退出，未把业务事项标成取消，重启复用同一批已提交记录，停机期间无新派发 |
| W05 | 运行中直接关闭测试系统，重启后手动启动 Docker | 即便持久记录是 ON，仍显示执行关闭或待核验。没有自动补跑 |
| W06 | 显式启动 Worker 容器，不经启用接口 | 容器不能取得本次许可，不得调用模型、工具或恢复任务 |
| W07 | 模型已收请求、回包未到时模拟中断 | 记录不明结果，核对原调用，没有第二次自动上游请求 |
| W08 | 休眠后唤醒、快速启动、锁屏与合盖分别测试 | 区分真实状态，挂起或恢复异常后先核验。不得将锁屏作为停稳证明 |
| W09 | 保留原卷重建自托管容器，再用错误卷重复测试 | 正确卷可读原任务，错误卷禁止启动。两种情况下没有自动外发 |
| W10 | 关机后用另一台设备访问公开 Pages 和真实后端 | 演示站仍能打开。真实后端离线，不会由公网访问自动拉起 |
| W11 | 同机有其他 PG 数据库或项目，单独停止 Flowmate | 原 PG 与其他容器在电脑开机时不受 Flowmate 停用影响 |
| W12 | 两个中断 Work 只选择一个继续 | 只有选定事项获得许可。另一个保持等待且旧预算不被刷新 |

判定 W04、W05、W10 时使用独立于该电脑的测试接收端核对请求到达与实际发起时间，排除关机前已经在网络途中的请求。电脑离线时没有本地日志，并不能单独证明没有远端接管。

### 10.2 沿用的业务和恢复测试

| 故障注入点 | 要看见的结果 |
|---|---|
| 两个工作区复用同号 Work，连接池交替使用 | 授权、SQL、Socket、历史、附件和 SSE 均不泄漏。撤权后长轮询不再返回正文 |
| 同 requestId 同时提交、异内容重放、旧 revision | 仅一份原凭证。异内容与过期新操作拒绝。原操作已落库时不会被新 revision 误拦 |
| PG 已保存后断线、Pi 已接收但 PG 未确认 | 用相同身份查询，业务不重复产生新阶段。原生身份不明时阻断 |
| 旧 Worker 租约到期，另一个接管后旧结果晚到 | 旧代次更新零行，迟到事实单独保存。新 Worker 先核对是否已有提交 |
| 先后写两个 wake，旧定时器最后到达 | 旧 revision 或旧 at 不可覆盖新计划。Authority 暂不可用保留可重试状态，拒绝唤醒不会空转 |
| 4 个子执行中一个取消，但仍需晚到观察 | 占用仍为 4，第五个被拒绝。确认收尾后恢复到 3 |
| 工具成功后反馈中断，模型响应在网关丢失 | 已知结果原样补交，效果未知转人工核对。原调用次数和预算不能重置 |
| 设备批准后断开，重新连接到其他窗口或跨源页面 | 拒绝替换目标。原动作状态不可证明时不能二次派发 |
| 已关闭 Work 收到补料、接受与继续请求 | 已有凭证可回查，新执行和新修改被拒绝。新目标走关联创建 |
| PG 暂时不可用、数据盘缺失或宿主切换 | 不自动新建空主库，不降级写本地副本。只报失联或恢复待核 |
| 原生库独占锁未释放、目录只读或磁盘已满 | 禁止第二写者和虚假成功，保留错误与原请求身份，条件恢复后先对账 |
| 主动停用与意外重启分别测试 | 主动停用核实写者退出，断电后核对未决项。两者都不能把 Work 批量改为 cancelled |
| 原 PG 与原生卷独立重启 | 核对授权、文件版本、逐票与复核会话、原命令、投递和下一序号。未选择继续时无模型、设备或记忆外部写入 |

建议从 [SSH 连接](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/desktop/cloud-ssh-session.integration.test.ts)、[输入队列](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/runtime-durable/cloud-queue.integration.test.ts)、[路由](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/runtime-durable/cloud-router.integration.test.ts)、[唤醒](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/runtime-durable/cloud-wake.integration.test.ts)、[事项协调](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/invoice-work-coordination.integration.test.ts)、[子代理](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/core/application/personal-subagents.integration.test.ts)、[桌面 E2E](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/tests/desktop/personal-agent.e2e.test.ts)补齐 PostgreSQL 和 Docker 实现的对应测试。

### 10.3 存量迁移与退出

**仅适用于已有服务器数据或以后迁移自托管实例。** 当前若从未部署服务器，直接创建新的空自托管工作区并以合成票验收，不搬运本地库、不删除本地资料。旧服务器当前不可达时仅保留连接配置并延期迁移，不视作数据为空。

1. 旧环境停止新写入，确认原写者退出、外部效果、原生绑定与版本。区分旧 Authority 业务 SQLite 和仍需继续使用的 Pi 原生 SQLite。迁移期间旧数据根保持只读。
2. 在独立目标中导入业务表，保留旧 ID、请求、时间、材料版本和授权。修正 PG 序列。逐一核验工作区所有引用、原生目录、历史和回执。旧数据没有持久事件流时建立基线快照，不编造过去的事件。
3. 原生库保持格式不变，只能迁移一次写权。目标在 OFF 状态完成一致性验证，停用旧写者后按版本切换路由和归属。新工作区不替换原存量的执行位置。
4. 切换后未产生新写入时可以恢复旧路由。已有新写入时先冻结、处理未决调用、核验增量和反向导入，再决定回切。未验证前保持只读，不以旧数据直接覆盖已提交的新进度。
5. 每次验收记录构建 SHA、schema 版本、工作区代号、workId、itemId、attemptId、participant、requestId、nativeSubmissionId、deliveryId、epoch、claimVersion、原回执和实际调用数。不要在报告中复制密钥与真实票面。

### 10.4 双模式发布门槛

下列是待执行验收。以同一固定提交、外部解析件、合成模型响应、资源及预置时钟建立旧本地和旧服务器两组基线。在独立干净环境分别与新本地和新自托管比较。跨环境允许新生成的 ID、绝对路径和时间不同，须先映射，再比较票集、顺序、版本、终态、来源、审批、原生归属、反馈和调用次数。真实模型仅在批准预算内做单独冒烟，文本逐字相同不作为判定条件。

| 编号 | 操作 | 必须成立 |
|---|---|---|
| M01 | 未装 Docker，未配置 PG，打开本地已有事项 | 无自托管连接尝试，原模型、材料、历史与本地工具可用。缺外部依赖单独标识 |
| M02 | 同一数据根已有 ServiceOwner，再启动 Host 或故意断开服务 | 拒绝第二个写者，无静默回退，服务复连不重复提交 |
| M03 | 从旧 cloud 配置升级，旧实例 ID 未确认或主机密钥变化 | 原配置可核查，不改连回环，不上传新资料，不签发许可 |
| M04 | 同名工作区、同号 Work 和同号 Session，依次从本地切到容器再切回 | 草稿、反馈、文件、游标、对话和记忆不串。旧 HTTP 或 SSH 返回不覆盖当前视图 |
| M05 | 自托管请求本地表单、非空工作目录、候选反馈、未登记模型 | UI 不提供越权入口，绕开界面也被拒绝。本地对应能力仍可演示 |
| M06 | 原生同键异内容、补料成功后断线、审批未知、已停止任务直接 resume | 拒绝冲突，原回执可见，无重复执行，显式继续门槛不丢失 |
| M07 | 切换 Work 所属位置或在错误实例挂载原生目录 | 不能原地变更归属。错误身份拒绝读写和模型外发 |
| M08 | 服务运行时关闭桌面，再从同一设备重连 | 合格计算继续。设备不可用仅阻断相应步骤。重连核对原窗口和页，不重复动作 |
| M09 | 本机配置被改为远端地址、远程 Docker context 或未登记角色 | 本期强制拒绝，不拨号、不创建远程资源。独立模拟端点只用于隔离测试 |
| M10 | 两个位置复用相同业务输入和相同记忆关键词 | 默认互不可见。仅同一位置、已授权范围内可以跨 Work，遗忘后重启和重连均不能重新暴露 |
| M11 | 不启动自托管，连续做本地业务，再仅开启和停止自托管 | 本地原目录和任务状态不被切换脚本覆盖。共享 PG 其余项目无重启或数据变更 |
| M12 | 启动公共四端演示，查看、继续和补件 | 只改模拟数据，无真实服务请求、模型账单或本机设备调用 |

**远程正式启用前另验**　R01 在测试服务器独立完成同版部署和只读连接。R02 断开 Windows 后用服务端接收器确认获准计算继续、设备步骤等待。R03 模拟旧服务器恢复联网、主机密钥轮换及旧快照回放，核实拒绝双写。R04 重建服务器端容器并复用原卷，逐项比对任务、材料和权限。R05 到期、断网和管理员紧急停止后无新增外发。当前不购买或使用远端资源，以上五项均不计入已通过结果。

**测试入口**　参考[根脚本](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/package.json#L12-L27)。先在匹配锁文件的隔离工作树运行 `bun run typecheck`、`bun run test:unit`、`bun run test:integration`、`bun run test:e2e`。Windows 服务验收入口为 `bun run test:service:windows`，使用专用测试机，先确认脚本权限与实际服务改动。`bun run eval:personal` 单独核对 Personal Agent 评测选择及模型费用。原脚本不覆盖新增 PG、持久卷和容器故障，需要为它们补充自动化夹具。

**放行规则**　每个 C 编号都要在适用模式验证成功路径和异常路径，在不适用位置检查拒绝或没有暴露。共用能力执行两次，不能只测其中一端。所有 W、M、D 和第 10.2 节故障场景都要留证。任一归属串用、未授权外发、重复设备动作、原生历史丢失、合格任务无法恢复、旧用户功能缺失均阻止切换。新功能未通过时保留旧路径，禁止先切后补。

### 10.5 补充的持久化和任务恢复验收

下列均为发布前测试要求。测试使用合成工作区和可计数模型、工具与设备。每例至少执行一次正常对照和一次中断实验，记录调用前后差值。以真实业务侧和原生侧记录为准，不能只检查 UI 提示。标为“双模式”时两个实现独立跑，不允许共享运行中的数据库或任务身份。

| 编号 | 位置与故障注入点 | 验收断言 |
|---|---|---|
| D01 | 本地，启动原数据根、错误根、空目录及第二写入者 | 正确根出现原业务与原生 ID。已登记根缺库或占用时拒绝另建，普通 AgentSession 与 Durable 的中断路径分别处理 |
| D02 | 本地，业务事务抛错、提交后通知失败、队列重入、关闭门面 | 回滚无通知，提交后通知失败不回滚，重入报错，关闭 Pi 后业务连接由 Owner 释放 |
| D03 | 双模式，先固定模型和 P1 阶段，改变默认模型、Skill 与材料授权 | 使用原绑定和版本，撤权后阻断。删除关键关联会得到明确错误，不悄悄重算 |
| D04 | 双模式，重复执行启动修正，混入另一工作区活跃记录 | 第 1.9 节状态逐项匹配，第二遍不再修改，其他工作区和活动拥有者影响为零 |
| D05 | 双模式，冻结后中断、Pi 收到后中断、关联提交后中断 | 同一业务意图至多关联一份有效原生提交，输入不一致时拒绝，不能重复扣费 |
| D06 | 双模式，优雅退出和强杀分别发生在同一运行检查点 | 成功收尾不多计重启，强杀后遗留 running 回到 pending 并加一。保留检查点、原归属和剩余预算 |
| D07 | 双模式，预置 waiting、sleeping、completing、terminal 和重启中止标志 | 依赖和到期点不丢，收尾不重新生成，终态不重新调度，中止请求保留 |
| D08 | 双模式，连续中断至限制，分别重复相同检查点、提交不同状态 | 验证有效上限、停驻原因和进展清零。定义缺失、版本太旧、迁移失败分别阻断，无无限重试 |
| D09 | 双模式，构造 101 条提交、101 个会话与 257 个同状态任务，第 2 页放缺绑定项 | 两层分页均覆盖末页。故意漏掉的原阶段被发现，未授权范围调用数为零 |
| D10 | 双模式，父取消后子任务或工具晚停、旧 Run 为 cancelled、已有候选写入但反馈缺失 | 对应第 7.6 节六类原因逐项注入。未确认前保留名额，核实原候选后仅补反馈，新增候选为零 |
| D11 | 双模式，补件后进程异常退出，原停止回执在网络中丢失 | 同键返回原回执。先查停稳再授权继续。补件保留，旧 Attempt 未停稳时新尝试数为零 |
| D12 | 自托管，交换原生卷、去掉一张表、错版本、allocated 残留 ID、孤儿引用 | 逐项报错且不初始化覆盖。恢复正确挂载后四项身份逐个匹配 |
| D13 | 自托管，旧定时器、历史请求、过期租约、重复补投、两个 Worker 并发到达 | OFF 时模型、设备、主动唤醒均为零。授权后恰有一名合法持有者，旧代次更新影响零行 |
| D14 | 自托管，PG 已收结果但回复丢失、原生终态未入队、断开 PG | 同一结果只有一个有效接收凭证。重连查证并补齐缺口，外部生成次数不变 |
| D15 | 本地与服务端，分别启动本地候选反馈、旧根历史、独立复核与子报告，模拟观测到期 | 原投票和业务凭证仍可查，缺失观测有提示。自托管不开放本地反馈，子报告展示实际接收状态 |
| D16 | 自托管，启动控制进程后只选择一个 Work，令其首张票等补件，第二张合格，第三张已处置 | 第一张保留 Todo，第二张依预算推进，第三张不重跑。其他 Work 零新增调用，未选绑定不因打开被改写 |

**实施顺序补充**　PA18-00 先建立 D01–D11 的旧实现行为基线，区分原有缺陷和目标新增防护。PA18-03 做 D12，PA18-04 和 PA18-05 覆盖 D03–D14，PA18-06 和 PA18-07 完成 D15–D16。PA18-09 对目标构建重跑全部适用用例，并把失败项回连到具体命令或内部入口。

**取证格式**　以下是验收样例，并非本次实测记录。每次中断保留前后两份测量结果，使用脱敏标识，不记录真实发票和密钥。

```json
{
  "caseId": "D14",
  "location": "cloud",
  "targetKind": "localDocker",
  "workId": 41,
  "attemptId": 3,
  "phaseId": 17,
  "requestId": "phase-17",
  "nativeSubmissionId": 81,
  "fault": "authority_committed_before_ack",
  "expected": {
    "distinctAcceptedResults": 1,
    "extraModelRequests": 0,
    "extraDeviceActions": 0,
    "extraCandidates": 0
  },
  "observed": null,
  "verdict": "not_run"
}
```

开发评审按五列追踪每项实际结果，即源行为、目标行为、差异、证据、放行决定。拒绝越权本身属于通过条件。任何缺少原生关联或无法从证据得出结论的条目记为未验证，不能算通过。

## 11　本次实际核验范围

本次对照 v1.7 原文、Flowmate 固定提交和 Pi Durable 1.4.0，复核命令、双向分派、存储和启动路径，重跑隔离实验。PG 仓储、控制接口、镜像和迁移验收仍待实现。

| 核查对象 | 结果 | 该结果不能证明的事 |
|---|---|---|
| 固定源码声明 | 提取 29 + 39 个唯一命令，逐条与第 5 节编号及验收行匹配。另提取桌面导出 3 + 3、Runtime 方法 21、Authority 回调 23、OpenViking 管理封包 11 | 声明齐全不代表业务已移植。管理封包内部还可能有多种业务操作 |
| 双向 RPC | 逐名比较 Runtime 方法列表与分派分支、Authority 请求声明与处理分支，两组名称分别一致 | 不能证明每个实现的授权和返回数据正确 |
| 原库 SQL 小实验 | 重新匹配 5 条源文件 SQL，在 SQLite 3.55.0 的最小表上检查唤醒版本和时间、投递第 8 次阻断、未确认停止与子任务占位，断言通过 | 不能推断 PG 锁、真实并发和外部效果已验证 |
| 简化事件实验 | 8 线程写 16 个事件，重复回滚、游标 4 续读、隔离条件、同键冲突、旧代次拒绝均通过 | 不是 Cloudflare、PG 或 Pi 的集成运行结果 |
| 文档示例 | 三服务 YAML 结构、重启策略、端口与持久卷声明已检查，示例 JSON 和 SSE 数据可解析，源码文件与引用行号已检查 | 配置仍依赖待开发镜像、权限策略和实际环境 |
| 分派与授权静态核对 | 29 个通用命令均在本地应用、服务器分派及授权 switch 中找到，27 个共用，2 个服务器明确拒绝。39 个专用命令分为 9 类，均核对网关分支 | 不涵盖每一种权限、样本及外部服务响应 |
| 本地包装器隔离试验 | 运行原 16 个方法 × 5 种 Session 条件，80 次检查中 16 次正确转发，其余 64 次未触达模拟原生端口 | 依赖替身未启动真实数据库、模型或 Windows 服务 |
| Pi 提交分支试验 | 两条同键不同内容的输入命中同一个旧提交，unanswered 映射为 done。改为不同提交类型时拒绝，共 3 次命中 | 仅执行原函数已有记录分支，未运行完整 Harness 或外层输入校验 |
| 任务恢复准入 | 抽取 Flowmate 原 `resumeAttempt` 回调，512 组输入均符合预期。25 组进入模拟的 `harness.resume()`，487 组被阻断 | 使用模拟存储、权限和 Harness，未启动实际模型，不代表端到端成功率 |
| 进程异常退出 | 在临时磁盘 SQLite 上使用原生绑定、结果和投递尝试的源码表与触发器，已提交的绑定和 pending 结果保留，未提交的 delivered 写入回滚，后续正常提交可读 | 只验证 SQLite 事务与约束，未模拟硬盘损坏、Windows 物理断电或完整 Pi 调度 |
| 本地共享文件 | 使用原协调器、存储适配与 Pi 迁移生成器，在临时 SQLite 验证独占、串行、回滚、关闭与重开 | 使用 Node SQLite 驱动适配，不等价于 Bun 全应用 |
| 启动修正 | 七条原始设备与记忆 SQL 分别执行两遍，首次只改命中行，第二次均为零行 | 未接外部记忆服务，未验证 PG 等价实现 |
| 业务层恢复 | 6,144 组组合检查返回值及调用顺序，只有两组走完整成功路径 | 替换了输入解析、状态读取、权限和 Runtime，组合数并非成功率 |
| Pi 打开阶段 | 以 8 个合成 Task 核对五种活跃状态、运行中断、停驻及等待标记 | 只执行调度器 open 核心逻辑，未运行任务处理器或真实定时器 |

没有连接你的 Docker 主机、PG 或模型账户，未执行完整 Bun、Docker、Windows、PostgreSQL 或真实任务恢复集成测试。没有修改仓库、现有服务、DNS 或付费订阅。不能用声明数量、SQLite 样例或已有测试文件替代上线验收。

**交付标准**　按第 10 节实测后，能够独立展示 Windows 关机时没有远端执行接管、重启后旧任务无法抢跑、仅选中的 Work 被继续、已提交的业务与原生任务跨进程重启可读且未知副作用未被重复执行。测试前保留现有服务和原始数据。

### 11.1 可复跑的执行许可小实验

以下示例用 Python 3.10 及以上运行，保存为 check17-permit.py，执行 `python check17-permit.py`。六个状态样本、四种身份证明、两个事项、五个布尔前提共 1,536 种组合。允许的唯一组合为有效的新许可、本人已选的 Work 41、全部前提成立。Work 42 仅在上一次运行时获准。测试已在本次工作环境执行通过。

这里的固定字符串只用于演示。真实系统使用进程临时凭据，并在原子准入和外发前分别核对。这个实验只验证布尔规则，不证明真实 Docker 生命周期、并发、故障恢复或远端请求取消。

```python
from dataclasses import dataclass, replace
from itertools import product

@dataclass(frozen=True)
class Gate:
    epoch: int
    authority: str
    worker: str
    permit: str | None = None
    works: frozenset[int] = frozenset()
    mode: str = "OFF"

    def can_dispatch(self, proof, work, *, db_ready, authorized,
                     settled, in_budget, owner_current):
        return (self.mode == "ON" and self.permit is not None
                and proof == (self.epoch, self.authority, self.worker, self.permit)
                and work in self.works and db_ready and authorized and settled
                and in_budget and owner_current)

old = Gate(7, "a1", "w1", "p1", frozenset({41, 42}), "ON")
cold = Gate(8, "a2", "w2")
enabled = replace(cold, mode="ON", permit="p2")
selected = replace(enabled, works=frozenset({41}))
stopping = replace(selected, mode="DRAINING", permit=None)
states = [cold, enabled, selected, stopping, replace(cold, mode="BLOCKED"),
          replace(cold, mode="ON")]
proofs = [(7, "a1", "w1", "p1"), (8, "a2", "w2", "p2"),
          (8, "a2", "w1", "p2"), (8, "a2", "w2", None)]
keys = ("db_ready", "authorized", "settled", "in_budget", "owner_current")
cases = allowed = 0
for gate, proof, work, flags in product(states, proofs, [41, 42],
                                        product([False, True], repeat=5)):
    got = gate.can_dispatch(proof, work, **dict(zip(keys, flags)))
    expected = (gate == selected and proof == proofs[1]
                and work == 41 and all(flags))
    assert got == expected
    cases += 1
    allowed += int(got)
assert (cases, allowed) == (1536, 1)
print(f"{cases} cases, {allowed} valid dispatch")
```

### 11.2 本地归属和 Pi 重复提交的复现实验

使用 Node.js 24.24.0，在自有可信的第 1.2 节固定提交检出目录上执行。将以下内容保存为 `probe17.mjs`，执行 `node probe17.mjs <Flowmate根目录> <pi根目录>/packages/durable`，路径替换为实际值。脚本只抽取两段指定 TypeScript 函数并移除类型标记，使用替身模拟数据库、原生调用与错误封装。仅运行经过核对的可信源码。预期输出 `{ cases: 80, forwarded: 16, checks: 3 }`。

```javascript
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
const source = p => readFileSync(p, 'utf8')
const loadFn = (ts, injections = {}) =>
  Function(...Object.keys(injections), 'return (' +
    stripTypeScriptTypes(ts.replace(/^export /, '')) + ')')(...Object.values(injections))
const fm = source(process.argv[2] + '/apps/local-durable-runtime.ts')
const wrap = loadFn(fm.slice(fm.indexOf('export function createLocalDurableRuntime')).trim(),
  {fail: error => ({ok:false,error}), appError: code => ({code})})
let cases = 0, forwarded = 0
for (const kind of ['local','server','ordinary','missing','readError']) {
  const calls = []
  const native = new Proxy({}, {get: (_, name) => async input => {
    calls.push([name,input.sessionId])
    return {ok:true}
  }})
  const db = {read: async fn => {
    if (kind === 'readError') throw Error('read')
    return fn({sessions:{get:id => {
      assert.equal(id,7)
      if (kind === 'missing') return {ok:false,error:{code:'missing'}}
      return {ok:true,data:{runtimeKind:kind==='ordinary'?'other':'durable',
        durableRuntimeId:kind==='server'?'remote-1':'local'}}
    }}})
  }}
  const port = wrap(native,db)
  const methods = Object.keys(port).filter(k => k!=='close')
  assert.equal(methods.length,16)
  for (const k of methods) {
    const result = await port[k]({sessionId:7})
    assert.equal(result.ok,kind==='local')
    if (result.ok) assert.deepEqual(calls.at(-1),[k,7])
    cases++
  }
  assert.equal(calls.length,kind==='local'?16:0)
  forwarded += calls.length
}
const pi = source(process.argv[3] + '/src/harness/submissions.ts')
const tail = pi.slice(pi.indexOf('export async function admitSubmission('))
const admit = loadFn(tail.slice(0,tail.indexOf('\n}')+2))
let checks = 0
const tx = {submissionByRequest: async (cid,req) => {
  assert.deepEqual([cid,req],[11,'r1'])
  checks++
  return {id:73,type:'input',status:'unanswered'}
}}
for (const text of ['A','B']) {
  const result = await admit(tx,11,{type:'input',requestId:'r1',content:text},0,{})
  assert.deepEqual(result,{id:73,status:'done'})
}
await assert.rejects(admit(tx,11,{type:'write',requestId:'r1'},0,{}),/already identifies/)
assert.equal(checks,3)
console.log({cases,forwarded,checks})
```

### 11.3 新增的任务恢复验证

**恢复准入条件**　固定输入为同一个 Attempt 和唯一一条候选提交。对 queued、placed、done、unanswered 四种提交状态分别排列七个布尔条件，即任务是否活跃、是否正在停止、模型绑定是否存在、调度器是否允许、模型预算是否通过、是否有缺失工具反馈、是否获准仅处理已有反馈。对照 `resumeAttempt` 内部实际调用次数。每组最多调用一次模拟的 `harness.resume()`，没有向外部模型发送请求。

**进程中断**　以 [Flowmate 服务端表及触发器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/apps/cloud-runtime-storage.ts#L156-L181) 创建临时库。先提交 ready 绑定和 pending 结果，再在第二个事务中写入 delivered 与收据，在提交前强制结束测试子进程。重新打开同一文件，验证完整性、仍为 pending、收据为空。尝试篡改 Work 归属、把 ready 退回 allocated、删除结果，均应失败。最后正常提交 delivered、关闭并重开，验证状态保留。此实验只对临时文件运行。

**实机仍须补测**　用一条无真实外部副作用的合成任务，在容器重建前后记录 workspaceId、workId、attemptId、nativeSubmissionId、检查点和各阶段外发计数。检查原生任务状态、业务回执和票据处置是否一致。打开历史时模型请求增量应为 0。选择继续后，已确认成功的工具调用增量也应为 0。

### 11.4 本轮新增的可复核实验

环境为 Node.js 24.24.0 的 TypeScript 转换及 node:sqlite 临时磁盘库。以下步骤可在隔离目录复现。测试只读取固定版本源码，写入测试专用文件。

1. **共享连接实验。** 加载 [原写入协调器](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/core/src/storage/write-coordinator.ts) 和 [存储适配](https://github.com/ChaoDiDiaoAA/Flowmate/blob/a2b9159822076305d595dfe120436709f5009665/packages/runtime-durable/src/storage.ts)。用驱动适配把 Bun 的 query 接到 Node prepare，截获 SqliteStorage.open 传入的门面。按原 PRAGMA 打开临时文件，应用 [Pi 迁移生成器](https://github.com/earendil-works/pi/blob/4a080252f06caf63a525d7873c5d94d3c23887e0/packages/durable/src/storage/sqlite/migrations.ts) 的 v1 共 25 条、v2 共 9 条语句。v1 拒绝 sleeping，v2 保留合成 running 记录且可插入 sleeping。验证两个排队操作顺序、强制回滚、提交通知只触发一次、重入和过期执行器被拒绝、另一连接遭独占锁阻挡。关闭门面后原业务连接仍可用，Owner 关闭后重开，记录和检查点样本保留，完整性检查通过。此处未运行 Chord 迁移管理器及完整 Pi 数据写入校验。
2. **启动修正实验。** 从 bootstrap 提取七条 UPDATE，各建一条目标、一条非目标记录，执行两次。核对目标转移、非目标不动、无效召回结果被清空。另对服务端模型 `sending → uncertain` 进行源码核对，未纳入上述七条 SQL 实测计数。
3. **业务恢复组合实验。** 取 PersonalTasksService.resume 原方法体。Run 状态使用 created、running、completed、failed、cancelled、null，交叉十个布尔条件，分别为 Work 已关闭、旧 Attempt、已请求停止、已停稳、须显式继续、停止未确认、未绑定、模型还原失败、额度拒绝、Runtime 返回失败。按 `6 × 2¹⁰` 检查全部 6,144 组。仅 created 和 running 在十项阻断均不存在时按“恢复模型 → 核实使用权 → 恢复原生尝试 → 通知”顺序完成。第 11.3 节另测 Runtime 回调，两组实验不能当作贯通测试。
4. **Pi 启动分支实验。** 抽取 TaskScheduler.open、withState 与默认重启上限，提供模拟事务、注册中心及观察回调。输入 1 个 pending、3 个 running、1 个 failFast waiting、1 个 sleeping、1 个 completing 和 1 个 terminal。命中 7 个活跃记录，改写 3 个 running，保留 3 个检查点，计数分别为 1、5、5。两个达到 5 的样本中一个已请求中止，只有另一个产生停驻报告。另核对重启中止标记、failFast 集合及收尾和唤醒安排。未实际运行后续级联和模型处理器。

**最终判断**　现有桌面协议与已追踪的核心业务路径都有保留要求。原本地路径可继续作为基准。自托管部署先用合成数据验证持久化、所有权和受控恢复，暂不接管真实事项。只有双模式差分、故障注入和 Windows 实机验收留证后，才能把“方案已覆盖”改为“现有功能已完整保留”。
