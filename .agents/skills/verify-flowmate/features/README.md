# Flowmate 功能验证地图

| 功能 | 入口 | 本轮状态 |
|---|---|---|
| [聊天与历史](chat-history.md) | `tests/desktop/desktop.e2e.test.ts` 的指定聊天配方 | 2026-12-15 本机通过；受控模型，保留截图 |
| [研究](research.md) | `tests/desktop/research.e2e.test.ts` 的完整研究配方 | 2026-12-15 本机通过；保留截图和 PDF |
| [发票复核](invoice-review.md) | `tests/desktop/invoice-form.e2e.test.ts` 的 accept-export 配方 | 2026-12-26 在 749b022 重验接受与导出。覆盖版本定位和失联回查，见分项记录 |
| [四端静态回放](showcase.md) | 桌面、B、C、手机工作区和补件回查 | 2026-12-26 在 c0db803 上通过 6 项。仅验证静态交互 |
| [Web、桌面与组织权限](web-and-access.md) | 受控授权、回执、票组、指派及跨端补件 | 2026-12-26 在 44cdecf 通过身份、指派与补件回查。执行许可已在 27257aa 回归，三项 Windows 电源实机待补测，不阻塞 |

2026-12-26 在 Windows 上使用本机 Bun 1.4.5 复验前三条配方，3 项通过。另复验发票技能 4 个工具分支及 4 条桌面资源路径。见 [W0 记录](../../../../docs/architecture/DEVELOP.md)。

## W4 批次与自托管交接

2026-12-27 在 d31d22a 复验。隔离检查 5 项、聊天和研究及发票桌面路径 3 项、四端静态回放 6 项、权限和布局 24 项通过。核对[批次联验](invoice-review.md)和[受信工作区](web-and-access.md)。受控端口与正式宿主分开记录。

## W5 会话、研究与授权记忆

2026-12-27 在 57d1997 复验。核对[会话历史](chat-history.md)、[研究报告](research.md)和[目录清理](web-and-access.md)。隔离、桌面、静态、权限布局和目录共 43 项通过。完整本地测试 5059 项通过、83 项跳过、0 失败。未执行远程 CI。

## W6 迁移与冷启动

在 40eb261 复验[切换预检](web-and-access.md)和[百票恢复](invoice-review.md)。常规路径 43 项、迁移与存储 85 项、百票恢复 1 项通过。专机补测保留在各自计划。

## W7 评测、工程检查和连接授权

在 3d9ef01 复验。先按下表核对专用环境，再运行对应文件。常规与评测场景 46 项、独立 PG 连接回归 1 项通过。主线完整回归结果见[开发总控](../../../../docs/architecture/DEVELOP.md)。

| 入口 | 操作与判据 |
|---|---|
| [委托](../../../../tests/experiments/evaluation-delegation.integration.test.ts) | 两组织相同数据集各跑正常、取消和丢响应，核对原请求、停止回执和进程退出 |
| [桌面](../../../../tests/desktop/evaluation.e2e.test.ts) 与[评分](../../../../tests/evaluation/evaluation-results.integration.test.ts) | E-40 按全部 40 次试验核对 39 次通过，T29 保留超时。机会指标独立核算 |
| [团队回归](../../../../tests/evaluation/benchmark-publication.integration.test.ts) | 修改验收条件后拒绝旧审核及执行号。核对原始失败和唯一发布版本 |
| [按授权导出](../../../../tests/evaluation/evaluation-export.integration.test.ts) | 默认仅用回环服务。真实 Langfuse 只用独立测试项目。确认无敏感字段，原号查回不重复发送 |
| [工程检查](../../../../tests/verification/ci-checks.integration.test.ts) | 受控失败应阻断，零用例、零作业与待审批均不得记为通过 |
| [OA 连接](../../../../tests/oa/identity.integration.test.ts) | 需独立 FM_TEST_DB 和对应临时角色。缺库记跳过，另按专项实测 |

## W8 报销申请、审批与恢复

按[审批配方](web-and-access.md)分开执行飞书和钉钉。按来源查同一申请，核对财务与经办可见范围、断线原单、撤权清屏和重启默认停写。桌面沿用受信服务会话。移动端证据来自 Chrome 触控视口。缺企业签认时停止真实外发。

## W9 整版证据核对

