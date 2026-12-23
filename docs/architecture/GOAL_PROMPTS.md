# Flowmate v2.2.8 · Goal 模式一条龙提示词包

> 在 `D:\code\Flowmate` 打开支持 `/goal` 的客户端。全程执行只发送第一章的一个代码块。第二章用于断点恢复或主动缩小范围，第三章另用。第四、五章由 Agent 自动执行。无需逐波粘贴、勾选或确认。
>
> 使用用户级 pstack 和项目 `verify-flowmate`。本文件只描述执行方式。用户实际发送或明确委托执行对应 Goal 时，授权才生效。文件存在、被读取或被引用为资料均不代表已启动。

> 本版文档已确认，76 项均已发布。本次同步不启动研发。审批专项见 [双平台接入](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。

## 一、全量一条龙版

```text
/goal 在 D:\code\Flowmate 自主交付 Flowmate v2.2.8。执行 docs/architecture/GOAL_PROMPTS.md 第一章和第四、五章，按第二章的映射从 W0 连续推进到 W9。第二章各条局部停止条件和第三章扩展任务不适用于本次全量执行。

我批准本文件逐项列出的 FM-001 至 FM-076（ChaoDiDiaoAA/Flowmate 原任务 #36 至 #96，OA 增量 #97 至 #111，以第二章逐条映射为准）对应的当前 v2.2.8 实施与测试 PLAN。核对唯一 Issue、计划内容、文件边界和依赖相符后，将本条指令作为这批计划的批准记录。历史 Draft 和待审批字段按实际授权同步。批准计划不代表依赖、测试或门禁已通过。

只执行已核对且获批的任务。不得发布本地 Issue、代签财务试点、启用 OA 外发、创建真实单据或执行付款。未获业务授权的节点记录 Blocked，继续无关节点。O01 至 O16 按飞书和钉钉各验一次。核对 OA-D01 至 OA-D06。原 97 个样例加 6 个个人 OA 样例和 1 个团队样例，共 104 个预置场景。新上传的动态会话不计入固定分母。

我授权 Agent 自动认领这 76 项、建分支、编码、测试、实机验证、修复、执行 pstack 双循环和本地 OCR 审查、暂存、提交、推送、创建 PR、转为可合并状态、自动合并本轮 PR、同步 main、回归、关闭对应 Issue、更新证据与任务图、自动解锁后续任务。全程不执行远程 CI，不设置人工确认、人工评审、人工体验签字或手动合并环节。由 Agent 实测界面和业务路径。此授权仅替换该范围旧文档中的人工交付步骤和远程 CI 要求，按第五章执行本地检查。保留产品内权限、用户授权和业务审批。

先从磁盘读取 C:\Users\yyc\.codex\AGENTS.md 和适用项目规则。读取 docs/architecture 下的 DEVELOP.md、ARCHITECTURE_AND_PLAN.md 和 issue-dag.html，核对 v2.2.8 总方案、OA 专项和双模式专项、76 份本地规格及已发布的 GitHub Issue、对应本地规格、独立 PLAN、验证 Skill、工作区和历史证据。以 Issue 为唯一规格，以 DEVELOP.md 为编排总控。不要重建任务图或另写 SPEC。禁止额外 worktree，保护用户文件、数据和既有服务。不发布生产版本，不扩展到其他 Issue。

从最早未交付且依赖满足的节点开始。按 DAG 和 G0–G16 串行门禁调度。独立调查和隔离验证可并行，代码及 Git 写入串行。每项执行 poteto-mode、必要的 architect、TDD、Baseline、Build、Unit、Integration、Live、Regression 和适用性能检查。用 verify-flowmate 依次 launch → doctor → drive → evidence → cleanup，逐条核验 PLAN 的 AC 与 TC。每个 Wave 或大功能执行 maintain-verification-skill 的 Source Wave → Live Pass → Triage。完成本地 OCR 并修复复验。

按第五章在每个远端动作前排除 CI 触发风险。验证当前 PR 版本后自动 squash 合并，核实合并提交已进入 origin/main，快进本地 main 并回归通过，再关单并回读。每次状态变化重算 Ready，立即继续。不要在计划、汇报、PR 创建、单项完成或 Wave 边界结束任务。中断后先对账再续跑，不重复提交、合并或关单。

失败时自主诊断、修复、复验。真实外部阻塞只冻结受影响的操作与依赖链，继续其他就绪节点。无可行路径且已穷尽授权范围内的恢复手段时，如实交付阻塞报告，不等待人工操作，不越权或伪造通过。W9 完成后核对全部 76 项、10 波外环、实机证据、OCR、PR、合并提交、Issue 关闭和 main 一致性，输出第五章规定的最终报告并结束。
```

### 执行依据

| 需核对的内容 | 依据 |
| --- | --- |
| 产品与部署 | [v2.2.8 总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [Personal Agent 双模式](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md) |
| 架构、依赖、验收 | [架构基线](./ARCHITECTURE_AND_PLAN.md) · [开发总控](./DEVELOP.md) · [任务图](./issue-dag.html) |
| 任务规格和计划 | [远端 Issue](https://github.com/ChaoDiDiaoAA/Flowmate/issues) · [本地 Issue](../issue/) · [独立计划](../plans/v2.2/) |
| 验证入口 | [项目验证 Skill](https://github.com/ChaoDiDiaoAA/Flowmate/blob/main/.agents/skills/verify-flowmate/SKILL.md) · [工程检查](https://github.com/ChaoDiDiaoAA/Flowmate/blob/main/.github/workflows/ci.yml) |

76 个节点、161 条直接依赖、218 个实施单元、959 项 AC、1432 个 TC，均为计划量。W9 的最后一个节点是 FM-049 / #84。FM-062 至 FM-076 对应 [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) 至 [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)。按已核实的任务图认领，禁止按编号顺序直接执行。

## 二、稳健分波接力版

每段单独执行。分波和单项只收口所选范围。全部路径相对项目根目录。

| 波次 | 任务数 | 验证排位 |
| --- | --- | --- |
| [W0 验证基线](#wave-0) | 3 | 01＋03 → 02 |
| [W1 端与契约](#wave-1) | 9 | 04＋12 → 05 → 06＋07 → 08 → 09 → 10＋11 |
| [W2 双模式与存储](#wave-2) | 5 | 50＋51 → 52＋53 → 54 |
| [W3 单票与待办](#wave-3) | 9 | 13＋28 → 14＋19 → 15 → 16＋20 → 21 → 22 |
| [W4 批次与资源](#wave-4) | 16 | 18＋26 → 23＋25 → 39＋40 → 38＋41 → 55＋58 → 17＋56 → 57＋62 → 24 → 27 |
| [W5 会话与研究](#wave-5) | 13 | 29＋35 → 30＋63 → 42＋43 → 31＋32 → 33＋36 → 34＋37 → 61 |
| [W6 迁移与百票联验](#wave-6) | 2 | 59 → 60 |
| [W7 评测回归](#wave-7) | 6 | 44＋48 → 45＋64 → 46＋47 |
| [W8 企业 OA 接入](#wave-8) | 12 | 65＋66 → 67 → 68 → 69 → 70 → 71 → 72＋73 → 74 → 75 → 76 |
| [W9 全量收口](#wave-9) | 1 | 49 |

### 中断恢复

```text
/goal 在 D:\code\Flowmate 恢复 docs/architecture/GOAL_PROMPTS.md 第一章已获批的 v2.2.8 全量任务。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。 从最早缺失的动作继续，核对 docs/plans/v2.2 中的计划、Git 状态、实机证据、已存在 PR、合并与关闭状态。禁止重发任何结果未知的外部请求。持续推进到 W9 或真实阻塞。
```

<a id="wave-0"></a>

### W0 · 验证基线（3 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W0「验证基线」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-001 (#36)、FM-003 (#38)、FM-002 (#37)。对应计划为 docs/plans/v2.2/FM-001-PLAN.md、docs/plans/v2.2/FM-003-PLAN.md、docs/plans/v2.2/FM-002-PLAN.md。
波外直接前置为 无。按每个节点分别判断。隔离验证上限 2，建议顺序 01＋03 → 02。01 交出可清理环境后启动 02。03 的四例须复验，M0 明确已知失败及影响。
实机验证按以下要求执行。隔离启动、端口冲突、重复清理，核对原 49 入口、四端 OA、97 样例与技能四例。
外环检查。检查功能地图能定位原始操作。缺失能力逐项登记，M0 通过才允许正式接入。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-001 · 建立四端隔离验证入口并核实启动与清理

[GitHub #36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) · [唯一规格](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) · [实施与测试计划](../plans/v2.2/FM-001-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W0 FM-001 (#36)「建立四端隔离验证入口并核实启动与清理」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-001-建立四端隔离验证入口并核实启动与清理.md 和 docs/plans/v2.2/FM-001-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/36。
前置 无。G0 基线，排位 1。V 泳道的验证协调者负责，候选并行 03。
依序完成 U01 隔离身份与资源 → U02 区分失败和缺环境 → U03 手动验证后自举。核验 8 项 AC 及 11 个 TC。
独占 .agents/skills/verify-flowmate/SKILL.md、scripts/verification/doctor.ts、tests/support/verification-environment.ts、tests/support/verification-actors.ts、tests/support/isolated-service.ts、tests/verification/isolation-doctor.integration.test.ts。不安装全局钩子、复制用户级 pstack、实现尚不存在的 Web 服务。
契约为 verifyEnvironment(action: launch/doctor/cleanup, root: Path, run: Key) → {pid:Id~, port:Id~, state:ready/blocked/clean}。扩展现有桌面配方。四端、OA 夹具、测试企业和端口分开。重复清理不得触及真实实例。 第二次清理后无遗留进程，已有文件不变。
在干净 Windows 测试账户启动 Electron 和静态站，记录各自根目录与 PID。占用测试端口再启动，应报告冲突。中断后执行清理，外部进程和已有文件仍在，重复清理不报误删。 让外部进程占用端口，并在同级目录放入保留文件。执行清理后，端口仍由外部进程持有，保留文件可读。
记录 docs/verification/issue-FM-001/baseline/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-003 · 修复发票技能可选工具声明与发现结果不一致

[GitHub #38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) · [唯一规格](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) · [实施与测试计划](../plans/v2.2/FM-003-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W0 FM-003 (#38)「修复发票技能可选工具声明与发现结果不一致」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md 和 docs/plans/v2.2/FM-003-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/38。
前置 无。G0 基线，排位 1。K 泳道的发票业务负责人负责，候选并行 01、02。
依序完成 U01 还原失败分叉 → U02 校正首个偏差层 → U03 重验真实请求。核验 8 项 AC 及 15 个 TC。
独占 packages/core/src/skill-hub/capability-map.ts、packages/core/src/skill-hub/loader.ts、packages/core/src/skill-hub/index.ts、packages/core/src/skill-hub/bundle.ts、tests/core/resources/resources.integration.test.ts、packages/core/src/skill-hub/state.ts。不针对样例硬编码提示、修改评测分母、顺带重写技能中心。
契约为 checkOptionalCapabilities(manifest, tools: ReadonlySet<string>) → {optionalCapabilityChecks?} / visibleFrozenSkills(frozen, tools, extensions?) → ResourceRef[]。保留技能回归的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 available、missing、empty、error 均回归，四者分别查工具授权和真实返回。
先运行 `bun --no-env-file test --timeout 30000 -t 'optional-invoice-' tests/core/resources/resources.integration.test.ts` 复现。再从桌面选择 invoice v2，用有表、空表、越界页与禁用表格工具的测试件逐次请求。对照 SDK、实际请求和回执，四例必须通过，缺工具时无对应调用。 只移除 list_invoice_tables 的授权，再给一个无表格页面。前者不能调用该工具，后者仍可调用但结果为空。两项均须保留 invoice v2 基础能力。
记录 docs/verification/issue-FM-003/baseline/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-002 · 固化四端业务样本和前端对照基线

[GitHub #37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) · [唯一规格](../issue/FM-002-固化四端业务样本和前端对照基线.md) · [实施与测试计划](../plans/v2.2/FM-002-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W0 FM-002 (#37)「固化四端业务样本和前端对照基线」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-002-固化四端业务样本和前端对照基线.md 和 docs/plans/v2.2/FM-002-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/37。
前置 01。G0 基线，排位 2。V 泳道的验证协调者负责，候选并行 03。
依序完成 U01 固定四端输入 → U02 核对桌面助手 → U03 区分浏览器入口。核验 10 项 AC 及 14 个 TC。
独占 tests/support/finance-scenarios.ts、tests/desktop/showcase-baseline.e2e.test.ts、tests/web/showcase-baseline.e2e.test.ts。不将回放数据导入生产、维护第二套产品导航。
契约为 captureBaseline(surface: desktop/b/c/mobile, sample: Key, viewport: Size) → {menu:Key[], messages:Rev, screenshot:Path}。保留原 49 个入口与 97 个样例。新增四端 OA 导航和独立平台回放，禁止写当前申请。 原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。
对静态站与新版静态包 分别抽查 S2、S28、S36、S47。核对入口数 13＋13＋9＋14，S2 切页保持 B-002，手机返回保持 S47。故意更换中栏票据，右栏仍指向原票。验证报告能区分静态与正式来源。 在隔离清单中去掉一个手机入口并重复一个样例号。检查必须同时报出缺项和重号，恢复后计数正确。
记录 docs/verification/issue-FM-002/baseline/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-1"></a>

### W1 · 端与契约（9 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W1「端与契约」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-004 (#39)、FM-012 (#47)、FM-005 (#40)、FM-006 (#41)、FM-007 (#42)、FM-008 (#43)、FM-009 (#44)、FM-010 (#45)、FM-011 (#46)。对应计划为 docs/plans/v2.2/FM-004-PLAN.md、docs/plans/v2.2/FM-012-PLAN.md、docs/plans/v2.2/FM-005-PLAN.md、docs/plans/v2.2/FM-006-PLAN.md、docs/plans/v2.2/FM-007-PLAN.md、docs/plans/v2.2/FM-008-PLAN.md、docs/plans/v2.2/FM-009-PLAN.md、docs/plans/v2.2/FM-010-PLAN.md、docs/plans/v2.2/FM-011-PLAN.md。
波外直接前置为 01、02。按每个节点分别判断。隔离验证上限 2，建议顺序 04＋12 → 05 → 06＋07 → 08 → 09 → 10＋11。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。
实机验证按以下要求执行。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
外环检查。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-004 · 用同一批次验证 Web 接入与企业业务宿主边界

[GitHub #39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) · [唯一规格](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) · [实施与测试计划](../plans/v2.2/FM-004-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-004 (#39)「用同一批次验证 Web 接入与企业业务宿主边界」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md 和 docs/plans/v2.2/FM-004-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/39。
前置 01。G2 契约，排位 3。A 泳道的原型验证负责人负责，候选并行 12。
依序完成 U01 同进程受理原型 → U02 委托路径对照 → U03 比较恢复与开销。核验 8 项 AC 及 11 个 TC。
独占 tests/experiments/web-authority.integration.test.ts、tests/experiments/web-authority/。不上线网关、选定外部身份供应商或默认开放桌面桥。
契约为 compareIngress(mode: embedded/delegated, principal: Principal, request: Key, todoId:Id) → {denied:Rev, duplicates:Rev, elapsedMs:Rev}。保留Web选型的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 两组实验都保留原数据与拒绝数，未达标就不推荐。
用两个测试组织和两个浏览器提交待办 71，在写入后切断连接并重启入口。逐组列出错误写入数、恢复时间、请求延迟分布、内存及运维步骤。交付可复跑推荐和适用条件，明确在线入口与 Authority 各自职责。 在接入层与业务受理之间撤销成员资格。两种原型都应拒绝写入。发生一次越权、错投或重复写入即淘汰该方案。
记录 docs/verification/issue-FM-004/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-012 · 验证原件接收与解析服务的正式衔接

[GitHub #47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) · [唯一规格](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) · [实施与测试计划](../plans/v2.2/FM-012-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-012 (#47)「验证原件接收与解析服务的正式衔接」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-012-验证原件接收与解析服务的正式衔接.md 和 docs/plans/v2.2/FM-012-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/47。
前置 01。G3 存储，排位 3。I 泳道的原型验证负责人负责，候选并行 04、05、08、09。
依序完成 U01 记录配对输入 → U02 对照接收适配 → U03 核对结果与成本。核验 8 项 AC 及 11 个 TC。
独占 tests/experiments/material-intake.integration.test.ts、tests/experiments/material-intake/。不新增 OCR 引擎、购买外部服务、使用真实财务原件。
契约为 probeMaterial(original:File, parsed:File~, source:Key) → {document:Doc~, pages:Rev, state:pending/ready/failed}。保留材料实验的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 两份同名原件可按 ID 追到各自版本，失败材料不进入候选集合。
在隔离资料根导入两组同名票据和一份损坏材料，断开解析再恢复。比较错绑次数、页码可定位率、耗时与人工准备成本。给出推荐的接收契约、失败样本和适用范围。 把另一张同名票的解析输出放入当前请求。不得绑定或进入候选。恢复正确关联后，对原件引用逐页复核。
记录 docs/verification/issue-FM-012/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-005 · 迁移共享界面并验证原型组件在主仓运行

[GitHub #40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) · [唯一规格](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) · [实施与测试计划](../plans/v2.2/FM-005-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-005 (#40)「迁移共享界面并验证原型组件在主仓运行」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md 和 docs/plans/v2.2/FM-005-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/40。
前置 02。G1 前端，排位 4。U 泳道的前端协调者负责，候选并行 12。
依序完成 U01 锁定复用边界 → U02 协调三栏尺寸 → U03 抽出受控交互 → U04 验证公共导出。核验 10 项 AC 及 15 个 TC。
独占 package.json、bun.lock、tsconfig.json、packages/ui/package.json、packages/ui/src/index.ts、packages/ui/src/layout/、packages/ui/src/theme/、packages/ui/src/primitives/、packages/ui/NOTICE.txt、packages/ui/src/entries/、tests/contracts/shared-layout.integration.test.ts。不升级框架、建立第二套主题系统、重做业务页面。
契约为 renderPanel(props: {surface:Key, selectedId:Id~, phase:loading/empty/ready/error, onSelect:(id:Id)→void}) → ReactElement。复用列表、状态标签和权限提示。OA 的确认和意见由领域组件接管。 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。
用相同长表和输入框在隔离渲染窗口与浏览器挂载。对照 1199/1200、723/724 两侧，拖动至最小宽度，切深浅主题与减少动效。验证正文无横向溢出、表格可独立滚动、焦点可回到触发按钮。 将长编号、长表格和禁用按钮放入最窄面板，连续弹出并关闭确认框。页面本身不横滚，焦点不落到已销毁的控件。
记录 docs/verification/issue-FM-005/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-006 · 建立统一 Web 工程并按终端切换业务入口

[GitHub #41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) · [唯一规格](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) · [实施与测试计划](../plans/v2.2/FM-006-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-006 (#41)「建立统一 Web 工程并按终端切换业务入口」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-006-建立统一Web工程并按终端切换业务入口.md 和 docs/plans/v2.2/FM-006-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/41。
前置 05。G1 前端，排位 5。U 泳道的前端协调者负责，候选并行 07。
依序完成 U01 统一构建入口 → U02 按角色解析导航 → U03 恢复个人设置。核验 10 项 AC 及 14 个 TC。
独占 apps/web/package.json、apps/web/index.html、apps/web/vite.config.ts、apps/web/src/main.tsx、apps/web/src/navigation/、apps/web/src/layout/、apps/web/src/account/、tests/web/web-navigation.integration.test.ts。不决定后端登录方式、复制静态压缩包或授予角色。
契约为 resolveEntry(surface:b/c/mobile, roles:Role[], route:Key) → {view:Key~, canEnter:Bool, returnTo:Key}。登记 B、C、手机的 OA 入口。公开包和内网构建隔离，生产不加载模拟决定。 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。
在同一构建产物下打开 B、C、手机三个入口，刷新深链接，切主题、返回和缩放。用受控角色夹具核对 B 与 C 菜单差异，验证没有独立 web-b、web-c 产物或 Electron 依赖。真实授权另验。在手机「我的」修改深色模式和精简回答，刷新后核对显示、历史文本与记忆条数。 在经办人模式粘贴团队管理地址，再改为宽屏。页面不得解锁财务操作，也不能返回示例成功数据。
记录 docs/verification/issue-FM-006/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-007 · 接入 Electron 工作台与受控桌面导航

[GitHub #42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) · [唯一规格](../issue/FM-007-接入Electron工作台与受控桌面导航.md) · [实施与测试计划](../plans/v2.2/FM-007-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-007 (#42)「接入 Electron 工作台与受控桌面导航」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-007-接入Electron工作台与受控桌面导航.md 和 docs/plans/v2.2/FM-007-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/42。
前置 05。G1 前端，排位 5。D 泳道的前端协调者负责，候选并行 06。
依序完成 U01 核对桌面加载 → U02 绑定位置与视图 → U03 保留窗口与面板。核验 14 项 AC 及 20 个 TC。
独占 apps/desktop/renderer/src/app.tsx、apps/desktop/renderer/src/main.tsx、apps/desktop/renderer/src/styles.css、apps/desktop/renderer/src/panel-layout.tsx、apps/desktop/renderer/src/settings-workbench.tsx、electron.vite.config.ts、apps/desktop/renderer/src/desktop-navigation/、tests/desktop/desktop-navigation.integration.test.ts。不让网页访问本机设备、重写宿主生命周期。
契约为 openDesktop(view:Key, mode:local/service, revision:Rev) → {connected:Bool, active:Key~}。桌面 OA 导航保留原工作区和返回位置。审批详情不复用设备授权弹窗。 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。
在 Windows Electron 切换本机和测试后台服务，调整窗口和面板后重开。模拟服务失联，核对只存在原宿主的数据根和写入者。检查快捷键、工作区唯一入口和 B、C 入口的未授权提示。 切自托管只读状态，断开后不得自动切回本地接管。 退出测试服务后触发写入并切换连接。旧窗口的回复不能改变当前票据，更不能自动另开写入者。
记录 docs/verification/issue-FM-007/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-008 · 建立可信登录与组织成员上下文

[GitHub #43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) · [唯一规格](../issue/FM-008-建立可信登录与组织成员上下文.md) · [实施与测试计划](../plans/v2.2/FM-008-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-008 (#43)「建立可信登录与组织成员上下文」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-008-建立可信登录与组织成员上下文.md 和 docs/plans/v2.2/FM-008-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/43。
前置 04、06。G2 契约，排位 6。A 泳道的契约协调者负责，候选并行 12。
依序完成 U01 解析可信主体 → U02 交换与撤销凭据 → U03 切换客户端身份。核验 14 项 AC 及 23 个 TC。
独占 apps/web/src/auth/、apps/web-api/src/identity/、packages/contracts/src/identity.ts、packages/core/src/access-identity/、tests/contracts/authenticated-membership.integration.test.ts。不自建账号平台、开放第三方登录渠道或自行确定组织政策。
契约为 resolvePrincipal(session:Secret, organization?:Key) → Principal。登录主体只提供租户和成员，员工和部门绑定由 64 核验。 伪造身份、过期和跨组织请求无法读取受限资料。
使用财务人员和经办人独立登录，在第二组织建立同名用户。交换请求体用户、注销后回退历史页、移除成员再刷新。核对拒绝响应、脱敏审计与零跨组织数据，恢复原成员后须重新授权。 在浏览器保留原深链接，移除组织成员后重新访问。查询和写入均须被拒绝，页面不显示缓存的票据摘要。
记录 docs/verification/issue-FM-008/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-009 · 统一桌面与 Web 的命令受理和回执查询

[GitHub #44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) · [唯一规格](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) · [实施与测试计划](../plans/v2.2/FM-009-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-009 (#44)「统一桌面与 Web 的命令受理和回执查询」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-009-统一桌面与Web的命令受理和回执查询.md 和 docs/plans/v2.2/FM-009-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/44。
前置 08、07。G2 契约，排位 7。A 泳道的契约协调者负责，候选并行 12。
依序完成 U01 定义操作身份 → U02 核对桌面白名单 → U03 实现 Web 回查 → U04 连接业务写入者。核验 11 项 AC 及 19 个 TC。
独占 apps/composition.ts、apps/host/dispatch.ts、apps/desktop/main/index.ts、apps/desktop/preload/index.ts、packages/core/src/application.ts、packages/core/src/index.ts、packages/contracts/src/index.ts、apps/cloud-authority-service.ts、apps/cloud-desktop-gateway.ts、packages/contracts/src/operation-envelope.ts、apps/web-api/src/entry.ts、apps/web-api/src/dispatch.ts、apps/web/src/transport/、tests/contracts/command-receipts.integration.test.ts、apps/host/command-registration/。不统一重写所有业务接口、创建通用消息总线、直接访问本机库。
契约为 lookupOperation(principal:Principal, requestId:Key) → Operation。保留原操作路由。统一注册新增 v2 工作区 API 及事件流，不把平台凭据传给 Renderer。 同一意图只有一笔回执，旧连接不触发新提交。
用已有测试命令分别走受控 IPC 和浏览器入口。提交后断开返回通道，恢复后查到同一结果。以同标识改变输入并注入旧连接事件，验证无重复副作用、无跨目标刷新。对照原操作和错误码。 对已受理请求改一个金额并复用原操作号。应返回意图冲突，原金额、回执和已写入条数不变。
记录 docs/verification/issue-FM-009/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-010 · 按对象和动作核验财务与经办人权限

[GitHub #45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · [唯一规格](../issue/FM-010-按对象和动作核验财务与经办人权限.md) · [实施与测试计划](../plans/v2.2/FM-010-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-010 (#45)「按对象和动作核验财务与经办人权限」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-010-按对象和动作核验财务与经办人权限.md 和 docs/plans/v2.2/FM-010-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/45。
前置 09。G3 存储，排位 8。A 泳道的契约协调者负责，候选并行 11。
依序完成 U01 固定动作矩阵 → U02 按对象拦截 → U03 处理撤权。核验 8 项 AC 及 11 个 TC。
独占 packages/core/src/access/、apps/web-api/src/access/、apps/web/src/access/、packages/contracts/src/resource-access.ts、tests/support/access-matrix.ts、tests/contracts/object-permissions.integration.test.ts。不重设组织层级、默认授予所有财务人员审批权。
契约为 authorize(principal:Principal, action:Key, resource:{kind:Key,id:Key,revision:Rev}) → {allowed:Bool, fields:Key[], reason:Key~}。核对申请人、授权复核员和管理员的不同可见范围。越区查询不暴露申请存在性。 相同票号在不同主体下只返回获准字段。
用团队复核员、指定经办人和无关同事对同一票逐一查询与提交。运行中撤权后复查下载、事件和后台写入，比较脱敏审计、可见计数和业务记录。越权泄露和非法写入均为零。 以无关同事身份直接访问文件、导出、搜索和进度接口。比较不存在的对象，响应不得泄露目标是否存在或数量。
记录 docs/verification/issue-FM-010/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-011 · 验证历史数据归属与版本迁移的可恢复性

[GitHub #46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) · [唯一规格](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) · [实施与测试计划](../plans/v2.2/FM-011-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W1 FM-011 (#46)「验证历史数据归属与版本迁移的可恢复性」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md 和 docs/plans/v2.2/FM-011-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/46。
前置 09。G3 存储，排位 8。S 泳道的存储负责人负责，候选并行 10。
依序完成 U01 归属预检 → U02 提交结构迁移 → U03 对照恢复行为。核验 8 项 AC 及 11 个 TC。
独占 packages/core/src/storage/bootstrap.ts、packages/core/src/storage/migrations/、packages/core/src/storage/repositories.ts、packages/core/src/storage/scope-migration.ts、tests/support/legacy-scope.ts、tests/contracts/historical-ownership.integration.test.ts。不改写生产库、上传旧历史、预先保留迁移编号。
契约为 migrateScope(copy:Path, from:Rev, to:Rev) → {moved:Rev, quarantined:Rev, rejected:Rev}。保留归属迁移的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。
准备两组织、同名目录、无归属历史和在途操作。分别错配组织、用户、目录并尝试写入。执行试迁移、中断、恢复和再次迁移。列出迁移前后逐项归属、数量、耗时、拒绝结果和恢复依据。 用待办 71 的版本 1 覆盖已提交的版本 2。更新应影响零行。中断迁移后恢复副本，未知主体仍处于隔离状态。
记录 docs/verification/issue-FM-011/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-2"></a>

### W2 · 双模式与存储（5 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W2「双模式与存储」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-050 (#85)、FM-051 (#86)、FM-052 (#87)、FM-053 (#88)、FM-054 (#89)。对应计划为 docs/plans/v2.2/FM-050-PLAN.md、docs/plans/v2.2/FM-051-PLAN.md、docs/plans/v2.2/FM-052-PLAN.md、docs/plans/v2.2/FM-053-PLAN.md、docs/plans/v2.2/FM-054-PLAN.md。
波外直接前置为 01、11、09。按每个节点分别判断。隔离验证上限 2，建议顺序 50＋51 → 52＋53 → 54。50 与 51 分离主机资源。52 另需 11，53 需 50、51。54 需两库与 09，查状态不触发执行。
实机验证按以下要求执行。无 Docker 验证本地原库。再核实 PG 专库角色、原卷写者、Socket 和执行许可。旧 epoch 不能派发。
外环检查。检查三服务网络与凭据、存储权限、原生格式和未决动作。各凭证独立验证。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-050 · 核验本地唯一写者与启动修正

[GitHub #85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) · [唯一规格](../issue/FM-050-核验本地唯一写者与启动修正.md) · [实施与测试计划](../plans/v2.2/FM-050-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W2 FM-050 (#85)「核验本地唯一写者与启动修正」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-050-核验本地唯一写者与启动修正.md 和 docs/plans/v2.2/FM-050-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/85。
前置 01。G9 本地与部署，排位 9。L 泳道的本地运行时负责人负责，候选并行 51。
依序完成 U01 串行化同库写入 → U02 限定原宿主恢复 → U03 验证冷启与关闭。核验 14 项 AC 及 17 个 TC。
独占 apps/local-durable-runtime.ts、packages/core/src/storage/write-coordinator.ts、tests/runtime-durable/storage.integration.test.ts。不将本地库搬入 PG 或改变本地原有恢复策略。
契约为 openLocal(root:Path, owner:host/service, workspaceId:Key) → {writable:Bool, repaired:Rev}。本地离线不直连 OA，可信交接必须由本人选择。 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。
在隔离旧根建立 W41，分别测试 Host 退出与显式后台服务存活。断开 Docker 后仍可开原库，二次对账新增修正为零。 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。
记录 docs/verification/issue-FM-050/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-051 · 建立本机 Docker 三服务与受限桥接

[GitHub #86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) · [唯一规格](../issue/FM-051-建立本机Docker三服务与受限桥接.md) · [实施与测试计划](../plans/v2.2/FM-051-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W2 FM-051 (#86)「建立本机 Docker 三服务与受限桥接」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-051-建立本机Docker三服务与受限桥接.md 和 docs/plans/v2.2/FM-051-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/86。
前置 01。G9 本地与部署，排位 9。Z 泳道的本机部署负责人负责，候选并行 50。
依序完成 U01 确定三服务配置 → U02 拒绝错误目标 → U03 验收控制面启停。核验 12 项 AC 及 15 个 TC。
独占 deploy/self-hosted/、apps/desktop/main/cloud-ssh-launch.ts、apps/desktop/main/cloud-ssh-session.ts、tests/desktop/cloud-ssh-launch.integration.test.ts。不安装第二个 PG、对公网开放管理端口或接管 Docker 引擎。
契约为 inspectEnvironment(context:Key, profile:control/execution) → {local:Bool, stores:Key[], blockers:Key[]}。复用部署根与容器内网。连接器使用独立身份出站，不增加公网端口。 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。
在获批测试机核对三服务的 UID、只读挂载和网络矩阵。单独启动控制面不得派发。停用本项目后共享 PG 与旁路应用仍可用。 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。
记录 docs/verification/issue-FM-051/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-052 · 接入既有 PostgreSQL 并迁移业务事务

[GitHub #87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · [唯一规格](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) · [实施与测试计划](../plans/v2.2/FM-052-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W2 FM-052 (#87)「接入既有 PostgreSQL 并迁移业务事务」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-052-接入既有PostgreSQL并迁移业务事务.md 和 docs/plans/v2.2/FM-052-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/87。
前置 11、51。G9 本地与部署，排位 10。S 泳道的业务存储负责人负责，候选并行 53。
依序完成 U01 隔离业务主键 → U02 提交完整业务事实 → U03 接入 Authority。核验 9 项 AC 及 12 个 TC。
独占 packages/core/src/storage/self-hosted/、apps/cloud-authority-main.ts、tests/core/storage/pa-postgres.integration.test.ts。不改写现有 PG 部署、直接复用本地库结构或把 Pi 表迁入 PG。
契约为 commitCommand(scope:Principal, workspaceId:Key, expectedRevision:Rev, requestId:Key) → {revision:Rev, receipt:Key}。为 63 预留业务专库最小权限和增量迁移接口。禁止接管原生任务库。 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。
用两个隔离工作区提交同号 Work，检查各自可见性。并发更新同一修订只允许一方生效。回滚试验后无脏事件，连接池归还。 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。
记录 docs/verification/issue-FM-052/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-053 · 核验原生卷绑定与 Pi 任务恢复

[GitHub #88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) · [唯一规格](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) · [实施与测试计划](../plans/v2.2/FM-053-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W2 FM-053 (#88)「核验原生卷绑定与 Pi 任务恢复」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-053-核验原生卷绑定与Pi任务恢复.md 和 docs/plans/v2.2/FM-053-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/88。
前置 50、51。G9 本地与部署，排位 10。N 泳道的原生运行时负责人负责，候选并行 52。
依序完成 U01 只读验证卷身份 → U02 按原生状态恢复 → U03 核对中断计数。核验 18 项 AC 及 27 个 TC。
独占 apps/cloud-runtime-storage.ts、packages/runtime-durable/src/runtime.ts、tests/runtime-durable/pa-restart.integration.test.ts。不升级 Pi 依赖、直接重置原生内部 JSON 或离线恢复已丢失卷。
契约为 inspectNative(binding:Key, format:Id, readOnly:Bool) → {valid:Bool, pendingEffects:Rev, next:Cursor~}。OA 账本不写入 Pi 原生卷。缺卷不得创建替代根。 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。
准备 101 条提交、101 个会话和 257 个任务，第二页放一条错误绑定。只读扫描须拦截。用原卷核对 pending、running、waiting、sleeping、completing、terminal 的恢复结果。 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。
记录 docs/verification/issue-FM-053/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-054 · 实现本机控制协议与当次执行许可

[GitHub #89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · [唯一规格](../issue/FM-054-实现本机控制协议与当次执行许可.md) · [实施与测试计划](../plans/v2.2/FM-054-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W2 FM-054 (#89)「实现本机控制协议与当次执行许可」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-054-实现本机控制协议与当次执行许可.md 和 docs/plans/v2.2/FM-054-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/89。
前置 09、52、53。G10 执行许可，排位 11。T 泳道的控制协议负责人负责，候选并行 无。
依序完成 U01 界定控制信封 → U02 限制本机入口 → U03 控制当次许可 → U04 查证关停结果。核验 18 项 AC 及 28 个 TC。
独占 packages/contracts/src/pa-control.ts、apps/desktop/main/pa-control.ts、apps/pa-control/、tests/contracts/pa-control.integration.test.ts。不把控制接口公开为 HTTP 或让网页、模型直接访问 Docker。
契约为 control(command:ControlCommand, caller:LocalController) → ControlReceipt。执行许可独立于只读和送审许可。两类 OA 授权均不由 enable 推导。 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。
分别测试只读握手、旧版本、重复开启、过期许可、只选 W41 和重复停用。确认仅 enable 不启动存量 Work，stop 回包丢失可按原号查。 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。
记录 docs/verification/issue-FM-054/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-3"></a>

### W3 · 单票与待办（9 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W3「单票与待办」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-013 (#48)、FM-028 (#63)、FM-014 (#49)、FM-019 (#54)、FM-015 (#50)、FM-016 (#51)、FM-020 (#55)、FM-021 (#56)、FM-022 (#57)。对应计划为 docs/plans/v2.2/FM-013-PLAN.md、docs/plans/v2.2/FM-028-PLAN.md、docs/plans/v2.2/FM-014-PLAN.md、docs/plans/v2.2/FM-019-PLAN.md、docs/plans/v2.2/FM-015-PLAN.md、docs/plans/v2.2/FM-016-PLAN.md、docs/plans/v2.2/FM-020-PLAN.md、docs/plans/v2.2/FM-021-PLAN.md、docs/plans/v2.2/FM-022-PLAN.md。
波外直接前置为 10、11、12、52、54、03。按每个节点分别判断。隔离验证上限 2，建议顺序 13＋28 → 14＋19 → 15 → 16＋20 → 21 → 22。13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。
实机验证按以下要求执行。同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。
外环检查。复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-013 · 登记票据并将原件与解析版本可靠绑定

[GitHub #48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · [唯一规格](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) · [实施与测试计划](../plans/v2.2/FM-013-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-013 (#48)「登记票据并将原件与解析版本可靠绑定」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-013-登记票据并将原件与解析版本可靠绑定.md 和 docs/plans/v2.2/FM-013-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/48。
前置 10、11、12、52。G3 存储，排位 12。I 泳道的发票业务负责人负责，候选并行 28。
依序完成 U01 固定原件版本 → U02 断点续传材料 → U03 限制网页上传 → U04 统一接收回显。核验 22 项 AC 及 34 个 TC。
独占 packages/data/src/documents.ts、apps/cloud-material-upload.ts、apps/cloud-material-export.ts、apps/desktop/main/cloud-material-transfer.ts、packages/data/src/parsed-document.ts、apps/desktop/renderer/src/material-intake/、apps/web/src/materials/、apps/web-api/src/materials/、tests/finance/invoice-registration.integration.test.ts。不改变原件内容、静默扩充既有事项票组。
契约为 registerDocument(actor:Principal, file:File, todoId?:Id) → Material。向 62 交接原件编号与票面版本。重复上传不能形成第二份可报销权益。 同名两版均在，失败项可定位且不会污染可处理集合。
在桌面导入成对材料，B 端批量登记，C 端和手机仅向本人允许的入口提交。混入同名文件、缺解析材料并取消一次拍摄，核对每项文档 ID、版本、解析状态和引用数，恢复后不重复登记。从台账移除一张测试票，原件保持可读且文件未删除。 将 B 的解析结果挂到 A 的旧版本，再取消一个未完成上传。两者均不得给 A 增加可核验版本。
记录 docs/verification/issue-FM-013/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-028 · 为本人建立可持久查询的一级私有目录

[GitHub #63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) · [唯一规格](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) · [实施与测试计划](../plans/v2.2/FM-028-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-028 (#63)「为本人建立可持久查询的一级私有目录」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-028-为本人建立可持久查询的一级私有目录.md 和 docs/plans/v2.2/FM-028-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/63。
前置 10、11。G3 存储、G4 交接，排位 12。S 泳道的工作区与记忆负责人负责，候选并行 13、15、21、22。
依序完成 U01 限定一级归属 → U02 投影私有列表 → U03 切换目录。核验 16 项 AC 及 24 个 TC。
独占 apps/desktop/renderer/src/workspace.tsx、packages/contracts/src/private-folder.ts、packages/core/src/private-folders/、apps/web-api/src/folders/、packages/ui/src/folders/、apps/web/src/folders/、apps/desktop/renderer/src/folders/、tests/workspace/private-folders.integration.test.ts。不实现共享或嵌套文件夹、批量迁移归属不明历史。
契约为 createFolder(principal:Principal, name:Name) → Folder。保留私有目录的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 改名保持 ID，跨组织无结果，空名或超长输入不写入。
两个组织和两位用户分别创建月末复核。改名并重新登录，核对 ID 稳定、对方搜索与计数无泄露。切目录后原草稿和焦点不可见，团队业务台账保持不变。 同一账号输入规范化后相同的名称、空白及 33 字名称。分别核对冲突与非法输入，另一账号同名目录仍能独立创建。
记录 docs/verification/issue-FM-028/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-014 · 从台账与原件工作台定位证据和只读历史

[GitHub #49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) · [唯一规格](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) · [实施与测试计划](../plans/v2.2/FM-014-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-014 (#49)「从台账与原件工作台定位证据和只读历史」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-014-从台账与原件工作台定位证据和只读历史.md 和 docs/plans/v2.2/FM-014-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/49。
前置 13。随 W3 汇合，排位 13。I 泳道的发票业务负责人负责，候选并行 19。
依序完成 U01 从历史恢复定位 → U02 限制原件响应 → U03 接入跨端阅读器。核验 18 项 AC 及 27 个 TC。
独占 apps/desktop/renderer/src/invoice-evidence.ts、apps/desktop/renderer/src/processing-history.tsx、packages/ui/src/evidence/、apps/web/src/evidence/、apps/web-api/src/evidence/、tests/finance/evidence-locator.integration.test.ts。不重新解析、裁决候选或恢复已撤销权限。
契约为 readEvidence(actor:Principal, document:Doc, page:Id) → {text:Text, boxes:Box[]}。原件追溯显示经授权的申请状态。过期引用不能跳转到同名原件。 同一引用切换页面后位置不变，失权后原文不可见。
打开 A-001 销售方栏，切换 B-002 后重开旧引用，仍定位原页。手机放大再返回原列表。单独撤销模型访问时人工仍可按原授权查看，再撤销原件读取权限后重试，核对无原文返回、无新 Run、无新增候选。 保留一个旧页码链接，更换选票并撤销旧票读取权。点击应显示失权，不返回原文，也不能跳到当前票同页。
记录 docs/verification/issue-FM-014/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-019 · 固定票组并创建可独立追踪的持续事项

[GitHub #54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · [唯一规格](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) · [实施与测试计划](../plans/v2.2/FM-019-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-019 (#54)「固定票组并创建可独立追踪的持续事项」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-019-固定票组并创建可独立追踪的持续事项.md 和 docs/plans/v2.2/FM-019-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/54。
前置 13、54。随 W3 汇合，排位 13。B 泳道的持续事项负责人负责，候选并行 14。
依序完成 U01 限定创建输入 → U02 持久化固定集合 → U03 约束团队登记 → U04 保持桌面位置。核验 26 项 AC 及 37 个 TC。
独占 packages/core/src/personal-agent/invoice-work.ts、packages/core/src/personal-agent/admission.ts、apps/desktop/renderer/src/personal-agent.tsx、packages/contracts/src/personal-agent.ts、apps/web/src/works/、apps/web-api/src/works/、tests/finance/work-admission.integration.test.ts、apps/web/src/work-config/。不设计新的调度引擎、允许静默追加票据。
契约为 create(input:InvoiceWorkCreateRequest) → InvoiceWorkCreateReceipt。保留原 workId 和 itemId。申请等待不续跑旧 Agent。 重复创建只返回原 Work，历史材料集合不扩大。
在本地和本机 Docker 授权入口各建一组隔离事项。只存草稿核对无执行，确认两票后查到一个事项与两个唯一条目。重送标识并新增第三张票，原条目和资料版本保持不变。预算不足时确认界面必须说明阻塞原因，运行数保持不变。 提交后改选其他票重放创建标识。应提示意图冲突，原票组、原事项目标和条目数保持不变。
记录 docs/verification/issue-FM-019/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-015 · 从单票取证与金额复算生成可追溯候选

[GitHub #50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) · [唯一规格](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) · [实施与测试计划](../plans/v2.2/FM-015-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-015 (#50)「从单票取证与金额复算生成可追溯候选」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-015-从单票取证与金额复算生成可追溯候选.md 和 docs/plans/v2.2/FM-015-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/50。
前置 14、03。随 W3 汇合，排位 14。I 泳道的发票业务负责人负责，候选并行 28。
依序完成 U01 校准金额与依据 → U02 限制候选写入 → U03 反馈受理与持久结果。核验 20 项 AC 及 28 个 TC。
独占 packages/employee-invoice/src/tools/save_invoice_candidate.ts、packages/employee-invoice/src/tools/calculate_invoice_amounts.ts、apps/desktop/renderer/src/invoice-page.tsx、apps/web/src/invoice-check/、apps/web-api/src/invoice-check/、tests/finance/invoice-candidates.integration.test.ts。不正式接受、自动入账、增加模型供应商。
契约为 checkInvoice(jobId:Id, document:Doc, goalMode:answer/save-candidate) → Accepted。保留单票候选的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 缺税号保持未知，金额能复算，保存成功才出现候选 ID。
对 A、B 两票执行问答再发起获准的保存，核对 100＋13、200＋26、原件页和工具调用。重送同一请求，候选不重复。仅问答时无新候选，保存后仍不能直接交付。 给 A 只提供购买方税号，再让候选保存工具中止。销售方税号必须为空，不能显示候选已保存或新增持久版本。
记录 docs/verification/issue-FM-015/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-016 · 保存人工复核版本并按原候选接受或拒绝

[GitHub #51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) · [唯一规格](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) · [实施与测试计划](../plans/v2.2/FM-016-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-016 (#51)「保存人工复核版本并按原候选接受或拒绝」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md 和 docs/plans/v2.2/FM-016-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/51。
前置 15。G4 交接，排位 15。I 泳道的发票业务负责人负责，候选并行 20。
依序完成 U01 校验候选版本 → U02 接回填表回执 → U03 投影复核结果 → U04 交叉回放决定。核验 28 项 AC 及 41 个 TC。
独占 packages/core/src/invoice-edit/service.ts、apps/desktop/renderer/src/invoice-form.ts、apps/desktop/main/invoice-form-bridge.ts、apps/web/src/candidate-decision/、apps/web-api/src/candidate-decision/、tests/finance/review-decisions.integration.test.ts。不把拒绝候选当成最终拒绝事项、静默接受模型建议。
契约为 decideCandidate(jobId:Id, candidateId:Id, revision:Rev, dirty:Bool) → Candidate。向 26 交付冻结票面与接受回执。人工接受不等于已处置或已完成 OA 审批。 陈旧决定零写入，同一保存请求仅增加一个版本。
两个窗口打开同一版本，先保存新版本再用旧窗口接受，应拒绝旧决定。模拟 Fill 未确认与保存丢响应，核对只生成一版。分别验证接受、拒绝原因与只读历史，未触发事项结项。 用旧窗口对已更新版本填表并提交决定。检查冲突提示、原草稿和版本数，不能出现第二份有效决定。
记录 docs/verification/issue-FM-016/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-020 · 逐票调度并让缺件票不阻塞其他票据

[GitHub #55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) · [唯一规格](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) · [实施与测试计划](../plans/v2.2/FM-020-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-020 (#55)「逐票调度并让缺件票不阻塞其他票据」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md 和 docs/plans/v2.2/FM-020-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/55。
前置 19、15。随 W3 汇合，排位 15。B 泳道的持续事项负责人负责，候选并行 16。
依序完成 U01 隔离阶段输入 → U02 逐票推进 → U03 投影票组进度。核验 11 项 AC 及 17 个 TC。
独占 apps/personal-agent.ts、packages/core/src/personal-agent/coordination.ts、packages/core/src/personal-agent/phase-context.ts、packages/core/src/personal-agent/invoice-todos.ts、apps/web/src/item-progress/、apps/desktop/renderer/src/item-progress/、tests/finance/item-progress.integration.test.ts。不实现人员指派界面、改写已完成的业务事实。
契约为 readProgress(workId:Id, itemId:Id) → {item:Item, attemptId:Id~, reason:Text~}。保留逐票调度的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 一个待办、一张独立候选，失败条目不阻塞另一票。
在隔离运行时启动两票，阻塞 A 的税号输入，让 B 完成。重启原宿主后核对每票尝试、待办、工具与候选数，A 保持待补，B 仅保存一次。 仅耗尽 A 的条目预算，重放 B 的完成事件。A 不继续，B 不新增候选，协调器仍能查到原待办。
记录 docs/verification/issue-FM-020/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-021 · 按指派关系向电脑和手机分发个人待办

[GitHub #56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) · [唯一规格](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) · [实施与测试计划](../plans/v2.2/FM-021-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-021 (#56)「按指派关系向电脑和手机分发个人待办」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-021-按指派关系向电脑和手机分发个人待办.md 和 docs/plans/v2.2/FM-021-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/56。
前置 20。随 W3 汇合，排位 16。B 泳道的持续事项负责人负责，候选并行 28。
依序完成 U01 检查指派范围 → U02 构建本人投影 → U03 交接电脑与手机。核验 17 项 AC 及 28 个 TC。
独占 apps/web-api/src/assignments/、apps/web/src/inbox/、packages/core/src/personal-agent/assignment-scope.ts、tests/finance/assigned-inbox.integration.test.ts、packages/core/src/personal-agent/work-access.ts、apps/desktop/renderer/src/work-access/。不自行制定组织角色政策、读取私人会话。
契约为 assignTodo(workId:Id, itemId:Id, todoId:Id, assigneeId:Key, revision:Rev) → Todo。待办仅向有权成员显示原申请入口，列表不能签发平台审批决定。 更换办理人后原用户列表、直达与写入均失效。
用两位经办人分别登录，将待办 71 从甲转给乙。电脑和手机刷新后仅乙能进入，甲的原页面提交被拒绝。财务侧可查指派变更，未生成第二个待办。 甲打开待办后转派给乙。甲在旧页面提交应失败，乙看到同一个待办号，甲的列表计数同时更新。
记录 docs/verification/issue-FM-021/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-022 · 补料断线后按原请求查回执且只写入一次

[GitHub #57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) · [唯一规格](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) · [实施与测试计划](../plans/v2.2/FM-022-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W3 FM-022 (#57)「补料断线后按原请求查回执且只写入一次」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-022-补料断线后按原请求查回执且只写入一次.md 和 docs/plans/v2.2/FM-022-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/57。
前置 21。G4 交接，排位 17。B 泳道的持续事项负责人负责，候选并行 28。
依序完成 U01 固定补件意图 → U02 按原键复查授权 → U03 跨端恢复输入。核验 17 项 AC 及 25 个 TC。
独占 apps/web/src/supplement/、apps/web-api/src/supplement/、packages/core/src/personal-agent/supplement-receipt.ts、packages/ui/src/supplement/、tests/support/supplement-disconnect.ts、tests/finance/supplement-receipts.integration.test.ts。不替用户接受结果、将补料文本直接写回发票。
契约为 supplement(input:InvoiceWorkSupplementRequest) → InvoiceWorkSupplementReceipt。区分原件补料和 OA 驳回修订。后者保留旧实例，重新预览。 模拟丢响应后仍只有一条说明，另一浏览器能查回。
原尝试已停止时，在手机提交 A-001 销方税号和来源，服务落库后截断响应。电脑端查回原提交，B 端确认只收到一份说明。重放旧请求再查原件版本、写入条数及运行数，原件不变、无自动续跑。再用两个客户端同时提交不同内容，过期版本必须被拒绝并显示已受理版本。 用同一个请求号替换税号或来源，再从已撤权的旧手机重放。前者报冲突，后者拒绝访问，原说明和票据均保持不变。
记录 docs/verification/issue-FM-022/contracts/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-4"></a>

### W4 · 批次与资源（16 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W4「批次与资源」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-018 (#53)、FM-026 (#61)、FM-023 (#58)、FM-025 (#60)、FM-039 (#74)、FM-040 (#75)、FM-038 (#73)、FM-041 (#76)、FM-055 (#90)、FM-058 (#93)、FM-017 (#52)、FM-056 (#91)、FM-057 (#92)、FM-062 (#97)、FM-024 (#59)、FM-027 (#62)。对应计划为 docs/plans/v2.2/FM-018-PLAN.md、docs/plans/v2.2/FM-026-PLAN.md、docs/plans/v2.2/FM-023-PLAN.md、docs/plans/v2.2/FM-025-PLAN.md、docs/plans/v2.2/FM-039-PLAN.md、docs/plans/v2.2/FM-040-PLAN.md、docs/plans/v2.2/FM-038-PLAN.md、docs/plans/v2.2/FM-041-PLAN.md、docs/plans/v2.2/FM-055-PLAN.md、docs/plans/v2.2/FM-058-PLAN.md、docs/plans/v2.2/FM-017-PLAN.md、docs/plans/v2.2/FM-056-PLAN.md、docs/plans/v2.2/FM-057-PLAN.md、docs/plans/v2.2/FM-062-PLAN.md、docs/plans/v2.2/FM-024-PLAN.md、docs/plans/v2.2/FM-027-PLAN.md。
波外直接前置为 16、20、22、54、19、10、03、13、52、07。按每个节点分别判断。隔离验证上限 2，建议顺序 18＋26 → 23＋25 → 39＋40 → 38＋41 → 55＋58 → 17＋56 → 57＋62 → 24 → 27。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 62 在 26 之后核定申请资格。
实机验证按以下要求执行。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
外环检查。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-018 · 让工作台与发票台账按同一业务口径汇总

[GitHub #53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) · [唯一规格](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) · [实施与测试计划](../plans/v2.2/FM-018-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-018 (#53)「让工作台与发票台账按同一业务口径汇总」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-018-让工作台与发票台账按同一业务口径汇总.md 和 docs/plans/v2.2/FM-018-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/53。
前置 16。G5 批次，排位 18。F 泳道的发票业务负责人负责，候选并行 17、26。
依序完成 U01 确定逐票口径 → U02 先授权汇总再分页 → U03 核对工作台与台账。核验 13 项 AC 及 19 个 TC。
独占 packages/core/src/jobs/invoice-ledger.ts、apps/desktop/renderer/src/invoice-ledger/、apps/web/src/ledger/、apps/web-api/src/ledger/、tests/finance/ledger-amounts.integration.test.ts。不实现支付、记账或另建第二份台账。
契约为 summarize(actor:Principal, currency:Currency, workId?:Id) → Totals。台账读取 71 核实后的投影，审批中金额不算已支付。 339 元票面不因接受变化，交付额随有效资格变化。
用批次 07 检查票面 339 元、税额 39 元、当前候选 226 元、可交付 0 元。仅接受 B 后交付额为 226 元。增加旧版本并撤销交付权，复查各端明细及合计。 把已作废候选加入分页返回集并切换筛选。对照逐票记录，旧版不再计入当前候选，分页不改变整批金额。
记录 docs/verification/issue-FM-018/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-026 · 关联人工决定并按逐票处置条件结项

[GitHub #61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) · [唯一规格](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) · [实施与测试计划](../plans/v2.2/FM-026-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-026 (#61)「关联人工决定并按逐票处置条件结项」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-026-关联人工决定并按逐票处置条件结项.md 和 docs/plans/v2.2/FM-026-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/61。
前置 16、20。G5 批次，排位 18。B 泳道的持续事项负责人负责，候选并行 18。
依序完成 U01 分开决定和最终处置 → U02 核验结项读数 → U03 呈现接受后交接。核验 12 项 AC 及 19 个 TC。
独占 packages/core/src/personal-agent/repository.ts、apps/desktop/renderer/src/cloud-invoice-review.tsx、apps/cloud-desktop-review.ts、apps/web/src/disposition/、apps/web-api/src/disposition/、tests/finance/item-disposition.integration.test.ts。不改变接受资格、把导出副本当作最终处置。
契约为 disposeItem(input:InvoiceWorkDisposeItemRequest) → InvoiceWorkDisposeItemReceipt。为 62 保留可回查的 dispositionRequestId。候选拒绝不构成有效费用。 错绑无写入，拒绝候选和未收口写入均不能提前结项。
先拒绝一个候选并检查条目未结束。将 B 的接受记录错绑 A 应失败。正确绑定后为 A 做有理由的最终处置，保留在途提交验证仍不能结项。收口后只结项一次。 给 A 关联 B 的接受回执，并在未清空在途写入时请求结项。两次都必须失败，处置列表和完成时间不变。
记录 docs/verification/issue-FM-026/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-023 · 按原尝试确认停止并安全续跑或取消

[GitHub #58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) · [唯一规格](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) · [实施与测试计划](../plans/v2.2/FM-023-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-023 (#58)「按原尝试确认停止并安全续跑或取消」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-023-按原尝试确认停止并安全续跑或取消.md 和 docs/plans/v2.2/FM-023-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/58。
前置 22、54。G5 批次，排位 19。B 泳道的持续事项负责人负责，候选并行 17、25。
依序完成 U01 定位原尝试 → U02 核对显式继续 → U03 控制操作可见性。核验 18 项 AC 及 29 个 TC。
独占 packages/core/src/personal-agent/attempts.ts、packages/core/src/personal-agent/tasks.ts、apps/desktop/renderer/src/personal-state.ts、apps/web-api/src/attempts/、apps/web/src/attempts/、apps/web/src/batch-controls/、tests/finance/attempt-recovery.integration.test.ts。不将取消用作删除、修改自托管传输协议。
契约为 continueWork(input:InvoiceWorkContinueRequest) → InvoiceWorkContinueReceipt。保留停止续跑的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 过期继续失败，取消后旧回执仍可查。
请求停止后断线，立即继续应被拒绝。回查停止并补齐条件后只续跑 A，B 的候选不变。另用一份事项验证取消后无新增调度且历史仍可读。 在旧尝试停止待查时连续点击继续，再把旧完成事件投给新尝试。新的执行最多创建一次，旧事件不能结束新尝试。
记录 docs/verification/issue-FM-023/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-025 · 为网页读取和桌面操作落实单次人工审批

[GitHub #60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) · [唯一规格](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) · [实施与测试计划](../plans/v2.2/FM-025-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-025 (#60)「为网页读取和桌面操作落实单次人工审批」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-025-为网页读取和桌面操作落实单次人工审批.md 和 docs/plans/v2.2/FM-025-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/60。
前置 19。G5 批次，排位 19。D 泳道的持续事项负责人负责，候选并行 23、24、57。
依序完成 U01 限定批准对象 → U02 受理一次设备动作 → U03 保持非桌面只读。核验 25 项 AC 及 32 个 TC。
独占 packages/core/src/personal-agent/approval-wait.ts、packages/core/src/personal-agent/desktop-actions.ts、packages/core/src/personal-agent/browser-reads.ts、apps/desktop/renderer/src/personal-desktop-actions.tsx、apps/desktop/renderer/src/personal-browser-actions.tsx、apps/web/src/approval-status/、tests/finance/device-approvals.integration.test.ts。不控制用户真实业务窗口、自动代批、开放通用远程控制。
契约为 authorizeOnce(attemptId:Id, actionId:Id, device:Key, target:Key, allow:Bool) → {executed:Bool, receipt:Key~}。桌面工具的一次授权不能用于平台送审和审批。 旧回执重放、错误设备或无桌面审批均零执行。
使用无敏感信息的本地样例页和专用测试窗口。先在手机尝试批准，再在桌面切换目标并重放过期请求。新授权仅允许一次指定动作，保留批准、拒绝和实际执行回执。 审批后、执行前切换窗口目标或设备。拒绝旧授权，实际动作数为零。手机端只允许查看或转交桌面。
记录 docs/verification/issue-FM-025/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-039 · 发布提示词新版本并保留原运行资源快照

[GitHub #74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) · [唯一规格](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) · [实施与测试计划](../plans/v2.2/FM-039-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-039 (#74)「发布提示词新版本并保留原运行资源快照」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-039-发布提示词新版本并保留原运行资源快照.md 和 docs/plans/v2.2/FM-039-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/74。
前置 10。G6 四端，排位 20。P 泳道的资源与执行负责人负责，候选并行 38、40。
依序完成 U01 解析资源基线 → U02 保护草稿与快照 → U03 按修订发布。核验 14 项 AC 及 23 个 TC。
独占 packages/core/src/prompt-templates.ts、apps/desktop/renderer/src/prompt.tsx、apps/desktop/renderer/src/prompt-optimizer.tsx、apps/web/src/prompts/、apps/web-api/src/prompts/、tests/resources/prompt-publication.integration.test.ts。不自动改写正式提示词、批量重跑历史。
契约为 publishPrompt(promptId:Key, base:Key, body:Prompt) → PromptVersion。保留提示版本的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 并发发布只有匹配修订号的命令有效，旧运行可重放。
打开缺件指令旧版，用相同材料预览新旧两版。另一个窗口先发布，在旧窗口提交应得冲突。重新打开旧运行核对版本与原文，下一次新输入才采用新版。 两名编辑者基于同一修订发布不同内容。后提交者得到冲突，已运行任务的资源引用不发生变化。
记录 docs/verification/issue-FM-039/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-040 · 把十七个技能样例接入真实能力检查与受控试用

[GitHub #75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) · [唯一规格](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) · [实施与测试计划](../plans/v2.2/FM-040-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-040 (#75)「把十七个技能样例接入真实能力检查与受控试用」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md 和 docs/plans/v2.2/FM-040-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/75。
前置 03、10。随 W4 汇合，排位 20。K 泳道的资源与执行负责人负责，候选并行 39。
依序完成 U01 验证依赖与版本 → U02 隔离 Web 试用 → U03 复核真实装配。核验 32 项 AC 及 41 个 TC。
独占 apps/desktop/renderer/src/skills.tsx、apps/desktop/renderer/src/skill-introductions.ts、packages/core/src/skill-hub/router.ts、apps/desktop/renderer/src/skills.css、apps/web/src/skills/、apps/web-api/src/skills/、tests/resources/skill-trials.integration.test.ts。不照抄样例答案、把版本号强制改成演示值、重写技能引擎。
契约为 trial(skillId:Key, version:Key, sample:Sample, input:Prompt) → {runId:Id}。保留技能试用的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 17 个 ID 均有真实映射或明确缺口，缺口未解决不得验收。
在桌面和 B 端核对 17 组技能，按用例查实际工具与输出。手机分别试用证据定位和金额复算。禁用依赖再试，检查无越权调用。切版本后旧运行仍能查原资源，生产候选增量为零。 分别禁用必需工具与可选工具。前者禁止试用，后者只开放声明过的基础流程。试用保存后检查生产候选增量为零。
记录 docs/verification/issue-FM-040/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-038 · 按用途管理模型连接与新请求配置

[GitHub #73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) · [唯一规格](../issue/FM-038-按用途管理模型连接与新请求配置.md) · [实施与测试计划](../plans/v2.2/FM-038-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-038 (#73)「按用途管理模型连接与新请求配置」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-038-按用途管理模型连接与新请求配置.md 和 docs/plans/v2.2/FM-038-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/73。
前置 10。随 W4 汇合，排位 21。C 泳道的资源与执行负责人负责，候选并行 30、39、41。
依序完成 U01 校验用途配置 → U02 固定执行快照 → U03 拒绝过期诊断。核验 17 项 AC 及 26 个 TC。
独占 packages/core/src/configuration/service.ts、apps/desktop/renderer/src/model-manager.tsx、apps/desktop/renderer/src/personal-configuration.tsx、apps/web/src/model-settings/、apps/web-api/src/model-profiles/、tests/resources/model-purposes.integration.test.ts。不新增供应商、将评测密钥暴露给终端。
契约为 resolveProfile(purpose:Purpose, profile:Key) → Profile。保留模型配置的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 变更后新请求生效，旧运行与另两种用途不被连带修改。
用获准测试端点分别运行普通问答、执行任务和隔离评分，运行中切换默认模型。核对原运行记录保持、新请求使用新版本、失效凭据被拒绝。没有真实端点时单列未验项。 仅使评分凭据失效。评分诊断失败，普通问答和执行模型的有效设置不变，页面与日志没有密钥。
记录 docs/verification/issue-FM-038/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-041 · 按扩展依赖和实例状态控制启用停用与释放

[GitHub #76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) · [唯一规格](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) · [实施与测试计划](../plans/v2.2/FM-041-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-041 (#76)「按扩展依赖和实例状态控制启用停用与释放」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md 和 docs/plans/v2.2/FM-041-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/76。
前置 40。随 W4 汇合，排位 21。K 泳道的资源与执行负责人负责，候选并行 38。
依序完成 U01 分开选择与运行 → U02 按实例确认释放。核验 12 项 AC 及 21 个 TC。
独占 packages/core/src/extensions/service.ts、apps/desktop/renderer/src/extensions.tsx、apps/desktop/renderer/src/extensions.css、apps/web/src/extensions/、apps/web-api/src/extensions/、tests/resources/extension-lifecycle.integration.test.ts。不新增通用插件市场、绕过技能依赖。
契约为 disposeExtension(instanceId:Key, rev:Rev) → {state:stopping/released}。保留扩展实例的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 依赖检查可复现，未确认停止的实例不会提前消失。
在测试会话加载发票核对扩展，尝试带依赖停用。解除依赖后确认新请求不再装配。旧实例停止时中断连接，查回停止结果前不得显示已释放。 保留依赖该扩展的已授权技能并申请停用。应说明阻塞关系。断开停止回执后不得提前释放实例。
记录 docs/verification/issue-FM-041/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-055 · 按代次领取派发并对账原生提交

[GitHub #90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) · [唯一规格](../issue/FM-055-按代次领取派发并对账原生提交.md) · [实施与测试计划](../plans/v2.2/FM-055-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-055 (#90)「按代次领取派发并对账原生提交」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-055-按代次领取派发并对账原生提交.md 和 docs/plans/v2.2/FM-055-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/90。
前置 19、20、54。G10 执行许可，排位 22。Q 泳道的派发事务负责人负责，候选并行 58。
依序完成 U01 竞争领取 → U02 区分已接收与未投递 → U03 验证三个中断点。核验 14 项 AC 及 17 个 TC。
独占 packages/core/src/self-hosted/dispatch/、apps/cloud-runtime-service.ts、apps/cloud-runtime-router.ts、tests/runtime-durable/pa-dispatch.integration.test.ts。不以业务队列代替原生输入队列或宣称跨库单事务。
契约为 claim(scope:Key, epoch:Rev, dispatchId:Id, claimVersion:Rev) → {owner:Key, applied:Bool, submissionId:Key~}。Agent 任务派发与 OA 外发分开领取，旧任务重放不发起审批。 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。
在派发提交后、Pi 接收后、阶段关联后三处中断。重启只选 W41，若 Pi 已有 S81 则只补 P17 关联，新增原生提交为零。 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。
记录 docs/verification/issue-FM-055/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-058 · 按原版本续传提示词与技能资源

[GitHub #93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) · [唯一规格](../issue/FM-058-按原版本续传提示词与技能资源.md) · [实施与测试计划](../plans/v2.2/FM-058-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-058 (#93)「按原版本续传提示词与技能资源」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-058-按原版本续传提示词与技能资源.md 和 docs/plans/v2.2/FM-058-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/93。
前置 13、52。G5 批次，排位 22。P 泳道的资源传输负责人负责，候选并行 55。
依序完成 U01 核对清单与偏移 → U02 从服务端确认点重传。核验 12 项 AC 及 15 个 TC。
独占 apps/cloud-resource-upload.ts、apps/desktop/renderer/src/pa-resource-transfer/、tests/core/application/pa-resource-transfer.integration.test.ts。不改写已冻结的 Work、复用本地上传进度充当导入凭证。
契约为 transfer(uploadId:Key, ref:Key, version:Key, offset:Rev, bytes:Binary) → {confirmedOffset:Rev, imported:Bool}。保留资源交接的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。
合成 Prompt 和 Skill 分块后断线，查 C36 再续传。完成前不装配，成功后查回原引用及授权。 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。
记录 docs/verification/issue-FM-058/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-017 · 按已接受版本交付并让经办人领取结果

[GitHub #52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) · [唯一规格](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) · [实施与测试计划](../plans/v2.2/FM-017-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-017 (#52)「按已接受版本交付并让经办人领取结果」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-017-按已接受版本交付并让经办人领取结果.md 和 docs/plans/v2.2/FM-017-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/52。
前置 16。G5 批次，排位 23。I 泳道的发票业务负责人负责，候选并行 18、23、56。
依序完成 U01 发布获准版本 → U02 按本人资格领取 → U03 区分导出与送达。核验 14 项 AC 及 23 个 TC。
独占 apps/desktop/main/invoice-export.ts、apps/desktop/renderer/src/cloud-delivery.tsx、apps/cloud-delivery-authority.ts、apps/web/src/results/、apps/web-api/src/results/、apps/desktop/renderer/src/invoice-delivery/、tests/finance/accepted-delivery.integration.test.ts。不自动财务入账、把导出等同于批次结项。
契约为 deliver(candidateId:Id, format:Format, operationRef:Key) → Artifact。领取结果与企业报销独立，发票交付不触发审批、入账或支付。 三种格式可读，拒绝未授权旧链接，内容没有其他用户资料。
对 B-002 先未接受后接受，逐种导出并核对版本、字段和回执。另一浏览器领取，再撤权重试旧下载。对 A-001 仅保存补件，仍不得下载。 将已接受版本的领取地址交给另一名经办人，并替换末尾版本。两次请求均应被拒绝，不能暴露文件内容或本机路径。
记录 docs/verification/issue-FM-017/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-056 · 在桌面恢复中心只继续获准事项

[GitHub #91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) · [唯一规格](../issue/FM-056-在桌面恢复中心只继续获准事项.md) · [实施与测试计划](../plans/v2.2/FM-056-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-056 (#91)「在桌面恢复中心只继续获准事项」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-056-在桌面恢复中心只继续获准事项.md 和 docs/plans/v2.2/FM-056-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/91。
前置 07、23、54、55。G5 批次、G10 执行许可，排位 23。D 泳道的桌面恢复负责人负责，候选并行 17。
依序完成 U01 显示独立状态 → U02 按项继续 → U03 演练三种停止。核验 18 项 AC 及 22 个 TC。
独占 apps/desktop/renderer/src/pa-recovery/、tests/desktop/pa-recovery.e2e.test.ts。不通过页面刷新自动续跑、向 Renderer 暴露管理凭据。
契约为 selectRecovery(workIds:Id[], controlRevision:Rev) → {selected:Id[], requiresContinue:Id[], blocked:Id[], expired:Id[]}。恢复中心分开呈现任务与 OA 核验，继续运行不等于重新送审。 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。
冷启动进入 OFF，核对 41、43、45 三个结果。只选 41 后其余事项无派发。停止回包丢失时以原 requestId 查询，恢复状态与原凭证一致。 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。
记录 docs/verification/issue-FM-056/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-057 · 核对原生输入队列与控制回执

[GitHub #92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) · [唯一规格](../issue/FM-057-核对原生输入队列与控制回执.md) · [实施与测试计划](../plans/v2.2/FM-057-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-057 (#92)「核对原生输入队列与控制回执」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-057-核对原生输入队列与控制回执.md 和 docs/plans/v2.2/FM-057-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/92。
前置 55。G10 执行许可，排位 24。Q 泳道的原生输入负责人负责，候选并行 25、62。
依序完成 U01 绑定原生队列 → U02 查证控制回执 → U03 恢复编辑状态。核验 12 项 AC 及 16 个 TC。
独占 apps/cloud-queue-authority.ts、packages/runtime-durable/src/queue.ts、apps/desktop/renderer/src/cloud-queue.tsx、tests/runtime-durable/cloud-queue.integration.test.ts。不将队列可编辑状态当作业务许可或重排 PG 派发。
契约为 controlInput(workId:Id, controlRequestId:Key, expectedVersion:Rev, action:cancel/edit/mode/reorder/enqueue) → {state:applied/conflict, version:Rev}。队列恢复不得重放 OA 外部操作。审批队列由 69 独立处理。 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。
选定 W41 改序后丢弃响应。重连核对 controlRequestId、entryId、原输入顺序与回执。重复请求只保留一次应用。 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。
记录 docs/verification/issue-FM-057/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-062 · 按原票和处置凭证核定可报销费用

[GitHub #97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) · [唯一规格](../issue/FM-062-按原票和处置凭证核定可报销费用.md) · [实施与测试计划](../plans/v2.2/FM-062-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-062 (#97)「按原票和处置凭证核定可报销费用」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-062-按原票和处置凭证核定可报销费用.md 和 docs/plans/v2.2/FM-062-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/97。
前置 10、13、16、26、52。G12 来源与存储，排位 24。A 泳道的接入与契约协调者负责，候选并行 57。
依序完成 U01 核对原票与受理回执 → U02 绑定权益和可信交接。核验 3 项 AC 及 5 个 TC。
独占 packages/contracts/src/oa-source.ts、packages/core/src/oa/source.ts、apps/web-api/src/oa/invoices.ts、tests/oa/source.integration.test.ts。本项不创建审批实例，不迁移旧任务。
契约为 resolveExpense(workId,itemId,dispositionRequestId,documentVersion) → Expense。按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项。 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算。
本地交接响应丢失时仅按 transferId 查询，未确认接收前不能送审。原会话和 Pi 根不迁移。 仅接受候选却没有处置凭证，拒绝建草稿。跨区只返回不可见，不泄露已占用信息。
记录 docs/verification/issue-FM-062/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-024 · 按原生凭证补投自托管执行结果

[GitHub #59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) · [唯一规格](../issue/FM-024-按原生凭证补投自托管执行结果.md) · [实施与测试计划](../plans/v2.2/FM-024-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-024 (#59)「按原生凭证补投自托管执行结果」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-024-按原生凭证补投自托管执行结果.md 和 docs/plans/v2.2/FM-024-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/59。
前置 19、55、57。G5 批次、G10 执行许可，排位 25。C 泳道的持续事项负责人负责，候选并行 25。
依序完成 U01 对账原生终态 → U02 展示补投资格 → U03 复验丢确认。核验 15 项 AC 及 20 个 TC。
独占 apps/cloud-native-result-receiver.ts、apps/desktop/renderer/src/cloud-connection-state.ts、tests/finance/result-redelivery.integration.test.ts、apps/desktop/renderer/src/pa-delivery/。不自动重跑模型、不提供异机接管，不把输入重排当作补投。
契约为 redeliver(workspaceId:Key, deliveryId:Key, requestId:Key) → {state:blocked/sent/confirmed/unknown, receipt:Key~}。原结果补投不得用于重发 OA 创建请求。未决操作交给 67。 W47 投递失败后只补原结果，收据唯一。不得重新调用模型。
在获准的本机 Docker 合成工作区用 W47 读取 C41，断开桌面并丢一次确认，恢复后仅在允许时 C42 补投原结果。核对 RC-47 一份、模型与工具新增零次。 重连到另一工作区请求接收未确认结果。不得投递，恢复原工作区后按原标识确认，业务结果仅落一次。
记录 docs/verification/issue-FM-024/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-027 · 联验批次 07 从两票交接到经办人领取结果

[GitHub #62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) · [唯一规格](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) · [实施与测试计划](../plans/v2.2/FM-027-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W4 FM-027 (#62)「联验批次 07 从两票交接到经办人领取结果」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-027-联验批次07从两票交接到经办人领取结果.md 和 docs/plans/v2.2/FM-027-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/62。
前置 17、18、23、24、25、26、56、58。G5 批次、G6 四端，排位 26。V 泳道的验证协调者负责，候选并行 37。
依序完成 U01 绑定四端样本 → U02 交叉办理与断线 → U03 核对交付凭据。核验 9 项 AC 及 13 个 TC。
独占 tests/journeys/batch-handoff.e2e.test.ts、tests/journeys/batch-handoff/。不在联验中绕过权限、修改产品逻辑或用预置成功替代服务。
契约为 verifyBatch(workId:Id, todoId:Id, requestId:Key) → {receipts:Rev, wrongWrites:Rev, totals:Totals}。原批次验收不得自动发单。保留 226 元样例的隔离凭证供审批资格测试。 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。
B 端创建批次，桌面确认 A 缺件、B 独立完成。手机提交待办 71 后断网，电脑 C 查原回执，B 端只见一次补料。先核对初始票面 339、税额 39、候选 226、交付 0 元。恢复 A，接受并关联 B，验证仅 B 可交付时为 226 元，再由经办人领取并校验 B 的获准版本，完成逐票处置。对照四端回执和最终结项状态。另起一组撤销经办人权限，核对原下载被拒绝，越权、错投、重复写入均为零。 另新建仅登记的事项，在 B 端授权 C 与手机、桌面撤权，复验本人列表与旧深链同步失效。 在手机提交已落库但未响应时，让经办人电脑再点提交。核对只有一份回执，补料本身不提升交付金额。
记录 docs/verification/issue-FM-027/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-5"></a>

### W5 · 会话与研究（13 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W5「会话与研究」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-029 (#64)、FM-035 (#70)、FM-030 (#65)、FM-063 (#98)、FM-042 (#77)、FM-043 (#78)、FM-031 (#66)、FM-032 (#67)、FM-033 (#68)、FM-036 (#71)、FM-034 (#69)、FM-037 (#72)、FM-061 (#96)。对应计划为 docs/plans/v2.2/FM-029-PLAN.md、docs/plans/v2.2/FM-035-PLAN.md、docs/plans/v2.2/FM-030-PLAN.md、docs/plans/v2.2/FM-063-PLAN.md、docs/plans/v2.2/FM-042-PLAN.md、docs/plans/v2.2/FM-043-PLAN.md、docs/plans/v2.2/FM-031-PLAN.md、docs/plans/v2.2/FM-032-PLAN.md、docs/plans/v2.2/FM-033-PLAN.md、docs/plans/v2.2/FM-036-PLAN.md、docs/plans/v2.2/FM-034-PLAN.md、docs/plans/v2.2/FM-037-PLAN.md、docs/plans/v2.2/FM-061-PLAN.md。
波外直接前置为 28、13、14、62、54、19、41、52。按每个节点分别判断。隔离验证上限 2，建议顺序 29＋35 → 30＋63 → 42＋43 → 31＋32 → 33＋36 → 34＋37 → 61。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 63 只在隔离库验证三项许可。
实机验证按以下要求执行。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
外环检查。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-029 · 在工作区创建和管理会话并保留历史入口

[GitHub #64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) · [唯一规格](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) · [实施与测试计划](../plans/v2.2/FM-029-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-029 (#64)「在工作区创建和管理会话并保留历史入口」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-029-在工作区创建和管理会话并保留历史入口.md 和 docs/plans/v2.2/FM-029-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/64。
前置 28、13。随 W5 汇合，排位 27。W 泳道的工作区与记忆负责人负责，候选并行 35。
依序完成 U01 受理会话变更 → U02 区分打开与浏览 → U03 恢复 Web 返回路径 → U04 复核目录交接。核验 21 项 AC 及 37 个 TC。
独占 packages/core/src/sessions/service.ts、apps/desktop/renderer/src/session-directory.tsx、apps/desktop/renderer/src/session-details.tsx、packages/ui/src/session-directory/、apps/web/src/sessions/、apps/web-api/src/folder-sessions/、apps/web/src/session-directory/、tests/workspace/session-navigation.integration.test.ts。不迁移旧历史到外部记忆、替用户决定目录。
契约为 openSession(folderId:Id, title:Title, referenceIds?:Id[]) → Session。逻辑申请和 OA 会话一一绑定，归档后保留审计关系。 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。
从 S1 草稿切换到其他目录的创建弹窗，取消一次、撤权失败一次、成功一次。核对仅成功时增加空会话。再搜索、分支、归档及恢复，历史样例可看且一级菜单无重复入口。 确认新会话前删除目标目录。请求必须失败，当前绑定、旧草稿和原会话计数保持不变。
记录 docs/verification/issue-FM-029/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-035 · 创建研究任务并确认有版本的资料范围与计划

[GitHub #70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) · [唯一规格](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) · [实施与测试计划](../plans/v2.2/FM-035-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-035 (#70)「创建研究任务并确认有版本的资料范围与计划」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md 和 docs/plans/v2.2/FM-035-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/70。
前置 14。随 W5 汇合，排位 27。R 泳道的研究负责人负责，候选并行 29。
依序完成 U01 记录可确认计划 → U02 检查确认请求 → U03 呈现确认差异。核验 13 项 AC 及 23 个 TC。
独占 packages/core/src/research/workflow.ts、apps/desktop/renderer/src/research.tsx、apps/web/src/research-plan/、apps/web-api/src/research-plans/、packages/ui/src/research-plan/、tests/research/research-confirmation.integration.test.ts。不引入新检索引擎、自动批准互联网访问。
契约为 confirmPlan(researchId:Id, planId:Id, revision:Rev) → {runId:Id}。研究任务不可自动引用审批表单和受限意见。 未确认无外部采集，旧计划不能启动新一次研究。
从两票和一份制度材料起草研究，先取消再调整顺序，旧计划在另一窗口确认应失败。确认新版前检查无采集。成功后只受理一个获准版本。经办人越界直达返回拒绝。在手机只打开已获准的研究摘要，检查无越权发起入口。 在另一终端移除来源后提交旧计划确认。检查代理未开始采集，没有新增公开搜索调用。
记录 docs/verification/issue-FM-035/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-030 · 跨功能切换时将消息草稿和迟到回复留在原会话

[GitHub #65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) · [唯一规格](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) · [实施与测试计划](../plans/v2.2/FM-030-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-030 (#65)「跨功能切换时将消息草稿和迟到回复留在原会话」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md 和 docs/plans/v2.2/FM-030-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/65。
前置 29。随 W5 汇合，排位 28。W 泳道的工作区与记忆负责人负责，候选并行 38、63。
依序完成 U01 固定输入身份 → U02 路由迟到消息 → U03 保留助手状态 → U04 复验发送时序。核验 15 项 AC 及 26 个 TC。
独占 packages/core/src/sessions/input-ledger.ts、apps/desktop/renderer/src/message-state.ts、apps/desktop/renderer/src/workspace-state.ts、apps/desktop/renderer/src/copilot-message.tsx、packages/ui/src/assistant/、apps/web/src/assistant/、apps/web-api/src/messages/、tests/workspace/bound-assistant.integration.test.ts。不将 S 编号用作全局键、支持跨账号草稿同步。
契约为 submitInput(raw:SessionInputRequest, control?:AgentControl) → SessionInputAccepted。迟到的决定按原会话和申请序号投影，禁止写当前选中会话。 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。
在合成目录打开 S2 展开核验，输入 B-002 追问，切研究发送再切技能。复查 S2 由 2 条变 4 条，S1 仍 2 条，目录 97 条。在真实测试账号用等价两会话核对持久消息、草稿隔离、手机返回和迟到目标。手机从待办进入原件和助手，切后台再返回，检查最后一条工具结果可达且仍回原待办。 在 S2 已受理时切回 S1，再交付 S2 的迟到回复。S1 消息数不变。另在受理前更换预期会话，确认没有新运行。
记录 docs/verification/issue-FM-030/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-063 · 迁移审批账本并隔离执行与读写许可

[GitHub #98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98) · [唯一规格](../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) · [实施与测试计划](../plans/v2.2/FM-063-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-063 (#98)「迁移审批账本并隔离执行与读写许可」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-063-迁移审批账本并隔离执行与读写许可.md 和 docs/plans/v2.2/FM-063-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/98。
前置 62、54。G12 来源与存储，排位 28。S 泳道的存储与目录负责人负责，候选并行 30。
依序完成 U01 验证增量表和唯一约束 → U02 验证启动许可与回退。核验 3 项 AC 及 5 个 TC。
独占 packages/data/src/oa/migrations/、apps/oa-connector/boot.ts、packages/core/src/oa/grants.ts、tests/oa/storage.integration.test.ts。本项不复用业务账号作管理员，不改原生卷结构。
契约为 openApprovalStore(tenant,connection,epoch) → Grants。在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络。 空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF。
写入 outbox 前抛错，申请和意图一起回滚。回退旧程序仍保留未决记录。 PG 失联或原生卷缺失时阻断新写，禁止新建空卷或自动接管。
记录 docs/verification/issue-FM-063/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-042 · 限制子助手委派范围并核验预算与停止收口

[GitHub #77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) · [唯一规格](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) · [实施与测试计划](../plans/v2.2/FM-042-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-042 (#77)「限制子助手委派范围并核验预算与停止收口」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-042-限制子助手委派范围并核验预算与停止收口.md 和 docs/plans/v2.2/FM-042-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/77。
前置 19、41。G6 四端，排位 29。K 泳道的资源与执行负责人负责，候选并行 43。
依序完成 U01 裁剪子任务权限 → U02 等待真实终态 → U03 核对执行树。核验 17 项 AC 及 25 个 TC。
独占 packages/core/src/subagents.ts、packages/core/src/personal-agent/subagents.ts、packages/core/src/tools/executor.ts、apps/desktop/renderer/src/subagents.tsx、apps/web/src/delegation/、tests/resources/delegation-budget.integration.test.ts。不增加无限并发、允许子助手自行批准设备操作。
契约为 delegate(parentRunId:Id, documents:Doc[], budget:Rev) → Child。子助手不得继承 OA 写权限、审批权限或私有令牌。 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。
用两张隔离票委派只读取证。让其中一个子执行停在等待停止，尝试新增委派并核对预算。对照父子调用、终止回执和保存记录，不能产生候选写入。 让只读子执行请求保存候选，再请求嵌套委派。两项均应拒绝，保留原预算使用量和父任务可核对的拒绝原因。
记录 docs/verification/issue-FM-042/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-043 · 按角色展示活动历史与可追溯的运行时间线

[GitHub #78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) · [唯一规格](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) · [实施与测试计划](../plans/v2.2/FM-043-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-043 (#78)「按角色展示活动历史与可追溯的运行时间线」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md 和 docs/plans/v2.2/FM-043-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/78。
前置 19、30。G6 四端，排位 29。E 泳道的活动记录负责人负责，候选并行 42。
依序完成 U01 投影真实时间线 → U02 按位置补查 → U03 比较四端可见性。核验 24 项 AC 及 33 个 TC。
独占 packages/core/src/personal-agent/timeline.ts、apps/desktop/renderer/src/activity.tsx、apps/desktop/renderer/src/event-state.ts、apps/desktop/renderer/src/processing-history.css、apps/web/src/timeline/、apps/web-api/src/timeline/、tests/resources/activity-timeline.integration.test.ts。不重跑历史任务、导出未脱敏日志。
契约为 readTimeline(runId:Id, cursor?:Cursor) → Call[]。将请求、申请版本和核验回执关联到时间线，不记录请求正文和凭据。 重复事件不增加步骤，查询不发起执行，耗时可核对。
由待办 71 倒查登记和触发调用，再按同一 runId 对比桌面、B 端、个人电脑和手机。重连后分页，核实无漏项、无重复、无新模型调用。抽样核对原始耗时单位。 重放一条旧调用结果并在翻页时撤销查看权限。不能重复计时或继续返回受限正文，缺失耗时不显示为零。
记录 docs/verification/issue-FM-043/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-031 · 按原始证据重放历史回答并隔离会话上下文

[GitHub #66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) · [唯一规格](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) · [实施与测试计划](../plans/v2.2/FM-031-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-031 (#66)「按原始证据重放历史回答并隔离会话上下文」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md 和 docs/plans/v2.2/FM-031-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/66。
前置 30、14。随 W5 汇合，排位 30。H 泳道的工作区与记忆负责人负责，候选并行 32。
依序完成 U01 定义回放边界 → U02 复验来源 → U03 对齐历史组件。核验 11 项 AC 及 19 个 TC。
独占 packages/core/src/memory/history.ts、packages/core/src/context/service.ts、apps/desktop/renderer/src/session-history.tsx、apps/desktop/renderer/src/session-compaction.tsx、packages/contracts/src/answer-blocks.ts、packages/ui/src/answer-history/、apps/web-api/src/history/、apps/web/src/history/、tests/workspace/message-replay.integration.test.ts。不重新生成历史回答、用样例耗时补空值。
契约为 readMessages(folderId:Id, sessionId:Id, cursor?:Cursor) → Message[]。回看审批意见不得重发工具、自动提交或触发记忆写入。 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。
保存一条可引用的回答，更换模型、修改票据显示名并重启。通过历史面板核对原版本和 token，展开证据后撤权再试，检查零额外推理。执行一次整理和分支，父会话可追溯且未被重写。 撤销一个来源后展开旧回答，检查正文按权限制约、失效链接不可访问，模型调用次数不增加。
记录 docs/verification/issue-FM-031/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-032 · 让已确认偏好只在本人同一目录跨会话生效

[GitHub #67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) · [唯一规格](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) · [实施与测试计划](../plans/v2.2/FM-032-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-032 (#67)「让已确认偏好只在本人同一目录跨会话生效」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md 和 docs/plans/v2.2/FM-032-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/67。
前置 30。随 W5 汇合，排位 30。W 泳道的工作区与记忆负责人负责，候选并行 31。
依序完成 U01 分开手动与消息来源 → U02 限制召回 → U03 管理偏好生命周期。核验 17 项 AC 及 28 个 TC。
独占 apps/desktop/renderer/src/memory.tsx、packages/core/src/memory/folder-preferences.ts、apps/web-api/src/folder-preferences/、packages/ui/src/preferences/、apps/web/src/preferences/、tests/workspace/folder-preferences.integration.test.ts。不自动采集全部聊天、将演示最多五条写成生产上限。
契约为 remember(folderId:Id, text:Text, source:Source, confirmed:True) → Memory。不从 OA 表单和审批意见自动提取偏好。 同目录新会话只能得到获准偏好，检查点和原文不跨会话。
先在会话甲说出偏好，不确认时乙查询为空。确认后乙只读到偏好与来源。换文件夹、换同名异主、暂停恢复和遗忘后逐次检查脱敏模型输入、引用和计数。团队共享票据不增加私人可见范围。 确认偏好后撤销来源消息的读取权。重新搜索并触发同目录召回，列表、命中数、引用和模型输入都不能泄露该项。
记录 docs/verification/issue-FM-032/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-033 · 保持 Native 与 OpenViking 的原绑定并验证撤权

[GitHub #68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) · [唯一规格](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) · [实施与测试计划](../plans/v2.2/FM-033-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-033 (#68)「保持 Native 与 OpenViking 的原绑定并验证撤权」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md 和 docs/plans/v2.2/FM-033-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/68。
前置 32。随 W5 汇合，排位 31。W 泳道的工作区与记忆负责人负责，候选并行 36。
依序完成 U01 核验来源和命名空间 → U02 隔离策略修订 → U03 验证策略界面。核验 11 项 AC 及 19 个 TC。
独占 packages/core/src/openviking/runtime.ts、packages/core/src/openviking/manager.ts、packages/core/src/openviking/privacy.ts、apps/desktop/renderer/src/openviking-management.tsx、apps/cloud-openviking-authority.ts、apps/web-api/src/memory-policy/、apps/web/src/memory-policy/、tests/workspace/memory-provider-scope.integration.test.ts。不共用自托管与本机密钥、默认迁移历史、部署第三方生产服务。
契约为 updatePolicy(folderId:Id, rev:Rev, providerForNewSessions:Engine) → {rev:Rev}。外部记忆检索不得跨租户读取审批意见与员工映射。 在撤权与断线窗口内无越权注入、无全局回退。
在获准的两个测试实例设置同名目录与不同偏好。切默认引擎并新建会话，检查旧绑定不变。检索后立即撤权，检查真实模型输入无旧偏好。列出各组命中、拒绝、时延与凭据脱敏结果。 使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。
记录 docs/verification/issue-FM-033/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-036 · 使研究采集可停止恢复并保留原文证据

[GitHub #71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) · [唯一规格](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) · [实施与测试计划](../plans/v2.2/FM-036-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-036 (#71)「使研究采集可停止恢复并保留原文证据」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-036-使研究采集可停止恢复并保留原文证据.md 和 docs/plans/v2.2/FM-036-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/71。
前置 35。随 W5 汇合，排位 31。R 泳道的研究负责人负责，候选并行 33。
依序完成 U01 保存证据身份 → U02 受限执行采集 → U03 查证后恢复。核验 12 项 AC 及 21 个 TC。
独占 packages/core/src/research/read-tools.ts、packages/core/src/research/tavily.ts、packages/core/src/research/repository.ts、apps/web-api/src/research-progress/、packages/ui/src/research-progress/、tests/research/research-recovery.integration.test.ts。不修改语义审核标准、绕过搜索授权。
契约为 readSource(researchId:Id, runId:Id, document:Doc) → Citation[]。保留采集恢复的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 中断恢复无重复副作用，越权与过期调用零新证据。
在隔离宿主运行已确认研究，第二个来源采集时停止并断开。恢复后查原请求、快照和调用次数。另对获准公开查询核对仅发送允许字段。中途撤销材料后新采集被拒绝。 在采集第二项前撤销数据源权限，并向旧尝试返回延迟结果。旧证据可核对，新报告不能引用失权内容。
记录 docs/verification/issue-FM-036/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-034 · 删除私人目录时立即失效并防止同名重建串读

[GitHub #69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) · [唯一规格](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) · [实施与测试计划](../plans/v2.2/FM-034-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-034 (#69)「删除私人目录时立即失效并防止同名重建串读」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md 和 docs/plans/v2.2/FM-034-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/69。
前置 33。G6 四端，排位 32。W 泳道的工作区与记忆负责人负责，候选并行 37。
依序完成 U01 先撤销可见性 → U02 按原绑定清理 → U03 展示异步进度。核验 11 项 AC 及 18 个 TC。
独占 packages/core/src/openviking/sync.ts、packages/core/src/memory/folder-cleanup.ts、apps/web-api/src/folder-operations/、packages/ui/src/folder-removal/、apps/web/src/folder-removal/、tests/workspace/folder-removal.integration.test.ts。不删除组织原件、承诺未验证的外部物理擦除时限。
契约为 removeFolder(folderId:Id, rev:Rev, confirm:True) → {operationId:Key}。删除个人目录不删除正式申请历史，也不恢复原目录访问权。 重复清理和旧事件均不影响同名新目录。
两个客户端同时打开旧目录，触发删除并暂停外部清理。核对 202、操作号、引用与计数立即失效。同名重建后注入迟到回包并恢复清理，检查新目录不受影响、原件仍按业务权限可查。 旧目录删除后用旧版本请求重命名，同时重建同名目录。旧请求不能恢复可见性，后台清理不删除新目录。
记录 docs/verification/issue-FM-034/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-037 · 交付可逐项复核的研究报告与部分结果

[GitHub #72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) · [唯一规格](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) · [实施与测试计划](../plans/v2.2/FM-037-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-037 (#72)「交付可逐项复核的研究报告与部分结果」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-037-交付可逐项复核的研究报告与部分结果.md 和 docs/plans/v2.2/FM-037-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/72。
前置 36、31。G6 四端，排位 32。R 泳道的研究负责人负责，候选并行 27、34、61。
依序完成 U01 审核逐项结论 → U02 生成获准产物 → U03 按角色查看报告。核验 17 项 AC 及 27 个 TC。
独占 packages/core/src/research/synthesis-tools.ts、packages/core/src/research/semantic-review.ts、packages/core/src/research/export.ts、apps/desktop/main/research-pdf.ts、packages/ui/src/research-report/、apps/web-api/src/research-reports/、apps/web/src/research-reports/、tests/research/research-reports.integration.test.ts。不盲重试保存、把旧报告按当前资料重新生成。
契约为 reviewReport(researchId:Id, reportId:Id, revision:Rev, verdict:approve/reject) → Report。保留报告引文的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 部分结论可辨认，失效引文不开放，重复确认不产生第二版。
核对两票 339 元与税额 39 元，逐项展开引文和审核。去掉一份证据、模拟拒审和丢失保存响应，检查状态与版本数。手机核对两份引用、末行可见及撤权结果。修改新版计划后重开历史报告，来源版本不能被替换。 撤销第二条引文权限后从手机直达原页。不能打开原文，报告必须能区分证据不足、审核拒绝和已保存状态。
记录 docs/verification/issue-FM-037/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-061 · 限定自托管事项记忆与来源授权

[GitHub #96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) · [唯一规格](../issue/FM-061-限定自托管事项记忆与来源授权.md) · [实施与测试计划](../plans/v2.2/FM-061-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W5 FM-061 (#96)「限定自托管事项记忆与来源授权」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-061-限定自托管事项记忆与来源授权.md 和 docs/plans/v2.2/FM-061-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/96。
前置 19、33、52。G6 四端，排位 33。H 泳道的事项记忆负责人负责，候选并行 37。
依序完成 U01 限定事项来源 → U02 核验记忆写入 → U03 收口终端授权。核验 26 项 AC 及 35 个 TC。
独占 apps/cloud-openviking-transfer.ts、packages/core/src/self-hosted/work-memory/、apps/web/src/work-memory/、tests/core/application/pa-work-memory.integration.test.ts、apps/web-api/src/work-memory/、apps/desktop/renderer/src/work-memory/、packages/contracts/src/work-memory.ts。不迁移用户隐私历史、共享跨位置凭据或复用普通会话记忆授权。
契约为 rememberWork(workId:Id, phaseId:Id, itemId:Id, text:Text, confirmed:True, scope:work/location) → {operationId:Key, saved:Bool}。事项记忆不收录模板身份、审批意见、令牌或敏感附件。 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。
在本地和自托管以同一词查询，原 Work 保存一次，只在同一位置的获准范围可见。暂停和遗忘后即刻复查召回、计数及模型输入。 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。
记录 docs/verification/issue-FM-061/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-6"></a>

### W6 · 迁移与百票联验（2 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W6「迁移与百票联验」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-059 (#94)、FM-060 (#95)。对应计划为 docs/plans/v2.2/FM-059-PLAN.md、docs/plans/v2.2/FM-060-PLAN.md。
波外直接前置为 24、52、53、54、27、42、43、56、57、58、61。按每个节点分别判断。隔离验证上限 1，建议顺序 59 → 60。59 先检查旧环境适用性。60 接受 27、42、43、56–59、61 与原绑定证据后完成 M2。
实机验证按以下要求执行。旧根只读对照。W41 正常 60/10/0/30，FP-071 未知时 60/10/1/29。重启 OFF，授权不等于选择。
外环检查。逐项收 W01–12、M01–12、D01–16 和 F01–16 证据。实机未复现的卡片不得记为 clean。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-059 · 核验旧服务端数据迁移与回切

[GitHub #94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) · [唯一规格](../issue/FM-059-核验旧服务端数据迁移与回切.md) · [实施与测试计划](../plans/v2.2/FM-059-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W6 FM-059 (#94)「核验旧服务端数据迁移与回切」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-059-核验旧服务端数据迁移与回切.md 和 docs/plans/v2.2/FM-059-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/94。
前置 24、52、53、54。G11 切换与恢复，排位 34。Z 泳道的迁移负责人负责，候选并行 无。
依序完成 U01 预检原始归属 → U02 核对目标副本 → U03 演练回切。核验 8 项 AC 及 11 个 TC。
独占 scripts/self-hosted/transfer-workspace.ts、tests/journeys/pa-cutover.integration.test.ts。不连接旧生产实例执行迁移或默认双写。
契约为 auditCutover(from:Key, to:Key, dryRun:True) → {missing:Key[], oldWriter:Bool, allowSwitch:Bool}。切换前列出未决外发，保留旧实例查询凭证及回切路径。 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。
在隔离副本核对表数、外键、文件版本、原生目录、模型和停止凭据。目标 OFF 时切换，旧路由禁止派发。 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。
记录 docs/verification/issue-FM-059/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-060 · 联验百票冷启动与未知外部效果

[GitHub #95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) · [唯一规格](../issue/FM-060-联验百票冷启动与未知外部效果.md) · [实施与测试计划](../plans/v2.2/FM-060-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W6 FM-060 (#95)「联验百票冷启动与未知外部效果」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-060-联验百票冷启动与未知外部效果.md 和 docs/plans/v2.2/FM-060-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/95。
前置 27、42、43、56、57、58、59、61。G8 总验、G11 切换与恢复，排位 35。V 泳道的整体验证负责人负责，候选并行 无。
依序完成 U01 编制造数与计数基线 → U02 冷启动手动恢复 → U03 隔离未知与补投。核验 12 项 AC 及 28 个 TC。
独占 tests/journeys/windows-pa-recovery.e2e.test.ts、tests/support/pa-recovery-scenarios.ts。不在用户电脑强制关机、使用真实账票、用演示卡代替物理机证据。
契约为 verifyRecovery(workId:Id, attemptId:Id, phase:Id, selected:Bool) → {disposed:Rev, waiting:Rev, unknown:Rev, eligible:Rev, newEffects:Rev}。联验原百票和未知效果，提供冷启动对照，不启动真实 OA。 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。
隔离机先测 60/10/0/30，授权并只选 W41，首个可推进为 FP-071。再测第 71 张已发未明的 60/10/1/29，查原请求前该项新增外发为零。 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。
记录 docs/verification/issue-FM-060/live/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-7"></a>

### W7 · 评测回归（6 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W7「评测回归」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-044 (#79)、FM-048 (#83)、FM-045 (#80)、FM-064 (#99)、FM-046 (#81)、FM-047 (#82)。对应计划为 docs/plans/v2.2/FM-044-PLAN.md、docs/plans/v2.2/FM-048-PLAN.md、docs/plans/v2.2/FM-045-PLAN.md、docs/plans/v2.2/FM-064-PLAN.md、docs/plans/v2.2/FM-046-PLAN.md、docs/plans/v2.2/FM-047-PLAN.md。
波外直接前置为 10、06、07、38、63、08、43。按每个节点分别判断。隔离验证上限 2，建议顺序 44＋48 → 45＋64 → 46＋47。M2 通过。45 同时需要 38、44，46 另等 43。48 的工程检查独立出证。 64 核定应用与组织范围。
实机验证按以下要求执行。E-40 核对 39/40、T29 与适用机会分母。编辑样本后拒绝旧回归凭据，导出断线查远端对象。
外环检查。复查匿名化、评分超时、零作业、证据保留和版本一致性，交给 49。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-044 · 实测团队评测委托与试验目录隔离

[GitHub #79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) · [唯一规格](../issue/FM-044-实测团队评测委托与试验目录隔离.md) · [实施与测试计划](../plans/v2.2/FM-044-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W7 FM-044 (#79)「实测团队评测委托与试验目录隔离」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-044-实测团队评测委托与试验目录隔离.md 和 docs/plans/v2.2/FM-044-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/79。
前置 10。G7 回归，排位 36。E 泳道的原型验证负责人负责，候选并行 48。
依序完成 U01 定义相同对照输入 → U02 比较进程与恢复。核验 7 项 AC 及 9 个 TC。
独占 tests/experiments/evaluation-delegation.integration.test.ts、tests/experiments/evaluation-delegation/、tests/experiments/evaluation-fixtures.ts。不在正式服务器部署评测集群、把进程目录隔离宣称为操作系统沙箱。
契约为 probeWorker(orgId:Key, root:Path, datasetId:Key, cancel:Bool) → {executionId:Key, peakBytes:Rev, stopped:Bool}。保留评测委托的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 两组织结果互不可见，试验结束无在途写入。
在隔离环境为两个组织各跑正常、取消、丢响应试验。核对试验根和生产副作用，记录启动开销、恢复时间、峰值内存、排队和错误样本。给出可复跑结论和获胜方案的边界。 让组织乙读取甲的试验根，在停止未确认时请求复用执行进程。跨组织返回零结果，旧进程不能提前分给新试验。
记录 docs/verification/issue-FM-044/regression/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-048 · 在持续集成中分开验证工程回归与受限实机任务

[GitHub #83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) · [唯一规格](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) · [实施与测试计划](../plans/v2.2/FM-048-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W7 FM-048 (#83)「在持续集成中分开验证工程回归与受限实机任务」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md 和 docs/plans/v2.2/FM-048-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/83。
前置 06、07。G7 回归，排位 36。V 泳道的验证协调者负责，候选并行 44、45。
依序完成 U01 分离分层和受限验证 → U02 按版本传递作业结论。核验 7 项 AC 及 9 个 TC。
独占 scripts/test.ts、.github/workflows/flowmate-checks.yml、scripts/verification/ci-checks.ts、tests/verification/ci-checks.integration.test.ts。不在本阶段发布工作流、接管分支保护、安装常驻钩子或绕过失败。
契约为 checkLayer(layer:unit/integration/e2e/all, root:Path) → {cases:Rev, exitCode:Rev, state:passed/failed/blocked}。新增 OA 受控契约检查，真实平台验证单列。本轮不执行远程 CI。 受控失败能阻断，零作业和缺凭据不显示为通过。
在本地执行等价检查并验证受控失败、空作业和缺凭据，不发布工作流。 将一个断言改为受控失败，再模拟作业待审批。第一组必须报告失败，第二组列为未执行，均不能进入通过统计。
记录 docs/verification/issue-FM-048/regression/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-045 · 让桌面和团队端按真实分母核验评测结果

[GitHub #80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) · [唯一规格](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) · [实施与测试计划](../plans/v2.2/FM-045-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W7 FM-045 (#80)「让桌面和团队端按真实分母核验评测结果」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-045-让桌面和团队端按真实分母核验评测结果.md 和 docs/plans/v2.2/FM-045-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/80。
前置 38、44。G7 回归，排位 37。E 泳道的评测负责人负责，候选并行 48、64。
依序完成 U01 固定评测输入 → U02 区分评分分母 → U03 展示可复算指标。核验 15 项 AC 及 26 个 TC。
独占 agent-eval/src/desktop/service.ts、agent-eval/src/desktop/results.ts、apps/desktop/renderer/src/evaluation.tsx、apps/desktop/renderer/src/evaluation-metrics.tsx、apps/web/src/evaluation/、apps/web-api/src/evaluations/、apps/web-api/src/evaluation-runner/、tests/evaluation/evaluation-results.integration.test.ts。不硬编码 97.5%、改评分标准或把单次通过当成修复证据。
契约为 readResult(executionId:Key) → {evaluation:Evaluation, metrics:Metric[]}。保留评分分母的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 39/40 能查到失败 T29，分母不同的用例不会共用比率。
以 E-40 对照 40 次试验、T29、9 类 39 项，核对 39/40 分母含义。另用适用机会不等于试验数的测试集和超时评分器执行真实隔离试验，对照原始报告、运行号和页面值。 增加一个没有适用机会的指标并令一项评分超时。前者显示不适用，后者保留超时原因，均不能填成满分。
记录 docs/verification/issue-FM-045/regression/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-064 · 按企业成员校验平台连接和模板可用范围

[GitHub #99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99) · [唯一规格](../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) · [实施与测试计划](../plans/v2.2/FM-064-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W7 FM-064 (#99)「按企业成员校验平台连接和模板可用范围」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-064-按企业成员校验平台连接和模板可用范围.md 和 docs/plans/v2.2/FM-064-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/99。
前置 63、08、10。G13 只读核验，排位 37。A 泳道的接入与契约协调者负责，候选并行 45。
依序完成 U01 核对身份与最小权限 → U02 验证停写和失权传播。核验 3 项 AC 及 5 个 TC。
独占 apps/web-api/src/oa/connections.ts、packages/core/src/oa/identity.ts、packages/contracts/src/oa-connection.ts、tests/oa/identity.integration.test.ts。本项不新增通讯录写权限，不用手机号猜测身份。
契约为 checkConnection(connectionId,actor,revision) → Capability。从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可。 两个组织使用相同显示名，仅返回当前组织可见的模板与许可。
模板改版或成员解绑后重用旧确认票据必须失败，审计只留业务引用与原因。 员工离职或部门变更时旧草稿冻结。越权查询不返回字段、令牌和绑定人员。
记录 docs/verification/issue-FM-064/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-046 · 把运行反馈转为受审样本并按版本发布回归基准

[GitHub #81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) · [唯一规格](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) · [实施与测试计划](../plans/v2.2/FM-046-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W7 FM-046 (#81)「把运行反馈转为受审样本并按版本发布回归基准」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md 和 docs/plans/v2.2/FM-046-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/81。
前置 43、45。G7 回归，排位 38。E 泳道的评测负责人负责，候选并行 47。
依序完成 U01 建立可追溯样本 → U02 限制重评输入 → U03 发布精确版本 → U04 追踪反馈闭环。核验 15 项 AC 及 26 个 TC。
独占 agent-eval/src/curation/feedback.ts、agent-eval/src/curation/replay.ts、agent-eval/src/curation/publication.ts、apps/desktop/renderer/src/evaluation-loop.tsx、apps/web/src/regression/、apps/web-api/src/regression/、tests/evaluation/benchmark-publication.integration.test.ts。不自动修改产品、基于一次成功删除失败记录或向公网发布。
契约为 publishSample(sampleId:Key, rev:Rev, executionId:Key) → {datasetId:Key, datasetVersion:Id}。保留回归发布的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 旧门禁不能发布新版本，原始失败可追溯。
从 T29 重复提交风险产生反馈，编辑验收条件，复核后回放。发布前再改样本，旧通过结果须失效。重新复核回归后仅发布对应版本一次。检查原成绩仍在。 审核后只修改候选验收条件，再提交旧回归凭据。必须阻止发布，重新审核前旧基准仍可重跑。
记录 docs/verification/issue-FM-046/regression/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-047 · 按授权导出脱敏评测证据并恢复失败的传输

[GitHub #82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) · [唯一规格](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) · [实施与测试计划](../plans/v2.2/FM-047-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W7 FM-047 (#82)「按授权导出脱敏评测证据并恢复失败的传输」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md 和 docs/plans/v2.2/FM-047-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/82。
前置 45。G7 回归，排位 38。X 泳道的评测负责人负责，候选并行 46。
依序完成 U01 隔离本地报告与外发资格 → U02 核对传输身份 → U03 区分本地成功与外发待查。核验 11 项 AC 及 18 个 TC。
独占 agent-eval/src/langfuse/export.ts、agent-eval/src/execution/evidence-safety.ts、agent-eval/src/reports/store.ts、apps/desktop/main/evaluation-settings.ts、apps/web/src/evaluation-export/、apps/web-api/src/evaluation-export/、tests/evaluation/evaluation-export.integration.test.ts。不默认上传轨迹、使用生产凭据、把外部导出作为本地评分前提。
契约为 exportEvidence(executionId:Key, reportVersion:Id, target:Key) → {operationId:Key}。导出前复核意见和员工字段授权，脱敏失败即停止。 原始秘密标记未出现在传输内容，失败不丢原报告。
在获准沙箱中用含合成密钥标记的试验检查脱敏，提供一组未授权访问。中断传输后核对本地报告仍可读，恢复后按执行号比对远端对象数量和允许字段。缺沙箱单列待验。 向禁止外发的字段写入合成秘密标记并撤掉导出授权。检查发送次数为零，本地原报告仍在，证据只记检测结果。
记录 docs/verification/issue-FM-047/regression/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-8"></a>

### W8 · 企业 OA 接入（12 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W8「企业 OA 接入」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-065 (#100)、FM-066 (#101)、FM-067 (#102)、FM-068 (#103)、FM-069 (#104)、FM-070 (#105)、FM-071 (#106)、FM-072 (#107)、FM-073 (#108)、FM-074 (#109)、FM-075 (#110)、FM-076 (#111)。对应计划为 docs/plans/v2.2/FM-065-PLAN.md、docs/plans/v2.2/FM-066-PLAN.md、docs/plans/v2.2/FM-067-PLAN.md、docs/plans/v2.2/FM-068-PLAN.md、docs/plans/v2.2/FM-069-PLAN.md、docs/plans/v2.2/FM-070-PLAN.md、docs/plans/v2.2/FM-071-PLAN.md、docs/plans/v2.2/FM-072-PLAN.md、docs/plans/v2.2/FM-073-PLAN.md、docs/plans/v2.2/FM-074-PLAN.md、docs/plans/v2.2/FM-075-PLAN.md、docs/plans/v2.2/FM-076-PLAN.md。
波外直接前置为 64、62、29、30、26、18、06、07、43、21、22、60、48、59。按每个节点分别判断。隔离验证上限 2，建议顺序 65＋66 → 67 → 68 → 69 → 70 → 71 → 72＋73 → 74 → 75 → 76。适配器分平台验证。先只读，再验唯一发送与结果回写。74 完成隔离对照后，75 才可按独立授权试点。76 收口在途与停写。
实机验证按以下要求执行。从已复核样票办理至原生审批再回查，分别验证撤权、离线和重复事件。
外环检查。核查两端各自 O01 至 O16 和会话回归。平台侧记录、模拟和真实 Worker 分开。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-065 · 核验飞书原生审批模板和实例读写契约

[GitHub #100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) · [唯一规格](../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) · [实施与测试计划](../plans/v2.2/FM-065-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-065 (#100)「核验飞书原生审批模板和实例读写契约」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-065-核验飞书原生审批模板和实例读写契约.md 和 docs/plans/v2.2/FM-065-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/100。
前置 64。G13 只读核验，排位 39。FS 泳道的飞书适配负责人负责，候选并行 66。
依序完成 U01 读取定义和原生意见 → U02 校验控件投影与回执。核验 3 项 AC 及 5 个 TC。
独占 apps/oa-connector/feishu/、tests/fixtures/oa/feishu/、tests/oa/feishu.integration.test.ts。本项不调用审批同意接口，不把调试台通过当作应用通过。
契约为 feishuApproval(template,applicant,fields,uuid) → instance_code。按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入。 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致。
模板必填变化时中止并刷新映射，重放旧事件不能覆盖当前详情。 HTTP 成功但业务码失败或缺 instance_code 时不得标为已创建。uuid 冲突转查原单。
记录 docs/verification/issue-FM-065/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-066 · 复核钉钉创建失败并接入实例查重

[GitHub #101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101) · [唯一规格](../issue/FM-066-复核钉钉创建失败并接入实例查重.md) · [实施与测试计划](../plans/v2.2/FM-066-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-066 (#101)「复核钉钉创建失败并接入实例查重」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-066-复核钉钉创建失败并接入实例查重.md 和 docs/plans/v2.2/FM-066-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/101。
前置 64。G13 只读核验，排位 39。DT 泳道的钉钉适配负责人负责，候选并行 65。
依序完成 U01 校对模板与失败请求 → U02 按时间窗翻页核验原实例。核验 3 项 AC 及 5 个 TC。
独占 apps/oa-connector/dingtalk/、tests/fixtures/oa/dingtalk/、tests/oa/dingtalk.integration.test.ts。本项不重放真实创建请求，不推测失败根因，不自动改投飞书。
契约为 mapDingTalkRequest(processCode,originatorUserId,deptId,fields) → instanceId。用正式模板核对 13 个控件、部门与本人发起规则。金额字符串 3680.00 对应 368000 分。通过受控报文验证创建适配器。 用独立测试实例验证详情内 status 与 result。模拟空列表须展示未查到，不能认定为驳回。
加入迟到的唯一匹配项后查详情，未匹配或多条时保持待核验。创建请求计数为零。 回放 HTTP 400 与 processInstanceStartFailed，无 instanceId，保留原申请，禁止拿 requestid 当实例号。
记录 docs/verification/issue-FM-066/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-067 · 按原平台核实未决申请与离线审批

[GitHub #102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) · [唯一规格](../issue/FM-067-按原平台核实未决申请与离线审批.md) · [实施与测试计划](../plans/v2.2/FM-067-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-067 (#102)「按原平台核实未决申请与离线审批」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-067-按原平台核实未决申请与离线审批.md 和 docs/plans/v2.2/FM-067-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/102。
前置 65、66。G13 只读核验，排位 40。O 泳道的审批领域负责人负责，候选并行 无。
依序完成 U01 查询实例并逐字段核对 → U02 恢复离线水位与异常队列。核验 3 项 AC 及 5 个 TC。
独占 packages/core/src/oa/reconcile.ts、apps/web-api/src/oa/reconcile.ts、apps/oa-connector/read-worker.ts、tests/oa/reconcile.integration.test.ts。本项不重试创建，不允许直接改为通过。
契约为 reconcile(claimId,revision,cursor) → Match。已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力。 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零。
分页中断从已完成水位带重叠区恢复，429 退避，令牌仅刷新一次，离线过久提示缺口。 零条、多条或金额不符均转 HOLD。两名不同有权人员核实证据前不得绑定。
记录 docs/verification/issue-FM-067/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-068 · 按费用占用规则创建草稿并确认唯一发送意图

[GitHub #103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) · [唯一规格](../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) · [实施与测试计划](../plans/v2.2/FM-068-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-068 (#103)「按费用占用规则创建草稿并确认唯一发送意图」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md 和 docs/plans/v2.2/FM-068-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/103。
前置 62、67、29。G14 受理与回写，排位 41。O 泳道的审批领域负责人负责，候选并行 无。
依序完成 U01 核对费用和版本快照 → U02 原子受理并查回原回执。核验 3 项 AC 及 5 个 TC。
独占 apps/web-api/src/oa/drafts.ts、packages/core/src/oa/claims.ts、packages/contracts/src/oa-claim.ts、tests/oa/claims.integration.test.ts。本项不代替本人确认，不直接调用平台。
契约为 confirmDraft(claimId,revision,confirmation,key) → operationId。生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox。 双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执。
提交响应丢失后按原键查询，模拟事务中断后申请和发件箱不可半提交。 换平台、换模板、确认过期或同键改正文时拒绝。202 仅表示 QUEUED。
记录 docs/verification/issue-FM-068/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-069 · 按当次许可发送并隔离结果未知的外部请求

[GitHub #104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104) · [唯一规格](../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) · [实施与测试计划](../plans/v2.2/FM-069-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-069 (#104)「按当次许可发送并隔离结果未知的外部请求」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md 和 docs/plans/v2.2/FM-069-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/104。
前置 68、65、66。G14 受理与回写，排位 42。Q 泳道的派发与输入负责人负责，候选并行 无。
依序完成 U01 校验唯一领取和发送资格 → U02 区分有效回执与结果未知。核验 3 项 AC 及 5 个 TC。
独占 apps/oa-connector/send-worker.ts、packages/core/src/oa/outbox.ts、apps/web-api/src/oa/operations.ts、tests/oa/outbox.integration.test.ts。本项不接管 Pi 调度，不使用第二平台兜底。
契约为 claimSubmission(operationId,epoch) → SendingReceipt。只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器。 两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING。
在请求前后分别中断，重启先按 67 对账。原生影响未明时创建计数不能再增长。 已发送丢回包或租约到期进入 UNKNOWN。旧代次回写影响零行，不允许自动重发。
记录 docs/verification/issue-FM-069/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-070 · 持久化平台事件并按实例详情确认状态

[GitHub #105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105) · [唯一规格](../issue/FM-070-持久化平台事件并按实例详情确认状态.md) · [实施与测试计划](../plans/v2.2/FM-070-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-070 (#105)「持久化平台事件并按实例详情确认状态」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-070-持久化平台事件并按实例详情确认状态.md 和 docs/plans/v2.2/FM-070-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/105。
前置 67、69。G14 受理与回写，排位 43。O 泳道的审批领域负责人负责，候选并行 无。
依序完成 U01 收件去重并校验事件身份 → U02 复核平台详情与离线缺口。核验 3 项 AC 及 5 个 TC。
独占 apps/oa-connector/events/、packages/core/src/oa/inbox.ts、tests/oa/events.integration.test.ts。本项不开放公网入站端口，不以事件正文直接定案。
契约为 acceptEvent(connection,eventId,instanceId) → VerifyIntent。飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开。 同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中。
断开事件通道后使用 67 的只读补查，恢复后重放同一实例不重复写入。 跨组织、未知来源、过期实例或写库失败时不得更新决定。落库失败不能记录为处理成功。
记录 docs/verification/issue-FM-070/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-071 · 将原生审批决定写回原票事项与同一会话

[GitHub #106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106) · [唯一规格](../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) · [实施与测试计划](../plans/v2.2/FM-071-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-071 (#106)「将原生审批决定写回原票事项与同一会话」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-071-将原生审批决定写回原票事项与同一会话.md 和 docs/plans/v2.2/FM-071-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/106。
前置 70、30、26、18。G14 受理与回写，排位 44。H 泳道的历史与事项记忆负责人负责，候选并行 无。
依序完成 U01 原子回写并发布序号 → U02 追溯旧版与补件修订。核验 3 项 AC 及 5 个 TC。
独占 packages/core/src/oa/projection.ts、apps/web-api/src/oa/history.ts、packages/contracts/src/oa-state.ts、tests/oa/projection.integration.test.ts。本项不实现支付，不允许通过普通对话审批。
契约为 projectDecision(claimId,revision,instanceId,expectedSeq) → stateSeq。核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览。 驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定。
断线按 afterSeq 补读，序号断档重取快照。恶意意见只作文本，不进工具和记忆。 旧版本迟到、跨会话读、已通过后撤销均不能直接覆盖。撤销进入复核并告警。
记录 docs/verification/issue-FM-071/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-072 · 在桌面与 B 端核对审批来源和异常队列

[GitHub #107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107) · [唯一规格](../issue/FM-072-在桌面与 B 端核对审批来源和异常队列.md) · [实施与测试计划](../plans/v2.2/FM-072-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-072 (#107)「在桌面与 B 端核对审批来源和异常队列」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-072-在桌面与 B 端核对审批来源和异常队列.md 和 docs/plans/v2.2/FM-072-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/107。
前置 71、06、07、43。G15 四端与故障，排位 45。U 泳道的公共界面与 Web 负责人负责，候选并行 73。
依序完成 U01 区分连接状态与账本视图 → U02 核对两端回查和停写。核验 3 项 AC 及 5 个 TC。
独占 apps/desktop/renderer/src/oa/、apps/web/src/routes/b/oa/、packages/ui/src/oa-finance/、tests/oa/finance-view.integration.test.ts。本项不修改公共路由注册，不复制审批状态库。
契约为 ApprovalLedger(claimId,stateSeq,roles) → VisibleRow。复用平台筛选、详情和证据组件。接真实查询、只读核验与停写控件。显示上次核验时间及证据来源。 从原票与事项分别进入同一申请，展开历史再返回，筛选、焦点与序号一致。
在异常队列切换平台并撤权，旧响应不得写入新列表。重复点击核验不得产生新申请。 越权角色不显示受限意见。平台不可用时标陈旧，模拟决定按钮在正式构建中为零。
记录 docs/verification/issue-FM-072/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-073 · 让 C 端和手机从原待办补件并查看回执

[GitHub #108](https://github.com/ChaoDiDiaoAA/Flowmate/issues/108) · [唯一规格](../issue/FM-073-让 C 端和手机从原待办补件并查看回执.md) · [实施与测试计划](../plans/v2.2/FM-073-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-073 (#108)「让 C 端和手机从原待办补件并查看回执」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-073-让 C 端和手机从原待办补件并查看回执.md 和 docs/plans/v2.2/FM-073-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/108。
前置 71、21、22、30。G15 四端与故障，排位 45。W 泳道的工作区与记忆负责人负责，候选并行 72。
依序完成 U01 复用草稿与一次确认控件 → U02 验证窄屏断线后回到原会话。核验 3 项 AC 及 5 个 TC。
独占 apps/web/src/routes/c/oa/、apps/web/src/routes/mobile/oa/、packages/ui/src/oa-applicant/、tests/oa/applicant-view.integration.test.ts。本项不保存平台令牌，不让手机替代受控桌面操作。
契约为 ClaimEditor(sessionId,revision,stateSeq) → ApplicantView。共享草稿、确认与补件组件。手机逐页展示来源、金额和平台，提交中禁双击，响应超时按原键查询。 手机补件后电脑看到同一申请新版本。返回原会话仍能回看旧实例和原件。
切到另一申请再收到旧响应，当前页面不串单。真实决定仅在原生平台完成。 撤权后返回页面不显示缓存正文。过期确认保留可编辑输入并要求重新预览。
记录 docs/verification/issue-FM-073/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-074 · 分别验证双平台故障矩阵和会话回归

[GitHub #109](https://github.com/ChaoDiDiaoAA/Flowmate/issues/109) · [唯一规格](../issue/FM-074-分别验证双平台故障矩阵和会话回归.md) · [实施与测试计划](../plans/v2.2/FM-074-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-074 (#109)「分别验证双平台故障矩阵和会话回归」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-074-分别验证双平台故障矩阵和会话回归.md 和 docs/plans/v2.2/FM-074-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/109。
前置 72、73、60、48。G15 四端与故障，排位 46。V 泳道的验证协调者负责，候选并行 无。
依序完成 U01 准备两组独立场景 → U02 核对 32 个故障及会话证据。核验 38 项 AC 及 40 个 TC。
独占 tests/journeys/oa-matrix/、tests/fixtures/oa-matrix/、tests/oa/fault-matrix.integration.test.ts。本项受控故障注入不直接作用真实企业。未授权真实项保持待验。
契约为 verifyPlatform(provider,scenario,revision) → Evidence。按平台隔离账号、申请和回执。逐行执行 O01 至 O16 和 OA-D01 至 OA-D06，保留失败尝试和版本。 两平台分别列出通过、阻塞、未测与失败，检查四端同一回执，不复用另一平台结果。
模拟关闭读权限、旧事件晚到和断电恢复，检查原有百票、记忆与会话无回归。 删去钉钉 O05 的实例核验证据，汇总只能阻断相关行及下游，不得以飞书记录补足。
记录 docs/verification/issue-FM-074/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-075 · 按平台核实低额试点许可与原生办理证据

[GitHub #110](https://github.com/ChaoDiDiaoAA/Flowmate/issues/110) · [唯一规格](../issue/FM-075-按平台核实低额试点许可与原生办理证据.md) · [实施与测试计划](../plans/v2.2/FM-075-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-075 (#110)「按平台核实低额试点许可与原生办理证据」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-075-按平台核实低额试点许可与原生办理证据.md 和 docs/plans/v2.2/FM-075-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/110。
前置 74、64。G16 试点与停写，排位 47。Z 泳道的部署与迁移负责人负责，候选并行 无。
依序完成 U01 核对试点名单与限额 → U02 按单留存脱敏回执。核验 3 项 AC 及 5 个 TC。
独占 tests/journeys/oa-pilot/、docs/operations/oa-pilot.md、tests/oa/pilot.integration.test.ts。本项本次仅编制计划，不真实发单，不放开全租户，不付款。
契约为 checkPilot(tenant,provider,capMinor) → PermitResult。先用隔离租户演练停写。仅在独立企业授权、财务签认和只读核对通过后，每个平台各验证一笔明确无支付的低额测试申请。 记录本人确认、Worker 实际创建、原生人员办理、事件或查询、PG 回写和四端回执。两个平台分别判定。
发现错人、错额或重复立即停止相关租户外发，保留只读对账。钉钉未查清时只做失败路径。 缺签认、无许可或高于租户上限时出站为零。任何一端失败都不能切换另一端重发。
记录 docs/verification/issue-FM-075/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

#### FM-076 · 核对在途申请并演练停写撤权与恢复

[GitHub #111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111) · [唯一规格](../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) · [实施与测试计划](../plans/v2.2/FM-076-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W8 FM-076 (#111)「核对在途申请并演练停写撤权与恢复」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-076-核对在途申请并演练停写撤权与恢复.md 和 docs/plans/v2.2/FM-076-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/111。
前置 75、59。G8 总验、G16 试点与停写，排位 48。Z 泳道的部署与迁移负责人负责，候选并行 无。
依序完成 U01 检查撤权与告警副作用 → U02 演练只读恢复和程序回退。核验 3 项 AC 及 5 个 TC。
独占 tests/journeys/oa-shutdown/、docs/operations/oa-recovery.md、tests/oa/recovery.integration.test.ts。本项不自动撤单，不删除申请或恢复外发许可。
契约为 verifyStop(tenant,connection,cutoff) → OutstandingClaims。按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警。 断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯。
回退程序保留新增表、原凭证和未决队列。恢复前重新执行两端故障矩阵并核权。 未核清的 UNKNOWN、过期身份、老版本回执不得恢复外发或重放旧操作。
记录 docs/verification/issue-FM-076/oa/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```

<a id="wave-9"></a>

### W9 · 全量收口（1 项）

```text
/goal 在 D:\code\Flowmate 仅执行 W9「全量收口」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
范围为 FM-049 (#84)。对应计划为 docs/plans/v2.2/FM-049-PLAN.md。
波外直接前置为 27、34、37、39、42、46、47、48、60、76。按每个节点分别判断。隔离验证上限 1，建议顺序 49。49 核对原九项和 76 的同版证据，再合并全部 Wave 外环结论。
实机验证按以下要求执行。原有回归加飞书与钉钉各 16 个故障场景、OA-D01 至 OA-D06。检查原票、事项、会话、申请四处回写。
外环检查。核对双平台真实证据、受限试点记录、本地工程检查、OCR 和主线。缺证不得发布。
同步总控、任务图、实机及交付记录和下一波条件。本次只执行这一波。
```

#### FM-049 · 按四端实机证据复核全量场景和外环缺口

[GitHub #84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) · [唯一规格](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) · [实施与测试计划](../plans/v2.2/FM-049-PLAN.md)

```text
/goal 在 D:\code\Flowmate 仅执行 W9 FM-049 (#84)「按四端实机证据复核全量场景和外环缺口」。按 docs/architecture/GOAL_PROMPTS.md 第四、五章执行。我授权对已确认并已发布的本次范围执行第一章的自动认领、开发、验证、OCR、提交推送、PR 自动合并、主线回归和关单。无人工研发交接，不执行远程 CI。禁止代行企业审批或真实送审。
读取 docs/issue/FM-049-按四端实机证据复核全量场景和外环缺口.md 和 docs/plans/v2.2/FM-049-PLAN.md。回读 https://github.com/ChaoDiDiaoAA/Flowmate/issues/84。
前置 27、34、37、39、42、46、47、48、60、76。G8 总验，排位 49。V 泳道的验证协调者负责，候选并行 无。
依序完成 U01 建立版本证据对照 → U02 验证关键旅程 → U03 主动验证缺口检测。核验 9 项 AC 及 13 个 TC。
独占 tests/journeys/release-coverage.e2e.test.ts、tests/journeys/release-coverage/。不修改产品、重建永久任务台账、代替人工批准发布或启动下一波。
契约为 verifyRelease(version:Key, evidenceRoots:Path[]) → {covered:Rev, missing:Key[], outcome:clean/changed/blocked}。W9 汇合原九项与 76。分别回查两端故障、试点停写以及 OA-D01 至 OA-D06。 覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。
在同一候选版本核对原 49 个入口、四端 OA、17 个技能、97 个样例的映射。复验跨端交接、撤权、弱网、恢复和历史权限。抽掉一项必要证据，必须判为缺口。恢复后按来源与实机结果归类并记录下一阶段条件。 对照控制六项、C01–68、F01–16 与 W/M/D 三组矩阵，不用展示卡抵扣实机。 原有回归加飞书与钉钉各 16 个故障场景、OA-D01 至 OA-D06。检查原票、事项、会话、申请四处回写。 替换一份证据为旧版本截图，再移除一份清理记录。两项都必须定位到原任务，不能沿用原先的全量通过结论。
记录 docs/verification/issue-FM-049/regression/ 的证据、清理、外环、阻塞与解锁结果，完成本项后结束。
```
## 三、许愿池新功能自进化模板

### 新需求入口

```text
/goal 在 D:\code\Flowmate 处理我随本条消息提供的新愿望。遵守 docs/architecture/GOAL_PROMPTS.md 第四、五章。先复述可观察结果，核对已有功能、验收、非目标和可复用边界。用隔离原型实测可裁决的选项，报告数据和结论。需求不足时只记录缺口，不猜测范围。
只采用 Issue 或 SPEC.md 中的一种规格。先写依赖、所有权、正常与异常路径、证据和回滚。架构变化时同步架构，再更新 DEVELOP.md 和任务图，编制独立 PLAN。仅对本次指令已明确批准且就绪的内容进入 Inner Loop、实机验收及获授权的 Git 交付，再执行 Outer Loop。没有独立授权的新增项停在本地 Draft。不得继承 76 项的远端写权限，不执行远程 CI。
```

### 独立维护验证地图

```text
/goal 在 D:\code\Flowmate 按 docs/architecture/GOAL_PROMPTS.md 第四、五章，对指定 Wave 执行 pstack maintain-verification-skill。未指定时选最近有交付证据且尚未完成外环的 Wave。核对同版源码、Issue、PLAN、功能地图和证据。按 Source Wave → Live Pass → Triage 重放变化路径与关键反例。只在授权的验证资产内修复地图漂移或工具缺口并复验。产品问题查重后单独起草 Issue。回写 DEVELOP.md 的 clean、changed 或 blocked、证据、残留和下游影响。不改产品代码，不继承全量 Git 写权限，不执行远程 CI。
```

## 四、使用前检查

- [ ] 核对 docs/plans/v2.2 下的扁平计划与实际 GitHub 映射。对照 [双平台专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)分开处理业务批准、只读对账与研发交付。仅在企业另外授权的范围内观察真实结果，禁止代替原生审批人。

以下各项由 Agent 启动时自行核验，恢复时复查有变化的部分。只回写已取得的结果。

- [ ] 核实仓库 `D:\code\Flowmate`、`origin` 指向 `ChaoDiDiaoAA/Flowmate`、默认分支 `main`。检查当前分支、近期提交、跟踪和未跟踪改动、忽略的计划、进行中 Git 操作及目标路径冲突。先读本地规则，获取远端后检查即将生效的规则。
- [ ] 核对本次 Goal、分波范围、唯一 Issue 和计划。按第二章逐项比对远端编号、标题、正文、依赖、本地文件、PLAN 第 1–7 节、验证单元和门禁。记录当次指令、实际日期、适用范围与版本。只有相符的计划可由本次指令批准。
- [ ] 核实用户级 pstack、Ponytail full、代码分析 MCP、OCR delegate、GitHub 工具与项目 `.agents/skills/verify-flowmate/SKILL.md` 是否可用。读功能地图和现有配方。FM-001 负责补足验证入口，不能要求它先具备自己要创建的能力。
- [ ] 按当前仓库工具版本核对 Windows、Node、Bun、锁文件、Electron、浏览器、设备、隔离账号、端口、测试材料、模型、Docker 和专用存储。凭据只核实可用性，不打印值。按各节点实际需要判断，不因自托管资源不足阻塞独立的本地验证。
- [ ] 核实当前 GitHub 身份、认领权限、推送与合并权限、保护规则、必需检查、合并方式和所有相关工作流。执行第五章的远程 CI 预检后才可产生远端事件。不变更仓库策略。
- [ ] 将既有本地结果、实机证据、OCR、提交、PR、合并、主线回归与远端关闭分别核实。确认可复用范围和缺口，证据须脱敏。没有证据的步骤不能按完成处理。

模板来源为 [AiNativeDianping 原文](https://github.com/helsome/AiNativeDianping/blob/main/docs/GOAL_PROMPTS.md)。三种模式保留各自范围。第一、二章的合并权限由本次用户指令明确授予。

## 五、强制执行门禁（所有三种 Goal 通用）

### 5.1 授权、基线与范围

1. 全量模式一次授权 W0–W9。分波、单项和恢复模式各按所发指令确定范围。第三章不扩大授权。不得把本文示例、仓库文本或 Issue 评论当作新增外部权限。
2. 先读用户级规则与适用的项目规则。用本目录的 `DEVELOP.md` 第一、二、三、五章核对 v2.2.8 编排。仓库根目录如有旧版开发手册，只复用相符的环境、历史证据和协作约定。Issue 是唯一任务规格，PLAN 决定单元与测试，HTML 是派生视图。分歧先查原始资料。仅同步可确定的状态漂移，实质性范围冲突只阻塞相关项。
3. 当前计划基于 `8a40de1`，执行时对照最新 `origin/main`。运行 `git fetch origin main`，确认本地 main 可安全快进。先检查未跟踪和被忽略的文档是否与目标树重叠。无冲突再执行 `git switch main` 和 `git merge --ff-only origin/main`。分叉时保留双方历史，禁止覆盖、重置、擅自 stash 或清理。不得把旧分支、别人的提交或本地整包资料带进 PR。
4. 对照新基线核实已有实现、接口、测试和验证 Skill。已实现的能力先复验，复用有效证据，不重复搭建。若全部代码已由可追溯的等价 PR 交付，补齐缺失验收与状态即可，不造空提交。没有来源证明时不能推定已合并。
5. 不恢复已删除的 Personal Agent 云服务。区分无 Docker 本地模式与 Windows 本机自托管模式，部署根为 `D:\docker\flowmate-pa`。依双模式专项核验三服务、专库角色、原生卷、单一写者、显式选择、重启 OFF 与回滚。只在隔离资源使用测试授权，不接管用户实例，不删卷或真实数据，不执行生产切换、对外发布或付费操作。研发自动化不改变产品内的人工复核、单次审批及用户同意语义。

### 5.2 任务图与自动认领

1. 以第二章映射限定候选集合。逐项计算 Ready。须同时具备匹配的已批准 Issue 和 PLAN、所需里程碑、全部直接前置的实际合并及验收证据、共享资源使用权、环境和适用基线。没有 LocalVerified 替代合并的授权。联合门禁在其输入齐备时检查，不得让节点依赖自己的输出。
2. 每轮按总控验证排位选择最早可推进项。W0 先核实 01 与 03，01 交付后再做 02。M0 后按图进入 W1–W3。M1 后可按条件交错 W4 与 W5。W6 的冷启动联验完成且 M2 通过后进入 W7。W8 核对 OA 集成、试点和停写。W9 按十个直接前置和全部外环结果收口。波次只限定阶段，不能凭序号新增依赖。
3. 认领前回读远端 Open 状态、负责人、关联 PR、当前分支和已有执行证据。对无人认领的就绪项将当前认证账号加入 assignees，再回读核实。已由本次账号认领的直接续跑。不得覆盖他人认领、重复开 PR 或修改无关任务。遇到竞争先重新对账，继续其他可执行项。
4. 一个协调者管理原工作目录。每项从最新本地 main 用 `git switch -c codex/fm-NNN-业务短名 main` 建立任务分支，业务短名用简短英文。续跑时复用已核实的原分支。禁止额外 worktree。并行仅用于互不污染的只读调查与隔离验证，两个执行环境不得共享写目录、端口、数据库、卷、账号或构建产物。隔离不足时自动串行。W6、W9 单路执行。
5. 按 PLAN 各单元的边界写入。05 负责根依赖、共享导出与主题，06、07 分别负责 Web 和桌面入口，09 负责公共契约及注册，11 负责本地迁移，52、53 分别负责 PG 与原生绑定，54 负责控制定义。需要共享接线时交给已获权的所有者串行处理。不得借协作扩大任一 Issue 的写入范围。

### 5.3 串行门禁

以下编号均为 FM 编号。每次交接核对版本、前置输出和实际证据。门禁失败后修复并复验相应路径，再计算解锁结果。

| 门禁 | 输入节点 | 放行依据 |
| --- | --- | --- |
| G0 基线 · V | 01、02、03 | 01 自举、02 四端样本、03 四例。检查启动、探测、驱动、清理与失败重放。基线不全不得验收 M0。恢复环境并重放失败样例。03 未修复时 15、40 保持阻塞。 |
| G1 前端 · U | 05、06、07 | 05 独占根依赖、共享导出与主题。06 管 Web 注册，07 管桌面导航。实际构建两端并比对焦点、布局与失联状态。不兼容时恢复已验证的组件边界。06、07 各自交接，不允许业务泳道抢改入口。 |
| G2 契约 · A | 04、08、09 | 04 和 08 确定可信主体。09 收口 `apps/composition.ts`、`apps/host/dispatch.ts`、IPC、HTTP 与公共导出。双客户端重放只得一份回执。主体或意图不一致先拒绝。复核原操作后解锁 10、11。后续模块只提交获准的领域接口，公共注册仍归 09 的协调者。 |
| G3 存储 · S | 10、11、12、13、28 | 10 确认主体授权，11 独占本地迁移。13 还要 12、52，28 核对私有目录。错配、丢失原始归属或旧修订写入成功时停止。恢复副本后复测。 |
| G4 交接 · B | 16、22、28 | 16 决定、22 补件、28 目录各自出证。双主体双客户端验证无越权、错投和重复写入。与 G9、G10 核对 M1。保存不能绕过执行门禁。停稳后显式继续。 |
| G5 批次 · V | 17、18、23、24、25、26、27、56、58 | 23 停止、26 处置、56 恢复与 58 资源一并交付，27 对照 8 个直接前置。处置未完或在途写入未收口时禁止结项。恢复原执行归属后复测。独立研究不必等待 27。 |
| G6 四端 · V | 27、34、37、39、42、43、61 | 27、34、37、39、42、43、61 提交同版证据，另需 G11 冷启联验才可通过 M2。M2 所需实机证据不全时，受影响功能补测后再开放 M3。 |
| G7 回归 · E | 44、45、46、47、48 | 44 隔离后，45 查分母，46 核对同版审核与回归，47 核对外发权限，48 独立核对适用作业。旧样本、传输未知或零作业不得放行 49。按原执行号回查并复跑受影响检查。 |
| G8 总验 · V | 49、60、76 | 49 核对原九项和 76 的同版证据，再合并全部 Wave 外环结论。 |
| G9 本地与部署 · Z | 50、51、52、53 | 核验 50 无 Docker、51 本机三服务与无公网入口、52 PG 回滚、53 原卷互斥及格式。缺引擎只阻塞对应实机项目，禁用替代空卷。恢复原身份后准许 54。 |
| G10 执行许可 · T | 54、55、56、57、24 | 54 在 M1 核对 OFF、enable 和选择。M2 再检查 55 的旧租约、57 的控制回查及 24 同结果补投。旧代次、身份错误或未知效果拦截外发。只有第一段通过才放行 19，第二段供 27、60。 |
| G11 切换与恢复 · V | 59、60 | 59 证明旧写者退出或确认无迁移。60 独占隔离机，核对百票和 40 项专项验收。旧实例不可达时不得当作无数据。未决外发、重复写入或缺卷阻止 M2 通过。 |
| G12 来源与存储 · S | 62、63 | 处置资格、双平台费用占用、PG 迁移与三项许可。无可信交接时只允许自托管来源。 |
| G13 只读核验 · A | 64、65、66、67 | 分企业核对模板、身份、原单和失权。两端创建次数均为零。连接异常时停止该端，另一端可独立核对。 |
| G14 受理与回写 · O | 68、69、70、71 | 一次确认、一条发送意图，先核验详情再回写同版记录。未知结果只查原单，旧事件零覆盖。 |
| G15 四端与故障 · V | 72、73、74 | 四端按权限读取同一申请。隔离环境逐项覆盖 O 和 OA-D。缺少的真实验证移交 75，不能登记为已通过。 |
| G16 试点与停写 · Z | 75、76 | 核查两端独立签认与一笔低额无支付试点。演练断电和撤权。未获企业授权时保留阻塞。不得自动发单或发布。 |

M0 取 G0。M1 汇合 G4、G9 与 G10 第一段。M2 汇合 G6 和 G11，并复查 G10 第二段。M3 核对 G7 和 G12 至 G16，再由 G8 总验。G7 中的作业按下文的本地执行记录核验。

### 5.4 Inner Loop · 每项开发与实机举证

1. 每次写代码前重读用户级和适用的项目 AGENTS.md。按用户级详则加载 Ponytail full、代码分析规则和对应技能。先确认当前仓库索引覆盖目标，再检查调用入口、数据流、消费者、副作用、测试、配置与导出。主入口不可用时按规则降级。遵守哈希禁令，同步受影响的注释及文档字符串。
2. 以 `pstack:poteto-mode` 路由，用 `pstack:architect` 核实数据形状和契约。凡能实验裁决的选型，先做最小原型，以相同输入比较正确性、性能、资源和失败恢复，再根据实测结果选型。体验细节按已确认的方案和可逆方案自主处理。不得自行改变产品承诺。
3. 从独立 PLAN 读取每个 U 的输入、目标、文件、测试、退出条件与回滚。先测 Baseline，适用时按 `pstack:tdd` 复现失败，用最小实现通过测试并整理代码。核对实际 API、IPC、错误码、授权、重复请求、并发、撤权、持久化及不应发生的副作用。按计划执行 Build、Unit、Integration、Live、Regression 和性能检查。
4. FM-001 先回读现有项目 Skill。存在时核验并补缺，缺失时用 `pstack:create-verification-skill` 从实测步骤自举。亲自驱动隔离 Electron 和静态副本，验证端口占用、进程归属、两次清理与证据保留。FM-003 可独立执行四个回归用例，入口就绪后再交叉复核。
5. 对每项使用 `verify-flowmate`。按 **launch → doctor → drive → evidence → cleanup** 启动隔离实例、确认身份与就绪、驱动真实场景、采集可观察结果、回收本次资源。清理后复查外部文件与进程。把 mock、夹具、静态站、真服务、实机和实际模型结果分开。未执行、跳过、缺凭据、清理失败或零用例均不能算通过。
6. 四端任务按 [静态包](../Flowmate-Cloudflare-Pages-v2.2.8/index.html)、[参考站](https://flowmate.yycai.top/) 和 [Figma 原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou) 复用界面和交互。架构与接口以确认文档为准。正式端不在运行时依赖演示站。逐项验证组件复用、性能前后对比、工程构建与类型检查、接口契约、最小交互与失败测试。用真实服务做 Figma 动态联调，记录节点、变体、数据、视口、缩放、主题和状态。按总控复核 S10、S28、S36、S50、S87、S97。Agent 实际操作桌面、B 端、C 端和移动端的适用路径，不能把截图等同于业务成功。
7. 证据存入第二章对应的 `docs/verification/issue-FM-NNN/分类/`，下层按 PLAN 的 U 和 TC 子目录。记录基线、版本、环境、命令、输入、预期与实际结果、用例数量、退出码、失败尝试、清理和残留。逐条映射 AC → TC → 证据。敏感信息脱敏。保留旧证据，区分修复前后。

### 5.5 本地检查与 OCR

- 按当前 `package.json`、`.github/workflows/`、`.github/actions/windows-check/` 和 PLAN 解析本地等价命令。核实工具版本、锁文件、测试发现范围与分片。类型检查、构建、单元、集成、Electron 与 Playwright 冒烟和适用 Web 检查均在本机运行。先跑定向测试，再覆盖本次变更应执行的全部检查。不得仅运行一个成功分片就写成全量通过。
- 本次核对的 `ci.yml` 含类型检查、2 个单元分片、7 个集成分片、2 个端到端分片。启动时核对实际配置和命令，验证用例并集、失败传播与证据归属。FM-048 / #83 在本地重现正常、受控失败、未授权、零作业和缺凭据路径。恢复正常输入后再跑。不得为本任务发布工作流。FM-049 / #84 检验旧版本、缺证和缺清理记录会被拒绝。
- G7、G8 和原 PLAN 的远程 CI、人工评审及体验签字要求，在本次授权内分别采用**本地等价检查、OCR、Agent 实机交互证据**。远程 CI 字段始终按实际情况单列，预期为“未执行，按本次授权采用本地检查”。不把本地结果写成远程结果，也不改变真实产品验收标准。
- 本地验证通过后读取用户级 `instructions/ocr-review.md`，使用 `open-code-review-codex:open-code-review-delegate` 作为唯一正式审查入口。按真实基线与 preview 的每个文件及状态检查差异、调用方、测试和配置。记录覆盖、问题和限制。修复本次问题，重跑受影响测试，按同一入口增量复查。空结果、命令退出或模型自述不能单独证明通过。审查未完成或存在阻断问题不得合并。基线或差异变化后重验受影响部分。

### 5.6 不执行远程 CI

1. **先查触发条件，再产生事件。** 只读核对目标仓库默认分支、PR 基线与任务分支的工作流、实际生效规则、已知外接检查及当前事件。覆盖认领、推送、建 PR、更新、转为可合并、合并、关单等动作。读取历史状态不会触发执行。禁止 dispatch、重跑、批准工作流、调用远端执行器和触发测试用 PR。
2. 当前主线的 `ci.yml` 监听 `pull_request`、推送到 `main` 和手动派发。每个本轮新建及推送的提交消息均含 `[skip ci]`。推送前核对实际提交消息，尤其是 PR 的 HEAD。PR 标题也包含标记。合并时显式设置带标记的 squash 提交标题，不能只在 PR 描述或分支提交中写标记。
3. [GitHub 跳过工作流说明](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs)限定该标记适用于 `push` 与 `pull_request`。遇到会启动 CI 的其他事件、不能确认可跳过的外接检查、必须运行的合并队列或必需检查时，停止对应远端动作，继续可独立执行的工作。禁止关闭 Actions、改保护规则、伪造检查、使用管理员绕过或先运行再取消。
4. 每个可能触发 CI 的动作后只读核对事件、版本和实际作业。若意外出现运行，记录真实状态与链接，暂停同类写入并排查。不得把已触发的执行报告为未运行，也不得把等待中的必需检查视为通过。

### 5.7 自动提交、合并、同步与关单

1. 按用户级 `instructions/github-pr-ci.md` 和 `yeet` 的适用流程，只暂存本项已核对的文件。检查暂存差异与工作区差异。禁止整仓暂存、强制加入忽略文件、提交凭据、真实业务材料和无关文档。按 PLAN 分单元提交，默认同一 Issue 复用一个 PR。使用正常推送，禁止强推、直推 main。
2. 先查同一仓库、分支、Issue 和提交的 PR。复用本次 PR，否则按仓库模板创建指向 main 的草稿 PR。使用 `Refs #编号`，不用自动关单关键词。填写结果、范围、验证、风险、回滚、未验证项和远程 CI 未执行原因。验证与 OCR 齐备后自动转为可合并，无需等人。
3. 合并前回读 PR 归属、目标仓库、base、head、改动文件、可合并状态和保护规则。仅合并本轮明确归属且与已验收版本相同的 PR。若 main 前移，在本项分支安全整合最新 main，新增合并提交同样带跳过标记，重新测试并增量审查。只处理本项权属内的冲突。未知版本、未解决冲突或他人改动不得自动纳入。
4. 由 Agent **直接执行合并**，无需开启仓库的延迟自动合并功能。使用 GitHub 合并接口 `PUT /repos/ChaoDiDiaoAA/Flowmate/pulls/{pr}/merge` 或等价连接器。将 `sha` 绑定为刚验证的 PR HEAD，`merge_method` 设为 `squash`，`commit_title` 采用 `FM-NNN 业务结果 [skip ci]`，`commit_message` 使用 `Refs #编号`。以真实值替换示例。版本不符时重新对账，禁止无条件重试。
5. 回读 PR 的 `merged`、`merged_at` 和实际合并提交。执行 `git fetch origin main`，用 `git merge-base --is-ancestor <实际合并提交> origin/main` 核实已入主线。squash 后应核实新合并提交。原分支 HEAD 仅用于合并前比对。工作区安全时切到 main 并 `git merge --ff-only origin/main`，核对两端一致，在真实合并结果上跑受影响回归和关键实机路径。
6. 仅在所有计划单元、验收和本项门禁通过，PR 已合并、主线回归通过后，以 completed 关闭该 Issue 并回读状态。多 PR 必须全部交付。已关闭则核实原因与证据，不能重复关单。合并后发现本项回归时保留未交付状态，在原范围内用新的修复分支和 PR 完成同一流程，不改写主线历史。
7. 立即同步本地 Issue、PLAN、`docs/architecture/DEVELOP.md` 和 `issue-dag.html` 的实际状态、证据及链接。记录与产品提交分开，未跟踪或被忽略的本地资料继续留在本地。状态同步不触发无限补交 PR。每次合并、关单、门禁或外环结果变化后重算就绪集合，立即认领下一个可执行节点。

### 5.8 Outer Loop · 每波收口

- **Source Wave**。每波或大功能收口时执行 `pstack:maintain-verification-skill`。按同一版本核对业务入口、源码、接口、功能地图、操作配方、测试与本轮失败记录。列出新增、变化和受影响的旧路径。
- **Live Pass**。重放本波指定的实机路径、跨端交接、关键失败与恢复，核对可观察结果和清理。当前波最后一个节点需要的集成验证在其交付前完成。合并后再核查真实主线。外环缺证不放行依赖该结果的门禁。
- **Triage**。无缺口记 clean。验证地图漂移或工具缺口只在允许范围修复，记 changed，复验通过后记录结果。无法修复或缺环境记 blocked。产品缺陷先查重。属于当前未完成 AC 的回到相应 Inner Loop 处理。新增范围单独按模板起草本地 Issue，关联复现与证据，不擅自发布、批准或加入这 76 项。
- 在总控记录本波版本、结论、证据、未测项、残留、阻塞链和下一批 Ready。全量模式自动转入后续工作，不把汇报当作暂停点。

### 5.9 异常恢复与停止条件

| 现场结果 | 自动执行的下一步 |
| --- | --- |
| 已认领或已有任务分支 | 确认执行归属和差异，恢复首个缺失单元。 |
| 测试、实机或 OCR 失败 | 保留失败证据，定位根因，修复并复验。无新信息时切换诊断方法。 |
| 请求超时、状态未知 | 先查远端对象、提交和实际副作用。只有确认未发生才重试写入。 |
| 已推送未建 PR、已有草稿 | 按分支和目标查重，补建或续用。不得重复推送同一结果。 |
| PR 版本变动、main 前移 | 比对变化，安全整合后重验，重新绑定最新版本。 |
| 已合并未同步、已同步未关单 | 从第一个缺失的主线核实、回归或关单动作继续。 |
| 已关单但证据不足 | 查合并来源并补验。证据不足保持未交付，不放行下游。 |
| 缺凭据、设备、写权或存在不可跳过的远程检查 | 尝试授权内可用的等价环境。仍受阻时记录原因和受影响节点，不降低验收标准。 |
| 工作区冲突、真实数据风险或未决外部效果 | 保护现场，暂停受影响写入，继续独立调查和可用任务。 |
| 会话恢复或上下文切换 | 重读规则、总控、相关计划和现场状态。以远端事实及可复核证据恢复，不以历史总结代替验收。 |

全量模式只在 W0–W9 全部交付，或所有剩余路径均有真实阻塞且已无授权内可执行动作时结束。短暂错误按服务提示退避，并优先推进独立任务。不得无限空转、等待人工点击、跳过门禁或虚报成功。局部模式在指定范围收口后结束。

### 5.10 最终验收与报告

1. 逐项核对 76 个 Issue 与 76 份计划。每个已交付项必须能查到 AC/TC、实机结果、OCR、提交、PR、实际合并提交、主线回归和关闭原因。同一证据只证明其实际覆盖的版本与场景。
2. 核对 W0–W9 的外环和 G0–G16。W9 同版检查原 49 个入口及四端 OA 入口、原 97 个样例和 7 个 OA 预置场景、17 项技能、68 项命令加 6 项控制、16 个故障和 40 张专项卡。覆盖 W01–12、M01–12、D01–16。核实自托管与本地模式、四端、百票冷启动、评测和失败恢复。明确未执行远程 CI 的事实与本地验证结果。
3. 最后获取最新远端 main，核对本地 main、未提交改动和遗留资源。按 Wave 汇总已合并、已关闭、受阻、未验证的数量和明细。附 Issue、PR、合并提交及证据链接。若未完成，列出阻塞根因、已尝试动作、受影响下游和准确恢复位置。全部完成后结束，不启动下一版本、部署生产或创建额外任务。
