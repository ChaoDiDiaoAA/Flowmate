# Flowmate 同级协作与 AgentSession 优化方案

## 目标与边界

在现有发票 Work 中提供初审、用户确认、独立复核的一次交接。Windows 11 本地和云端 Work 共用同一产品规则。初审沿用现有 Agent 执行入口。master + subagent 的 `Agent` 工具、父子归属、预算和停止仍由原有链路管理。AgentSession 只调整桌面端读取。

从 OpenDot 借鉴三项行为：先确认共享内容，再由独立会话执行，最后核验原生结果并回到来源。OpenDot 参考提交为 `5b8ba1d594d26c3feed912e41ceb327a3085cf55`。Flowmate 用 Work 和逐票详情承载协作，复核仅输出供人判断的建议。

## Personal Agent

- 初审 Attempt 已确认结束、Work 开放且候选可追溯到该票已结算的初审 Phase 时，用户可以在票据详情预览复核材料。材料只含票头字段、值来源和每字段至多一条同票证据，序列化后最多 8 KiB。
- 逐票读取通过显式 `includePeerReview` 返回预览或原复核状态。`invoice_work_continue` 的可选 `peerReview` 携带票据、revision、候选、来源 Phase 和确认内容。产品库重新生成预览并直接比较。同一事务提交确认、复核 Attempt、唯一 Phase 和共享内容。重复请求恢复原回执。同一候选版本只受理一次。
- 复核 Conversation 以 `participant: 'reviewer'` 区分。模型只收到当轮已确认内容和固定复核指令。复用 Work 已绑定模型、累计预算和调度名额，最多一次模型请求，工具列表为空。复核期间继续、补充和处置返回忙碌，停止与取消沿用现有入口。
- 本地核对原生 Submission 和答复 Entry 后结算。云端经 Authority 授权、Runtime 唤醒和 outbox 投递，并核对 Work、Item、角色、Attempt、Phase、Conversation、Submission 和 Entry。来源失效时拒绝派发，过时结果从当前票据建议中撤下。未知派发结局保留原记录待核对。
- Schema 28 增量保存复核授权和来源。Durable 绑定将旧记录解释为初审角色。桌面、Windows 服务与云端组件用配套版本上线。核对使用 ID、revision 和直接比较。

## AgentSession

在最新历史刷新入口合并输入台账读取，按 Host epoch、Session 和选择序号丢弃旧响应。历史向前翻页省去台账读取。Host 恢复时重读现有会话，按原 Run ID 核实状态和停止回执。读取失败保留最后一次确认的数据与草稿。原输入投递和断线停止仍由现有运行时处理。

## 验收

1. 用受控模型验证确认前零复核调用、确认后一次只读调用、错误预览被拒绝、回执重试及建议原位展示。
2. 用隔离云 Runtime 验证重启、待投递结果、错角色拒绝、重复回执和一次展示。配套真实云服务和 Windows 11 服务另做生命周期验收。
3. 验证 AgentSession 重连、分页和原 Run 归属，回归输入队列、Fill、原生历史、子代理和 Schema 27 升级。
4. 运行类型检查、桌面构建、定向测试和 OCR 委托审查。桌面测试产物写入临时目录。
