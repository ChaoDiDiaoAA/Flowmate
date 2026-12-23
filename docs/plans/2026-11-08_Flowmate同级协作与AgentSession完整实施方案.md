# Flowmate 同级协作与 AgentSession 完整实施方案

## 1. 目标与产品边界

Personal Agent 在发票 Work 内增加可选的「初审 → 用户确认 → 独立复核」。Windows 11 本地 Work 和云端 Work 同步支持。初审和复核各自使用独立的 Pi Durable Conversation，复核结果回到同一张票，由用户判断是否采纳。现有 master + subagent 模式仍使用原有的 `Agent` 工具、父子归属、准入、共享预算与停止语义。Pi AgentSession 这条线只优化桌面端对历史、输入台账和 Run 状态的读取。

借鉴 OpenDot 的显式确认、独立会话和原生结果回投。首版固定一次只读复核，在现有发票 Work 详情操作。使用现有工作区、授权和调度模型。Windows 交互仍由现有桌面桥接和审批处理，Unix socket 仅用于已有云端组件通信。[OpenDot 确认准入](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/src/bot-groups/discussion-work-store.ts#L244) · [OpenDot 结果回投](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/src/bot-groups/handoff-store.ts#L1235)

## 2. Personal Agent 使用流程

1. 初审 Attempt 已确认结束，Work 仍开放，票据待处置，当前候选可追溯到同一票已结算的初审 Phase 时，票据详情提供 **Invite reviewer**。不符合条件时显示具体原因，例如初审未结束、候选没有可靠来源、原材料或授权失效。
2. 预览列出模型实际收到的内容。只包含票头字段、字段值和状态、值来源，以及每字段至多一条同票证据摘录。证据核对文档 ID、版本和解析产物，序列化的共享内容最多 8 KiB UTF-8。来源不符或超限时拒绝受理。查看和关闭预览均只读取数据。
3. 用户点 **Confirm and run review** 后才受理。复核期间，继续、补充和票据处置返回忙碌，草稿保留。用户可通过原入口停止 Attempt 或取消 Work。
4. 结果核验后，在同票详情显示建议和来源 Phase。候选、票据 revision 或授权变化后，旧建议不再作为当前结果展示。停止请求已受理但原生停止未确认时继续显示待核对。复核结论不写入候选、Todo 或业务处置。

## 3. 接口、存储与执行

### 3.1 预览与确认回执

- 在逐票读取 `invoice_work_get` 的 `item` 视图增加可选 `includePeerReview: true`，显式请求时返回复核预览或状态。返回类型区分可复核、不可复核、待核对、已完成和已关闭。普通查询保持原响应。
- 在 `invoice_work_continue` 增加可选 `peerReview`。携带 `itemId`、`expectedItemRevision`、候选 ID 和序列、`sourcePhaseId`、已确认共享内容。Authority 核对 Work revision 和原 Attempt，重新生成预览并直接比较。确认回执、复核 Attempt、唯一 Phase 和共享内容在同一事务写入。使用原 `requestId` 恢复回执，同一请求内容变更时拒绝复用，同一候选版本至多受理一次。
- Schema 28 增量表关联 Work、票据、候选、来源 Phase、复核 Attempt 和 Phase。复用现有 Work 事务、调度名额和预算账本。身份、版本、预览和回执使用业务 ID、revision 与直接比较。

### 3.2 原生运行与恢复

- 在逐票 Durable 归属中增加 `participant: 'reviewer'`，通过 Work、Session、票据和角色定位复核 Conversation。原生绑定升级后，缺省角色仍指向原初审会话。
- 复核 Phase 以固定指令和当轮用户确认内容构造模型请求。复用 Work 已绑定的模型与剩余时限，最多一次模型派发，工具列表为空。模型请求不拼入初审或此前复核历史、记忆、队列消息、子代理上下文或普通 Work 资源提示。
- 调度和实际派发前核对来源、票据版本、Work 状态、会话授权和剩余预算。复核使用独立分支结算，不消费初审待办或补充输入。重启时按原 Attempt、Phase、请求与原生回执恢复。派发结果不明时保留原身份，等待核对，避免再次调用模型。
- 本地从原生 Submission 和答复 Entry 核验结果。云端复用 Authority、Runtime 唤醒和 outbox，核对工作区、Work、票据、角色、Attempt、Phase、Conversation、Submission 和答复 Entry 后接收回执。回执丢失时重投原结果，用户界面只展示一次。停止或撤权后的迟到结果不作为当前建议。

## 4. AgentSession 桌面读取优化

- 在 Chats 的最新历史刷新入口合并输入台账读取。以 Host epoch、Session ID、选择序号限定请求，合并重叠刷新。加载更早历史时不请求输入台账。
- Host 从未就绪恢复后，重读原 Session 已保存的历史和输入台账。对仍在跟踪的 Run 按原 `runId` 查询，核对 Session 归属、终态和原生停止回执。丢弃旧连接或旧选择的异步结果。读取失败保留最后一次确认的数据和草稿，显示待核对。
- 重连只触发读取。Pi AgentSession 的执行、Steer、FollowUp、输入回执、Fill 和服务断线停止继续走现有入口。

## 5. 实施顺序与验收

| 阶段 | 实施内容 | 验收 |
| --- | --- | --- |
| 本地复核 | 接通预览、确认事务、独立 Durable Conversation 和同票结果展示 | 确认前零调用，确认后一次调用且工具为空。变更预览内容或候选后拒绝。重复请求复用回执。结果只作建议。 |
| 云端复核 | 扩展 Authority 授权、Runtime RPC、模型派发和结果 outbox 的角色校验 | 使用隔离云环境验证重启、回执丢失、错 Work 或错 Conversation 回投、预算耗尽、停止未确认及迟到结果。确认无重复调用或展示。 |
| AgentSession | 合并桌面读取，按原 Run 恢复已确认状态 | 验证历史翻页与连续事件的读取次数。模拟切换 Session、Host 断线重连和读取失败。复跑输入队列、Fill、历史与子代理回归。 |
| 升级与发布 | 增量迁移和配套版本检查 | 验证 Schema 27 升到 28 后仍能读取旧 Work、审批和原生历史。运行类型检查、桌面构建、定向单元与集成测试、Windows 桌面 E2E 和 OCR 委托审查。 |

Windows 桌面、Windows 服务、云 Authority 和云 Runtime 使用配套版本验收。Windows 11 本地与隔离云端分别运行端到端用例，真实服务生命周期单独验收。桌面测试产物写入临时目录。
