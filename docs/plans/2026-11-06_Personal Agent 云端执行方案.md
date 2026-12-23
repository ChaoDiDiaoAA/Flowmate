# Flowmate Personal Agent：阿里云混合执行方案

> **仅生成方案，不实施。**本轮不修改应用代码、不安装软件、不登录或配置服务器、不创建云资源、不调用收费模型。
>
> 服务器登录信息按用户要求保存在文末的敏感章节。本文位于本地 Git 忽略目录，但忽略规则不提供加密或访问控制。

## 1. 目标、已确认选择与范围

目标是在 Windows 11 桌面使用现有发票 Personal Agent，明确创建云端事项后，即使桌面关闭，云端仍在原授权和预算内处理；再次连接时可查看原进度、补料、停止和人工复核。

**已选择的混合模式：**保留 OpenDot 的业务权威与云端执行分离。Flowmate 业务权威服务与独立的 Pi Durable 云执行服务都部署在用户已有的阿里云 Ubuntu ECS 上；前者持有业务数据库、材料、授权、工具和 DeepSeek 凭据，后者持有各云端会话的原生检查点、任务、等待与结果投递记录。两者经受限的本机进程间接口通信，桌面通过受限 SSH 连接业务服务。

**业务范围：**完整设计混合执行、授权、会话绑定、队列控制、恢复、等待、进度与可靠交付；仍以发票 Personal Agent 为业务场景。首版只创建新的云端 Work，不迁移旧本地 Work，也不自动把云端数据合并回本地。继续支持现有只读 `invoice-evidence-checker` 子任务，以及用户对候选的接受、拒绝、排除和补料；不自动记账。设备节点、群聊和 OpenDot 团队产品不纳入本次业务范围。

