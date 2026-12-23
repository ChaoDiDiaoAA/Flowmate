# 2026-10-09 Skill／输入触发／Subagent 与作者目录修订

状态：已实施并通过工程验收；最终同次门禁 Gate9 退出 0。此记录属于已确认完整修订计划，旧界面、HUB11、SKUI11、SKEN11、P13.1 日期和测试成绩不覆盖。

## 1. 固定实施合同

三入口为自然语言Agent Tool、Markdown Prompt Template、pi.registerCommand('subagent')；最终共用Core createSubagentTool、Executor/Recorder、Runtime native注册、managed SDK child。父子复用Pi SDK0.85.1 createAgentSession循环，各自独立会话；插件0.19.0，新增p13.2，官方CLI示例只作机制参考。不新增依赖/推理循环。

通用Agent定义packages/core/src/subagents.ts；真实pi.registerTool在packages/runtime-pi/src/extensions/subagents.ts。list_skill_resources/read_skill_resource已在employee-invoice/src/tools，READ/parallel，固定metadata和UTF-8分页(默认/上限16KiB)，校验Run归属/scope/hash；脚本读取不执行。

七Hub模块保持。createRunResourceLoader/getSkills/formatSkillsForPrompt现有name/description/location索引补formatSkillReadinessSection(ID、≤160字符description、Readiness、n/m、missing/reason)，总索引/指导≤16KiB。真实父子scope与插件核验，禁用不注入、不可用无执行路径，快照/hash及真实HTTP证明共同记录。工作区另由formatExecutionPrompt/P8投影提供；UI英文不改变作者元数据。

保留16份Skill：invoice、invoice-evidence-discovery、invoice-header-extraction、invoice-line-item-extraction、invoice-amount-reconciliation、invoice-conflict-review、invoice-missing-info-review、invoice-source-audit、invoice-candidate-comparison、invoice-candidate-save、invoice-form-readiness-review、invoice-party-role-review、invoice-date-currency-review、invoice-line-calculation-review、invoice-candidate-issue-triage、invoice-review-handoff。最后五份默认关闭，依赖计数5/5、5/5、7/7、5/5、5/5；不保存/接受/导出/Fill/自动选候选。原11作者/hash不变，英文展示按完整原文匹配，中文/英文/keywords搜索。黄色仅真实缺项，缺依赖不能开启，既有Partial可关，Disabled计数不清零。

作者Prompt平移resources/prompts/invoice/v1/{resource.json,prompt.md}至resources/prompts/invoice/，保持字节、manifest version=v1、contentHash及选择。作者扫描同Skill扁平；固定Run bundle仍保留id/version，历史不迁移。Template另在resources/prompt-templates/{invoice-evidence-review,parallel-invoice-review}.md，SDKload/expand函数仅补公共导出patch；原文/身份/展开/hash受理冻结一次。

角色作者resources/subagents/{invoice-evidence-checker,general-analyst}.md，用户runtimeRoot/subagents覆盖，无v1。name/description/tools由SDKparseFrontmatter校验；角色ID固定，用户覆盖CAS/hash/原子写与unknown查询恢复，后续Run生效，不启插件。invoice角色保留只读用途，general tools=[]；角色工具须齐全且属于父PURE/READ子集，正文只child，父短索引。

公共新增4入口：listInputCommands、listSubagentDefinitions、getSubagentDefinition、saveSubagentDefinition。/菜单Skills/Subagents/Templates/Extension Commands，选候选只改草稿；键盘/IME/Esc、未知冲突、busy原文保留；显式委派不Steer/Followup。/subagent <role-id> <task>经submitInput冻结→实际注册handler与Input/Run/nativeSession/instance回执→主SDK→真实Agent，handler不绕过输入直接启动child，无注册/回执首HTTP前失败。无模型诊断沿executeExtensionCommand。

1 Agent调用1 child，最多4并行，第5busy不排队；只前台，禁止嵌套/写。单值childSlot与关联状态全改identity map，共享Root模型/工具/反馈/期限原子扣减并至少保留1次父回复；RootStop全部、卡片Stop单child；终态≠停止，未确认占有，重启不重放。018移除单child约束保留origin/session/plugin唯一，atomic容量4。普通聊天获准零工具角色，Fill不走新委派。

