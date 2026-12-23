# Personal Agent 与 AgentSession 长任务连续性方案

> **本文是实施方案，本轮只创建此文档。** 未修改应用代码、运行测试、安装服务、连接服务器或部署。方案中的目标和验收条件均为拟实现行为，不代表当前已经具备或通过验证。
>
> 依据：Flowmate 当前检出 `df00a53`；本机 OpenDot 检出 `5b8ba1d`。实施前应重新核对源码、数据库版本和运行状态。本文位于被 Git 忽略的 `docs/plans/`，仅保存在本地。

## 1. 目标与已确认边界

在保留 Flowmate 现有产品 Work、授权和运行环境的前提下，借鉴 OpenDot 的会话与执行分离、原任务恢复和结果回读：

1. **Personal Agent 是主要适配对象。** 云端 Work 在桌面退出或断网后由现有云端 Authority、Runtime 继续；本地 Work 在已启用、运行中的 Windows 后台服务内继续。两者都在原 Work 中恢复进度和结果。
2. **桌面动作和浏览器读取支持原工具等待。** 工具先保存待确认的原提案；批准、拒绝或进程重启后处理同一个原生 ToolTask，不重新提交原用户输入。
3. **同一 Work 的其他发票继续。** 一张发票等待审批时，其他符合条件的发票依次推进。一个 Work 同时最多有一个非等待中的发票阶段；已决定的等待阶段在当前活动阶段结束或进入等待后优先恢复。
4. **审批等待计入原时限。** 不暂停、不重置 Work 的墙钟时间预算。到期后停止原尝试，显示超时并要求新的显式授权；批准不自动扩大模型、工具、反馈或时间预算。
5. **AgentSession 只优化观察与恢复视图。** 保留桌面连接断开时停止其前台运行的现有语义，不迁移到 Pi Durable，也不承诺进程重启后从检查点续跑。

本方案只覆盖现有 Windows 桌面动作与浏览器读取两类工具审批。发票候选接受、拒绝和排除仍由现有业务复核流程负责。保留现有浏览器工具与桌面工具的配置互斥、默认关闭、每次确认、目标校验和不自动记账的边界。

## 2. 已核对的现状

| 对照项 | OpenDot 参考行为 | Flowmate 当前实现与缺口 |
| --- | --- | --- |
| 页面与执行 | Cloud Session 的页面断开只结束订阅，重连读取服务端状态；它的云执行依赖 Cloudflare 运行环境。 | 云端 Authority 与 Runtime 已分进程运行，Runtime 有保存的唤醒和结果投递；Windows 服务模式已有后台 Work 与客户端分离。不能将 Cloudflare Alarm 当成本机 Windows 能力。 |
| 身份与阶段 | 原生提交、工具任务、审批和结果都按原会话归属核对。 | 一个 Work 绑定一个产品 Session；`freezePhase` 限制每个 Attempt 只有一个未结束 Phase，`linkPhase` 将 Phase 绑定到该 Session 的单个原生 Conversation。 |
| 工具审批 | 参考实现将工具意图和审批绑定，等待决定后恢复原 ToolTask；效果不确定时阻塞。 | `desktop_propose_action` / `browser_request_read` 当前成功后终止该轮，只有原 Phase 结束后才允许决定。桌面界面的 **Approve and continue** 一次点击会先保存决定，再发送继续 Work 命令；这不是原 ToolTask 等待。 |
| 结果与历史 | 云端结果通过持久投递及回执回到原产品会话；重投核对原结果。 | 已有云端 Native Result outbox、Authority 收件和回执，以及按原生 Entry 读取的 Work History。当前收件、历史和队列路径主要假定一个 Work 对应一个原生 Conversation。 |
| 桌面与浏览器安全 | OpenDot 的私有产物示例不等于 Windows 桌面操作的幂等协议。 | 桌面批准绑定具体动作、目标和当前连接；浏览器批准绑定具体目标。断开会撤销本机连接授权；已派发或读取结果不明时不能安全重放。 |
| AgentSession | 会话读取与服务端执行是不同职责。 | Windows 服务将 AgentSession 的交互式运行归属于桌面连接；断开时准备停止并核对停止回执。重连已有 Host epoch、会话历史与输入台账，但需要保证视图按原身份重新对齐。 |

