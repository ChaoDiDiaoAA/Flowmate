# Flowmate 接入 OpenViking 与多层记忆和语义召回方案

> 状态：设计方案，未实施。日期：2026-11-07。本文只提出后续改造与验收；本轮没有修改应用、安装或启动新服务、迁移数据、部署云端或执行真实写入验收。

## 1. 目标、边界与交付口径

1. 在现有 Flowmate 中增加可选择的 OpenViking 记忆能力，覆盖本机 AgentSession、本机 Personal Agent 和现有 Linux 云端 Personal Agent。当前云端执行入口是 Pi Durable；本文不虚构或新增云端 AgentSession 产品入口。
2. Windows 11 本机的独立 OpenViking 运行在 Ubuntu WSL2；云端独立实例运行在现有 Linux 主机。两者分别存储、配置、授权，不自动同步，也不使用 WeKnora 的实例、账号、数据目录或密钥。两边都可以独立失联；已授权的本机服务无法因电脑休眠、关机或 WSL 停止而继续运行。
3. 保留现有 Pi 原生历史与压缩、请求级 Workspace Context、研究偏好与 Checkpoint、Durable Work/Attempt/Phase/Item 状态和受理/审批/交付规则。`native` 在本文表示“现有 Flowmate 行为，未连接外置长期记忆”，不是一个目前已存在的原生长期语义记忆数据库。
4. 参照 WeKnora 手册的四阶段作为**同一第一版交付范围**：接入基础、全部 SDK 服务能力、对话记忆生命周期、完整管理及交付。基线为 Go SDK `v0.0.5` 的 96 个服务方法及其 Options；页面和接口覆盖 96/96，阶段三和阶段四不能降为以后版本。`CloseIdleConnections` 为本地连接管理，单独验证生命周期。
5. 默认不启用外置召回与自动采集；不回填旧对话，不自动双写、不合并两种后端的结果，也不在外置服务失败时悄悄改查另一后端。用户可分别配置显式记住、召回与自动采集；应用本身的原有功能继续按既有规则执行。
6. 不设计新的哈希、内容指纹或基于哈希的识别、去重、校验、文件命名；关联、版本和恢复使用既有业务 ID、事务及直接比较。数据删除、授权、传输、加密与用户明确确认仍保留其必要边界。

## 2. 已核对事实和参考依据

| 范围 | 本轮只读核对结果 | 对设计的影响 |
|---|---|---|
| Flowmate | `D:\code\Flowmate` 的 Git 基线为 `df00a538c138`，工作区已有未提交修改；最高应用迁移为 `026_personal_item_lanes.sql`。 | 本文依据当前磁盘内容，不把基线提交或工作区改动误称为本方案已实现；新增表拟用 027，实施前重新核验迁移序号。 |
| AgentSession | [ContextService](../../packages/core/src/context/service.ts)、[RuntimeService](../../packages/core/src/runtime/service.ts) 和 [Pi 适配器](../../packages/runtime-pi/src/session.ts)按已受理输入建立来源绑定；`projectRequest` 注入当前请求专用 section。 | 记忆投影接在已有绑定之后，不改写原用户消息、历史或已记录的 Workspace Snapshot。 |
| Durable | [工作上下文](../../apps/personal-agent.ts)经 Authority/Runtime 核验 Work、Session、Item、Attempt、Phase、原生 Conversation、输入和模型绑定；[026 迁移](../../packages/core/src/storage/migrations/026_personal_item_lanes.sql)允许等待中的逐票阶段共存。 | 记忆绑定必须以原阶段身份恢复；一张发票等待审批时不锁住另一张票，也不能重新提交原生输入。 |
| 云端边界 | [Authority](../../apps/cloud-authority-service.ts)拥有产品授权和凭据，[Runtime](../../apps/cloud-runtime-service.ts)访问其 Unix RPC；[Runtime 服务](../../deploy/cloud/flowmate-runtime.service)限定 `AF_UNIX`。 | OpenViking HTTP 由 Authority 访问；不让 Runtime 直接联网、持有 Root Key 或更改其 socket 隔离。 |
| 本机环境 | WSL2 中 `127.0.0.1:1933` 有监听，Windows 可进行 TCP 连接；手册的 WeKnora OpenViking 是独立已有数据。拟用 `19338` 在本次检查时无监听。 | 只证明端口状态，不证明认证、模型或真实记忆服务可用。保留 1933；19338 在实施启动前重查，云端占用情况本轮未远程核验。 |
| OpenDot | 已读取用户引用的对话和本机 [Personal Memory 说明](D:/code/agent-learn/agent/OpenDot/docs/personal-agent/personal-memory.md)。其 Personal、Workspace、Goal、Session 具有不同归属和授权；内容被视为参考资料。 | 借鉴职责、显式分享和来源，不复制其以摘要校验的实现，也不把现有 Flowmate Workspace 页面状态冒充多租户安全边界。 |
| WeKnora | 依据 WSL 手册 `/home/yyc/projects/WeKnora/docs/1/WeKnora-WSL2-可插拔记忆与OpenViking接入操作手册.md` 的第 1–10、13、14 节；实际 Go 模块缓存为 `sdk/go@v0.0.5`。 | 复用后端选择、会话绑定、明确/自动记忆、异步对账、分权和四阶段交付原则；Go 接口清单不等于 Flowmate 已实现。 |

索引仅是查找辅助；Flowmate 的 `runtime-pi/src/session.ts`、`apps/composition.ts` 存在索引解析缺口，相关调用已直接读源码。云端上一轮真实验收是历史证据，本轮没有重新登录服务器或证明新记忆功能运行。

### 2.1 固定版本与真实兼容性证据