界面保留：Chats目录选择/恢复/列表且隐藏技术说明/Tools清单；Prompts Optimize/Stop/Copy/Use及窗口草稿，单轮Provider purpose/request/run隔离、Copy/Use零HTTP且追加草稿；Skills紧凑680px容器适配/四筛选/英文/详情/折叠恢复；Settings五页共用源；Extensions配置≠实际加载、详情分层、Manage agents；Assistant隐藏General conversation/开聊提示/Required Skill/刷新说明/Next Run limits/Inputs，保留消息上下文发送停止错误并显示真实child卡片。普通Send/Fill默认预算，公共覆盖与输入冻结不变。

## 2. 任务与进度

- [x] DOC：主方案与P1/P2/P3/P5/P8/P11/P12/P13及6份实施计划章节修订。
- [x] FLAT11：Prompt作者目录/扫描/fixtures，F11-47。
- [x] IDX11：就绪索引/固定hash/真实请求/childscope，F11-40—42、46。
- [x] DEF13：角色文件/冻结/API/CAS/编辑，F13-29—30。
- [x] CMD11/CMD12/TRG13：模板/原生命令/四组菜单/输入证据，F11-43—45、F12-29—32、F13-37。
- [x] PAR13：4并行/018/共享预算/Stop/真实卡片，F13-31—36。
- [x] GATE：受控Provider/真实IPC/主题窄容器/旧界面与16资源回归，bun --no-env-file run test。
- [x] REVIEW：全改动独立审查及修正；更新README/CONTEXT/resources说明与实际成绩。

## 3. 执行记录与裁决

基线：codex/hide-assistant-inputs工作分支；保留前轮未提交改动。复用当前工作区，创建另一worktree会丢失本计划依赖的未提交成果，因此不切换checkout。无.codegraph。

DOC优先于代码。未验证不勾选；任何失败/未确认项按真实结果记录，不把模型说辞当执行证据。

## 4. 本轮验收与可审查证据

下表的路径相对仓库根；正式条款分别已进入主方案及阶段目标，实施计划引用同一证据，不新造另一组状态。

| 验收 | 本轮实现及验证入口 |
|---|---|
| F11-40—42 | contracts/resources 的共用 formatter、Core skill-hub 固定索引、Runtime resources/loader；Core resources 与 Runtime resources 测试核父子 scope、缺项诊断、16 KiB、伪造 hash 及实际 SDK/HTTP inclusion。 |
| F11-43—45 | Core prompt-templates、Contracts input-commands、Runtime extensions/subagents、Renderer input-commands；input-definitions、input-triggers、input-definitions-host 及 input-commands.e2e 验 SDK 参数展开、四分组、真实注册、零管理请求、未知名称、IME/草稿与迟到回执。 |
| F11-46 | employee-invoice 两个专用 Skill Tool；Core/Runtime resources 核 UTF-8 分页、固定副本、越界、取消、来源及真实模型请求；all-five 三场景追加十五次并发读取的完成、预算和停止验证。 |
| F11-47 | flat-prompt.integration 核扁平作者扫描、manifest v1、内容 identity 与固定 bundle 版本目录；原十一份 33 个作者文件逐个 SHA-256 与本轮前基线相同。Prompt 正文字节与旧 Git 文件相同，manifest 与旧文件只存在 checkout CRLF 差别；移动保持当前作者文件，不规范化改写它。 |
| F12-29—32 | extensions Core/Runtime/Host、input-triggers、input-definitions-host 及桌面 Extensions；配置与实际实例分开，真实 registerTool/registerCommand 和输入绑定回执在首 HTTP 前核验，无回执或未实际 Agent 调用不能声称委派。 |
| F13-29—30 | input-definitions 核 Markdown 角色、来源、有效工具、固定 hash/CAS/64 个角色上限及中断写入恢复；Host 真实四 API 零 Run/Input/HTTP；桌面 Manage agents 覆盖 builtin、未知保存回执查询恢复。 |
| F13-31—33 | parallel-subagents 核两个/四个独立 SDK 会话重叠、第五个 busy、origin 唯一、真实卡片和跨会话隔离；input-commands.e2e 核两个真实 child HTTP、Stop/结果，fork 不借源 Root 显示卡片。 |
| F13-34—36 | Core/Runtime subagents、parallel-subagents、storage subagents 核共享预算/父回复预留、Root/单 child 取消、停止未知仍占位、018 原子容量/旧记录及普通零工具角色；旧 Executor 越权回归保留。 |
| F13-37 | input-triggers 核 Command/Template 同一 Agent ToolCall/子 SDK 链；自然语言受控 Provider 发真实 Agent，公共输入/角色/模板/命令/父子 Request 独立可查，未知重复不重放。 |
| 前轮 UI/F11-34—39 | resources、ui-workbench、theme、input-commands、desktop E2E 保留十六份资源、英文介绍、中文搜索、缺项开关、Skills 共用、Prompt 优化、隐藏辅助项、默认预算与 Fill/历史回归。 |