| 已有信息 | 状态与边界 |
| --- | --- |
| 本地 | Windows 11；Flowmate 当前主要开发和打包目标为 Windows x64。 |
| 云主机 | 用户申请的 ECS 截图显示北京地域、Ubuntu 22.04 64 位、4 vCPU / 8 GiB、40 GiB 系统盘；截图时运行中。 |
| 命令结果 | 用户检查得到 `x86_64`、根分区约 35 GiB 可用，当前终端 PATH 没找到 Bun；这些是当时的观测。 |
| 模型 | 用户选择 DeepSeek 官方云端 API 并已有 API Key。云主机无密钥请求返回 HTTP 401，证明当时 HTTPS 可达，未证明 Key、余额和真实模型调用可用。 |
| 费用 | ECS 按量试用、按流量计费；DeepSeek API 另行计费。试用额度耗尽或到期后可能继续计费，参见[阿里云试用规则](https://help.aliyun.com/zh/ecs/user-guide/ecs-free-trial)。 |

## 2. OpenDot 机制与本方案的对应

| OpenDot 能力 | Flowmate / Ubuntu 的实现目标 | 不能直接继承的能力 |
| --- | --- | --- |
| Node Authority：业务、授权、工具和模型代理 | ECS 上独立的 Flowmate Authority 进程；产品 SQLite 与受管材料均由它持有。 | OpenDot 的 Node 业务实现及其产品数据模型。 |
| Worker / Durable Object 按 Session 路由 | 独立 Runtime Router 和按云 Session 隔离的执行单元；每个单元有稳定身份及自己的 Durable SQLite。 | Cloudflare 的对象分配、自动隔离、平台高可用和跨机迁移。 |
| PiHarness、Pi Durable 与原生检查点 | 在独立执行单元使用 Flowmate 的 Pi Durable 1.4.0、Harness、任务和 SQLite Storage，并实现宿主生命周期。 | Cloudflare PiHarness 和 Alarm 的运行时接口；不得当作已在 Linux 生效。 |
| 节点签名、作用域与模型代理 | ECS 本机 Unix 套接字、不同服务账号和 OS 权限区分调用者；Authority 每次按 Work / Attempt / Phase 重新授权并代理 DeepSeek。 | 原 HMAC / 摘要协议；遵守本机禁令，不以无认证公网接口替代。 |
| 输入、控制、原生提交与原回执 | 产品先持久化原意图；Runtime 持久化并查询原生 Submission；两侧以原请求、会话和运行时身份对账。 | 跨两个 SQLite 的全局事务；回执丢失必须按原记录修复。 |
| Lifecycle / Alarm 等待和唤醒 | 持久化待检查作业，使用 Pi Durable 的 `wake / onWake / resume` 与进程定时器；systemd 重启后重新装载。 | 平台对象自动唤醒；ECS 关机、释放或磁盘故障时无法推进。 |
| Native Result Outbox 与 Node 收件 | 执行侧持久化结果投递意图，Authority 幂等入库并返回回执；失败可补投原结果。 | 任意外部副作用恰好一次、模型只计费一次或最终必然交付。 |
| 进度快照、历史及子任务 | 版本化快照 / 有界事件，历史走只读存储路径；父任务与只读子任务共享预算和来源。 | 不复制 OpenDot 的群聊、设备节点和团队产品。 |

OpenDot 的本地 Node 与 Cloudflare 执行侧是不同职责；本方案将两个职责放在同一 ECS 的不同进程和存储内，仍保持跨边界授权与回执。它是**自托管的混合架构**，不是声称逐项复刻 Cloudflare 服务。OpenDot 参考版本 `5b8ba1d` 的[部署边界](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/personal-agent/cloudflare-deployment.md)和[会话归属](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/personal-agent/session-ownership.md)。

## 3. 目标架构

```mermaid
flowchart LR
  UI["Windows 11 Flowmate 桌面"]
  SSH["OpenSSH 已认证的<br/>标准输入输出"]
  DS["DeepSeek 官方 API"]
  subgraph ECS["阿里云 Ubuntu ECS"]
    Bridge["受限 SSH Bridge"]
    subgraph AUTH["Flowmate Authority 业务权威进程"]
      Product["Work / 准入 / 工具执行"]
      Proxy["授权检查与模型代理"]
      ProductDB["产品 SQLite + 受管材料"]
      Product <--> ProductDB
      Product --> Proxy
    end
    subgraph RUNNER["Cloud Runtime 执行进程"]
      Router["Runtime Router"]
      Session["Cloud Session 单元<br/>Harness + Lifecycle"]
      NativeDB["会话独立 SQLite<br/>原生 Task / Inbox / Outbox"]
      Router --> Session
      Session <--> NativeDB
    end
    Bridge --> Product
    Product -->|"授权后的提交 / 控制"| Router
    Session -->|"上下文 / 工具 / 结果回执"| Product
    Session -->|"模型请求"| Proxy
  end
  UI <--> SSH
  SSH <--> Bridge
  Proxy -->|"持有 API Key 的 HTTPS"| DS
```

1. **Authority 是业务事实的唯一写入者。**负责 Work、发票原件和解析资料、Todo、人工决定、工具结果、模型配置与 API Key；继续执行现有发票工具的业务校验。
2. **Cloud Runtime 是原生执行事实的唯一持有者。**按稳定 `cloudRuntimeId` 路由到每个 Work 的 Session 单元；Pi Durable 原生会话、Submission、Task、检查点和投递状态保存在该单元自己的 SQLite 中。
3. **桌面不是业务权威或执行器。**它可连接 Authority、选择并传入获准材料，随后离线；连接丢失不自动取消事项，也不切回本地执行。
4. Authority 和 Runtime 的数据库虽然都位于 ECS 持久云盘，仍是两个独立事务边界；禁止通过网络文件系统共享 SQLite WAL，也不能假设一次事务同时提交两边。参考 [SQLite WAL](https://sqlite.org/wal.html)。
5. 会话隔离是本方案需要实现和验证的逻辑与存储边界，不等同于 Cloudflare Durable Object 提供的跨机隔离、自动迁移或独立故障域。单台 ECS 仍是单点。

## 4. 当前代码事实与必须改变的连接点

- Flowmate 的 `createPersonalAgentRuntime` 目前把产品工具、`InvoiceWorkCoordinator`、`DurableInvoiceGovernor` 和 `createDurableSqliteStorage(database.coordinator)` 组装在同一产品数据库内；不能只启动两个进程就自然完成拆分。[当前组装](../../apps/personal-agent.ts) · [SQLite 适配](../../packages/runtime-durable/src/storage.ts)
- 当前 `DurableRuntimePort` 已定义会话、模型绑定、提交、观察、停止、恢复、历史、压缩及子任务观察；云端客户端需要实现完整端口，并补充队列 / 控制与快照事件的跨边界契约，不能只实现提交。[端口](../../packages/contracts/src/durable-runtime.ts)
- 当前模型适配器会读取 API Key，工具桥在同进程调用产品数据库；拆分后需把模型流与工具 / 上下文回调转到 Authority。Cloud Runtime 不得读取 DeepSeek Key 或业务数据库。[模型适配](../../packages/runtime-durable/src/models.ts) · [工具作用域](../../packages/core/src/personal-agent/tool-scope.ts)
- `InvoiceWorkCoordinator.pump` 当前顺序等待阶段完成；`DurableInvoiceGovernor` 当前按产品数据根限制一个 Work 占用准入。云端 Session 的异步结果不能占住整个协调循环；云端并发准入需要明确实现，本地行为保持不变。[协调器](../../packages/core/src/personal-agent/coordination.ts) · [准入](../../packages/core/src/personal-agent/admission.ts)
- 现有 `sessions.durable_conversation_id` 全局唯一，`invoice_work_phases` 对原生 conversation / submission 组合全局唯一；多个独立 SQLite 可各自生成相同数字 ID，必须调整身份作用域、引用、约束与调用方。[当前迁移](../../packages/core/src/storage/migrations/021_personal_agent.sql)
- Flowmate 目前使用 Bun 1.4.4 与 Pi Durable / Pi AI / Chord 1.4.0；OpenDot 参考云包使用不同依赖版本。沿用 Flowmate 版本重新验证，不直接复制 OpenDot 的依赖锁或 Cloudflare SDK。

## 5. 进程、身份与通信

### 5.1 ECS 上的进程与文件

| 角色 | 身份与职责 | 持久内容 |
| --- | --- | --- |
| Authority | 专用非 root 服务用户；维护产品 Application、业务 API、模型代理和发票工具。 | 产品数据根、产品 SQLite、原件 / 解析材料、用户选择的资源及产品回执。 |
| Cloud Runtime | 另一专用非 root 服务用户；维护 Router、单会话执行单元、Pi Harness、作业和结果 Outbox。 | 会话目录下每个 `cloudRuntimeId` 对应的 SQLite，以及启动时可恢复的会话索引。 |
| SSH Bridge | 独立受限账号；只把已认证 SSH 标准输入输出转发给 Authority 的桌面接口。 | 不持有产品数据库、云端原生库或 DeepSeek 凭据。 |

- 两个服务分别由 systemd 管理。Authority 先具备只读检查与授权能力，Runtime 才能恢复可执行会话；任一服务不可用时保留原状态并报告受阻，不在桌面或另一个进程临时新建执行器。
- 首版同一运行时根由一个 Cloud Runtime 进程持有，复用既有 `proper-lockfile` 的文件租约方式防止第二个运行时控制者同时打开同一根；单 Session 的受理、控制和原生写入在该进程内串行化。Authority 继续使用现有产品控制者租约。正常退出确认释放，异常退出按现有租约的失效策略恢复；systemd 重启间隔至少覆盖该失效窗口。
- Authority 产品数据根、Runtime 原生数据根及其运行时目录分别按服务用户隔离。Runtime 不读取产品 SQLite、原件目录或 DeepSeek Key；Authority 不直接写原生库。运行时原则上只需 Unix 套接字通信，实施时使用系统服务的地址族或出网限制阻断 Runtime 的 IP 出网，并验证不影响本机 IPC；若该 ECS 无法执行该限制，须说明边界并重新评估，不能声称已强制代理。系统管理员 / root 有权访问两边，因此这不是针对恶意 root 的隔离。

### 5.2 三条受限通信链

1. **桌面 → Authority：**Windows 主进程以参数数组启动系统 OpenSSH，使用非交互、严格主机公钥校验和无 PTY 模式。ECS 上专用非 root SSH 用户强制执行固定 Bridge 命令，禁止任意命令、交互 shell、转发及代理；Bridge 只连接 Authority 的桌面 Unix 套接字。安全组按用户确认的可信来源开放 SSH；实际安全组和密钥代理尚未验证。
2. **Authority → Runtime：**使用单独的 Runtime Unix 套接字，文件和目录权限只允许 Authority 服务账号连接；传递会话创建、提交、查询、停止和队列控制。
3. **Runtime → Authority：**使用与桌面接口分开的 Authority 回调套接字，仅允许 Runtime 服务账号连接；提供授权核验、受控工作上下文、模型流代理、工具执行 / 查询、进度和结果交付。

各套接字的目录由其服务拥有，调用组仅有遍历和连接权限，无权替换 socket 或读取目标数据根；不同调用方向不共用宽权限入口。Bun 的 Unix socket HTTP / 流式能力可作为实现候选，见[官方文档](https://bun.com/docs/runtime/http/server)和[Unix socket fetch](https://bun.com/guides/http/fetch-unix)；最终行为需在本机使用的 1.4.4 上验证。

- OS 账号和 socket 权限是进程间身份边界；每个业务操作还必须核对工作区、Work、Attempt、Phase、原授权、当前状态和用途，身份缺失、来源不符或版本不兼容时拒绝。
- 桌面套接字使用独立协议白名单，只开放云端发票 Personal Agent 配置、Work / Task / 历史、选定材料与资源传输，以及按原云 Work 授权的发票查看、候选和人工处置。不得直接透传整个 `HostCommand`：通用 `call_provider`、任意 workspace 更新、任意路径、服务管理及凭据操作均拒绝。若现有 Invoices 复核界面依赖通用 workspace 命令，提供仅接受当前云 Work / Document 的专用适配，不能把原通用入口整体开放。
- 不对公网开放产品或 Runtime 业务端口；不用共享 root 密码作为进程、模型或桌面协议凭据。SSH 主机公钥由用户通过可信渠道核对。
- 用户级规则禁止新增哈希计算、摘要、内容指纹和 HMAC，包括通过新增代码或依赖调用间接引入；不复制 OpenDot 的签名 / digest 实现。请求一致性使用稳定业务 ID、显式版本、严格字段和值比较，材料使用直接原字节比较。SSH 等既有系统工具的内部密码学由工具负责；不以取消授权或明文公网替代。

### 5.3 现有状态约束的处理

| 机制 | 业务作用 / 消费者 | 方案与成本、验证 |
| --- | --- | --- |
| 产品控制者租约 | 阻止 Authority 与其他产品进程同时控制同一数据根。 | 保留现有锁；Linux 正常退出和崩溃后复用 / 恢复需测试，不删除或再叠一把产品锁。 |
| Runtime 单写入者租约与每 Session 串行化 | 独立原生 SQLite 需要阻止不同执行进程同时接管同一 Session。 | 在 Runtime 数据根复用现有租约机制并在进程内串行；这是拆分产生的新边界。测试重复启动、崩溃及接管，避免引入分布式锁。 |
| 原配置、资源和阶段快照 | 阶段授权、工具执行和恢复需要知道用户当时选了什么。 | 保留既有不可变事实与原内容；跨进程以明确字段和原字节验证，不删保护、不引入摘要。测试配置变更和资源缺失。 |
| 准入与预算 | 防止越权以及多 Work、父子任务重复消耗额度。 | 本地继续现有规则；云端增加有界并发和原子预约，存在调度改造成本。测试并发、失败和恢复不能超额。 |

## 6. Session 绑定、输入与控制

### 6.1 工作区与云端归属

- 每个云工作区有稳定随机 `workspaceId`；每个新云 Work 在 Authority 保存 `workId / sessionId` 和不可变的 `cloudRuntimeId`。Runtime 保存相同绑定及该会话的原生 `nativeConversationId`。这些 ID 表示归属，不是认证凭据。
- 新建云端 Work 的明确选择和原创建请求必须先写入产品数据库；旧请求未指定位置时仍为本地。已选本地 / 云端所有者在 Work 生命周期内不可自动改变；云端不可用时不得回退或重新选择本地。
- Runtime 分配独立的会话 SQLite，在暂停调度条件下建立绑定并返回原生会话回执；Authority 验证工作区、Work、Session、Runtime 与实际原生会话 ID 后持久标记 ready。Runtime 必须再次取得 Authority 的 ready / 执行授权才可推进。
- 本地历史不迁移为云端事项。必要的产品 schema 升级只为已有记录补上本地运行时作用域，不改变其原执行归属或原生数字 ID；Cloud 新记录采用自己的 Runtime ID。

### 6.2 数字 ID 与关联迁移

1. 将现有全局 `durable_conversation_id` 唯一性改为在运行时身份内唯一，确保本地历史位于固定本地作用域；云端两个数据库即使都产生相同会话数字，也不能互相覆盖。
2. 将原生 phase 身份从单纯 `nativeConversationId + nativeSubmissionId` 扩展为 `cloudRuntimeId + nativeConversationId + nativeSubmissionId`；同步事务、外键、触发器、运行时端口、历史、子任务、工具回执及所有按原生 ID 查询的消费者。
3. 审核现有 `durable-task:{nativeTaskId}`、`native_tool_call_id` 和子任务归属约束的实际作用域。只在跨 Runtime 需要时增加 Runtime 身份，旧本地记录仍按原规则解析；同一作用域不同原内容冲突时拒绝。
4. 迁移先备份并验证旧数据、外键、历史与回执；迁移失败停止升级并保留原数据。不得把旧本地会话伪装成已创建的云 Session。

### 6.3 提交与回执对账

1. Authority 在产品事务中保存原 Work 阶段、完整受限输入、配置版本、授权、预算和原 `requestId`；然后向 Runtime 发送该相同请求，不使用哈希做去重。
2. Runtime 校验绑定和 Authority 当前授权，持久记录接收意图，再提交给 Pi Durable；相同身份、相同完整字段和内容返回原 Submission，字段或内容不同返回冲突。二进制材料比较原字节。
3. Authority 收到回执后绑定原始 `cloudRuntimeId / nativeConversationId / nativeSubmissionId`。如果请求或回执丢失，Authority 重启时查询 Runtime 的原请求；已受理则补关联，明确不存在才重试原请求，不以新 ID 重发原提示词。
4. Runtime 的原生 Submission 已存在但产品端还未关联时，模型 / 工具回调先要求 Authority 通过原请求完成关联，再核验执行资格；两边发现身份冲突或无法确认时冻结该次执行并显示受阻，不猜测替换已有提交。

### 6.4 队列、停止和取消

- 除现有 Work 创建、补料、继续、停止和取消外，云运行时协议完整支持查看原生队列、取消指定排队输入、原次执行 abort、已授权输入的 follow-up / steer，以及按原控制请求进行队列编辑或重排；每种能力都必须由发票业务层验证，不能用自由输入改变固定发票集合或扩大工具授权。
- Authority 先保存控制意图和原 `controlRequestId`，Runtime 精确操作对应原 Session / Submission / Task 并保存结果；同 ID 内容变化拒绝，丢失回执查询原操作。重复 abort 不能指向后来的新执行。
- 原始提交快照和经授权控制后当前有效的队列内容是两种事实：原请求及其内容不覆盖，编辑、取消、steer 或重排以独立控制 ID、期望队列版本和完整目标列表形成可回查的控制序列；恢复时按原提交与已确认控制还原当前队列，不能因编辑后内容不同而误认原提交被篡改。
- Runtime 在同一原生 `conversation.commit` 事务中读取 Inbox、原生 Submission / Task、队列版本和原控制回执，校验仍为目标 Session 的可控制排队输入后写入控制回执与队列变更。只可重排用户输入，不能编辑或移动内部 `write`；若目标已被放置、被取消或版本已变化，记录冲突 / 未应用，不改操作对象。Pi 1.4.0 没有现成的全部高层队列编辑 API，需验证其公开事务与 Inbox 能力并补充适配，不能把 OpenDot 的摘要实现照搬。
- 停止请求、任务实际停止和 Work 取消分别可见；父子任务停止未确认时继续占用原归属。迟到控制、回执或 wake 必须与当前版本和取消状态对账，不得复活已取消 Work。

## 7. Pi Durable 执行与完整生命周期

### 7.1 Harness 与隔离

- Runtime Router 根据 Authority 已登记的 `cloudRuntimeId` 定位 Session 数据库；每个 Work 的原生存储独立，禁止按未验证路径创建或打开任意文件。每个 Session 同一时刻只有一个活动 Harness；Router 不能因重试开出第二个实例。
- 复用现有 `createDurableRuntime` 和 `DurableRuntimePort`，将当前依赖产品数据库的 `readWorkingContext / verifyWorkingContext / executeTool / readToolResult / onToolFeedback / subagents / compactions` 接到 Authority 回调；Runtime 只持有经过授权的调用和原生事实。
- 在 Pi Durable 1.4.0 中，`Harness.open` 的恢复会将存活的 running Task 重新标记为 pending；`resume`、提交和等待等操作可启动调度。先通过只读 Storage 核对原生记录和 Authority 绑定，再打开处于暂停调度的 Harness、验证已有提交 / 控制 / 原配置，最后在授权有效时启动；不能把打开第二个 Harness 当作只读历史查询。该行为及竞态需在 Linux 集成测试验证。
- 活跃 Work / Attempt 的阶段和 native Task 身份被固定，恢复只关联原记录。未知 native 提交、缺失定义、版本不兼容或无法核对原上下文时标记受阻，不能用重放 prompt 生成新的替代历史。

### 7.2 等待、唤醒与自动恢复

- 使用 Pi Durable 的 `wake()`、`onWake` 和 `resume()` 设计 Linux 宿主 Lifecycle：为原 Session 持久保存待处理作业、原因、原身份、下一次检查时间和执行授权版本；运行时仅为最近到期的作业设置计时器，不轮询模型。
- 在可能启动执行的提交 / 恢复前先保存兜底唤醒意图；原生提交与作业记录间出现崩溃窗口时，启动恢复扫描两者并补登记。重启后重新装载未完成作业，已到期作业先核验 Authority 的原授权、预算、停止和取消状态，再恢复原 Task。
- 与发票场景相关的等待包括：用户补料或人工决定、可核对的工具回执、可安全重试的模型故障、原生结果待交付。用户操作先由 Authority 记录，再触发 Runtime 唤醒；通知丢失时按持久等待记录重新核对。
- 服务不可达或结果未知时保留 `waiting / blocked / uncertain` 等明确状态。对已经确认可重试的临时模型错误，可按云端原预算执行有限退避，建议上限三次；每次真正发起的新模型请求都另行占用预算。网络中断导致供应商是否处理未知时，不自动假设未计费，也不盲目重放。
- 等待人工操作在原 Run 已结束后不继续消耗运行时间；运行中的服务器停机与网络中断按当前根 Run 的墙钟语义计入。是否按时唤醒取决于 ECS 和服务运行，不能承诺准时执行。

### 7.3 并发与预算

- 完整混合模式允许不同云 Session 独立推进；单个 Session 的输入、控制与原生状态仍串行。鉴于当前 ECS 为 4 核 8 GiB，**方案建议**首版最多同时执行两个云 Work，其他显示排队；这是资源保护参数，不是性能验收结果。一个 Work 等待用户时，确认其活跃父子任务已停止后释放执行名额。
- 修改云端 Governor / 协调器，在 Authority 数据库事务中预约和释放 Work 执行名额、模型请求与工具预算；进程重启按产品 Attempt、Runtime Session 和未确认停止事实对账。不能用内存计数代替持久事实，也不能取消本地现有准入保护。
- 新云 Work 默认累计 120 秒，可创建时明确设置最多 86,400,000 毫秒（24 小时）；本地 Work / 普通会话的既有 30 分钟上限不跟随全局放宽。同步 `durable-run.ts`、`personal-context.ts`、Work 创建请求、产品记录、子任务快照、准入和运行时消费者；相同创建请求重试时预算不可变化。
- 延续现有模型次数、工具次数、单工具期限、反馈字节和四个子执行名额；父子共享同一 Work 已用与剩余预算。24 小时是业务累计预算，不保证某个请求连续执行 24 小时，也不是费用上限。

## 8. DeepSeek 代理与发票工具网关

### 8.1 模型代理

1. Authority 的产品设置保存无密钥模型配置、模型能力、引用和原 Work 的已选配置；管理员通过 systemd `LoadCredential` 向 Authority 提供 DeepSeek Key。`LoadCredential` 的源文件可能是磁盘明文，须保护权限和备份；Runtime 与 SSH Bridge 不读取它。[systemd 说明](https://www.freedesktop.org/software/systemd/man/249/systemd.exec.html)
2. DeepSeek 官方 OpenAI 兼容入口为 `https://api.deepseek.com`，Flowmate 现有驱动为 `openai-completions`。可优先评估 `deepseek-flash`，具体模型由用户最终选择；配置上下文、输出限制、思考模式和工具调用前按实际账号及版本验证。[DeepSeek 接入文档](https://api-docs.deepseek.com/zh-cn/)
3. 每次 Provider 调用，包括父任务、子任务和压缩，在发送前将稳定 `modelAttemptId` 与原 Work / Attempt / Phase / 原生 Task / checkpoint 持久绑定；重复恢复必须查回同一 ID。Runtime 将这些身份附在受限模型请求中，Authority 校验绑定、当前授权、模型与预算，并按该 ID 事务性预约；同 ID 重试返回原预约，不重复扣减预算。
4. 改造现有 `createDurableModels`，确保实际 API Key 不到 Runtime。若 Pi SDK 要求非空 API 字段，内部占位值只用于适配，不能作为认证凭据；所有模型 HTTP 请求必须被受限本机代理截获，不能透传调用者提供的 Authorization、任意 URL 或额外秘密头。Authority 限定原模型和原阶段的工具、材料授权，受限流量、终止与背压按原请求关联；Runtime 仍是受信任的产品代码，该边界不承诺防止已被攻破的 Runtime 伪造其可访问的请求内容。
5. Authority 在向 DeepSeek 交出网络请求前持久标记 `sending`；仅能确认停在 `reserved` 且未进入 `sending` 的原尝试允许发送。恢复先查询原 ID：进入 `sending` 后若没有可确认的终态，无论实际是否到达供应商都标记 `uncertain` 并停止自动重发；若供应商返回可确认的可重试失败，按原授权和剩余预算创建新的尝试 ID。终态与原生检查点未能对齐时保留受阻，由用户明确决定后续操作，不假定流式断点可续接或只计费一次。
6. Key 失效、余额不足、限流、超时及连接中断按实际状态显示；模型调用可能发送获准发票内容且会产生独立费用。

### 8.2 工具、子 Agent 与人工决定

- Runtime 不直接读取业务原件或运行产品写工具。每个工具调用携带原云 Session、Work、Attempt、Phase、原生 Task / ToolCall、参数与子任务来源；Authority 通过现有 `DurableInvoiceGovernor`、`createInvoiceWorkToolBridge` 和受管文件服务核验工具名单、材料、用户授权及剩余预算。
- Authority 先保存原工具调用和效果状态，再执行适用工具。回执丢失查询原工具结果；同一身份携带不同参数拒绝。写入结果已确认则返回原结果，外部副作用不确定则标记受阻，不自动重放。
- 父任务可按现有规则调用只读 `invoice-evidence-checker`；其来源、子 Session / Task、工具范围和结果均附带同一 `cloudRuntimeId`。最多四个子执行，共享 Work 预算，不得再次委派或写业务数据；子报告不等于用户已经接受发票。
- Todo 补料、候选确认、拒绝和排除仍由 Authority 持久化。Runtime 中需要等待人工决定的 Task 保留原等待身份，用户操作先落产品库再唤醒；执行授权失效或 Work 已取消时，迟到决定只记录事实、不恢复执行。候选结果需要人工复核，不能自动记账。

## 9. 进度、历史与可靠交付

### 9.1 快照与观察

- Runtime 暴露按原 Session 绑定读取的原生快照、Task / Submission 状态、控制版本和持久观察版本；Authority 保存自己的产品状态版本，两个版本不互相替代。进程启动代次用于识别旧连接，代次变化不证明崩溃原因。
- 执行事件按 Session 有界推送；桌面连接断开或消费者落后时丢弃未持久化的流式片段并重读带版本的权威快照，不能把快照读取当作模型执行或自动恢复授权。
- 历史和子任务历史使用现有 `createDurableHistoryReader` 一类只读 Storage 访问，不为浏览历史打开或恢复正在运行的 Harness。每页和单条内容使用现有契约限制；用户无权访问其他 Session。

### 9.2 原生结果 Outbox

1. Runtime 从已提交的原生 Submission 终态构造持久结果意图，身份包含 `cloudRuntimeId / nativeConversationId / nativeSubmissionId`、原阶段和结果版本，并保留实际 `nativeEntryId` 与原因。`done` 必须关联真实回答条目；`unanswered`（包括尚未放置就取消的输入）允许没有 Entry，按原 Submission、终态和原因对账，不伪造条目。若原生提交成功但 Outbox 写入前崩溃，启动时根据原生已提交事实补登记原结果。
2. Runtime 将原结果交给 Authority。Authority 在产品事务内核对绑定、原授权、当前控制版本与结果来源，保存阶段观察和收件回执；重复收到完全相同的原结果返回同一回执，不新增候选、消息或重复业务效果；身份相同但内容不同必须拒绝。
3. Runtime 收到确认后标记交付完成。投递失败使用持久退避，建议最多八次，达到上限或结果超过既有大小边界后保留原结果并显示 `blocked`；用户可重试投递原结果，不重新运行模型。已经提交的结果即使执行预算结束仍可在验证原身份后补投。
4. 工具调用反馈也是跨边界事实：Authority 的原工具结果、Runtime 的原生 tool-result 和产品反馈记账需按原 ToolCall / Entry 身份修复缺失关联。未知副作用停止自动重试，不能把重复结果当作新的业务动作。
5. 本方案提供可查询、可对账、可补投的事实边界，不保证最终必达、外部操作恰好一次或模型结论正确。

## 10. 桌面工作区与材料传递

- 桌面保留本地模式，并增加明确选择的云端工作区。创建云 Work 前，用户选择本地已登记且有原件的发票、目标和获准 Prompt / Skill；完成传输后才使用云端文档引用创建 Work。云端候选复核、补料和处置始终使用云端 Work / Job / Document 身份。
- 作为同一次云端准备，导出用户实际选择的 Prompt / Skill 的 `ResourceRef`、显式版本、资源清单、正文及清单要求的文件；只接受安全相对路径并按现有 `RESOURCE_LIMITS` 检查文件、包和依赖。Authority 导入为自己的受管资源，按原请求身份与原字节处理重复和冲突，生成云端资源引用，再由现有资源服务建立并验证该 Work 的配置 / 资源快照。传输中断、文件缺失、版本变化或依赖不可用时保留未完成状态并阻止 Work 受理，不读取桌面绝对路径或用新哈希替代原内容校验。
- 从本地受管数据层导出原始材料、解析页面及来源元数据，不能把仅返回图片的 `read_document_original` 当作原 PDF 或全部解析资料；传输字段不使用本机绝对路径。Authority 根据现有 prepared-invoice / Voxel51 规则登记自己的文档、版本和 artifact ID，并将证据引用映射到云端身份，页面、块和引用内容保持一致。
- 每份材料从桌面经已认证 SSH 分块发送，建议每块最多 256 KiB、每份最多 32 MiB；同时保留已有原件最多 10 MiB、对应来源的 JSON / 元数据上限。发送前按工作区持久记录原上传 ID、原 `DocumentRef` 和必要状态，不把大文件或密码写入桌面草稿；超过限制、源文件缺失或版本变化时阻止创建 Work。
- Authority 完整接收、校验并发布材料后持久化云端引用及原上传回执。回执丢失先查询原 ID；未完成时以同一 ID 从原受管资料重新传送，核对已接收内容和完整原字节，不实现无证据的跨版本续传。文件发布与数据库提交的中断状态必须能按原身份恢复，不能把半份材料标为可用。
- 原票查看回传沿用现有最多 `14 MiB + 64 KiB` 的出站单帧边界；上传分块限制不作用于原票回传。显示前核对云端文档引用及类型，断线或超限不显示半张图。用户选定的资料和可见工具反馈可能发送给 DeepSeek，界面需明确这一点。
- Windows 绝对工作目录不是 ECS 工作目录；云端只使用受控目录或空目录。现有 Personal Agent 的 Extension 尚无 Durable 阶段适配，不因上云绕过约束。

## 11. 未来实施顺序和需要修改的边界

以下是**以后实施**时的交付顺序；不是本轮授权执行的操作。

| 阶段 | 主要涉及位置 | 本阶段交付 |
| --- | --- | --- |
| 1. 契约、身份和迁移 | `packages/contracts/src/durable-runtime.ts`、`personal-agent.ts`、`durable-run.ts`、`personal-context.ts`；`packages/core/src/storage/migrations/`、`repositories.ts` | 云端运行时身份、授权 / 请求 / 控制 / 结果契约；Session 和原生 ID 作用域迁移；旧本地数据兼容。 |
| 2. Authority 与网关 | `apps/host/dispatch.ts`、`apps/composition.ts`、`apps/personal-agent.ts`、`packages/core/src/personal-agent/`；新增云端接口 | 业务服务可独立持有授权与数据，代理 DeepSeek、工具、子任务及结果收件；产品意图和回执可恢复。 |
| 3. Runtime Router / Session | `packages/runtime-durable/src/runtime.ts`、`models.ts`、`storage.ts`、`history.ts`；新增云执行入口 | 每 Session 独立 SQLite、Pi Harness 与完整端口、队列控制、跨进程回调、单写入者和启动核对。 |
| 4. Lifecycle 与 Outbox | `packages/core/src/personal-agent/coordination.ts`、新 Runtime 生命周期 / 交付组件 | 持久等待、唤醒、原身份恢复、进度投影、工具回执修复、结果八次有界补投及人工重试。 |
| 5. 材料与桌面 | `packages/data/src/documents.ts`、`packages/core/src/storage/file-store.ts`、`packages/contracts/src/invoice.ts`、`apps/desktop/main/`、`apps/desktop/renderer/src/personal-agent.tsx` | 受控 SSH、工作区隔离、材料上传 / 回执、云端查看与复核；本地流程不变。 |
| 6. 云端准入与预算 | `packages/core/src/personal-agent/admission.ts`、`coordination.ts`、子任务及快照消费者 | 云端两个 Work 的有界并发、第三个排队、120 秒默认及 24 小时上限；不改变本地既有默认。 |
| 7. Ubuntu 运维与文档 | Linux 服务入口、资源布局、未来公开文档 | 两个非 root systemd 服务与受限 SSH Bridge、凭据、备份与恢复说明；不把 Windows 安装包当作 Linux 包。 |

## 12. 未来验收矩阵

1. **身份与兼容：**旧本地 Work 不迁移且可读；两个云 Session 即使生成同一原生数字 ID 也不会串会话、阶段、子任务或工具结果；选择云端后失败不回落本地。
2. **提交与控制：**分别注入 Authority 已提交 / Runtime 未收到、Runtime 已受理 / Authority 回执丢失、同 ID 不同内容、重复 abort 与迟到取消；验证原输入快照与控制后队列可分别恢复，队列编辑 / 重排与放置竞争时按版本拒绝，不移动内部 write；只关联原请求，不产生第二个意外任务。
3. **执行与调度：**两个云 Work 可以各自推进，第三个排队；长任务不阻塞查询、停止及另一获准 Work；同一 Session 不并发接管，同一根不能有两个 Runtime 控制者。
4. **恢复与等待：**在 native checkpoint、原生提交、唤醒意图及工具反馈的各提交窗口分别终止 Authority 或 Runtime；恢复前验证原授权，等待、事件丢失、到期、停止未确认和撤销后迟到 wake 均符合原状态。
5. **模型与工具：**Runtime 无法读取 API Key / 产品目录，未经授权无法调用模型或工具；桌面发送通用 Host 命令、跨工作区请求及未授权模型 / 工具请求均拒绝。模拟 401、402、429、503，在模型预约后、标记 sending 前后和首个流片段后分别终止进程；恢复查询原 modelAttemptId，未知发送不重发，验证模型预算、流式终止与不重复外部写入。
6. **结果交付：**原生完成后 Outbox 未登记、Authority 已入库但 ACK 丢失、重复投递、超过大小限制和八次重试耗尽；覆盖有回答 Entry 的 `done` 与无 Entry 的 `unanswered` / 排队取消。结果可按原身份补投但不会再次执行模型或重复生成候选。
7. **材料与桌面：**10 MiB 原件、解析页块和来源映射、上传中断与原回执查询、内容冲突、最大合法原图回传；已选 Prompt / Skill 文件、版本、依赖和原字节一致，资源传输中断或缺失时不受理；桌面关闭后云端继续，重连恢复已提交状态，人工复核只作用于云工作区。
8. **预算与子任务：**云端默认 120 秒、24 小时边界及超限、本地原上限、运行中离线计时、人工作业等待、父子共享预算和四个子任务名额。
9. **Linux 安全与运维：**SSH 主机公钥错误、非授权账号 / socket 访问、systemd 凭据缺失、两个服务独立重启、磁盘写入失败、冷备份及成对恢复；真实 ECS 单点和非自动释放的试用计费须明确。
10. **工具链：**未来实施时运行项目类型检查、针对性单元 / 集成测试和 Windows 桌面 E2E；非平凡代码或行为配置通过验证后按用户现行规则执行 OCR 委托审查。真实 DeepSeek / ECS 测试须在用户后续授权的隔离环境进行，可能计费。

## 13. 运维、备份和限制

- 云主机持续在线是业务 Authority 与 Runtime 均能推进的前提。systemd 重启和本地 SQLite 不等于云平台自动迁移、高可用或跨地域容灾。
- 备份需要作为一组成对处理：禁止新受理并安全暂停原执行，确认未决外部效果状态，关闭 / 静止两个控制者，保存 Authority 数据库及受管文件、所有 Runtime Session 数据库和绑定 / Outbox；在隔离目标验证两侧身份和回执，再恢复运行。仅复制某一数据库或运行中的 SQLite 主文件不能证明一致恢复；模型及 SSH 私钥单独管理，不随普通业务备份扩散。
- 版本升级前核对跨进程协议及 SQLite schema；不兼容时暂停云端新受理，保留既有 Session 和未投递结果，按成对备份与兼容策略恢复。禁止以删除检查点或改分配执行位置绕过失败。未来构建和部署不得打包、上传本地 `docs/plans/` 中含服务器密码的方案文件。
- 现有试用资源、网络、安全组、系统服务、SSH 密钥、模型 Key / 余额、Pi Durable 独立存储及完整真实恢复尚未验证。费用、余额、资源状态与 DeepSeek 模型价格均以实施时实际信息为准。

## 14. 主要依据

- Flowmate：[Personal Agent 说明](../public/personal-agent.zh-CN.md)、[应用组装](../../apps/personal-agent.ts)、[Durable 端口](../../packages/contracts/src/durable-runtime.ts)、[协调器](../../packages/core/src/personal-agent/coordination.ts)、[模型适配](../../packages/runtime-durable/src/models.ts)、[历史读取](../../packages/runtime-durable/src/history.ts)。
- OpenDot：[云端部署](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/personal-agent/cloudflare-deployment.md)、[会话归属与结果](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/personal-agent/session-ownership.md)、[工具执行](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/personal-agent/tool-execution.md)。
- 平台：[Bun Unix socket](https://bun.com/guides/http/fetch-unix)、[systemd 凭据](https://www.freedesktop.org/software/systemd/man/249/systemd.exec.html)、[DeepSeek API](https://api-docs.deepseek.com/zh-cn/)、[ECS 试用](https://help.aliyun.com/zh/ecs/user-guide/ecs-free-trial)。