源码依据：[OpenDot 会话连续性](../../../agent-learn/agent/OpenDot/docs/personal-agent/session-continuity.md)、[OpenDot 工具审批等待](../../../agent-learn/agent/OpenDot/apps/cloud-agent/src/approval-waits.ts)、[Flowmate Work 协调](../../packages/core/src/personal-agent/coordination.ts)、[Durable 工具适配](../../packages/runtime-durable/src/tools.ts)、[云端结果接收](../../apps/cloud-native-result-receiver.ts)。OpenDot 的测试与真实部署边界以其文档为准，不借用其测试结果证明 Flowmate 行为。

**关键限制：** Pi Durable 的同一 Conversation 在一次生成及其工具轮次结束前保持 busy；后续输入进入队列，不能借该队列继续处理其他发票。要同时保留原 ToolTask 等待并继续其他票，必须隔离逐票原生执行上下文。

## 3. 目标结构与数据归属

```mermaid
flowchart LR
  UI[Windows 桌面] -->|命令 / 只读快照| A[本地服务或云端 Authority]
  A --> W[一个产品 Work 与 Session]
  W --> C[一个当前 Attempt / 共享预算]
  C --> P1[发票 A 的 Phase]
  C --> P2[发票 B 的 Phase]
  P1 --> N1[原生 Conversation A\n原 ToolTask 等待审批]
  P2 --> N2[原生 Conversation B\n当前可运行阶段]
  N1 --> R[原生结果与回执]
  N2 --> R
  R --> A
  A -->|原 Work、逐票状态与历史| UI
```

### 3.1 逐票 Conversation

- 一个 Work 仍有一个产品 Session 和一个当前 Attempt；不为每张票创建新的产品 Work、AgentSession 或云端 Runtime。各票 Conversation 位于同一个 Work 对应的 Durable 存储中，按 `workId + sessionId + itemId` 绑定。
- 新建逐票 Conversation 使用 Pi Durable 的 `ownerless` Conversation，并由产品 Phase 的原始归属管理；现有只读证据子 Agent 仍保留自己的 task-owned 子 Conversation 和原有四个子执行额度。由于逐票 Conversation 不在原根 Conversation 的原生子树中，停止、恢复、历史和状态读取必须按产品归属显式遍历它们，不能假定根 Conversation 的 abort 已覆盖全部票据。
- 扩展 `flowmate.runtime.binding` 到新版本，增加 `itemId: number | null`：旧值迁移为 `null`，表示旧根 Conversation；新逐票值为该 Item ID。旧 `workId / sessionId / attemptId / requestKey` 语义不变。创建和查找逐票绑定必须在原生提交线内序列化；同一 Work、Item 重试应找到原 Conversation，而不是新建另一份。
- `invoice_work_phases` 继续保存该阶段的 `native_conversation_id` 与 `native_submission_id`。新逐票 Phase 不再用其 Conversation 覆盖产品 Session 的旧根 `durable_conversation_id`。产品侧根据原 Work、Attempt、Phase、Item 和原生绑定核对所有者；已有根 Conversation 与历史保持可读。
- 新票首次进入模型时使用现有冻结的 Work 目标、当前票证据、授权输入、资源及预算构建上下文；不把其他票的模型输出伪装成该票事实。以后该票的新 Phase 复用其 Conversation。旧根历史保留单独读取入口，不搬移或重写旧 Entry。

### 3.2 阶段调度与状态约束

现有“每个 Attempt 一个未关闭 Phase”既保证一次只推进一个阶段，也避免并发重复消费授权；直接删除会破坏预算和恢复。拟将约束缩小为：