针对性结果：十五次读取完成/预算/取消 **3 pass、54 assertions**，完成约 8.6 秒，预算拒绝约 1 秒，取消场景约 8.4 秒且取消后的确认停止 <3 秒。先前 90–100 秒失败日志保留，定位为证据校验反复读取整批原生来源；修复仅在一次同步不可变 SQL 读取批次内复用完成的 reader/proof，每次写操作重新验证。独立审查另跑相同三项，以及旧 proof 篡改、重复写入、回滚 **6 pass、26 assertions**。

桌面定向复验 **4 pass（22.9 秒）**：新会话快速输入与原生历史、四分组/IME/角色/主题/两子卡片、Prompt 与实际资源 HTTP 证据、真实 child 取消。Assistant 使用 Host epoch 保持 textarea DOM，诊断命令在会话变化时失效；否则新建会话重建 textarea 会丢焦点或将光标置于开头。新卡片已造成 Activity/Assistant 两处合法 panel，所有相关旧 E2E 查询改限定 Activity，包括冷启动恢复。

独立整分支审查与后续复核已完成，发现的角色容量、原子写入暂存、Host 回执身份、fork 卡片、child 所有权释放及重复完成等问题均修正。只释放已确认停止且终态已保存的 child；原固定终态保留可选 nativeOutcomeHash 供释放 owner 后核完全相同的回执，非有限数、正负零、数组类型及不同用量不能冒充重复；旧记录不补造 hash。最终追加审查确认无剩余 actionable findings。

## 5. 标准门禁与保存限制

使用 `bun --no-env-file run test`。Gate7 的 Unit353/Integration1338 通过，Electron97/3：新会话焦点回归和两项旧展示/定位预期已修正。Gate8 因追加独立审查指出的冷启动定位器修复主动停止，不作为通过证据。Gate9 在最终 417 个源码/配置/测试/资源指纹 `5b0ea80aed619b8102f1a1e07d8e9d5b9e7c827649daf051241d43d0c0b0a4be` 下完整重跑并退出 0，各层成绩见本节末；不能拼接不同轮次为一次成功。

本轮证据保存在 `.superpowers/sdd/skills-input-subagent/`（忽略目录）：gate-*.log、source 指纹、resource-identity.json、压力 RED/GREEN、desktop-regression-final-2.log、审查窄验证，以及 `ui/input-agents-light.png`、`ui/input-agents-dark.png`、`ui/assistant-parallel.png`。资源目录当前十六份、作者无 v1；managed patchHash 与登记 manifest 相同。未调用付费模型、未跑正式质量 Benchmark、未打开或迁移正式用户数据库，也未提交/推送/合并。


**最终 Gate9：退出 0；类型检查、Unit 353/0、Integration 1341/0、桌面构建及 Electron 100/0（9.8m）。** 前后 417 项指纹一致：`5b0ea80aed619b8102f1a1e07d8e9d5b9e7c827649daf051241d43d0c0b0a4be`。新增三个十五调用场景进入本次 Integration；所有一百项真实 Electron 回归通过。README/CONTEXT 已同步，resources/README 已登记当前十六份资源、扁平作者与独立模板/角色目录。旧失败日志和中断轮次仍保留，未将它们拼接为一次成功。