按[四端回放](showcase.md)逐项检查目录和原单。对照[同版结果](../../../../docs/verification/issue-FM-049/regression/windows-20261227/results.md)及[未放行条件](../../../../docs/verification/issue-FM-049/outer-loop/results.md)。本地工程与[双平台本人自审](../../../../docs/verification/issue-FM-075/oa/windows-20261227/results.md)通过。只读核对已绑定的原实例。飞书 UUID 仅大小写不同可匹配。钉钉空附件可无值，缺 UUID 且未绑定原实例时必须隔离。生产签认另验。实体手机另行补测，不阻塞 #84。

## W10 四端入口与原型核对

以 [G17 核对表](../../../../docs/verification/issue-FM-080/scope-gate/windows-20261228/results.md) 区分静态样例、设计稿、正式入口和真实服务。按文件键与节点编号定位 Figma 起点。网页回放按[实测路径](../../../../docs/verification/issue-FM-079/prototype-coverage/windows-20261228/results.md)检查取消核验、修订退出、手机新版回执。离线结构测试只验证已采集的样本，稿件变更后须重新读取、比对和点验。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/reference-catalogue.integration.test.ts ./tests/verification/prototype-coverage.integration.test.ts ./tests/verification/surface-contracts.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts
if ($LASTEXITCODE) { throw '四端入口或权限映射验证失败' }
```

检查错误样本是否逐一被拒绝。实际分派器应在失权后拒绝调用下游。线上审批、实体手机以及测试替身返回的业务结果分别记录。

## W11 正式服务与受限入口

按[启动检查](../SKILL.md#四端产品启动与撤权)与[权限配方](web-and-access.md#w11-四端启动与原键查回)分开检查静态回放、产品服务及失权。核对 [G18 证据](../../../../docs/verification/issue-FM-085/startup-gate/windows-20261228/results.md)。在 9193ba1 主线复跑了 6 项隔离自检、静态与桌面 doctor 和四端授权启动。完整候选套件 5113 项通过，94 项条件跳过，0 失败。

## 日常检查与专项交接

原有三份配方记录历史实测。以下是执行要求，不代表已通过。日常命令与分片见[工程测试](../../../../tests/README.md)，用例选择见[分流定义](../../../../scripts/ci-tests.ts)。每条 PR 必跑路径均需真实通过。

- 桌面 1：正常关窗并确认退出、聊天重启恢复、离线服务不回退到本地、单实例保护。
- 桌面 2：发票接受和导出、研究重启后明确继续、最后窗口关闭中断在途请求、回看活动不触发模型。

改动下列行为时，开发者在合并前执行对应专项。用 `bun --no-env-file run test:integration` 运行完整集成集合。桌面用 `bun --no-env-file run test:e2e`，或先构建再按上方专题配方定向验证。使用独立临时目录与受控 Provider，保留命令、提交、结果、诊断、跳过原因和清理证据。

| 改动 | 专项核对 | 主要入口 |
|---|---|---|
| 事件传输与停止 | 真实 90 秒续租、过期、连续超时与轮转，确认没有迟到执行 | [事件传输](../../../../tests/desktop/runtime-events-transport.integration.test.ts)、[Host 客户端](../../../../tests/desktop/host-client.integration.test.ts) |
| 持续事项、审批与子任务 | 未授权不执行、断连后查回原回执、撤销、重启与不重复投递 | [审批协调](../../../../tests/core/application/personal-approval-coordination.integration.test.ts)、[子代理](../../../../tests/core/application/subagents.integration.test.ts) |
| 发票、研究、上下文与评测 | 多轮压缩、故障恢复、报告来源及完整导出。检查重开没有重放 | [发票 Host](../../../../agent-eval/tests/adapters/host-invoice.integration.test.ts)、[报告](../../../../tests/core/research/reports.integration.test.ts)、[上下文](../../../../tests/desktop/context.e2e.test.ts) |
| 服务与发行 | 进程退出、包内 Host 和安装目录、升级和恢复。独立安装账号下验证服务 | [服务](../../../../tests/service/owner.integration.test.ts)、[打包](../../../../tests/packaging/runtime.integration.test.ts)、`bun run test:service:windows` |

Wave 出口与发行前由协调员串行运行 `bun --no-env-file run test` 并明确标记为本地证据。Windows 未覆盖的 Linux 套接字、真实桥接、模型及发行环境单独报告。条件跳过、未执行或缺证不能标成通过。

<a id="w12"></a>

## W12 共享组件

在 Windows 的 b11f444 上复验。先执行隔离自检，再串行运行以下命令。共享布局覆盖窄屏导航、长文案与焦点恢复，主题覆盖明暗、禁用和重复确认。按[聊天](chat-history.md)、[发票](invoice-review.md)和[审批](web-and-access.md)分别检查反例。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/oa/applicant-view.integration.test.ts ./tests/oa/finance-view.integration.test.ts ./tests/verification/theme-controls.integration.test.ts ./tests/contracts/shared-layout.integration.test.ts ./tests/contracts/workspace-shell.integration.test.ts ./tests/contracts/session-view.integration.test.ts ./tests/contracts/invoice-review.integration.test.ts ./tests/workspace/message-replay.integration.test.ts ./tests/desktop/desktop-navigation.integration.test.ts ./tests/desktop/entry-coverage.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts ./tests/web/route-coverage.integration.test.ts
```