- 一个 Attempt 中，同一 Item 最多一个未关闭的新 Phase；多个不同 Item 可有未关闭的等待 Phase，但最多一个新 Phase 处于 `active`。使用产品数据库事务和条件更新执行准入；不新建文件锁或摘要机制。
- 下一数据库迁移在现有 Phase 记录上增加调度状态：旧数据为 `legacy`，新数据为 `active`、`waiting_approval` 或 `ready`；终态仍以原有 `closed_at` 和运行事实为准。以当前目录中的 `025_browser_reads.sql` 为基线，实施时核对后使用下一迁移编号，并给未关闭新 Phase 建立必要的单活动、单票约束。
- 新 Phase 先处于 `active`。只有原生工具意图、产品提案及归属均已确认保存，才能转为 `waiting_approval` 并释放活动名额。审批决定持久化后转为 `ready`。调度器先按 Phase ID 顺序选择最早的 `ready`，没有 `ready` 时再按现有规则选择下一张符合条件的票。
- 产品侧在同一个写事务中核对没有其他 `active` Phase，再将选定的 `ready` 条件更新为 `active`；其他并发唤醒只观察该结果。若原生意图和产品提案的跨库确认尚未完成，保持原活动名额并先对账，避免在中间态启动另一票。
- 恢复时重建调度资格，并在模型请求、工具执行和 `ready → active` 的入口复核当前归属与预算；不能让 `Harness.resume()` 绕过单活动规则。旧 `legacy` Phase 未结清前沿用旧规则，不能与新阶段混成两个活动阶段。
- 本地产品库和原生存储共享现有数据库协调器；云端 Authority 与 Runtime 是两个存储边界，不假定跨库原子事务。若提案与原生记录之间发生中断，只按原 ID 查询和核对；归属或结果无法确认时保持受阻，不创建替代 Phase。

## 4. 原工具等待与恢复

### 4.1 一次模型工具调用的流程

新逐票 Phase 在冻结的 Phase basis 中标记新的等待语义；缺少该标记的旧 Phase 继续使用原工具行为。复用现有工具名称和产品提案/执行实现，避免新增用户配置：

1. 模型调用 `desktop_propose_action` 或 `browser_request_read`。原生 ToolTask 和参数先由 Pi 保存；产品侧在现有工具执行器内完成目标解析和提案落库，得到原 `proposalId`。提案提交继续受原单工具期限约束。
2. Durable 适配器对新语义不再在提案成功后返回 `control: terminate`。它核对原生 Task、已保存的产品工具调用和提案，将此 Phase 标记为等待，并在**原 ToolTask**内等待用户决定。运行中的等待可持有内存 promise；该方案不声称 Pi 原生 Task 已变为 `sleeping` 或进程可像 Cloudflare Durable Object 一样自动休眠。
3. 用户决定仍先写产品数据库和原决定回执。批准或拒绝使原 Phase 成为 `ready`；协调器按第 3.2 节重新分配活动名额。等待器对原决定进行只读查询：决定变更可通过现有协调唤醒及时处理，未收到通知时每 5 秒检查一次原记录，直到决定、取消或原 Work 时限。重连和查询不提交输入。
4. 拒绝时，原工具向模型返回被拒绝的结果，不执行外部动作。批准时，原 ToolTask 通过 Pi `api.executeTool()` 调用内部 `desktop_execute_approved` 或 `browser_read_approved`，使用固定的嵌套调用 key 和原提案身份；这些执行工具在新模式下只允许工具调用，不单独提供给模型。嵌套任务的产品执行与结果沿用现有工具校验和回执。
5. 将嵌套结果作为原模型工具调用的结果返回，原生生成继续。中途关闭或重启时，Pi 对原 ToolTask 的安全重入按 memo、原提案和固定嵌套 key 找回原记录；已确认的结果直接回读，不再产生新提案或重复派发。

当前 `ToolExecutor` 默认单工具超时为 10 秒，具体值可由原预算覆盖。等待人决定不得把这个执行器计时器延长成新的工具调用：提案和实际执行分别保留各自现有的工具期限，等待阶段只受原 Work 剩余时限和取消信号控制。云端不依赖一个永久 RPC 连接保持提案；短请求失败时按原身份重查。

### 4.2 需要同步的校验