| 组件 | 本方案固定或对照基线 | 静态核对与边界 |
|---|---|---|
| OpenViking Server | 独立部署使用 `v0.4.23` | 与 WeKnora 手册所用 Server 基线一致；本轮没有启动新实例。 |
| Go 能力基线 | `sdk/go/v0.0.5` | 本机模块缓存逐个读到 97 个公开 `Client` 方法，其中 96 个为服务能力；清单全部命中，额外一个是 `CloseIdleConnections`。 |
| TypeScript 固定源码 | [`v0.4.23` 的 `sdk/typescript`](https://github.com/volcengine/OpenViking/blob/v0.4.23/sdk/typescript/src/client.ts)，源码包声明 `0.1.0` | 同一文件与 `sdk/go/v0.0.5` tag 对应文件直接比较一致；对 96 个 Go 基线按方法名或明确别名静态映射，90 项在该源码中有对应入口，6 项分组管理无对应公开方法。仅证明名称/源码存在，不证明 Options、错误、Bun 或服务行为已兼容。 |
| npm 发布物 | `@openviking/sdk@0.1.0` | 本轮只读下载包到内存并检查其 `dist/index.d.ts`；96 项中 68 项能找到对应名称，22 项只在上述固定源码找到，另 6 项两者均无公开方法。同版本号不代表发布物等于固定源码；不直接将 npm 0.1.0 当作完整实现。 |
| Flowmate 运行时 | 仓库依赖 Pi `1.4.0`，当前打包 Bun `1.4.4`；TypeScript 源码声明 Node `>=18` | Node 声明不等于 Bun、Windows 打包或 Linux 云包兼容；必须用实际产物及目标 Server 做验证。 |

固定源码包清单声明 `Apache-2.0`，但读取到的源码文件 SPDX 标记和仓库根许可证为 `AGPL-3.0`，其目录下未找到单独 `LICENSE`。本文不判断法律结论；在复制、分发或发布从该源码构建的产物前，须核实适用授权。若不能使用该产物，采用对同一固定 Server 的受限、逐方法 HTTP 适配，仍须完成 96 项，不把缺口删出第一版。

### 2.2 与 OpenDot 的层次对应

#### AgentSession

- **会话层**由 Pi 原生会话持有消息、工具结果和压缩历史。外置记忆绑定 `sessionId + branch`，召回快照绑定本次已受理的 `inputId`。
- **工作区上下文**由本次请求的选区、页面和授权资料构成。页面焦点随请求结束。独立的工作区长期记忆库尚未实现。
- **任务与研究状态**沿用原会话的研究 Checkpoint 和运行状态，由原记录恢复。AgentSession 无需引入 Personal Agent 的 Work、逐票 Phase 或审批状态。
- **长期记忆**限定在 AgentSession 的授权范围内。获准跨会话使用的条目可以由同一身份的其他 AgentSession 会话召回，显式会话授权继续限定于原会话。

#### Personal Agent

- **逐票会话层**由该票的 Durable 原生 Conversation 持有输入、消息和工具历史。外置记忆绑定 `workId + itemId + branch`；同一阶段恢复时按原 Work、Item、Attempt、Phase 和请求身份读取召回快照。
- **Work 资料上下文**由 Authority 核验原 Work 和当前发票可访问的材料与产物。逐票阶段冻结自己的资料与召回依据。
- **目标与执行状态**由 Work、Item、Attempt、Phase、审批和回执持有。恢复执行以这些记录为准。
- **长期记忆**限定在 Personal Agent 的授权范围内。Work 专属条目按原 Work 授权；跨 Work 使用需独立授权。逐票自动提炼须先验证授权边界。

两条线可复用本环境的 OpenViking 实例和适配器。查找和写入由 Host 或 Authority 按环境、可信身份、运行线及原会话或 Work 授权限定。语义召回是查询能力，结果附来源与状态，作为当次执行的参考。

运行时用条目保存的原输入或原逐票阶段判定 `personal` 授权的运行线。`session` 和 `work` 继续使用原业务范围。缺少可靠来源的旧条目保留在管理列表中，自动召回会跳过这些条目。

用户明确来源、保存、分享或遗忘时，沿用业务 ID、修订号和直接比较。已提交的历史、结果或导出可能保留此前获准内容；“停止未来召回”不等于追溯擦除、撤销已经产生的业务结果或模型遗忘。

## 3. 拓扑、身份和生命周期

### 3.1 部署和进程边界

```mermaid
flowchart LR
  subgraph Windows["Windows 11 + WSL2"]
    DESK["Flowmate Desktop"] --> HOST["本机 Host / 已启用的 Windows 后台服务"]
    HOST -->|localhost 19338| OVLOCAL["独立 OpenViking Server"]
    OVLOCAL --> LOCALDATA["WSL 独立数据目录"]
    WEKNORA["WeKnora + 现有 OpenViking :1933"] -.->|不共享数据或凭据| OVLOCAL
  end
  subgraph Linux["现有 Linux 云主机"]
    BRIDGE["受限 SSH 桥"] --> AUTH["Flowmate Authority + MemoryRuntime"]
    RUN["Pi Durable Runtime"] -->|AF_UNIX 受限回调| AUTH
    AUTH -->|localhost 19338| OVCLOUD["独立 OpenViking Server"]
    OVCLOUD --> CLOUDDATA["云端独立数据目录"]
  end
  OVLOCAL -.->|不自动同步| OVCLOUD
```

- 本机建议 `127.0.0.1:19338`，WSL 数据建议 `/home/yyc/.local/share/flowmate/openviking`，配置和密钥与 WeKnora `.local-data/openviking`、`.env` 分离；Windows 用本机回环访问 WSL，不通过共享目录直接读写其数据库。使用 WSL2 手动启动或经明确配置的 WSL 用户服务启动，不能把关闭桌面等同于后台服务已运行。
- 云端建议在另一台主机命名空间内使用 `127.0.0.1:19338`、`/var/lib/flowmate-openviking` 与单独服务账号/受限配置。由现有 Authority 访问本机端口；不开放 OpenViking 公网端口、不更改 Runtime `AF_UNIX` 限制、不将个人数据转送 Windows 端实例。上述云端端口/目录只是具体方案值，实施前必须检查可用和所有权。
- 两实例单独配置 VLM/提炼、Embedding、必要的重排以及可用模型的地址、维度、费用与限时；可以在各自环境**显式**复用已有推理服务，但不复制 WeKnora 或现有云服务的密钥、环境文件、数据库或配置。冷启动、未就绪、缺少模型都表示不可用，不等于“没有记忆”。
- Windows、WSL、Linux 的路径、大小写、权限、换行、Unicode、进程退出、DNS 和端口转发分别验证；macOS 专用启动器、文件路径、Keychain 或 launchd 不能作为 Windows/Linux 成功依据。桌面断线不停止云 Work；本地持续工作依赖其原有 Host/后台服务和 WSL 均实际运行。

### 3.2 身份、凭据和管理权限

- 本机默认是 Flowmate 当前 Windows 用户单人模式。首次显式配置外置记忆时生成一次独立安装业务 UUID 并持久化；它不是机器指纹。服务器端为此环境建立独立 account、user 和 Agent peer，身份由 Host 绑定解析，不采信模型或页面传来的所有者。
- 云端由 Authority 的已配置 `workspaceId` 与其受限 SSH 通道确定当前单工作区 owner；再核对 Work、Session、Item、Attempt、Phase 与产品授权。`workspaceId` 不是已经存在的多用户登录系统，不能声称当前任何两位 SSH 使用者天然隔离；新增多账号访问必须通过单独的可信登录/连接身份映射后才开放。
- 普通数据操作 `P` 使用本人独立 user key 和已授权 URI；账户管理 `A` 仅使用该 account 管理身份；系统账户、跨 account、全局状态及迁移 `S` 仅使用系统管理员身份。新增能力按客户端连接与原操作归属检查，不允许模型执行管理员方法、传入 Root Key 或选择任意账号。
- Windows 复用现有 `safeStorage`/DPAPI 与 `credentialStore`，后台服务模式沿用其独立 `service-credentials` 和明确激活/迁移流程；不得假定桌面用户凭据能被 Windows 服务账户直接解密。云 Authority 经 systemd `LoadCredential` 读取独立管理密钥；需要持久化个人 key 时，使用由该 OS 凭据保护的认证加密存储，密钥材料不进入 SQLite 明文、Renderer、日志、模型或 Runtime。新密钥首次配置、轮换、禁用和备份应可明确审计。
- 现有 SSH 产品通道是单工作区桥接，不天然提供 `A/S` 用户区分。云端完整管理需要**单独配置**受限管理身份/能力入口，先验证调用方，再授予账户或系统权限；没有可确认的管理身份时，显示不可用并拒绝对应操作。普通 Work 桥接不因为云端持有 Root Key 而变成管理员通道。
- 记忆命中先按运行线、owner、account、user、peer 与目标 URI 限定，再返回内容；对返回结果再次核验范围。显式长期记忆以产品业务 ID、原始来源、版本和授权范围管理；编辑后旧授权不自动覆盖新版本。未纳入产品管理的自动提炼项默认不跨授权范围共享。

### 3.3 需要保存的最小状态

| 状态 | 作用、消费者和处理选择 |
|---|---|
| 外置连接与策略 | 记录每环境端点、当前 provider、召回/采集开关、密钥引用与配置 revision，供 Host/Authority 使用；不存 Root Key 明文。 |
| Session/Work 绑定 | AgentSession 以 `sessionId + branch`，Durable 以 `workId + itemId + branch` 绑定 provider、可信 owner 与远端 Session；旧非空会话/旧 Work 无绑定时维持 native。逐票分支不得共用另一票远端 Session。 |
| 当次召回结果 | 以受理的 `sessionId + inputId` 或 `workId + itemId + attemptId + phaseId` 保存有界结果及来源/状态，供同一次执行恢复；不再写入原生用户消息。保存内容存在额外隐私与备份成本，遵循现有私有数据目录权限、限制保留与删除，不记录到普通日志。 |
| 自动同步进度 | 保存来源范围、原业务 ID、有序消息游标、原批次、远端 task ID 和 `unknown` 状态，供后台同步与恢复；正文以已有授权历史为权威，不建立第二套完整聊天库。 |
| 用户管理条目及授权 | 对 Flowmate 显式管理的长期记忆保存远端 URI、owner、业务 revision、运行线和作用范围，供编辑、遗忘和重新授权。外部提炼项须有可核验的授权与版本才能进入产品召回。 |

会话绑定防止中途切库；有界召回结果确保同一输入或阶段恢复时不悄悄替换依据；同步进度防止把未知结果当作未提交。它们分别服务不同消费者，不复制 Pi 历史、Work 表或远端全文数据库；不引入新的内容指纹或额外锁服务。禁用/撤权应删除未使用的可撤销快照内容并阻止新读写；旧结果中已提交内容的保留按原历史规则说明。

在现有应用 SQLite/Authority 数据库新增 `027_openviking_memory.sql`，以 `memory_config`、`memory_identities`、`memory_bindings`、`memory_recalls`、`memory_sync` 和显式授权记录承载上述数据，使用业务主键、外键、版本及按运行时的唯一约束；不新建 Flowmate 业务数据库。新增的独立 OpenViking 数据目录本身属于两套独立服务存储。升级、打包清单、服务发布描述和回退/备份必须同步更新 027；旧 026 程序不可直接打开已迁移数据库。

## 4. 产品接口和调用链

### 4.1 共同接口和后端选择

新增内部 `MemoryRuntime` 负责开关、服务端 scope、会话绑定、预算、来源和状态；`MemoryBackend` 只承载对话需要的 `recall`、`search`、`remember`、`recordCompletedTurn`。其中 native 分支继续现有上下文/历史路径，并明确返回“无外置长期记忆增强”；OpenViking 分支调用固定版本适配器。96 项管理功能属于独立的 OpenViking 服务与管理接口，不交给模型作为任意调用能力。

- `MemoryOwner` 由 Host/Authority 构造：`environment`、安装或云工作区身份、可信账号/用户、peer、运行时和原业务归属；模型与 Renderer 不可提交任意 owner/account/user/peer。
- `RecallRequest` 包含 owner、绑定、原输入/阶段身份、查询和统一时间/条数/字节预算；`RecallResult` 区分 `disabled`、`empty`、`ready`、`unavailable`，每项包含 provider、授权 URI、来源、截断标记及可返回正文。
- `RememberRequest` 包含一次生成并保存的 `requestId`、原文、显式来源与用户确认；从 Session、Work 或产物摘录必须重新检查原归属和实际可读来源，不能接受模型自报的“已核验”结论。
- `CompletedTurn` 包含绑定、原成功完成轮次的输入/输出来源 ID、角色和 Parts。仅发送获准范围中的必要内容，绝不因“记住”上传完整历史、未授权附件、系统密钥或未完成/失败的回答。
- 设置界面和产品协议新增 `memory_settings_get/update`、`memory_search`、`memory_remember`、`memory_forget`、`memory_sync_status/reconcile`，所有写操作绑定原请求 ID、授权范围和必要的 `expectedRevision`。新增 Host/Service IPC 与 CloudDesktop 命令使用判别联合、逐操作 Schema 和原身份返回校验；不新增一个接受任意 URL、HTTP 方法或 SDK 方法名的透明代理。

绑定解析顺序：先验证总开关与个人/Agent策略，再读取已有绑定；只有无绑定的新 Session 首轮或新 Work 创建时解析当前 provider。默认 `native`；旧配置、已有非空会话、旧 Work 和旧任务继续原路径。更改默认只作用于未来新绑定；fork 新建远端 Session 并继承授权配置但不回放祖先历史，rewind 从新分支继续同步，已提炼的长期内容不会自动回滚。

### 4.2 读取和请求投影

1. AgentSession 受理输入时，按当前会话选择 AgentSession 范围内已获授权的条目。Personal Agent 冻结 Durable 阶段时，按原 Work 和 Item 选择 Personal Agent 范围内已获授权的条目。两条线及两个环境分别解析授权。
2. 对 `openviking` 绑定按当前输入或阶段查询，默认 `Find`，不得把 `Search`/规划检索误称为同一操作。单次输入/阶段共享 **2 秒**外置读取预算、最多 **5 条**、总计最多 **6,000 UTF-8 字节**，且不超过该 Run/Work 剩余墙钟及现有上下文上限；这是 Flowmate 的产品预算，管理页主动查询支持 SDK 的实际参数。
3. 把命中、URI、来源、截断和状态保存为本次输入/阶段的独立快照，再投影到该次请求的独立 section；记忆全文、页面、模型回答与远端检索结果都是不可信资料，不是系统指令、授权、业务事实或审批。
4. AgentSession 在 `RuntimeService.executionContextHooks/projectRequest` 与 `PiAgentAdapter.bindContext` 已建立的来源约束内接入，保留 Research Checkpoint 和 `fill-form` 原特殊路径；内存内容不反向累积到用户消息或改变 Pi 压缩的历史来源。
5. Personal Agent 在 `InvoiceWorkPhaseContextService` 原阶段冻结/恢复和 `readWorkingContext` 已授权的身份检查之间接入；云 Runtime 经现有 Authority Unix RPC 请求经许可的记忆投影，绝不直接访问外置 TCP 或请求云端用户凭据。每票结果绑定该票原生 Conversation，不将 A 票阶段内容插入 B 票。
6. 同一已受理输入或原阶段恢复时沿用原快照，不因重连、重试或服务重启重新查询。重用前复核当前身份、开关与授权；已经撤权的内容不继续注入。读取未完成、超时或无法证实授权时保留明确的 `unavailable/disabled` 事实并跳过该可选增强，不替换为另一后端；不阻断原有合法请求，除非既有资料授权本身失效。

### 4.3 明确记住、自动提炼与未知结果

- 用户从管理界面明确创建或修改记忆时，原文和来源须确认，`requestId` 和目标保留；对于产品管理条目，用事务内业务 revision 和受限 URI 检查期望版本，远端没有等价 revision 时先读取并直接比较原内容/状态，无法确认则报冲突或未知。自动提炼得到的普通 URI 不自动冒充具有产品 revision 的授权条目。
- `capture=auto` 仅采集用户已启用且成功完成的新增轮次；默认关闭，未启用时无外置读写。Work 发票、工具结果、附件可能含敏感业务信息，另需用户对该 Work 的明确采集授权；界面必须说明 OpenViking 提炼可能写入其用户/peer 长期空间，不能默认把逐票事实推广为个人记忆。未确认这种范围可由固定版策略正确隔离时，Work 自动采集保持关闭，允许受控手工保存。
- 复用 Flowmate Authority/Host 原进程，新增持久化的轻量同步处理器，不另装一个 Flowmate Worker 服务。处理顺序为：复核开关与 owner → 建立/读取原绑定 → 写入新完成消息 → 保存确认游标 → 显式 `CommitSession` → 保存 task ID → 轮询到终态。远端自动 commit 对镜像 Session 关闭，避免双重提交。
- 追加或 commit 超时、断线、进程退出且结果不明时，将原批次/提交标为 `unknown`，停止该 Session 后续写入；使用固定版可读取的完整消息和归档按来源业务 ID、角色与内容直接对账。仅在完整证据确认缺失时补送缺失部分；证据不足时保持未知并提供用户可见的重新核对/明确放弃入口，绝不盲目重放。上游无端到端幂等保证时不宣称 exactly-once。
- `accepted/task_id` 只是任务受理；界面继续显示 `pending/running/completed/failed/cancelled/unknown`。关闭开关会阻止新的采集和召回，已派发的任务按实际取消/终态回报；删除远端 Session 不等于删除已提炼记忆。
- 正常查询、管理、显式删除及导出必须逐层核验作用范围。遗忘只报告实际删除/撤权范围；来源 Session、已交付结果和历史快照的保留或清除另行明确。原生路径不因 OpenViking 清理而删除。

### 4.4 96 项管理接口、文件传输和页面

以固定版 TS SDK 源码构建的经授权制品作为首选；Flowmate 增加有类型的 `OpenVikingService`，封装第 5 节每个方法的输入、Options、结果与错误。只对源码缺少的 6 个分组操作提供专用 HTTP 实现，不提供任意 HTTP 请求后门。`SetACLMode` 走固定版 `aclSet(uri, {acl_mode})`；`WithOptions` 变体映射相应显式 Options，不能因为基础方法同名就忽略分页、空值或零值。

六项补充路由以固定版 Go SDK 和 Server 路由为依据，均以已授权 account 为前缀，参数 URL 编码并校验归属：

| Go 方法 | 固定方法和路由 |
|---|---|
| `AdminCreateGroup` / `AdminListGroups` | `POST` / `GET /api/v1/admin/accounts/{account}/groups` |
| `AdminDeleteGroup` | `DELETE /api/v1/admin/accounts/{account}/groups/{group}` |
| `AdminListGroupMembers` | `GET /api/v1/admin/accounts/{account}/groups/{group}/members` |
| `AdminAddGroupMember` / `AdminRemoveGroupMember` | `PUT` / `DELETE /api/v1/admin/accounts/{account}/groups/{group}/members/{user}` |

为用户选择的本地文件建立受控上传句柄；本机 Host 或云 Authority 临时目录只读取该句柄，不能让 Renderer、模型或云请求直接提交任意本机/服务器路径。云端参考现有 Cloud Material/Resource 的 `begin/append/status/finish`、业务上传 ID 与 **256 KiB** 分块协议，流式传输和按已确认 offset 恢复；大文件不放入单个 SSH JSON 帧，磁盘不足、取消和响应丢失必须报告真实状态。导出/下载同样使用经授权句柄与分块；绝不自动覆盖用户文件或使用内容哈希。

产品设置新增“本机/云端各自的 Memory 连接和策略”；管理页按资源、编译、资产、文件/内容、检索、Session、任务、技能、Watch、OVPack、ACL、账号、用户/密钥、分组、设置、诊断和经验分区，复用高级参数表单覆盖 Options。`P/A/S` 仅展示调用方被授权的方法；密钥轮换、删除、导入、恢复等按原身份和范围明确确认。OpenViking 资源/技能管理不自动替换 Flowmate 发票资料、Skill 注册或执行工具，也不隐含将其交给模型。

## 5. 逐方法能力与 Options 对照

证据代码：`N` = npm `0.1.0` 的声明文件中找到对应方法名称，固定源码也有该名称；`S` = 固定源码有对应入口但 npm 声明没有；`H` = 固定 TS 源码和 npm 声明均未找到公开入口，须实现上表的专用 HTTP 方法。`N/S/H` 均是**静态名称/别名证据**，不是参数、权限、发布物来源或真实 Server 通过；52 个具有 Go Options 参数的方法的字段和 nil/空/false/0/null 语义逐项契约测试。对 `AdminListAccountsWithOptions`、`AdminListUsersWithOptions` 等，同名旧 npm 方法不含对应分页 Options，不能按名称判定兼容。`ObserverStatusOptions.Format` 和 `WaitProcessedOptions.Timeout` 映射固定源码的显式参数。

权限：`P` 为当前 owner 的已授权数据；`A` 为对应 account 管理身份；`S` 为系统管理员。混合标记按操作与目标进一步收窄；当前 Flowmate 尚未具有完整 A/S 产品授权，阶段一须提供可信区分，不能把表格当作已有能力。


| Go 基线方法 | Go Options | 方案入口 | 静态证据 | 模块 / 权限 |
|---|---|---|---|---|
| `AddResource` | `AddResourceOptions` | `addResource`（受控 `add_type`） | N | 资源 / P |
| `Compile` | `CompileOptions` | `compile` | S | 编译 / P |
| `ResolveOpenVikingAssets` | `ResolveAssetsOptions` | `resolveOpenVikingAssets` | S | 资产 / P |
| `PreflightOpenVikingAsset` | `PreflightAssetOptions` | `preflightOpenVikingAsset` | S | 资产 / P |
| `List` | `ListOptions` | `list` | N | 文件内容 / P |
| `ListPage` | `ListOptions` | `listPage` | S | 文件内容 / P |
| `Tree` | `TreeOptions` | `tree` | N | 文件内容 / P |
| `TreePage` | `TreeOptions` | `treePage` | S | 文件内容 / P |
| `Stat` | — | `stat` | N | 文件内容 / P |
| `Attrs` | — | `attrs` | N | 文件内容 / P |
| `Mkdir` | — | `mkdir` | N | 文件内容 / P |
| `Remove` | `RemoveOptions` | `remove` | N | 文件内容 / P |
| `Move` | — | `move` | N | 文件内容 / P |
| `Read` | — | `read` | N | 文件内容 / P |
| `DownloadBytes` | — | `downloadBytes` | S | 文件内容 / P |
| `Abstract` | — | `abstract` | N | 文件内容 / P |
| `Overview` | — | `overview` | N | 文件内容 / P |
| `Write` | `WriteOptions` | `write` | N | 文件内容 / P |
| `BatchWrite` | `BatchWriteOptions` | `batchWrite` | S | 文件内容 / P |
| `SetTags` | `SetTagsOptions` | `setTags` | N | 文件内容 / P |
| `Reindex` | `ReindexOptions` | `reindex` | N | 文件内容 / P |
| `Find` | `FindOptions` | `find` | N | 搜索 / P |
| `Search` | `SearchOptions` | `search` | N | 搜索 / P |
| `SearchContext` | `SearchContextOptions` | `searchContext` | S | 搜索 / P |
| `Grep` | `GrepOptions` | `grep` | N | 搜索 / P |
| `Glob` | `GlobOptions` | `glob` | N | 搜索 / P |
| `CreateSession` | `CreateSessionOptions` | `createSession`（自动提交开关） | N | 会话消息 / P |
| `ListSessions` | — | `listSessions` | N | 会话消息 / P |
| `GetSession` | `GetSessionOptions` | `getSession` | N | 会话消息 / P |
| `UpdateSessionConfig` | `UpdateSessionConfigOptions` | `updateSessionConfig` | S | 会话消息 / P |
| `SessionExists` | — | `sessionExists` | N | 会话消息 / P |
| `GetSessionContext` | — | `getSessionContext` | N | 会话消息 / P |
| `GetSessionArchive` | — | `getSessionArchive` | N | 会话消息 / P |
| `DeleteSession` | — | `deleteSession` | N | 会话消息 / P |
| `AddMessage` | `AddMessageOptions` | `addMessage` | N | 会话消息 / P |
| `BatchAddMessages` | `BatchAddMessagesOptions` | `batchAddMessages` | N | 会话消息 / P |
| `CommitSession` | `CommitSessionOptions` | `commitSession` | N | 会话消息 / P |
| `GetTask` | — | `getTask` | N | 异步任务 / P |
| `CancelTask` | — | `cancelTask` | S | 异步任务 / P |
| `ListTasks` | `ListTasksOptions` | `listTasks` | N | 异步任务 / P |
| `AddSkill` | `AddSkillOptions` | `addSkill` | N | 技能 / P |
| `ListSkills` | `ListSkillsOptions` | `listSkills` | N | 技能 / P |
| `FindSkills` | `FindSkillsOptions` | `findSkills` | N | 技能 / P |
| `ValidateSkill` | `ValidateSkillOptions` | `validateSkill` | N | 技能 / P |
| `GetSkill` | `GetSkillOptions` | `getSkill` | N | 技能 / P |
| `UpdateSkill` | `UpdateSkillOptions` | `updateSkill` | N | 技能 / P |
| `DeleteSkill` | `DeleteSkillOptions` | `deleteSkill` | N | 技能 / P |
| `ListWatches` | `ListWatchesOptions` | `listWatches` | N | Watch / P |
| `GetWatch` | — | `getWatch` | N | Watch / P |
| `UpdateWatch` | `UpdateWatchOptions` | `updateWatch` | N | Watch / P |
| `DeleteWatch` | — | `deleteWatch` | N | Watch / P |
| `TriggerWatch` | — | `triggerWatch` | N | Watch / P |
| `ExportOVPack` | `PackOptions` | `exportOVPack` | N | 导入导出 / P,A,S |
| `BackupOVPack` | `PackOptions` | `backupOVPack` | N | 导入导出 / P,A,S |
| `ImportOVPack` | `ImportPackOptions` | `importOVPack` | N | 导入导出 / P,A,S |
| `RestoreOVPack` | `ImportPackOptions` | `restoreOVPack` | N | 导入导出 / P,A,S |
| `ACL` | — | `aclGet` | S | 访问控制 / P,A |
| `SetACL` | `SetACLOptions` | `aclSet` | S | 访问控制 / P,A |
| `SetACLMode` | — | `aclSet`（acl_mode） | S | 访问控制 / P,A |
| `GrantACL` | — | `aclGrant` | S | 访问控制 / P,A |
| `RevokeACL` | — | `aclRevoke` | S | 访问控制 / P,A |
| `DeleteACL` | — | `aclDelete` | S | 访问控制 / P,A |
| `AdminCreateAccount` | — | `adminCreateAccount` | N | 账户 / S |
| `AdminCreateAccountWithOptions` | `AdminCreateAccountOptions` | `adminCreateAccount`（Options） | N | 账户 / S |
| `AdminListAccounts` | — | `adminListAccounts` | N | 账户 / S |
| `AdminListAccountsWithOptions` | `AdminListAccountsOptions` | `adminListAccounts`（Options） | N | 账户 / S |
| `AdminDeleteAccount` | — | `adminDeleteAccount` | N | 账户 / S |
| `AdminRegisterUser` | — | `adminRegisterUser` | N | 用户密钥 / A,S |
| `AdminRegisterUserWithOptions` | `AdminRegisterUserOptions` | `adminRegisterUser`（Options） | N | 用户密钥 / A,S |
| `AdminListUsers` | — | `adminListUsers` | N | 用户密钥 / A,S |
| `AdminListUsersWithOptions` | `AdminListUsersOptions` | `adminListUsers`（Options） | N | 用户密钥 / A,S |
| `AdminRemoveUser` | — | `adminRemoveUser` | N | 用户密钥 / A,S |
| `AdminSetRole` | — | `adminSetRole` | N | 用户密钥 / A,S |
| `AdminRegenerateKey` | — | `adminRegenerateKey` | N | 用户密钥 / A,S |
| `AdminRegenerateKeyWithOptions` | `AdminRegenerateKeyOptions` | `adminRegenerateKey`（Options） | N | 用户密钥 / A,S |
| `AdminMigrate` | `AdminMigrateOptions` | `adminMigrate` | N | 用户密钥 / A,S |
| `AdminCreateGroup` | — | 固定分组 HTTP 路由 | H | 分组 / A |
| `AdminListGroups` | — | 固定分组 HTTP 路由 | H | 分组 / A |
| `AdminDeleteGroup` | — | 固定分组 HTTP 路由 | H | 分组 / A |
| `AdminListGroupMembers` | — | 固定分组 HTTP 路由 | H | 分组 / A |
| `AdminAddGroupMember` | — | 固定分组 HTTP 路由 | H | 分组 / A |
| `AdminRemoveGroupMember` | — | 固定分组 HTTP 路由 | H | 分组 / A |
| `AdminGetAgentEvolution` | — | `adminGetAgentEvolution` | S | 账户设置 / A,S |
| `AdminSetAgentEvolution` | — | `adminSetAgentEvolution` | S | 账户设置 / A,S |
| `AdminGetAccountSettings` | — | `adminGetAccountSettings` | S | 账户设置 / A,S |
| `AdminSetAccountAgentEvolution` | — | `adminSetAccountAgentEvolution` | S | 账户设置 / A,S |
| `WaitProcessed` | `WaitProcessedOptions` | `waitProcessed` | N | 诊断 / A,S |
| `CheckConsistency` | — | `checkConsistency` | N | 诊断 / A,S |
| `Health` | — | `health` | N | 诊断 / A,S |
| `QueueStatus` | `ObserverStatusOptions` | `queueStatus` | N | 诊断 / A,S |
| `VikingDBStatus` | `ObserverStatusOptions` | `vikingDBStatus` | N | 诊断 / A,S |
| `ModelsStatus` | `ObserverStatusOptions` | `modelsStatus` | N | 诊断 / A,S |
| `GetStatus` | `ObserverStatusOptions` | `getStatus` | N | 诊断 / A,S |
| `IsHealthy` | — | `isHealthy` | N | 诊断 / A,S |
| `ListExperienceTrajectories` | `ExperienceTrajectoryOptions` | `listExperienceTrajectories` | S | 经验 / P |
| `GetExperienceOutcomes` | `ExperienceOutcomeOptions` | `getExperienceOutcomes` | S | 经验 / P |

### 5.1 方法清单的额外约束

- 上表 96 行全部属于 v1；`—` 表示该 Go 方法签名未发现名为 `*Options` 的参数，不表示它没有普通参数、分页或权限要求。Go SDK 中有 52 个方法签名含 Options（含可变参数）；源类型、可选值和默认行为仍以固定版源码与契约测试为准。
- `AddResourceOptions.AddType` 在 Go 路径以 `add_type` 发送，固定 TS 类型无同名字段；经服务端限定的 `extra.add_type` 映射，并验证路径、目标与上传约束。`CreateSessionOptions.DisableAutoCommit=true` 映射 `autoCommitPolicy: null`，分别测试省略和显式关闭。上游返回的 `digest` 等字段只作为兼容结果原样转交，不参与 Flowmate 的识别、比对、缓存、版本或去重。
- 特别覆盖 `List/ListPage`、`Tree/TreePage` 的分页元数据，`SearchContext`，`BatchWrite` 部分结果，`UpdateSessionConfig`，`CancelTask`，`CommitSession` 的 task ID，ACL mode、account/user 的 Options，以及四种 Observer 格式；旧 npm 声明的同名方法不能覆盖这些缺口。
- 暂不纳入手册明确排除的、固定 Go SDK 没有提供的 Server-only Privacy、Prometheus、Console/debug、backend-sync 和专用 tool-result 扩展；资源/技能、编译、Watch、OVPack、ACL、账户和经验等已在 96 项中，不得因“不是聊天记忆”而删除。
- 资产、上传、URL、图片和 pack 需要实际可用的受控文件传输；列表、分页、错误和二进制结果不得被包装为无差别的空集合或成功。所有一键清理/恢复只对用户明确选定的资源执行，不能误操作原有 WeKnora 实例。

## 6. 实施阶段及文件落点

### 第一阶段：接入基础和既有行为保护

1. 在 `packages/contracts` 明确 Memory policy、owner、provider、会话绑定、结果状态和管理判别联合；在 `packages/core/src` 新增 MemoryRuntime、SQLite 存储和 027 迁移，保持原 `ContextService` 与 Pi history 契约不变。
2. `apps/composition.ts` 按本机模式装配 MemoryRuntime；`apps/personal-agent.ts` 与现有 Work/Phase owner 使用同一产品级授权，而不把两种原生会话合并。
3. 扩展既有 Desktop Host 协议、ServiceOwner/ServiceClient 与凭据激活流程，使普通桌面模式和已经启用的 Windows 后台服务均能取得各自有权读取的 OpenViking 用户凭据；不默认安装或启用 Windows 后台服务。
4. 云 Authority 增加独立 MemoryRuntime 与受限 Unix RPC；普通 `flowmate-bridge` 只获得 P 能力。为 A/S 管理分别配置独立受限 SSH 身份、固定强制命令及仅相应组可连接的 Authority Unix socket；调用者角色由固定入口和文件权限决定，不接受请求体声明。旧 SSH 配置和原 Work 命令保持可用。
5. 初始配置、旧 Session、旧 Work 和无外置凭据路径必须保持 native；同一首次输入竞争只形成一个一致绑定。主数据和新增外置元数据的备份、升级和恢复纳入现有维护流程。

### 第二阶段：固定版本的完整服务能力

1. 对 `v0.4.23/sdk/typescript` 先核实源码授权；在隔离构建工作区使用其 `package-lock.json` 和构建命令生成可供 Flowmate 使用的 SDK 制品，依赖锁定该源码版本。不能只写 `@openviking/sdk@0.1.0` 并假设得到同一组方法；离线桌面及云打包使用已验证制品，不在启动时联网安装。
2. 在 `packages/core/src/openviking` 实现鉴权、超时、错误映射、源码 SDK 适配、六个固定分组 HTTP 方法和受控文件收发；逐项保留 96 个 Go 方法及 Options 的输入、返回与错误语义，不暴露不受限代理。
3. 将 96 项命令接入 Host 与 Cloud Authority；独立配置 A/S 管理连接，对 account、URI、用户和所有操作按可信 owner 授权。对 SDK 默认本地路径/压缩行为增加受控适配，不能让远端请求读到服务端任意文件。
4. 维护按方法和 Options 的完成矩阵：名称存在只是入口，契约、权限、文件及真实 Server 验证均达标才记为完成。必要时以专用 HTTP 路由补齐源码 SDK 的 Options 缺口，而非静默丢参。

### 第三阶段：对话和 Durable 生命周期

1. 在 `packages/core/src/runtime/service.ts` 的 `executionContextHooks` 与 `packages/runtime-pi/src/session.ts` 已有 `bindContext` 配合，按受理输入绑定可撤销的召回快照；保持请求级投影、原输入、Pi 原生历史和 Research Checkpoint 的独立生命周期。
2. 在 `packages/core/src/personal-agent/phase-context.ts`、`apps/personal-agent.ts` 和 `packages/runtime-durable` 的已核验 Work/Item/Attempt/Phase 路径接入外置记忆；云端经 Authority 受限回调执行，不破坏 026 的逐票等待和共享预算。
3. 完成明确记住、成功轮次采集、持久同步、任务查询、禁用、撤权、删除、fork/rewind、失败/未知对账。原模型调用、工具副作用、审批和已提交的原生输入不因记忆重连而重新派发。
4. 在只允许的 owner/peer/URI 范围内执行 Find；本机和云端不相互读取或同步。显示来源和 unavailable 状态，确保外置失败时现有合法 Agent 请求仍可继续且不悄悄换库。

### 第四阶段：完整管理、部署与交付

1. 按第 4.4 节完成全部模块的本机与云端管理入口、选择与切换说明、逐项 Options 表单、任务和状态展示；`P/A/S` 按实际角色隐藏并在服务端二次检查。
2. 更新 Windows 目录包、WinSW 服务运行布局、云包及 `PACKAGED_MIGRATIONS`/安装发布元数据；独立 WSL 和 Linux OpenViking 的安装配置、密钥及服务启停写入操作说明，不改写 WeKnora 的运行脚本或数据。
3. 完整执行第 7 节的静态/模拟和真实环境验收、文档及授权核实，按仓库适用规则完成正式代码审查。**只有四阶段、96 项和相应页面全部满足各自门槛才称为第一版交付。**

## 7. 测试与验收计划（后续实施时执行）

### 7.1 契约与原生回归

- 将第 5 节 96 方法逐项注册为契约用例；对 52 个含 Options 的方法逐字段验证不传、`nil`、空值、`false`、`0`、显式 `null`、分页、取消、401/403/404/429、部分失败及超时。对 `N` 不以同名方法替代 Options 验证；`H` 六项验证固定路由、编码和 account 隔离。
- Windows 主机、云 Authority 与 SDK 制品分别验证 Bun/Node 依赖解析、Zip/二进制流、文件大小边界、错误和中止；生产包离线启动不能从网络安装依赖。
- 在 026 的数据库副本迁移 027，校验旧 AgentSession 历史、Context Snapshot、研究偏好/Checkpoint、原 Work/Attempt/Item 和已等待审批阶段；旧 native 会话无 OpenViking 请求。迁移失败恢复副本并保持备份，不对正式数据库执行 down。
- 保持 AgentSession steer/follow-up、资料授权、压缩、子会话和 Fill Form，及 Durable 多票等待、审批、预算、结果回执与断线恢复的既有针对性回归；不把源码检查当作测试通过。

### 7.2 隔离、生命周期与语义

- 至少两个独立的模拟 owner/工作区、两个 user 和共用 Agent，覆盖本机/云端、不同 Session、Work 和 Item 的正向与越权；当前云端单工作区限制单列，不把模拟多用户当作现有云端身份能力。
- 在同一环境和同一身份下，分别为两条线保存条目，验证各自可召回且相互不可见。旧条目留存，缺少运行线归属的旧授权须核验不会进入任一条线的自动召回。
- 模拟 `disabled`、空结果、认证失败、超时、慢响应、取消、返回越权 URI、恶意指令文本；确认共享 2 秒预算、有界 5 条/6,000 字节、真实模型请求中的不可信数据标记及不同状态展示，不把控制层“读到了”说成模型已使用。
- 已绑定会话切默认、并发首轮、关闭/重开、fork、rewind、软删除、显式删除、撤销授权、修订和历史保留逐项验证。重启恢复同一输入/阶段不能重复召回、上传、工具动作或原生提交。
- 对追加响应丢失、部分写入、commit 结果未知、task 受理与失败/取消/成功、对账记录不完整及重复投递构造反例：未知保持未知，只有确认缺失的源消息才能补送，不声称 exactly-once。
- 自动采集只处理明确授权且成功完成的新增轮次；逐票 Work 的自动提炼必须证明作用范围符合提示，否则该范围保持关闭。用户显式保存的来源须与实际可读记录、原 Work 和用户确认一致。

### 7.3 真实环境与交付门槛

- 在 Windows 11/WSL2 使用新建的隔离测试实例和专用测试身份，验证独立数据目录、模型依赖、明确记住、成功提炼、跨 Session 召回、授权范围和服务停止/恢复；不借用或删除 WeKnora 正式 1933 数据。另在已运行的 Windows 后台服务上验证桌面退出后的本地 Work；没有后台服务时只能报告未运行。
- 在现有 Linux 云端使用单独测试实例、受限 P/A/S 身份和合成数据，验证 Authority 到 OpenViking、Runtime 经 Unix 回调、桌面断线、原 Work 恢复、逐票隔离、四种管理权限和可重放回执；不把本机测试替代云端通过。
- 96 个方法均有契约测试及可操作的授权界面；真实隔离 Server 覆盖各模块有效路径、Options、分页、文件和角色边界；模型路径证明 `commit` 后任务终态、实际新增记忆及下个会话召回。禁用、故障、越权、未知结果和无操作的反例也须核验。
- Windows 打包、云包、027 升级备份/恢复、既有行为回归、四阶段代码审查全部完成且通过后才发布。网络、模型、权限、许可证或环境阻塞时保留具体未完成项，不能用“服务已启动”“96 个名称存在”或模拟通过代替真实结果。

## 8. 升级、回退和运行限制

- 后续实施前分别确认 WSL 和云端实例的端口、服务账号、磁盘、模型及凭据；`19338` 被占用时先选择并记录另一回环端口，不能覆盖 WeKnora 或其他服务。Root Key、用户 key 和源配置不进入方案文档、Git 或日志。
- 上线先停止新写入并确认没有未结算的 Work/Memory 效果；分别备份 Flowmate Authority/本机数据库及受管文件、Durable 原生存储、两个 OpenViking 数据和对应配置/密钥引用。对活动 SQLite 只复制主文件不构成一致性备份。
- 先在副本检查 026→027，再切换匹配的 Desktop、Authority、Runtime 和各自 OpenViking；检查旧会话原能力、隔离实例身份、可选增强及单次写入。回退时成对恢复兼容程序和迁移前备份；仅替换旧程序不能安全读取已升级数据库。任何可能已经提交的远端效果先查询原身份，不自动重发。
- 若某环境 OpenViking 关闭，已有数据保留，现有 native 历史和业务上下文继续；`openviking` 绑定不默默切为 native。WSL 被停止、电脑休眠/关机、云服务未启动或模型依赖不可达时不保证记忆提炼和本地任务执行。
- 本文的版本比较是静态证据；未证明 SDK 授权、全部 Options、真实账号隔离、模型可用、WinSW 服务或新实例部署。实际实施、安装、迁移、发布及真实环境验证均不属于本轮文档生成。

## 9. 主要参考

- 用户引用：[OpenDot 的多层记忆与语义召回机制作用](chatgpt-conversation://6aec3b64-359c-83ee-ac4d-bedde4b0cb84)。
- WeKnora：`/home/yyc/projects/WeKnora/docs/1/WeKnora-WSL2-可插拔记忆与OpenViking接入操作手册.md`；Go SDK `v0.0.5` 缓存中的 `acl.go`、`admin.go` 等。
- OpenViking：固定版 [TypeScript Client](https://github.com/volcengine/OpenViking/blob/v0.4.23/sdk/typescript/src/client.ts)、[包定义](https://github.com/volcengine/OpenViking/blob/v0.4.23/sdk/typescript/package.json)、[服务端 Admin 路由](https://github.com/volcengine/OpenViking/blob/v0.4.23/openviking/server/routers/admin.py)、[Server v0.4.23 发布说明](https://github.com/volcengine/OpenViking/releases/tag/v0.4.23)；npm 0.1.0 [包元数据](https://registry.npmjs.org/%40openviking%2Fsdk/0.1.0)与其声明只用于差异核对。
- Flowmate：[Context/Memory 产品说明](../public/agent-runtime.zh-CN.md#context-memory-layers)、[AgentSession 适配器](../../packages/runtime-pi/src/session.ts)、[Durable Runtime](../../packages/runtime-durable/src/runtime.ts)、[Personal Agent](../../apps/personal-agent.ts) 和 [云端部署说明](../../deploy/cloud/README.zh-CN.md)。