主线定向检查 30 项通过。[研究](research.md)恢复与授权另测 8 项。桌面聊天、研究、接受导出及[静态回放](showcase.md)与交付覆盖共 19 项通过。静态数据不能证明宿主已经接入共享控件。完整导航在 W13 和 W14 验收。
## W13 桌面入口与授权

2026-12-29 复验 [#238 的桌面交付](../../../../docs/verification/issue-FM-096/desktop-delivery/windows-20261229-0032/results.md)。运行隔离自检和下列四条正式路径，再单独回放静态站。正式路径与静态回放合计 14 项通过。整套测试的失败、跳过和分批复测见 [TC-04](../../../../docs/verification/issue-FM-096/desktop-delivery/windows-20261229-0032/U02/FM-096-TC-04/results.md)。

```powershell
node --import tsx scripts/verification/doctor.ts desktop
node node_modules/@playwright/test/cli.js test tests/desktop/desktop.e2e.test.ts tests/desktop/invoice-form.e2e.test.ts tests/desktop/research.e2e.test.ts tests/journeys/authorized-startup.e2e.test.ts tests/desktop/showcase-baseline.e2e.test.ts tests/web/showcase-baseline.e2e.test.ts --workers=1 --reporter=list --grep 'desktop sends directly|accept-export|research desktop creates and confirms|four product surfaces|showcase-baseline'
```

桌面模型、会话和版本冲突见[聊天与历史](chat-history.md)。同名目录与撤权见[研究与记忆](research.md)。Web 入口见下节。

## W14 三端 Web 集成

先验证[授权与路由](web-and-access.md)，再验证[会话草稿](chat-history.md)、[发票原件](invoice-review.md)和[研究引文](research.md)。[静态回放](showcase.md)只核对交互基准。按本轮用户授权使用 Chrome 设备模拟模式，实体手机保留为生产上线前独立补测。集成范围与缺口见 [G21 外环](../../../../docs/verification/issue-FM-104/outer-loop/results.md)。

## W15 跨端交接与恢复

依次核对[会话续接](chat-history.md)、[两票补料](invoice-review.md)、[审批和 Agent 恢复](web-and-access.md)。每个数据库场景使用新建的隔离库。四端使用同一版本，按原对象和操作号复核。区分[静态回放](showcase.md)的 FS-840 和修订后的 FS-840-v2。研究的停止续采、重启及引文撤权分别见[研究测试](research.md)。记录见 [G22 外环](../../../../docs/verification/issue-FM-108/outer-loop/results.md)。

## W16 四端体验

依次复核[视觉与断点](../../../../docs/verification/issue-FM-109/visual-parity/windows-20261229/results.md)、[性能](../../../../docs/verification/issue-FM-110/surface-performance/windows-20261229/results.md)和[键盘触控](../../../../docs/verification/issue-FM-111/interaction-compatibility/windows-20261229/results.md)。先验证正式界面，再按隔离样本核对回执。模拟设备的范围和实体机补测见 [G23](../../../../docs/verification/issue-FM-111/outer-loop/results.md)。

## W17 正式验收

[执行入口](../SKILL.md#w17-正式回归)按历史和四端增量分别核对。先检查 76 项与 161 条依赖，再检查 36 项与 50 条依赖。全量路径、26 个原占位入口和审批九态分别计数。聊天和历史仍按[原会话续接](chat-history.md)复验。审批展示、平台办理与财务签认分列。见 [G24 外环](../../../../docs/verification/issue-FM-112/outer-loop/results.md)。