- 调整产品提案视图：对新语义，已确认的原提案在 Phase 未关闭且 ToolTask 仍等待时即可决定；旧 Phase 仍按原先“Phase 已结束”的条件处理。新语义的批准是继续原工具的授权，界面不再额外发送 `invoice_work_continue`。
- 扩展 Durable 工具调用溯源，核对嵌套执行 Task 的所有者确实是该原 ToolTask，并沿其父链验证原 Generation、Conversation、Work、Attempt、Phase 和 Item。嵌套任务有自己的原生 Task ID 和产品 ToolCall，不得伪造第二条模型消息。
- 对新模式，沿用已保存的桌面或浏览器工具配置：模型只看到请求工具，实际执行工具保留在 Conversation 的内部工具集合中，允许工具调用但拒绝未经原等待工具授权的直接调用。同步阶段指令和工具描述，使模型知道一次请求会等待决定并返回执行结果；旧 Phase 的工具可见性和指令不变。嵌套执行从已核对的父任务与提案取得批准身份，不改写冻结的 Phase basis。
- 批准或拒绝会使 Item revision 由提案时的版本前进。恢复原 Phase 时，以原冻结版本、同一提案的已保存决定及其版本变更共同核对，不修改原 Phase basis；若该票在决定后又有其他变化，则使提案失效。其他票推进导致 Work revision 变化时，界面刷新原提案并让用户重新确认，不静默重发冲突决定。
- 现有预算核算将“产品工具成功、原生反馈尚未提交”视为需要对账。对已验证为等待审批的原提案，允许其他票继续并保留其待完成状态；对嵌套执行按实际调用计数，最终模型反馈按实际原生结果计入，不能重复计费或绕过上限。
- 优先复用现有业务 ID、版本和对动作、目标、原参数的直接比较。**不新增哈希计算、摘要、指纹或以哈希为基础的机制。**

### 4.3 中断与外部效果

| 场景 | 处理 |
| --- | --- |
| 等待中关闭桌面 | 只结束客户端连接；原提案和原工具身份保留。云端继续运行，本地取决于 Windows 后台服务。 |
| 原工具等待时服务重启 | 恢复原 Work、Attempt、Phase 和 ToolTask；重新读取已保存的决定。若原预算已耗尽则走超时停止，不重新提交输入。 |
| 批准已保存但 Windows 连接断开、尚未派发 | 原决定保留，但连接级授权失效。重连后用户明确重新确认同一目标和动作，再绑定当前连接；不生成第二个决定回执。目标或页面已变化时使旧提案失效，并要求重新观察和提出。 |
| 派发已开始但回执丢失，或浏览器读取结果无法确认 | 保留 `unknown` / 受阻事实；不得自动再次派发或读取。用户检查原应用或页面后才能发起新的操作。 |
| 取消、超时、撤权后收到迟到决定或唤醒 | 按原 Attempt、Phase、Task 和当前授权拒绝恢复；原取消或超时结果不得被后来的决定覆盖。 |
| 浏览器读取已完成后撤销授权 | 沿用现有结果交付校验，不能把失效授权下的页面内容作为新的模型反馈；页面内容始终是非可信工具数据。 |

### 4.4 内部接口调整

- `DurableConversationIdentity` 增加可选 `itemId`；新逐票 Phase 的提交、查询、恢复、工具溯源和跨进程请求携带该身份，省略时仅表示旧根路径。`InvoiceWorkPhaseBasis` 增加可选 `executionMode: 'item-lane-approval-v1'`；缺省表示旧语义。
- 为等待器提供按原提案读取的内部只读接口：`readApprovalWait({ workId, sessionId, attemptId, phaseId, requestId, itemId, nativeConversationId, nativeTaskId, proposalId, kind })`，其中 `kind` 为 `desktop` 或 `browser`。返回已核对的 `waiting / approved / rejected / invalidated / unknown` 和已保存决定身份；不存在、归属不符或不可确认分别报告，不把它们转换为批准。云端通过现有 Authority RPC 承载，本地直接调用同一业务服务。
- 提供按上述原身份检查并条件激活 `ready` Phase 的内部协调操作；它只改变调度资格，不自行派发设备操作。用户决定先通过现有决定接口保存，掉线重查仍使用已有原请求回执。
- 已批准但尚未派发的连接重绑使用桌面侧操作：在当前连接验证原决定、未派发状态和用户重新确认的完整目标/动作，再恢复该连接的临时授权；该操作不创建新的产品决定，也不自动执行。浏览器读取同样重新确认原目标。

## 5. 输入、结果和界面契约

### 5.1 输入队列

云端现有队列以 `workId / sessionId / attemptId` 定位单个 Conversation。新逐票模式在现有队列 owner、读取、控制和回执契约中增加可选 `itemId`；新模式必须由界面选定票据后带上该值，旧模式省略时仍指向旧根 Conversation。票据归属不明确时返回冲突，不合并不同票的 Inbox。

