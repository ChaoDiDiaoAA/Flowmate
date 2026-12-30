# Flowmate v2.2.8 · Goal 模式一条龙提示词包

> **四端专项 · W10～W17**　使用用户级 pstack 和项目验证 Skill `verify-flowmate`。在支持 `/goal` 的客户端打开 `D:\code\Flowmate`。全量执行只需发送第一章的完整代码块。第二、三章为独立模式。
>
> **当前状态**　36 份 PLAN 已确认，执行尚未启动。阅读、审阅或确认这份文档不会触发研发。授权以用户实际发出的执行指令为准。历史 76 项见 [W0～W9 交付记录](DEVELOP.md#delivery-history) 和 [原提示词版本](https://github.com/ChaoDiDiaoAA/Flowmate/blob/15e969b58569679651661508effa9ea3a75e8ac7/docs/architecture/GOAL_PROMPTS.md)。

<a id="full-goal"></a>

## 一、全量一条龙版

```text
/goal 在 D:\code\Flowmate 按已确认的 v2.2.8 四端设计和研发文档，从 W10 连续自主推进至 W17，完成 ChaoDiDiaoAA/Flowmate 的 FM-077～FM-112（GitHub #219～#254）共 36 项。交付可运行的 Electron 桌面端、统一 Web 的 B 端、C 端与移动端。不要启动 W0～W9、其他 Issue、下一版本或生产发布。

【本次授权】
以我实际发送的本条 /goal 为执行授权。只对上述 36 项，授权 Agent 自动认领、建立分支、编码、调试、实验、测试、实机举证、修复、pstack 双循环验证、OCR 审查、暂存、提交、推送、创建和更新 PR、自动 squash 合并、同步 main、主线回归、关闭 Issue、更新交付记录并解锁后继。全程不执行远程 CI，不安排例行人工确认。对本次范围，以本地完整检查、实机证据和 OCR 替代计划中的远程 CI 与例行人工体验、评审和手工合并步骤。不得假称人工审批或 CI 已通过。不得绕过仓库保护、设备权限、真实业务授权或外部签认。没有明确授权的产品范围变更保持阻塞。不要因单项受阻停掉其他可独立推进的任务。

【启动与对账】
先从磁盘读取 C:\Users\yyc\.codex\AGENTS.md、仓库和目标目录适用的 AGENTS.md，再按触发条件读取用户级详则与技能。读取 docs/architecture/ARCHITECTURE_AND_PLAN.md、DEVELOP.md、issue-dag.html 和 GOAL_PROMPTS.md。执行本文件第一、四、五章，使用第二章的任务映射。第二章分波停止条件和第三章新需求不适用于本次全量执行。
读取 docs/Flowmate-Cloudflare-Pages-v2.2.8 下的 Flowmate-Master-Plan-v2.2.8.md、Flowmate-Four-Surface-Design-v2.2.8.md、OA 及 Personal Agent 双模式专项。核实 docs/issue 下 FM-077～112、对应 GitHub Issue、docs/plans/v2.2/FM-NNN-PLAN.md 及 DEVELOP.md 第五章批准记录。Issue 是唯一规格，DEVELOP.md 调度，PLAN 定义实施和测试，HTML 只展示。核对编制基线 15e969b 与当前主线差异。已确认内容以总控批准记录为据。原件起草状态不抹去后续批准。缺少计划、实质变化或编号不符先阻断对应项，不擅自批准。
检查工作区、当前分支、最近提交、远端仓库、main、账号、Issue 状态与负责人、关联 PR、已有测试和历史证据。保护用户未提交及未跟踪的文档与代码，不 stash、不重置、不批量清理、不夹带提交。复用已核实的进行中分支和 PR。新任务在原目录从已同步的本地 main 建立独立任务分支，不建额外 worktree。先核实全局 pstack、项目 verify-flowmate、本机默认 Bun、Node、Chrome、Electron、测试数据根、端口和授权环境。不得启用真实平台外发。

【任务图与认领】
严格按 50 条专项直接依赖和 G17～G24 判断 Ready。前置要合并、主线复验并满足相应出口。未授权用 LocalVerified 替代合并。无专项直接前置的 #219、#220、#221 先查 #84 的 W9 外环。对无人认领的 Ready 项自动添加当前 GitHub 账号并回读。本人已领则续跑，他人已领不得接管。按 R50～R74 选择最早可做项，排位不增加依赖。
W10 #219～222 → G17。W11 #223～227 → G18。W12 #228～232 → G19。G19 后 W13 #233～238 与 W14 #239～246 独立推进，分别收口 G20、G21。W15 #247～250 同时需要 G20 和 G21，收口 G22。W16 #251～253 → G23。W17 #254 → G24。
同泳道串行。独立调查与隔离验证最多同时两项，代码写入默认串行。协调员独占共享构建、窗口、设备与 Git。严格遵守每份 PLAN 的 F 编号和五处停写交接。W14 的 B 与个人端分开，C 与手机同泳道。不得把候选并行当成共同写权。

【实现与核验】
按 poteto-mode 路由，必要时用 architect、TDD。遵循用户级源码分析和实现规则。每项按 U01 → U02 推进，核对 AC-01、AC-02、TC-01～04。先用已有命令测 main 原行为和性能，再补齐专项测试。技术选型先做同样本隔离原型，按实测结果推荐。运行 Baseline、Build、Unit、Integration、Live、Perf、Regression，要求关键用例真实执行并检查结果。用 .agents/skills/verify-flowmate 完成 launch → doctor → drive → evidence → cleanup。按 PLAN 的 docs/verification/issue-FM-NNN/ 子目录保存同版、可追溯、脱敏的正常与异常证据。失败先保留记录，定位根因后修复重跑。
以 https://flowmate.yycai.top/ 和本地静态包为视觉与交互参照，复用适用组件与样式，按四端设计方案和 Figma 节点逐页联调。正式界面按确认稿 1:1 还原，核对角色、主题、状态、断点、返回与焦点。四端不设置登录、注册、退出账号或账号切换界面。保留非登录偏好、可信主体、授权和撤权。不得移植演示存储、假回执或静态权限。落实组件化、性能优化、基础工程化、接口信息、调试与测试。设计结构、网页原型、正式产物、实体设备和外部签认分列。缺权限不能记通过。
每波或大功能收口执行 maintain-verification-skill 的 Source Wave → Live Pass → Triage，按第五章维护验证地图。未解决的验收缺口不放行。不得执行远程 CI。本地按当前工作流覆盖受影响检查与全部必要分片，波末串行跑完整工程测试。完成一次适用的 OCR 委托审查，修复后复验并增量复查。

【交付与退出】
每次远端写入前先检查当前工作流、保护与外接检查。所有新提交和实际 squash 合并提交消息均带 [skip ci]。禁止派发、重跑或批准远程 CI，禁止修改保护或关闭 Actions。无法确认不会触发 CI 时暂停对应写入。只提交本项差异。PR 指向 main，用 Refs #编号，禁止合并时提前关单。验证 PR 归属、基线、变更清单和实际 head 与受验版本一致，再绑定该 head 自动 squash 合并。回读合并提交确已进入 origin/main，快进本地 main，运行主线回归。全部通过后才按 completed 关闭对应 Issue 并回读。同步证据和状态，立即重算 Ready。
从第一个缺失的交付步骤恢复。不得重复写入、重复开 PR 或盲目重发。不要在认领、完成一项、创建 PR 或 Wave 边界等待人操作。仅当 36 项均交付、G17～G24 全部有据通过、main 与 origin/main 一致时报告成功。若已穷尽全部授权内路径仍有真实阻塞，报告已完成项、具体证据、未验项、影响链和恢复入口。最终注明本地检查结果及远程 CI 未执行。
```

### 执行依据

| 任务输入 | 核对位置 |
|---|---|
| 产品与四端 | [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [四端方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map) · [画框目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) · [静态参考](https://flowmate.yycai.top/) |
| 架构与业务 | [架构基线](ARCHITECTURE_AND_PLAN.md#surface-baseline) · [双模式](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md) · [审批接入](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md) |
| 规格与编排 | [唯一 Issue](../issue/) · [独立 PLAN](../plans/v2.2/) · [计划批准记录](DEVELOP.md#surface-approval) · [调度表](DEVELOP.md#surface-waves) · [交互图](issue-dag.html) |
| 实测与演化 | [项目 Skill](../../.agents/skills/verify-flowmate/SKILL.md) · [功能地图](../../.agents/skills/verify-flowmate/features/README.md) · [验证地图](DEVELOP.md#surface-proof) · [工程测试](../../tests/README.md) |

## 二、稳健分波接力版

每段只处理选定的 Wave。使用同一份总控和批准记录。独立发送分波指令时保留模板的人工合并门禁，除非用户在当前执行指令中明确授予本波自动交付权限。继续已启动的全量任务时使用以下恢复指令，沿用可核实的原始授权。

```text
/goal 恢复已由我下达的 Flowmate v2.2.8 W10～W17 全量 Goal。先核实原指令及其授权，重读用户级和项目规则、GOAL_PROMPTS.md 第一、四、五章与 DEVELOP.md。按 GitHub、Git、Issue、PLAN、实机证据和未决副作用对账，从最早缺失步骤续跑。全程不执行远程 CI。没有可核实的原始授权时只报告恢复位置。
```

<a id="w10"></a>

### W10 · 基线与契约（4 项）

```text
/goal 仅推进 Flowmate v2.2.8 W10，限定 FM-077 / #219、FM-078 / #220、FM-079 / #221、FM-080 / #222。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为W9 证据与已确认设计。核对桌面、B、C、手机各 14、14、10、15 个入口。对照 42 条 Web 路由与桌面处理器，检查原型返回、双角色和写入隔离。 由 FM-080 收口 G17。按入口双向核对组件、角色、接口、状态和画框。列出演示排除项与未点验分支。缺少真实处理器去向则阻断 G17。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R50 · W10-A | [FM-077 静态回放](../issue/FM-077-固定四端静态站的菜单与样例回放基线.md) [#219](https://github.com/ChaoDiDiaoAA/Flowmate/issues/219) | 读取 [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 历史证据 | [FM-077-PLAN](../plans/v2.2/FM-077-PLAN.md) | `docs/verification/issue-FM-077/reference-catalogue/` |
| R50 · W10-B | [FM-078 正式入口](../issue/FM-078-逐条确认四十二条%20Web%20路由与桌面入口的实际能力.md) [#220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220) | 读取 [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 历史证据 | [FM-078-PLAN](../plans/v2.2/FM-078-PLAN.md) | `docs/verification/issue-FM-078/entry-coverage/` |
| R51 · W10-C | [FM-079 原型归属](../issue/FM-079-核对四份%20Figma%20的画框归属与跨端原型目标.md) [#221](https://github.com/ChaoDiDiaoAA/Flowmate/issues/221) | 读取 [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 历史证据 | [FM-079-PLAN](../plans/v2.2/FM-079-PLAN.md) | `docs/verification/issue-FM-079/prototype-coverage/` |
| R52 · W10-G17 | [FM-080 双向映射](../issue/FM-080-核准四端场景与处理器的双向映射.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222) | FM-077、FM-078、FM-079 | [FM-080-PLAN](../plans/v2.2/FM-080-PLAN.md) | `docs/verification/issue-FM-080/scope-gate/` |

**G17 出口**　三份清单逐项可追溯，演示写入隔离，实际覆盖缺口有人承接。FM-080 汇总 `docs/verification/issue-FM-080/outer-loop/`。

<a id="w11"></a>

### W11 · 直接启动与可信接入（5 项）

```text
/goal 仅推进 Flowmate v2.2.8 W11，限定 FM-081 / #223、FM-082 / #224、FM-083 / #225、FM-084 / #226、FM-085 / #227。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为G17。核对同源访问及可信主体。四端直接打开首屏与深链。HTML 冒充 JSON、401、撤权、旧请求晚到和越权 IPC 均须被拦截。 由 FM-085 收口 G18。查直接启动与受限态配方，补齐主体切换、冲突查回和 IPC 反例。越权或回退演示数据则停。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R53 · W11-G | [FM-081 同源接入](../issue/FM-081-让统一%20Web%20和开发代理按同源规则访问业务服务.md) [#223](https://github.com/ChaoDiDiaoAA/Flowmate/issues/223) | FM-080 | [FM-081-PLAN](../plans/v2.2/FM-081-PLAN.md) | `docs/verification/issue-FM-081/same-origin-api/` |
| R54 · W11-U | [FM-082 可信主体](../issue/FM-082-移除登录与组织切换界面并保留可信主体隔离.md) [#224](https://github.com/ChaoDiDiaoAA/Flowmate/issues/224) | FM-081 | [FM-082-PLAN](../plans/v2.2/FM-082-PLAN.md) | `docs/verification/issue-FM-082/trusted-entry/` |
| R54 · W11-R | [FM-083 请求查回](../issue/FM-083-统一请求取消和三类操作的幂等查回.md) [#225](https://github.com/ChaoDiDiaoAA/Flowmate/issues/225) | FM-081 | [FM-083-PLAN](../plans/v2.2/FM-083-PLAN.md) | `docs/verification/issue-FM-083/receipt-recovery/` |
| R55 · W11-D | [FM-084 桌面桥](../issue/FM-084-限定桌面快捷指令与审批桥的可见范围.md) [#226](https://github.com/ChaoDiDiaoAA/Flowmate/issues/226) | FM-081 | [FM-084-PLAN](../plans/v2.2/FM-084-PLAN.md) | `docs/verification/issue-FM-084/desktop-bridge/` |
| R56 · W11-G18 | [FM-085 直接启动](../issue/FM-085-验证四端直接启动和正式服务隔离.md) [#227](https://github.com/ChaoDiDiaoAA/Flowmate/issues/227) | FM-082、FM-083、FM-084 | [FM-085-PLAN](../plans/v2.2/FM-085-PLAN.md) | `docs/verification/issue-FM-085/startup-gate/` |

**G18 出口**　真实服务响应有效 JSON，四端无登录入口且撤权立即生效。FM-085 汇总 `docs/verification/issue-FM-085/outer-loop/`。

<a id="w12"></a>

### W12 · 共享组件（5 项）

```text
/goal 仅推进 Flowmate v2.2.8 W12，限定 FM-086 / #228、FM-087 / #229、FM-088 / #230、FM-089 / #231、FM-090 / #232。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为G18。同一套控件复验双主题、焦点、禁用、长文案与错误恢复。会话不重放，申请人与财务分别验证九种状态。 由 FM-090 收口 G19。逐一核对组件变体、主题和交互配方。共享导出变动后复跑消费端。未核实的结果不得显示为通过。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R57 · W12-T | [FM-086 主题变体](../issue/FM-086-对齐四端主题变量与主要次要操作变体.md) [#228](https://github.com/ChaoDiDiaoAA/Flowmate/issues/228) | FM-085 | [FM-086-PLAN](../plans/v2.2/FM-086-PLAN.md) | `docs/verification/issue-FM-086/surface-themes/` |
| R58 · W12-L | [FM-087 布局焦点](../issue/FM-087-实现宽屏三栏和窄屏工作台的布局与焦点恢复.md) [#229](https://github.com/ChaoDiDiaoAA/Flowmate/issues/229) | FM-086 | [FM-087-PLAN](../plans/v2.2/FM-087-PLAN.md) | `docs/verification/issue-FM-087/workspace-shell/` |
| R58 · W12-S | [FM-088 会话目录](../issue/FM-088-让目录会话与历史回答按原对象恢复.md) [#230](https://github.com/ChaoDiDiaoAA/Flowmate/issues/230) | FM-086 | [FM-088-PLAN](../plans/v2.2/FM-088-PLAN.md) | `docs/verification/issue-FM-088/session-view/` |
| R59 · W12-I | [FM-089 单票复核](../issue/FM-089-统一原件复核与待办补料的可编辑组件.md) [#231](https://github.com/ChaoDiDiaoAA/Flowmate/issues/231) | FM-086 | [FM-089-PLAN](../plans/v2.2/FM-089-PLAN.md) | `docs/verification/issue-FM-089/invoice-review/` |
| R60 · W12-G19 | [FM-090 审批组件](../issue/FM-090-交付双角色审批组件及共享界面出口.md) [#232](https://github.com/ChaoDiDiaoAA/Flowmate/issues/232) | FM-087、FM-088、FM-089 | [FM-090-PLAN](../plans/v2.2/FM-090-PLAN.md) | `docs/verification/issue-FM-090/approval-components/` |

**G19 出口**　共享控件双主题、焦点、错误、禁用、加载及长文案通过。FM-090 汇总 `docs/verification/issue-FM-090/outer-loop/`。

<a id="w13"></a>

### W13 · 桌面端交付（6 项）

```text
/goal 仅推进 Flowmate v2.2.8 W13，限定 FM-091 / #233、FM-092 / #234、FM-093 / #235、FM-094 / #236、FM-095 / #237、FM-096 / #238。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为G19。用独立 userData 在真实 Electron 核对 14 个入口、快捷键、设备许可、研究来源、历史与评测。取消核验后查写入次数。 由 FM-096 收口 G20。按 14 个真实入口索引录屏与回执。区分本地和自托管，缺设备或恢复证据单列。仅阻断 G20 所需后继。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R61 · W13-D | [FM-091 桌面外壳](../issue/FM-091-接入桌面工作台快捷指令与非登录设置.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233) | FM-090 | [FM-091-PLAN](../plans/v2.2/FM-091-PLAN.md) | `docs/verification/issue-FM-091/desktop-shell/` |
| R62 · W13-D | [FM-092 分支历史](../issue/FM-092-在桌面恢复会话分支历史依据与活动记录.md) [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234) | FM-091 | [FM-092-PLAN](../plans/v2.2/FM-092-PLAN.md) | `docs/verification/issue-FM-092/desktop-sessions/` |
| R63 · W13-D | [FM-093 事项许可](../issue/FM-093-在桌面恢复原位置的持续事项和设备许可.md) [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235) | FM-091 | [FM-093-PLAN](../plans/v2.2/FM-093-PLAN.md) | `docs/verification/issue-FM-093/desktop-agent/` |
| R64 · W13-D | [FM-094 财务核验](../issue/FM-094-串联桌面发票原件历史与财务审批核验.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236) | FM-091 | [FM-094-PLAN](../plans/v2.2/FM-094-PLAN.md) | `docs/verification/issue-FM-094/desktop-invoices/` |
| R65 · W13-D | [FM-095 研究记忆](../issue/FM-095-核对桌面研究计划与授权记忆的来源.md) [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237) | FM-091 | [FM-095-PLAN](../plans/v2.2/FM-095-PLAN.md) | `docs/verification/issue-FM-095/desktop-research/` |
| R67 · W13-G20 | [FM-096 桌面集成](../issue/FM-096-接入桌面配置与评测并验收十四个入口.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) | FM-091、FM-092、FM-093、FM-094、FM-095 | [FM-096-PLAN](../plans/v2.2/FM-096-PLAN.md) | `docs/verification/issue-FM-096/desktop-delivery/` |

**G20 出口**　真实 Electron 十四入口及设备和恢复路径通过。FM-096 汇总 `docs/verification/issue-FM-096/outer-loop/`。

<a id="w14"></a>

### W14 · 统一Web交付（8 项）

```text
/goal 仅推进 Flowmate v2.2.8 W14，限定 FM-097 / #239、FM-098 / #240、FM-099 / #241、FM-100 / #242、FM-101 / #243、FM-102 / #244、FM-103 / #245、FM-104 / #246。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为G19。用单一正式构建核对 39 个主入口和 3 个合并路由。B 与个人数据分开，手机验证补件、弱网恢复及返回原会话。 由 FM-104 收口 G21。对照深链、刷新、撤权及触控配方。记录合并路由归宿，模拟视口与实体设备分列。仅阻断 G21 所需后继。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R61 · W14-B | [FM-097 企业指派](../issue/FM-097-接通企业工作台资料台账和批次指派.md) [#239](https://github.com/ChaoDiDiaoAA/Flowmate/issues/239) | FM-090 | [FM-097-PLAN](../plans/v2.2/FM-097-PLAN.md) | `docs/verification/issue-FM-097/business-ledger/` |
| R63 · W14-B | [FM-098 财务处置](../issue/FM-098-接通财务核验异常处置与企业工作区.md) [#240](https://github.com/ChaoDiDiaoAA/Flowmate/issues/240) | FM-097 | [FM-098-PLAN](../plans/v2.2/FM-098-PLAN.md) | `docs/verification/issue-FM-098/business-reconcile/` |
| R66 · W14-B | [FM-099 企业资源](../issue/FM-099-交付企业模型评测资源与个人偏好入口.md) [#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241) | FM-098 | [FM-099-PLAN](../plans/v2.2/FM-099-PLAN.md) | `docs/verification/issue-FM-099/business-resources/` |
| R62 · W14-P | [FM-100 本人待办](../issue/FM-100-让经办人从待办核对原票补料并领取结果.md) [#242](https://github.com/ChaoDiDiaoAA/Flowmate/issues/242) | FM-090 | [FM-100-PLAN](../plans/v2.2/FM-100-PLAN.md) | `docs/verification/issue-FM-100/personal-handoff/` |
| R64 · W14-P | [FM-101 送审修订](../issue/FM-101-接通个人送审修订会话研究与记忆.md) [#243](https://github.com/ChaoDiDiaoAA/Flowmate/issues/243) | FM-100 | [FM-101-PLAN](../plans/v2.2/FM-101-PLAN.md) | `docs/verification/issue-FM-101/personal-claims/` |
| R65 · W14-P | [FM-102 手机复核](../issue/FM-102-接入移动菜单待办票据与单页原件复核.md) [#244](https://github.com/ChaoDiDiaoAA/Flowmate/issues/244) | FM-101 | [FM-102-PLAN](../plans/v2.2/FM-102-PLAN.md) | `docs/verification/issue-FM-102/mobile-intake/` |
| R66 · W14-P | [FM-103 弱网查回](../issue/FM-103-完成手机本人审批与弱网回执恢复.md) [#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245) | FM-102 | [FM-103-PLAN](../plans/v2.2/FM-103-PLAN.md) | `docs/verification/issue-FM-103/mobile-approval/` |
| R68 · W14-G21 | [FM-104 Web集成](../issue/FM-104-接入移动助手偏好并验收全部%20Web%20路由.md) [#246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246) | FM-099、FM-103 | [FM-104-PLAN](../plans/v2.2/FM-104-PLAN.md) | `docs/verification/issue-FM-104/web-integration/` |

**G21 出口**　三端三十九个主入口与三个合并路由核验，个人和团队隔离。FM-104 汇总 `docs/verification/issue-FM-104/outer-loop/`。

<a id="w15"></a>

### W15 · 跨端交接与恢复（4 项）

```text
/goal 仅推进 Flowmate v2.2.8 W15，限定 FM-105 / #247、FM-106 / #248、FM-107 / #249、FM-108 / #250。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为G20 和 G21。同一对象跨端核金额、版本、回执与次数。两票不串单，审批不重发，Agent 用量 6/16 后重启为 OFF，显式恢复余量 10。 由 FM-108 收口 G22。沿会话、单据、审批、事项查回执。超时只查原操作键。版本倒退或重复业务效果阻断 G22，不触发真实送审。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R69 · W15-S | [FM-105 会话撤权](../issue/FM-105-验证四端会话连续性与私有目录撤权.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247) | FM-096、FM-104 | [FM-105-PLAN](../plans/v2.2/FM-105-PLAN.md) | `docs/verification/issue-FM-105/cross-session/` |
| R69 · W15-I | [FM-106 两票交接](../issue/FM-106-验证两票指派补料与交付金额的一致性.md) [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248) | FM-096、FM-104 | [FM-106-PLAN](../plans/v2.2/FM-106-PLAN.md) | `docs/verification/issue-FM-106/cross-invoice/` |
| R70 · W15-O | [FM-107 审批回写](../issue/FM-107-贯通原票交接送审与平台回写的四端证据.md) [#249](https://github.com/ChaoDiDiaoAA/Flowmate/issues/249) | FM-096、FM-104 | [FM-107-PLAN](../plans/v2.2/FM-107-PLAN.md) | `docs/verification/issue-FM-107/cross-approval/` |
| R71 · W15-G22 | [FM-108 断电恢复](../issue/FM-108-验证%20Agent%20断电恢复与跨端交接出口.md) [#250](https://github.com/ChaoDiDiaoAA/Flowmate/issues/250) | FM-105、FM-106、FM-107 | [FM-108-PLAN](../plans/v2.2/FM-108-PLAN.md) | `docs/verification/issue-FM-108/agent-recovery/` |

**G22 出口**　四端版本一致，未知效果只查回，无重复交付。FM-108 汇总 `docs/verification/issue-FM-108/outer-loop/`。

<a id="w16"></a>

### W16 · 视觉性能与兼容（3 项）

```text
/goal 仅推进 Flowmate v2.2.8 W16，限定 FM-109 / #251、FM-110 / #252、FM-111 / #253。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为G22。固定设备、主题和样本，复核断点差异、键盘焦点、44×44 触控与软键盘。100/1000 条冷暖对照，检查 LCP、INP、CLS 和订阅释放。 由 FM-111 收口 G23。逐项解释差异与测量条件。金额错位、遮挡、焦点丢失或越权均阻断。缺实体机记未验，不沿用 W9 豁免。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R72 · W16-V | [FM-109 视觉对照](../issue/FM-109-按双主题和断点完成四端视觉对照.md) [#251](https://github.com/ChaoDiDiaoAA/Flowmate/issues/251) | FM-108 | [FM-109-PLAN](../plans/v2.2/FM-109-PLAN.md) | `docs/verification/issue-FM-109/visual-parity/` |
| R72 · W16-F | [FM-110 性能实测](../issue/FM-110-实测首屏交互和长列表资源消耗.md) [#252](https://github.com/ChaoDiDiaoAA/Flowmate/issues/252) | FM-108 | [FM-110-PLAN](../plans/v2.2/FM-110-PLAN.md) | `docs/verification/issue-FM-110/surface-performance/` |
| R73 · W16-G23 | [FM-111 触控兼容](../issue/FM-111-验收键盘触控与弱网兼容性并收口体验门禁.md) [#253](https://github.com/ChaoDiDiaoAA/Flowmate/issues/253) | FM-109、FM-110 | [FM-111-PLAN](../plans/v2.2/FM-111-PLAN.md) | `docs/verification/issue-FM-111/interaction-compatibility/` |

**G23 出口**　差异逐项解释，无越权、重要遮挡或阻断性回归。FM-111 汇总 `docs/verification/issue-FM-111/outer-loop/`。

<a id="w17"></a>

### W17 · 产品回归与外环（1 项）

```text
/goal 仅推进 Flowmate v2.2.8 W17，限定 FM-112 / #254。先读用户级与项目规则，按 docs/architecture/GOAL_PROMPTS.md 第一章的技术要求及第四、五章核对权限、唯一 Issue 和 PLAN。只认领已获授权的 Ready 项。入口为G23。隔离环境串行复跑 53 个入口、42 条路由、26 条原占位差异及九种状态。旧截图、零用例、错误角色或缺清理记录必须被拒。 由 FM-112 收口 G24。核对验证地图和被测版本。区分静态、原型、实机、专机与外部签认。Triage 保留缺口，G24 仅给验收结论，不发布。 不执行远程 CI。按实际授权交付，报告每项证据、PR、主线、关闭、阻塞与下一波条件。仅完成本波，不启动其他 Wave。
```

| R / 泳道 | 唯一规格与远端编号 | 直接前置（FM） | 实施与测试 | 实机证据目录 |
|---|---|---|---|---|
| R74 · W17-G24 | [FM-112 回归收口](../issue/FM-112-完成正式产品回归和验证地图外环复核.md) [#254](https://github.com/ChaoDiDiaoAA/Flowmate/issues/254) | FM-111 | [FM-112-PLAN](../plans/v2.2/FM-112-PLAN.md) | `docs/verification/issue-FM-112/release-verification/` |

**G24 出口**　验证地图与正式版本对应，原型、实机和生产证据分别判定。FM-112 汇总 `docs/verification/issue-FM-112/outer-loop/`。

## 三、许愿池新功能自进化模板

```text
/goal 仅分析我在本条命令末尾附上的 Flowmate 新需求。未附新需求时不启动。先读用户级和项目规则，对照已确认架构、四端设计、现有 Issue 和源码。复述目标、非目标及可观察的验收结果，指出可复用能力。先形成独立 Issue 草案，写明依赖、文件归属、权限、失败恢复和证据。未经确认不发布、不加入现有 36 项、不编码。批准后按需同步架构，依次更新 DEVELOP.md、独立 PLAN、任务图与验证地图。仅在另获实施授权后进入双循环。按本次授权交付，未获合并授权时等待人工审核。全程不执行远程 CI。
```

### 仅维护验证地图

```text
/goal 仅对我指定并已完成的 Wave 运行 pstack:maintain-verification-skill。执行 Source Wave、Live Pass 和 Triage，核对功能索引、运行证据和清理。只在已授权的验证资产范围修复文档或工具并实机复验。产品缺陷独立记录，不改产品，不降低要求，不执行远程 CI。按 clean、changed 或 blocked 报告。
```

## 四、使用前检查

- [ ] 确认当前执行模式、仓库、分支、远端、账号、最近提交和工作区。保留未提交修改与既有业务数据。
- [ ] 逐项比对 GitHub、唯一规格、独立 PLAN 与[批准记录](DEVELOP.md#surface-approval)。核对 36 项、50 条直接依赖、72 个实施单元、72 项 AC、144 个 TC。数量只说明计划覆盖。
- [ ] 核对用户级 pstack、[项目配方](../../.agents/skills/verify-flowmate/SKILL.md)、验证地图、OCR 与本机工具。源码分析先确认对应仓库索引。按 UI、Figma、Git 操作读取对应详则。
- [ ] 核对隔离环境、测试账号、必要的设备、授权、凭据与证据脱敏。未确认可用的设计原型、真机或服务不得预记通过。
- [ ] 明确认领、写入、提交、推送、PR、合并和关闭的授权范围。检查所有可能触发远程 CI 的动作。
- [ ] 记录本地、实机、评审、提交、PR、合并、同步、关闭各自的实际状态。全量模式由 Agent 自检，不等待人工逐项勾选。

参考 [AiNativeDianping 原文](https://github.com/helsome/AiNativeDianping/blob/main/docs/GOAL_PROMPTS.md)。本项目保留三种模式，以当前用户授权和下列门禁约束执行。

## 五、强制执行门禁（所有三种 Goal 通用）

### 5.1 授权和 Ready

- 只执行已批准且范围相符的 Issue。每个任务必须有独立 PLAN 和可核对的批准记录。任务图和本文件都不能代替规格、计划或用户的执行指令。
- 授权、全部直接前置、相应里程碑、文件交接、基线和资源均满足后才判 Ready。出口检查其输入，禁止把自己的输出当成启动前置。前置默认要求 Merged 与主线验收。任何 LocalVerified 例外必须明确对应版本、任务和承接范围。
- 每次状态改变后回读 Issue、assignees、分支、PR 与主线，按 R50～R74 重新计算。无人认领时加入当前认证账号并核实，禁止覆盖其他负责人。保留已证明的有效结果。认领失败时检查权限和并发归属。
- 完整指令只在用户实际发送后授予第一章中的自动交付权限。未取得的权限按模板保留，等待批准，不推送、不合并、不关闭。遇到必须运行的远端检查时保留阻塞，禁止启动 CI。企业送审、代批、财务签认、真实支付与入账始终不在范围内。

### 5.2 调度和写入交接

原仓库只用一个工作目录。新分支用 `git switch -c codex/fm-NNN-业务短名 main` 的命名方式，将编号和短名替换为实际值。先检查已有任务分支，避免重复创建。若用户差异与切换冲突，保护现场，继续不依赖切换的核对。不得强制检出、强推或直推 main。

1. W10 首批按 77＋78、79、80 排位。三项输入独立，任一先完成都不能代替其他两项。W11 由 81 先定同源入口，82～84 分开，85 复验。W12 由 86 先定主题，87～89 分开，90 接共享导出。
2. G19 后桌面 91 先落外壳，92～95 分别只依赖 91。96 接收五项输入。Web 企业端 97 → 98 → 99，个人与手机 100 → 101 → 102 → 103。104 先完成移动页面，B 与个人端停写后再由协调员接共享注册、导航测试和服务投影。96 和 104 不互为前置，两项的集成验收分时进行。
3. 105、106、107 都等 96 和 104 交付。108 收口三条链。109 与 110 分别验证视觉和性能，111 完成交互与设备核对。112 在 G23 后复核全部正式路径。
4. 79 对候选中推荐 11 对同轮验证。负责人、端口、临时根、浏览器上下文、身份、数据库、卷、配额和证据目录均应独立。共用的 out、窗口、设备及 Git 操作始终串行。隔离条件失效就分时执行。未列路径只读，禁止由目录差异推断可以并发写入。

| 前任停写 → 接手 | 限定文件 |
|---|---|
| FM-081 → FM-104 | `apps/web-api/src/entry.ts` |
| FM-082 → FM-104 | `tests/web/web-navigation.integration.test.ts` |
| FM-084 → FM-094 | `apps/desktop/renderer/src/desktop-navigation/approval-entry.tsx` |
| FM-087 → FM-104 | `apps/web/src/navigation/entries.ts` |
| FM-091 → FM-096 | `apps/desktop/renderer/src/app.tsx` |

### 5.3 Inner Loop 与实机证据

1. 进入每个单元前重读适用规则，检查调用方、契约和测试。先运行 PLAN 的已有回归，新增测试等责任单元补齐后再运行。记录当前 main、候选版本、设备、样本、正常和失败结果。业务断言失败时先复现，再修复与复验。
2. 每项独占修改范围以 Issue 与 PLAN 的文件表为准。按 U01、U02 留存结果，默认一个 Issue 一个产品 PR。未挂载的局部页面只能标记局部通过。共享组件交给 90，桌面接线交给 96，统一 Web 交给 104。局部不承担出口专属文件的写入。独立单元须先满足其可达断言，明确移交的集成步骤由出口复验，不能提前标记全端通过。
3. TC-01 验正常路径，TC-02 验恢复、失权及重复操作，TC-03 先测主线再比较候选，TC-04 验回归或出口。按各 PLAN 核对实机、性能、实际写入次数、响应码、版本和原业务回执。命令成功但零用例、关键跳过或缺证均不放行。
4. 每次在第二章相应目录下分运行号、单元及 TC 留存命令、退出码、耗时、角色、环境、原始结果、脱敏日志、必要截图与清理结果。失败尝试另存。只回收本轮创建的资源，确认端口、进程和监听已释放。禁止保存凭据、真实票据或外部审批材料。

### 5.4 四端产品判据

- **设计与原型**　对照本地静态页和 [Figma 目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue)。以文件键与节点号共同定位。W10 核对 244 个参考画框、950 个业务画框及 22 个起点。先前未登录会话不能打开设计稿。启动时重试已有授权的只读插件和网页会话。插件可读不等于网页已点验，权限不足时保留缺口，不申请付费席位、不改分享权限。实施中对照正式组件与双主题、长文案、异常和恢复状态。未授权修改源设计稿。
- **入口与权限**　14 个桌面入口、14 个 B 端、10 个 C 端、15 个手机入口。Web 的 39 个主入口和 3 个合并路由分别追踪，原有 26 处占位要逐一说明归宿。核对同源身份 JSON、受控 IPC 与授权作用域。HTML 回退、URL 角色和静态样例不能充当身份。双角色个人视图不得泄露团队申请 S10235。
- **跨端业务**　隔离历史情景与新版批次。A-001 为 11300 分，B-002 待补。S98 与 S102 同额，按 FM-231 和 FM-240 分单。修订只改变目标版本。验证九种审批状态，超时先用原键查询，重复、乱序和撤权不产生第二次业务效果。只用隔离 PostgreSQL 和受控飞书、钉钉响应。历史本人自审许可已经用完。
- **Personal Agent**　保留本机和 Windows 本机 Docker 自托管。部署根 `D:\docker\flowmate-pa`。只使用授权测试实例和隔离卷。核对停止确认、原卷、代次、预算和回执。消耗 6/16 后重启保持 OFF，显式恢复余量为 10。不关闭用户主机，不改正式卷，不把模拟事件写成真实断电。
- **体验**　按 109～111 复验双主题、断点、原型返回、键盘、读屏、软键盘与弱网。触控主要热区至少 44×44 CSS px。100 与 1000 条样本按计划重复测量。Web 目标 LCP ≤ 2.5 秒、INP ≤ 200 毫秒、CLS ≤ 0.1。桌面单列首窗、切票、内存。视觉容差需实测校准。错金额、错状态、遮挡和越权不得被平均分掩盖。实体手机不足时记录未验，W9 的豁免不适用于 G23。

### 5.5 本地检查与 OCR

依照 [工作流](../../.github/workflows/ci.yml)、[本地执行参数](../../.github/actions/windows-check/action.yml)、[分片配置](../../scripts/ci-tests.ts) 和 PLAN 运行本机检查。编制时的命令如下，执行前重新核对当前脚本。每条失败时先定位并复验，不能以最后一条退出码替代全组结果。

| 检查 | 本机命令与范围 |
|---|---|
| 类型与构建 | `bun --no-env-file run typecheck`、`bun --no-env-file run build:desktop`、`bun --no-env-file run --cwd apps/web build` |
| 本地等价矩阵 | `bun --no-env-file run scripts/test.ts <layer> --pr <n>`。按实际值逐片运行 unit 1～2、integration 1～7、e2e 1～2。此处 --pr 为本机分片参数。 |
| 隔离诊断 | `node --import tsx scripts/verification/doctor.ts desktop` 和 `node --import tsx scripts/verification/doctor.ts static`。各自自检后清理，正式路径另起受控实例。 |
| 波末与最终回归 | 协调员串行运行 `bun --no-env-file run test`，核对实际发现、执行、失败、跳过范围，另跑 PLAN 要求的浏览器及真实设备项目。 |

适用变更验证通过后，按用户级 OCR 详则用 `open-code-review-delegate` 执行正式审查。核实 preview 真实差异与规则，逐文件检查改动、调用方和证据。覆盖不全须明示。修复后按原入口增量复查。OCR 结束信号不替代结论。提交前检查暂存内容与受审内容一致。

### 5.6 禁止远程 CI 与自动交付

1. 每次认领、推送、创建或更新 PR、合并、关单前，检查远端实际工作流的事件、外接检查、保护要求和合并方式。当前本地 ci.yml 有 pull_request、main 的 push 和 workflow_dispatch。禁止远程派发、重跑、批准运行、伪造状态、关闭 Actions 或修改保护。
2. 新提交、PR 的实际 HEAD 提交和最终 squash 提交消息均包含 `[skip ci]`。明确指定 squash 标题并检查实际消息。PR 标题同步标记，正文或标题单独出现不足以防止触发。[GitHub 跳过工作流说明](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs)限定适用事件为 push 和 pull_request。其他事件、不可跳过检查、强制队列或未知触发风险阻断相应远端动作。Pending 不能当通过。
3. 只暂存本项批准差异，使用正常推送。按仓库、目标分支、来源分支和提交查重，复用已有 PR。按模板说明范围、风险、回滚、本地证据、OCR、未验事项及 CI 未执行。用 `Refs #编号`，不使用自动关单关键词。
4. 在明确授权下，核对 base 为 main、当前 head、归属、全部变更、合并能力与保护规则。若主线或 PR 版本变化，先安全整合并重验受影响路径。使用绑定已验证 head 的合并请求自动 squash，禁止管理员绕过。合并请求超时先回读实际状态。
5. 回读 merged、merged_at 和合并提交。用 `git fetch origin main` 与 `git merge-base --is-ancestor <实际合并提交> origin/main` 验证可达。保护工作区，安全切回 main 后执行 `git merge --ff-only origin/main`，核实两端一致。基于真实合并结果复验，失败时保留未交付状态，用新的本项修复分支和 PR 处理。
6. 本项适用证据完整、已合并、主线回归通过后，以 completed 关闭对应 Issue 并回读。出口项还须完成本波外环。分别更新 Issue、PLAN、DEVELOP.md 和 issue-dag.html 的证据、链接和状态。未获发布授权的记录保留在本地。不得混入此前无关文档或因记录同步反复创建 PR。

### 5.7 Outer Loop 与中断恢复

- **Source Wave**　按第二章指定的出口任务汇总同版源码、契约、画框、功能地图与验证配方，标出新增、迁移、变化及遗漏。
- **Live Pass**　合并前完成集成和关键失败路径。合并后按真实主线对照原始记录和副作用，补齐受影响的复验结果。出口无需等待自身关单才能执行外环。证据不足时不得放行后继。
- **Triage**　Doc Drift 与 Harness Gap 在授权边界内处理并实机复跑。clean 与 blocked 不建维护 PR。changed 最多一个有证据且获授权的维护 PR。当前 AC 内的失败回内环修复。新增 Product Gap 独立起草 Issue，保留影响链，不在外环改产品、放宽断言或擅自发布扩展任务。
- **恢复**　按实况从认领、工作分支、首个未验单元、待推送提交、现有 PR、合并核实、主线复验或关单中的首个缺口继续。遇到结果未知先查副作用。缺角色、设备、设计权限、原型访问或实机证据时只阻断受影响路径。仍有独立可做项就继续，避免空转。
- **结束**　按 Wave 汇总 Issue、PR、合并提交、实机与外环证据、关闭结果、失败尝试、未验范围和残留资源。分别报告原型、正式产品、实体设备、Windows 专机和生产签认。最终核对 36 项、8 个出口、Git 工作区及最新 origin/main。全量目标未满足且无可执行路径时，给出具体阻塞、已尝试动作及首个恢复步骤。不得标记全部完成。
