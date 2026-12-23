# Flowmate Personal Agent 全链路评测与观测修订方案

## 目标与范围

将现有 `eval:personal` 从产品冒烟入口扩展为可复查的场景评测。一次运行结束后，应能回答三个问题：哪个发票事项完成了什么，在哪一段等待或失败，用户反馈指向哪次已提交执行。Windows 11 本机 Personal Agent 是第一阶段交付范围。代码、场景和报告继续归入 `agent-eval/personal-agent/`。`eval:smoke`、`eval:full` 和现有 AgentSession 基准维持原入口及报告契约。

当前已实现 Work 快照刷新、模型传输分段计时、候选版本到原 ToolCall 的反馈链接，以及 3 个 Host 用例和 1 个 Electron 用例。当前 `run.json` 只记录进程阶段和退出码，缺少场景版本、真实业务结果和关键证据门槛。Prompt Trace 仅保留有限的进程内记录，重启后的反馈仍可打开原 ToolCall，但无法定位已逐出的模型观测。 [现有 Runner](../../agent-eval/personal-agent/run.ts) · [Host 验收](../../agent-eval/personal-agent/personal-agent-eval.integration.test.ts) · [计时缓冲](../../packages/logging/src/prompt-trace.ts#L5) · [反馈来源](../../packages/core/src/personal-agent/feedback.ts#L47)

## OpenDot 源码对照

以 OpenDot `main` 的 `5b8ba1d594d26c3feed912e41ceb327a3085cf55` 为对照。本地源码与 GitHub 上的提交一致。OpenDot 的评测与观测分为三条独立链路。

| 链路 | 已核实的实现 | Flowmate 采用的设计 |
| --- | --- | --- |
| 隔离回归 | 版本化场景清单指定测试和必过断言。Runner 从 Git 快照构建，使用独立临时目录和合成模型。退出成功、报告有效、至少一项通过、零失败，且每个关键断言恰好出现一次并通过，才记该场景通过。另有无网络的容器路径。 [场景与断言门槛](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/scripts/evaluation/cases.mjs#L161-L201) · [本机 Runner](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/scripts/evaluation/run-isolated-regression.mjs#L87-L167) · [覆盖说明](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/scripts/evaluation/README.md) | 独立场景清单、结构化结果和必过断言。沿用 Windows 的临时用户目录、受限环境变量和回环提供方。用显式场景版本与已有 Git revision 标识基线。 |
| Host 运行观测 | 在原生 GenerationTask 上绑定输入、会话与尝试，区分准入等待、实际 HTTP 和传输前失败。原生工具回调、MCP 审批与执行回执、记忆操作各有独立观测边界。Langfuse 导出显式启用，仅发送白名单元数据，有队列、并发与超时上限。回调成功和已提交效果有各自的证据。 [模型、导出和工具边界](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/langfuse-node-observability.md#L29-L85) · [记忆观测边界](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/langfuse-node-observability.md#L127-L137) | 先建立本地可恢复的归属与证据视图，再接入可选的 Langfuse 导出。未能证明因果关系的观测保留为关联项。 |
| 原执行反馈 | 已提交的回答 Entry 绑定实际生成 Task 和观察到的 Trace。同一项目下唯一匹配时才关联远端评分。反馈落库、执行归因和远端接收分别判定。 [原回答与 Task](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/src/personal-agent/product-runtime.ts#L2354-L2375) · [唯一归因查询](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/src/personal-agent/message-feedback.ts#L93-L120) · [评分发送边界](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/langfuse-node-observability.md#L90-L110) | 保留候选版本和实际保存回执的关联，向前补足生成来源，向后按独立状态处理导出。 |
| 真实模型验收 | 有独立 live CLI 和 Playwright 配置。缺少显式配置时返回待验证。验收读取真实调用、审批、重启恢复和制品回执，报告使用经过筛选的结果。合成 HTTPS 收集端用于测试观测载荷和并发隔离。 [真实模型入口](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/scripts/test-personal-agent-live.ts#L9-L30) · [真实运行验收](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/personal-agent/bot-team-live-acceptance.md#L56-L100) · [合成收集端用例](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/tests/langfuse-node-product-http.test.ts#L171-L187) | 分别记录合成回归、外部观测接收和真实模型验收。各自使用单独的覆盖范围与通过条件。 |

OpenDot 的默认回归以合成场景断言为主，真实模型验收另行执行。Langfuse 是运行观测和评分投递的目标。Flowmate 可先用字段金标和已提交业务回执评测 Personal Agent，Langfuse 的可用性独立于本地通过判定。 [回归覆盖说明](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/scripts/evaluation/README.md) · [导出与真实验收边界](https://github.com/ChaoDiDiaoAA/OpenDot/blob/5b8ba1d594d26c3feed912e41ceb327a3085cf55/docs/langfuse-node-observability.md#L115-L125)

## 本地执行证据

### Work、Attempt 与 Phase 视图

复用 Work 轮询和现有 Timeline 投影。在同一个 Work 下按 Item、Attempt 和 Phase 组织时间线，关联已提交的提交回执、模型观测、工具结果、审批、子任务、候选版本和停止确认。Tasks 的模型诊断提供筛选和跳转。原有 Work/Item 归属、Host epoch 和页游标负责隔离旧响应。重连先回读快照及已提交记录，正在执行的观测可继续刷新。

每条记录声明证据来源。业务进度与最终效果取自 SQLite 和 Durable 已提交回执。模型、网络、工具回调描述观察到的步骤。页面分开显示「已观察到调用」「结果已提交」「结果未确认」「未采集或已过期」。一次候选保存或模型成功响应均由自己的证据解释。 [Work 刷新](../../apps/desktop/renderer/src/personal-agent.tsx#L285) · [Timeline 已提交事实](../../packages/core/src/personal-agent/timeline.ts) · [Durable 提交查询](../../packages/runtime-durable/src/runtime.ts#L1080)

### 分段计时与归属

- 在已校验的原生运行边界构建关联。业务作用域使用 Work、Item、Attempt、Phase、Run 和 Session，模型作用域另含原生 Conversation、GenerationTask 和这一次模型调用的本地 ID。模型调用重试保留不同调用 ID，同一调用内的 HTTP 尝试保留序号。已有云端 `modelAttemptId` 用于后续云端接入。使用现有 ID 和显式分配的 UUID 关联。
- 模型记录分开计量排队或准入等待、预算预留、模型调用到 HTTP 派发、HTTP 到响应头、首段可见文字和流结算。以已存在的调用点为时间起止，进程内间隔使用单调时钟，恢复后展示已提交的 UTC 事实。SDK 隐藏传输时标为不可观察。实际进入 HTTP、传输前失败、HTTP 失败、取消和结算未知保留不同状态。首段文字是本机可见输出事件，Token 与成本只有可核验的提供方用量时才填。
- 工具以 ToolCall 记录为主，分开显示执行结束、提交效果和结果投递。审批分开显示待批准、决定已提交和执行效果。独立复核、子任务回传和父任务消费、OpenViking 召回结果与上下文注入分别由各自已有证据提供。OpenViking 召回命中时，注入及实际使用各需自己的证据。对未接入的阶段显示覆盖状态，避免将缺失计为零或成功。
- 保留 Prompt Trace 内存缓冲用于进行中诊断。新增一个本地观测摘要存储，按 Run/Phase 查询，保存开始、结束和受控结果码，默认保留最近 7 天且最多 10,000 条。复用 Host 的写入队列和批量上限，观测失败可见但不改变业务结果。启动后发现未结算观测时显示未确认，通过原回执更新可证明的业务事实。过期只清理诊断详情，候选反馈与业务来源由各自的持久记录保留。观测载荷只含必要标识、时间、状态和受控枚举。 [现有模型计时入口](../../packages/runtime-durable/src/models.ts#L150) · [ToolTask 归属校验](../../packages/runtime-durable/src/runtime.ts#L661) · [子任务投递与消费证据](../../packages/core/src/personal-agent/timeline.ts#L78) · [Personal Agent 记忆读取](../../apps/personal-agent.ts#L328)

### 反馈追溯

沿用「候选版本 → 已提交候选回执 → 实际保存 ToolCall → Phase/Attempt」的链。下一跳在 Durable 已校验的 ToolTask 归属处，从 `task.owner` 与已提交 `AssistantEntry.byTaskId` 确认产生工具调用的 GenerationTask，并持久保存最小来源引用。通过确切的结果与调用绑定定位模型观测。只有已提交来源可唯一确认某次调用时才展示该次模型观测。有多次调用但来源只到 GenerationTask 时，页面止于该 Task，并标明调用归因不可用。历史记录沿用已有工具归因，能核验到哪一级就展示哪一级。 [候选回执核对](../../packages/core/src/personal-agent/feedback.ts#L47) · [生成 Task 与 Assistant Entry 校验](../../packages/runtime-durable/src/runtime.ts#L661)

现有每候选版本一票和同值重试语义继续适用。保留反馈已保存、业务执行可关联、模型观测可关联、远端评分状态四项信息。模型诊断过期、来源不全或远端不可达时仍可读取本地反馈和已有业务链接。

## 独立场景评测

### Runner 与结果

在 `agent-eval/personal-agent/` 添加显式场景清单和报告校验。默认 `bun --no-env-file run eval:personal` 跑合成 smoke。增加 `bun --no-env-file run eval:personal --suite full` 跑完整合成回归。每个场景声明 ID、版本、执行入口、超时、关键断言、预期业务结果和副作用次数。复用当前 Host 与 Electron 夹具，场景使用独立临时用户目录、独立数据库和回环模型。Windows Runner 的隔离范围是应用数据和测试配置。用例验证提供方请求走回环夹具。

首期评测材料随用例维护，包括合成发票、模拟模型响应、预期字段值和预期业务回执。文中的金标指用例内明确写出的预期字段值。Runner 用代码断言比对实测结果，首期无需真实 LLM、LLM Judge 或独立标注数据集。`cases.json` 是运行结果。合成回归验证 Flowmate 的业务执行和观测，真实模型的表现由独立 live 验收记录。

每次运行继续在 `agent-eval/personal-agent/runs/<run-id>/` 落盘。保留 Host 与桌面 JUnit。升级 `run.json` 为版本化汇总，记录 Git revision、dirty 状态、场景清单版本、Windows/Bun/SDK 版本、提供方模式、开始结束时间、测试退出码、覆盖和各场景结果。新增 `cases.json` 保存关键断言、预期与实测、证据缺口、观测与原回执引用，以及失败发生的阶段。报告在用例结束或失败时逐段写入，超时后未完成的场景记录为 `not-run` 或 `timed-out`。已有 v1 报告保持可读。 [现有入口与产物](../../agent-eval/personal-agent/run.ts)

通过需要同时满足四项条件。Runner 成功退出，报告通过 schema 校验，选中的每个必过场景及关键断言恰好一份且通过，关键业务与观测证据完整。必过场景被跳过、超时、结果未知、关键证据缺失，或产生未授权及重复副作用时返回非零。合成延迟只校验阶段归类、顺序和归属。真实模型耗时只有在同一模式、场景版本、模型和环境下才做趋势对比，并附样本数和覆盖。

### 场景与门槛

| 场景组 | 纳入 | 必验事实 |
| --- | --- | --- |
| 发票结果与原执行 | smoke | 合成发票成功生成候选，关键金额和税额与金标及原证据引用一致，候选提交一次。模拟较慢的 HTTP 和 503，确认各阶段、失败状态与业务回执一致。两个并发 Work 的观测和反馈归属隔离。 |
| 桌面进度与反馈 | smoke | 排队、运行、结果保存可查看。刷新、重连及切换 Work 不派发新模型。两版候选分别归因，旧版反馈打开原 Attempt、Phase、ToolCall。无来源的合法反馈保存为不可关联。重启后读取原回执和反馈。 |
| 业务质量与人工审批 | full | 正常发票、算术冲突、缺失字段三类场景分别核对金额、冲突、Todo 与引用证据。审批拒绝时效果为零，批准和回执重试时效果一次。核对未完成事项不会被提前归为结案。 |
| 恢复、子任务、记忆 | full | 覆盖超时、取消、请求未进入传输、执行完成但提交回执缺失和进程重启。原有状态未确认时显示未确认。验证停止及恢复不会重复提交或产生副作用。子任务投递与父任务消费分别检查。OpenViking 召回失败、命中但缺少注入证据分别呈现。 |
| 观测降级与隔离 | full | 诊断存储失败、观测逐出或导出失败时，产品回执和本地反馈仍可读取。外部发送开关关闭时无投递。白名单测试验证观测载荷排除提示词、发票文本、工具参数、截图、路径和凭据。 |

已有回归可提供场景与夹具。优先复用实际 Work 协调、审批等待、失败恢复和记忆测试，新增评测门槛只覆盖产品入口可读取的事实。发票质量门槛使用显式合成金标和提交回执。 [现有 Work 协调与恢复](../../tests/core/application/invoice-work-coordination.integration.test.ts#L385) · [审批协调](../../tests/core/application/personal-approval-coordination.integration.test.ts) · [Personal Agent 记忆测试](../../tests/core/application/openviking-personal.integration.test.ts)

## 外部观测与真实验收

- **先接导出，再验收常驻观测。** 先为指定 Personal Agent 评测运行增加显式导出入口，将本地观测投影为白名单 Trace，写独立投递回执。核对现有 Langfuse observation 适配器的输入契约，只在能用独立适配且维持 AgentSession 基准的前提下复用传输或读取能力。当前通用导出依赖 `LocalReport` 或 `TraceBundle`，Personal Agent 不伪造 AgentSession 报告。先通过合成收集端验证关联、敏感字段过滤、队列满、超时和丢弃计数。达到门槛后再评审 Host 常驻导出，默认关闭。 [Flowmate Observation 适配器](../../agent-eval/src/langfuse/otel.ts#L18) · [Langfuse 回读匹配](../../agent-eval/src/langfuse/read.ts#L45)
- **反馈评分按来源和项目投递。** 仅当候选到模型观测的归属唯一，且对应 Trace 已关联到当前目标时，发送布尔评分。目标关联使用本地连接 ID 和私有配置，不向远端写入本地原始归属标识。固定白名单、有限队列、单路发送和短超时。送达不确定时保留原状态，收到接受回执和在远端回读确认分别记录。换目标或禁用时保留本地反馈，旧目标的评分保持原归属。
- **独立 live 验收。** 用显式 `--suite live` 和单独的临时用户目录，先验证授权和指定模型，再以合成发票跑真实调用、一次批准后的受控副作用、一次重连或重启及一次结果回读。缺少配置则报告 `pending` 并返回非零，禁止切换合成模型后报通过。测试日志使用脱敏结果，关闭带真实凭据的网络 trace、截图和录屏。真实 Langfuse 回读、云端 Authority/Runtime 与实体设备分别记覆盖，不并入 Windows 本机合成通过数。云端若后续接入，分别从 Authority 回执、Runtime 观测与桥接侧确认归属。

## 实施顺序与交付门槛

1. **场景与证据先行。** 保留现有四个用例，给报告增加场景 ID、关键断言和业务证据。补足合成金标、旧候选归因和并发隔离。在同一版本连续跑两轮 smoke 和一次受控失败，确认成功、失败和证据缺失的状态都能回读。
2. **补齐本地链路。** 持久化模型摘要和精确来源，接入 Work/Tasks 时间线。再加入审批、恢复、子任务和记忆场景。Windows 11 上通过 full、schema 升级与重启兼容测试，证明旧候选仍可定位原 ToolCall。
3. **外部能力独立交付。** 先用合成收集端验证导出与评分。真实 Langfuse 接收及 live 模型验收各自保存结果，并标注未执行范围。交付时核对已有 AgentSession 评测入口和历史产物。

当前修订为方案。默认先交付 Windows 本机可恢复证据和可复查场景评测，外部导出和 live 验收作为独立阶段。