队列编辑、排序、Steer、取消和原回执查询仍针对选定票的原生 Submission；`requestId`、版本与已有直接比较语义保持。等待审批期间可在对应原队列追加指令，指令按 Pi 的队列语义等待处理，不因读取或重连而执行。切换票据或连接时，旧票的异步结果不得覆盖当前队列。

### 5.2 结果和历史

- 云端 Runtime 的结果扫描覆盖逐票 Conversation，继续使用已有 outbox、回执、重试与 `pending / delivered / blocked` 状态。Authority 根据 `workId + attemptId + requestId` 找到原 Phase，再验证该 Phase 的 Item、Conversation、Submission 和 Entry；不再要求每个 Phase 的 Conversation 等于旧根 Conversation。
- 单个 Runtime 数据库中的原生 Submission ID 是现有表的主键；继续复用已有 outbox 结构。跨 Runtime 的核对仍包含原 Runtime 身份。回执丢失重投同一结果并返回原回执；不能把投递成功解释为用户已读。
- 扩展 `PersonalHistoryTarget` 以支持 `{ workId, itemId }`，并在对应结果标明 Item；原 `{ workId }` 继续读取旧根历史，原 `{ workId, childRunId }` 继续读取子 Agent 历史。每个 Conversation 保留自己的 Entry watermark 和分页游标，不把不同 Conversation 的 Entry 误当成一条连续历史。旧请求的响应不额外加入旧客户端不认识的字段。
- Work 时间线继续展示已提交的业务事实并链接到相应 Item 的原生历史；不为这次适配创建第二套聊天消息库。证据子 Agent 的原父 Phase 可位于逐票 Conversation，仍须核对原 Item 和父工具归属。云端 Runtime 与 Authority 的分别读取不保证跨库原子快照，界面以各自已确认的事实呈现，并在读失败时显示未知。

### 5.3 重连与展示

- Personal Agent 打开或恢复连接时，从当前 Work 重读业务状态、各票等待/就绪事实、结果投递与所选票历史。现有 Host epoch、云端 generation / revision 和请求 token 用来丢弃旧连接或旧票的响应；实时流片段只用于展示，不能替代已提交历史。
- 至少区分运行中、等待批准、决定已保存但等待活动名额、设备或连接不可用、效果未知、超时、已停止和结果投递受阻。未能读取状态时显示不可确认，不显示为已完成或空队列。
- AgentSession 的 Host 重新就绪后，对当前原 Session 查询历史、输入台账和原 Run 状态，沿用现有 epoch 与请求序号防止旧响应覆盖；保留草稿和不明回执，不重新发送用户输入。服务连接断开仍按现有逻辑停止并确认所属前台运行。

## 6. 兼容、部署和实施顺序

1. **契约与存储。** 扩展逐票身份、Phase basis、调度状态、历史和云队列的可选 Item 身份；新增下一数据库迁移和 Durable Binding 版本迁移，并同步迁移注册、数据库维护和服务版本对数据库版本的校验。旧记录缺省为旧模式，旧 Phase、审批和原生历史不重写。严格 schema 的本地桌面、云 Authority 与 Runtime 需要使用配套版本。
2. **运行时与协调。** 将单根查找、提交、恢复、停止和结果扫描改为按原 Phase 对应的逐票 Conversation；实现单活动调度和共享预算校验。先让已有旧阶段结清，再为新阶段使用逐票模式。
3. **工具等待。** 实现第 4 节的两类原 ToolTask 等待、决定读取、嵌套执行和精确恢复；保留旧审批入口及 KimiCU、浏览器连接的现有信任边界。
4. **结果、队列和界面。** 改造云端接收校验、逐票历史与队列定位、重连刷新和用户可见状态；同步旧 Work 与 AgentSession 的回归覆盖，并更新受影响的 Personal Agent 产品说明。
5. **运行验收。** 用隔离的本地与云端模拟环境验证后，再在已有授权的 Windows 服务和云服务环境验证真实生命周期。本文不执行服务安装、远程登录、发布或部署。

