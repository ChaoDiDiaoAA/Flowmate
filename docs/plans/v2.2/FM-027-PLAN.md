# PLAN — 联验批次 07 从两票交接到经办人领取结果

> 任务 ID: FM-027 | 任务规格：[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [GitHub #62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)（唯一 Issue） | 实施计划：[PLAN.md](./FM-027-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #163](https://github.com/ChaoDiDiaoAA/Flowmate/pull/163) · d31d22a<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L444) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane V · 验证协调者 · G5 批次、G6 四端 · 验证排位 26 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 原批次验收不得自动发单。保留 226 元样例的隔离凭证供审批资格测试。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 17、18、23、24、25、26、56、58。同轮隔离验证为 无。

- 目标：FM-027-AC-01 · 跨端业务交接证据。三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。
- 不做：不在联验中绕过权限、修改产品逻辑或用预置成功替代服务。
- 当前实现证据：[`tests/core/application/invoice-work-value.integration.test.ts`](../../../tests/core/application/invoice-work-value.integration.test.ts#L184) 的 `the same invoice`（L184）。 演示的 B、C 和手机并不共享真实后台。单端按钮通过不能证明交接一致。
- 已确定方案：交接验收负责人复用同一隔离组织和两票数据，在独立客户端串联登记、指派、查回、续跑、裁决、处置与领取。保留每端看到的对象、版本和时间线。
- 受理与结果：`verifyBatch(workId:Id, todoId:Id, requestId:Key) → {receipts:Rev, wrongWrites:Rev, totals:Totals}`。拟议端口，非已实现声明。端到端消费者。沿同一事项驱动 19 创建、20 进度、21 指派、22 保存与回查、23 继续、16 决定、26 处置、17 领取、18 汇总。不得创建独立的集成业务接口。
- 边界：在补料落库和执行结果投递后分别断线，插入一次越权读取和一次重复提交。检查无漏票、无错投、无多发，不以刷新页面替代查回。 联验使用已有业务入口，测试驱动不能修改业务生产者。
- 待验证：先分别验证每个参与端从真实服务读取同一记录，后比较事件。另设同源静态对照，不将共享 IndexedDB 计为跨设备同步。把受理、人工决定与最终交付分别保存。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-027 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-027-AC-01 | [原文 L28](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L28) | 跨端业务交接证据。三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 | U01、U02、U03 | TC-01、TC-13 |
| FM-027-AC-02 | [原文 L28](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L28) | 各端从服务查询到同一票组且只见获准字段 | U01 | TC-02、TC-11 |
| FM-027-AC-03 | [原文 L30](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L30) | 补件一笔、只有 B 可领 226 元，A 未处置不结项 | U02 | TC-03、TC-12 |
| FM-027-AC-04 | [原文 L59](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L59) | 领取版本等于接受版本，跨账号下载被拒绝 | U03 | TC-04 |
| FM-027-AC-05 | [原文 L62](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L62) | 在手机提交已落库但未响应时，让经办人电脑再点提交。核对只有一份回执，补料本身不提升交付金额。 | U03 | TC-05 |
| FM-027-AC-06 | [原文 L61](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L61) | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 沿同一 workId、itemId、todoId、requestId 和版本串联证据，不接受各端各自造成功数据。 | U03 | TC-06 |
| FM-027-AC-07 | [原文 L46](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L46) | 在原业务约束内测量写后到另一终端可见的时间、全链路重复效果数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-027-AC-08 | [原文 L31](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L31) | 手机断线后 C 端读取相同操作，核对一份说明、零错投、B 获准时交付 226.00，A 未处置前 closed=false。 | U01、U03 | TC-08 |
| FM-027-AC-09 | [原文 L49](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md#L49) | 同源演示与两套独立设备分开验，W07 重放只有一条补件 | U02、U03 | TC-09、TC-10 |

**前端交接 · 桌面、B 端、C 端、手机 · 跨端批次交接**

- 组件化。拟用 `BatchJourney(workId:Id, todoId:Id, reopenReceipt)`。联验驱动器持有四套会话，仅共享服务记录。测试后释放浏览器。组件只发动作，授权与持久状态由服务复核。
- 工程化。tests/journeys/batch-handoff.e2e.test.ts。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。19 创建 → 21 分派 → 22 回查 → 23 恢复 → 16 接受 → 26 处置 → 17 领取。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。测手机写入到 C 端可见耗时与重试写次数。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/journeys/batch-handoff.e2e.test.ts` 中断言同源演示与两套独立设备分开验，W07 重放只有一条补件。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。补测 1920×1080、1440×900 及 723/724、1199/1200 分界。

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-017](../../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)、[FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53)、[FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)、[FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)、[FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)、[FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61)、[FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)、[FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-017](../../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) · [FM-017 计划](./FM-017-PLAN.md) | 限定领取范围的正式产物 | 三种格式可读，拒绝未授权旧链接，内容没有其他用户资料。 | `docs/verification/issue-FM-017/live/` |
| [FM-018](../../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) · [FM-018 计划](./FM-018-PLAN.md) | 可重算的财务汇总 | 339 元票面不因接受变化，交付额随有效资格变化。 | `docs/verification/issue-FM-018/live/` |
| [FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) · [FM-023 计划](./FM-023-PLAN.md) | 受控的停止与继续结果 | 过期继续失败，取消后旧回执仍可查。 | `docs/verification/issue-FM-023/live/` |
| [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) · [FM-024 计划](./FM-024-PLAN.md) | 原生终态回执与受限补投 | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 | `docs/verification/issue-FM-024/live/` |
| [FM-025](../../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) · [FM-025 计划](./FM-025-PLAN.md) | 单次设备授权与动作回执 | 旧回执重放、错误设备或无桌面审批均零执行。 | `docs/verification/issue-FM-025/live/` |
| [FM-026](../../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) · [FM-026 计划](./FM-026-PLAN.md) | 可验证的最终处置与结项 | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 | `docs/verification/issue-FM-026/live/` |
| [FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) · [FM-056 计划](./FM-056-PLAN.md) | 恢复中心的可核验结果 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | `docs/verification/issue-FM-056/live/` |
| [FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) · [FM-058 计划](./FM-058-PLAN.md) | 资源交接的可核验结果 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | `docs/verification/issue-FM-058/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 绑定四端样本 | [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) | W4 | FM-017、FM-018、FM-023、FM-024、FM-025、FM-026、FM-056、FM-058 | F02、F01 | 01、02、07、08 | 1 |
| U02 · 交叉办理与断线 | [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) | W4 | U01 | F01 | 01、03、07、09 | 2 |
| U03 · 核对交付凭据 | [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) | W4 | U02 | F01 | 01、04、05、06、07、08、09 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 17、18、23、24<br/>25、26、56、58"]:::gate
  U01["U01 绑定四端样本"]:::a
  G --> U01
  U02["U02 交叉办理与断线"]:::a
  U01 --> U02
  U03["U03 核对交付凭据"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验绑定四端样本，缺 各端从服务查询到同一票组且只见获准字段 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。。独立进程、证据和测试副本。禁止为过验修改产品。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：绑定四端样本 → 交叉办理与断线 → 核对交付凭据。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `tests/journeys/batch-handoff.e2e.test.ts` | `FM-027 行为用例` · U01、U02、U03 |
| F02 | 拟新增目录 | `tests/journeys/batch-handoff/` | `本项隔离场景与输入构造` · U01 |

0 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 绑定四端样本

- Depends on: 核对 FM-017、FM-018、FM-023、FM-024、FM-025、FM-026、FM-056、FM-058 和本章准入，留存 B 的原始退出码。
- AC: FM-027-AC-01、FM-027-AC-02、FM-027-AC-07、FM-027-AC-08。
- Files: F02、F01 · `tests/journeys/batch-handoff/`、`tests/journeys/batch-handoff.e2e.test.ts`。以 `verifyBatch` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察绑定四端样本。演示的 B、C 和手机并不共享真实后台。单端按钮通过不能证明交接一致。
- [x] Build：记下同一批次的事项、票、待办、材料版本及原账号授权，不共享浏览器缓存。核对 `verifyBatch` 的现有与拟议字段，先加失败断言。
- [x] Observable result：各端从服务查询到同一票组且只见获准字段。
- [x] Unit：FM-027-TC-02，按 T 使用 `tests/journeys/batch-handoff.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。各端从服务查询到同一票组且只见获准字段。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-027-TC-11。从「绑定四端样本」触发一次并观察「各端从服务查询到同一票组且只见获准字段」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测写后到另一终端可见的时间、全链路重复效果数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在补料落库和执行结果投递后分别断线，插入一次越权读取和一次重复提交。检查无漏票、无错投、无多发，不以刷新页面替代查回。 检查 U01/after。
- [x] Commit/PR：FM-027-U01「绑定四端样本」关联 FM-027，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 交叉办理与断线

- Depends on: FM-027-U01 的 各端从服务查询到同一票组且只见获准字段。
- AC: FM-027-AC-01、FM-027-AC-03、FM-027-AC-07、FM-027-AC-09。
- Files: F01 · `tests/journeys/batch-handoff.e2e.test.ts`。按 `BatchJourney` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察交叉办理与断线。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：手机丢补件响应后 C 回查、桌面查证、B 接受并关联，撤权再直达。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：补件一笔、只有 B 可领 226 元，A 未处置不结项。
- [x] Unit：FM-027-TC-03，按 T 使用 `tests/journeys/batch-handoff.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。补件一笔、只有 B 可领 226 元，A 未处置不结项。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-027-TC-12。从「交叉办理与断线」触发一次并观察「补件一笔、只有 B 可领 226 元，A 未处置不结项」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测写后到另一终端可见的时间、全链路重复效果数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，沿同一 workId、itemId、todoId、requestId 和版本串联证据，不接受各端各自造成功数据。 检查 U02/after。
- [x] Commit/PR：FM-027-U02「交叉办理与断线」关联 FM-027，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 核对交付凭据

- Depends on: FM-027-U02 的 补件一笔、只有 B 可领 226 元，A 未处置不结项。
- AC: FM-027-AC-01、FM-027-AC-04、FM-027-AC-05、FM-027-AC-06、FM-027-AC-07、FM-027-AC-08、FM-027-AC-09。
- Files: F01 · `tests/journeys/batch-handoff.e2e.test.ts`。按 `BatchJourney` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察核对交付凭据。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：查询最终处置与执行收尾，在摄取证据后再清理身份。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：领取版本等于接受版本，跨账号下载被拒绝。
- [x] Unit：FM-027-TC-04，按 T 使用 `tests/journeys/batch-handoff.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。领取版本等于接受版本，跨账号下载被拒绝。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-027-TC-06。B 端创建批次，桌面确认 A 缺件、B 独立完成。手机提交待办 71 后断网，电脑 C 查原回执，B 端只见一次补料。先核对初始票面 339、税额 39、候选 226、交付 0 元。恢复 A，接受并关联 B，验证仅 B 可交付时为 226 元，再由经办人领取并校验 B 的获准版本，完成逐票处置。对照四端回执和最终结项状态。另起一组撤销经办人权限，核对原下载被拒绝，越权、错投、重复写入均为零。 另新建仅登记的事项，在 B 端授权 C 与手机、桌面撤权，复验本人列表与旧深链同步失效。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测写后到另一终端可见的时间、全链路重复效果数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在手机提交已落库但未响应时，让经办人电脑再点提交。核对只有一份回执，补料本身不提升交付金额。 检查 U03/after。
- [x] Commit/PR：FM-027-U03「核对交付凭据」关联 FM-027，高风险，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/invoice-work-value.integration.test.ts`。核对 [`tests/core/application/invoice-work-value.integration.test.ts`](../../../tests/core/application/invoice-work-value.integration.test.ts#L184) 的 `the same invoice and explicit acceptance target retain original evidence through both runtimes without repeat input, candidate copies or waiting calls`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/journeys/batch-handoff.e2e.test.ts`。运行 `bun run test:e2e`。由 Playwright 驱动。先在同一场景校验输入，再断言真实页面。不得把 E2E 当 Bun 单测。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 B 端创建批次，桌面确认 A 缺件、B 独立完成。手机提交待办 71 后断网，电脑 C 查原回执，B 端只见一次补料。先核对初始票面 339、税额 39、候选 226、交付 0 元。恢复 A，接受并关联 B，验证仅 B 可交付时为 226 元，再由经办人领取并校验 B 的获准版本，完成逐票处置。对照四端回执和最终结项状态。另起一组撤销经办人权限，核对原下载被拒绝，越权、错投、重复写入均为零。 另新建仅登记的事项，在 B 端授权 C 与手机、桌面撤权，复验本人列表与旧深链同步失效。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察写后到另一终端可见的时间、全链路重复效果数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/invoice-work-value.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一 W07，B 端、C 端、桌面与手机四个隔离身份，A/B 两票。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-027/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-027/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-027-TC-01 | FM-027-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「the same invoice and explicit acceptance target retain original evidence through both runtimes without repeat input, candidate copies or waiting calls」与当前入口，记录输入与原始结果 | 现象可归到 the same invoice 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-027-TC-01/` | 隔离验证，见记录 |
| FM-027-TC-02 | FM-027-AC-02 | U01 | E2E · T | 记下同一批次的事项、票、待办、材料版本及原账号授权，不共享浏览器缓存 | 各端从服务查询到同一票组且只见获准字段 | 核对绑定四端样本前后的输入、输出和对象数量 | `U01/FM-027-TC-02/` | 隔离验证，见记录 |
| FM-027-TC-03 | FM-027-AC-03 | U02 | E2E · T | 手机丢补件响应后 C 回查、桌面查证、B 接受并关联，撤权再直达 | 补件一笔、只有 B 可领 226 元，A 未处置不结项 | 核对交叉办理与断线前后的输入、输出和对象数量 | `U02/FM-027-TC-03/` | 隔离验证，见记录 |
| FM-027-TC-04 | FM-027-AC-04 | U03 | E2E · T | 查询最终处置与执行收尾，在摄取证据后再清理身份 | 领取版本等于接受版本，跨账号下载被拒绝 | 核对核对交付凭据前后的输入、输出和对象数量 | `U03/FM-027-TC-04/` | 隔离验证，见记录 |
| FM-027-TC-05 | FM-027-AC-05 | U03 | Regression · T | 在手机提交已落库但未响应时，让经办人电脑再点提交。核对只有一份回执，补料本身不提升交付金额。 | 在补料落库和执行结果投递后分别断线，插入一次越权读取和一次重复提交。检查无漏票、无错投、无多发，不以刷新页面替代查回。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-027-TC-05/` | 隔离验证，见记录 |
| FM-027-TC-06 | FM-027-AC-06 | U03 | Live · L | B 端创建批次，桌面确认 A 缺件、B 独立完成。手机提交待办 71 后断网，电脑 C 查原回执，B 端只见一次补料。先核对初始票面 339、税额 39、候选 226、交付 0 元。恢复 A，接受并关联 B，验证仅 B 可交付时为 226 元，再由经办人领取并校验 B 的获准版本，完成逐票处置。对照四端回执和最终结项状态。另起一组撤销经办人权限，核对原下载被拒绝，越权、错投、重复写入均为零。 另新建仅登记的事项，在 B 端授权 C 与手机、桌面撤权，复验本人列表与旧深链同步失效。 | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 | 在手机提交已落库但未响应时，让经办人电脑再点提交。核对只有一份回执，补料本身不提升交付金额。 | `U03/FM-027-TC-06/` | 隔离验证，见记录 |
| FM-027-TC-07 | FM-027-AC-07 | U03 | Performance · P | 写后到另一终端可见的时间、全链路重复效果数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-027-TC-07/` | 候选已测，对照待验 |
| FM-027-TC-08 | FM-027-AC-08 | U01 | Contract · T | 核对 verifyBatch(workId:Id, todoId:Id, requestId:Key) → {receipts:Rev, wrongWrites:Rev, totals:Totals} 的输入类型与响应分支。手机断线后 C 端读取相同操作，核对一份说明、零错投、B 获准时交付 226.00，A 未处置前 closed=false。 | 沿同一 workId、itemId、todoId、requestId 和版本串联证据，不接受各端各自造成功数据。 | 错误不能绕过 验证协调者 的写入边界 | `U01/FM-027-TC-08/` | 隔离验证，见记录 |
| FM-027-TC-09 | FM-027-AC-09 | U02 | UI · T | 跨端批次交接：reopenReceipt，另触发取消或失权 | 同源演示与两套独立设备分开验，W07 重放只有一条补件 | 联验驱动器持有四套会话，仅共享服务记录。测试后释放浏览器 | `U02/FM-027-TC-09/` | 隔离验证，见记录 |
| FM-027-TC-10 | FM-027-AC-09 | U03 | Live · L | 用真实终端复核 BatchJourney，记录对照变体、焦点、回退和重连 | 19 创建 → 21 分派 → 22 回查 → 23 恢复 → 16 接受 → 26 处置 → 17 领取。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-027-TC-10/` | 隔离验证，见记录 |
| FM-027-TC-11 | FM-027-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「绑定四端样本」的输入，保留原调用与目标身份 | 各端从服务查询到同一票组且只见获准字段 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-027-TC-11/` | 隔离验证，见记录 |
| FM-027-TC-12 | FM-027-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「交叉办理与断线」的输入，保留原调用与目标身份 | 补件一笔、只有 B 可领 226 元，A 未处置不结项 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-027-TC-12/` | 隔离验证，见记录 |
| FM-027-TC-13 | FM-027-AC-01 | U03 | Regression · R | 从基线入口重新驱动：交接验收负责人复用同一隔离组织和两票数据，在独立客户端串联登记、指派、查回、续跑、裁决、处置与领取。保留每端看到的对象、版本和时间线。 | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-027-TC-13/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-027-AC-01 | B · TC-01、R · TC-13 | 跨端业务交接证据。三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 | `U01/FM-027-TC-01/` | 隔离验证，见记录 |
| FM-027-AC-02 | T · TC-02、L · TC-11 | 各端从服务查询到同一票组且只见获准字段 | `U01/FM-027-TC-02/` | 隔离验证，见记录 |
| FM-027-AC-03 | T · TC-03、L · TC-12 | 补件一笔、只有 B 可领 226 元，A 未处置不结项 | `U02/FM-027-TC-03/` | 隔离验证，见记录 |
| FM-027-AC-04 | T · TC-04 | 领取版本等于接受版本，跨账号下载被拒绝 | `U03/FM-027-TC-04/` | 隔离验证，见记录 |
| FM-027-AC-05 | T · TC-05 | 在手机提交已落库但未响应时，让经办人电脑再点提交。核对只有一份回执，补料本身不提升交付金额。 | `U03/FM-027-TC-05/` | 隔离验证，见记录 |
| FM-027-AC-06 | L · TC-06 | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 沿同一 workId、itemId、todoId、requestId 和版本串联证据，不接受各端各自造成功数据。 | `U03/FM-027-TC-06/` | 隔离验证，见记录 |
| FM-027-AC-07 | P · TC-07 | 在原业务约束内测量写后到另一终端可见的时间、全链路重复效果数，对比同场景基线。 | `U03/FM-027-TC-07/` | 候选已测，对照待验 |
| FM-027-AC-08 | T · TC-08 | 手机断线后 C 端读取相同操作，核对一份说明、零错投、B 获准时交付 226.00，A 未处置前 closed=false。 | `U01/FM-027-TC-08/` | 隔离验证，见记录 |
| FM-027-AC-09 | T · TC-09、L · TC-10 | 同源演示与两套独立设备分开验，W07 重放只有一条补件 | `U02/FM-027-TC-09/` | 隔离验证，见记录 |

**本版回归。** 原批次验收不得自动发单。保留 226 元样例的隔离凭证供审批资格测试。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：跨端批次交接。核对 `verifyBatch`  的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-027/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)、[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 批次联验结果不一致 | 在手机提交已落库但未响应时，让经办人电脑再点提交。核对只有一份回执，补料本身不提升交付金额。 | 中止本轮驱动并保留原标识，撤掉测试授权，先查未决操作再清理副本 | 回放原输入，确认三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 |
| 上下游不兼容 | verifyBatch 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 跨端批次交接交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 同源演示与两套独立设备分开验，W07 重放只有一条补件 |

中止本轮驱动并保留原标识，撤掉测试授权，先查未决操作再清理副本。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次、G6 四端。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