升级时先停止相应执行者，按项目现有备份与升级流程保护业务数据库及原生存储，再使用匹配版本启动；确认恢复原 Work 和旧历史后才能继续工作。迁移、绑定版本或云端协议变化后，不能假设旧二进制可直接回滚读取新数据。若版本、原记录或恢复结果不匹配，应保持受阻并保留原数据。

## 7. 后续实施的验证计划

以下是未来实施后的验收，**本轮没有运行这些测试**。优先扩展已有测试和测试夹具，使用受控模型、临时数据库与临时桌面样例；不得覆盖现有未跟踪截图。

| 验收场景 | 必须断言 |
| --- | --- |
| 逐票调度 | A 等待审批时 B 可推进；同一 Work 任意时刻最多一个非等待 Phase；同一 Item 不重复创建未关闭 Phase；A 决定后按原 Phase 优先恢复。 |
| 桌面审批 | 保存提案后重启运行时，再批准或拒绝；Work、Attempt、Phase、Conversation、Submission、原 ToolTask 和提案身份不变，原输入及动作不重复。 |
| 浏览器审批 | 原工具等待时继续其他票；批准后只读取选定页面一次；结果作为不可信工具数据；撤权、目标变化和不确定读取不会自动重放。 |
| 丢失通知及回执 | 决定先落库但唤醒丢失时按原记录恢复；云端结果回执丢失重投原结果，Authority 返回原回执，界面只展示一次。 |
| 跨库中断 | 原生 Conversation 已创建、产品 Phase 尚未绑定时重启，重新核对并绑定同一个 Conversation；任何不匹配均受阻，不再分配另一份。 |
| 时限与取消 | 等待消耗原 Work 墙钟时间；到期、取消、撤权和迟到决定不能启动原动作或恢复已停止 Attempt。 |
| Windows 连接变化 | 未派发时重连并重新确认目标；派发可能发生后断线保持 `unknown`，不得自动重放；桌面关闭时其他不依赖交互桌面的工作保持其已确认状态。 |
| 历史、队列与旧数据 | 不同票的队列、分页和历史不串票；旧根历史、旧审批、旧未结束 Phase 可读取并按旧路径结清；升级迁移失败不损坏原数据。 |
| 版本与子任务归属 | 批准后的预期 Item revision 增量可恢复原 Phase；该票随后发生其他变化时不能派发。另一票的更新不改变原提案身份；证据子 Agent 仍归属于其原票及原 Phase。 |
| AgentSession 回归 | 原桌面连接断开仍停止所属前台运行；重连读取原 Session / Run / 输入，不重发；原 Fill 桥、输入队列和历史迁移不回归。 |
| 授权与预算 | 原 Work 时间、模型、工具和反馈预算跨逐票 Phase 共同生效；等待中的已验证提案不产生虚假的反馈缺失，也不放宽预算。 |

重点复用 `tests/runtime-durable/` 的运行时、工具恢复、云存储与唤醒测试，`tests/core/application/` 的 Personal Agent、云桥和浏览器测试，以及 `tests/service/`、`tests/desktop/` 的服务模式与界面测试。实施完成后按项目现有脚本运行对应单元、集成和桌面 E2E 检查，并记录实际通过、失败和跳过结果。

独立进行 Windows 11 实机验收时，区分“窗口关闭但后台服务仍运行”“服务进程重启”“电脑休眠或关机”和“需要交互桌面的步骤”；云端验收还需覆盖真实云服务、网络断开与恢复。模拟模型或本地进程测试不能替代真实 Windows—云端联调，也不能证明第三方财务软件完成了业务操作。

## 8. 保证与限制

- 接受回执确认后，关闭 UI 本身不应重新提交任务；能否继续仍取决于对应服务、模型、凭据、授权和剩余预算。
- 本地电脑睡眠、关机、服务停止或用户桌面不可用时，本地任务无法继续执行；云端无法替代当前 Windows 交互桌面。
- 原检查点恢复可能重新发起模型请求并产生费用；外部桌面动作和浏览器读取没有通用的“恰好一次”保证。
- 页面断线期间的流式片段不保证逐帧补放；回读以已经提交的业务记录和原生历史为准。
- 默认约两分钟的 Work 总预算和默认约十秒的单工具期限是当前源码默认值，实际受已冻结配置影响；本方案不修改默认时限。
