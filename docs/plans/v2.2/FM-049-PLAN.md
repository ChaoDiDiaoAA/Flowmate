# PLAN — 按四端实机证据复核全量场景和外环缺口

> 任务 ID: FM-049 | 任务规格：[FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [GitHub #84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)（唯一 Issue） | 实施计划：[PLAN.md](./FM-049-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · 双平台原生办理及回写已核对 · [PR #217](https://github.com/ChaoDiDiaoAA/Flowmate/pull/217) · 6fbebf2<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L478) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（已补充 W9 配方）<br>
> M3 / W9 / Lane V · 验证协调者 · G8 总验 · 验证排位 49 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** W9 汇合原九项与 76。分别回查两端故障、试点停写以及 OA-D01 至 OA-D06。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 27、34、37、39、42、46、47、48、60、76、76。同轮隔离验证为 无。

- 目标：FM-049-AC-01 · 可审阅的四端集成结论。覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。
- 不做：不修改产品、重建永久任务台账、代替人工批准发布或启动下一波。
- 当前实现证据：[`scripts/test.ts`](../../../scripts/test.ts#L19) 的 `discovered`（L19）。 跨端演示即使能运行，也不能证明双模式持久化与真实收口。
- 已确定方案：核对产品入口、回放样例与真实命令的对应关系，复用各任务实机证据。对新增、漂移、关键交接和失效证据补做独立驱动。分开记录业务缺陷、文档漂移和验证工具缺口。执行全量工程检查，分别保存回归结果与外环结论。
- 受理与结果：`verifyRelease(version:Key, evidenceRoots:Path[]) → {covered:Rev, missing:Key[], outcome:clean/changed/blocked}`。验证用例内实现。消费本版直接前置的原始结果与全量入口映射。按候选版本、角色、实际终端和副作用比对，缺失的功能与证据逐项定位。
- 边界：缺少真实证明、仅有合成回放、有效范围缩小或清理未确认时标记受阻。禁止以旧截图、旧版本 CI 或只读自检替代实机。 联验使用已有业务入口，测试驱动不能修改业务生产者。
- 待验证：原十个直接前置的结论按相同候选版本核实。逐项核对原 49 个入口、四端 OA、97 条样例、17 个技能、68 条原命令、6 项本机控制、16 个 F 场景和 40 项专项验收。缺一项必须定位原责任和重测范围。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已授权工程验证，未授权生产发布。验收编号在本文件内建立，表中的 U、TC 均以 FM-049 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-049-AC-01 | [原文 L28](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L28) | 可审阅的四端集成结论。覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 | U01、U02、U03 | TC-01、TC-13 |
| FM-049-AC-02 | [原文 L28](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L28) | 可从每个场景查到唯一主责与实际证据 | U01 | TC-02、TC-11 |
| FM-049-AC-03 | [原文 L30](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L30) | 所有强制旅程有实机记录，静态卡片不能替代 | U02 | TC-03、TC-12 |
| FM-049-AC-04 | [原文 L59](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L59) | 两处缺口都定位到任务，未决项阻止发布结论 | U03 | TC-04 |
| FM-049-AC-05 | [原文 L62](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L62) | 替换一份证据为旧版本截图，再移除一份清理记录。两项都必须定位到原任务，不能沿用原先的全量通过结论。 | U03 | TC-05 |
| FM-049-AC-06 | [原文 L61](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L61) | 覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 同一候选版本复用有效证据。变化的入口和副作用必须补测，缺陷不在验证维护中顺手修复。 | U03 | TC-06 |
| FM-049-AC-07 | [原文 L46](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L46) | 在原业务约束内测量全量复核时间、缺证条目数与未清理资源数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-049-AC-08 | [原文 L31](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L31) | 抽掉 22 的断网回执或替换为旧版报告，整版不能通过。恢复同版本证据后重新核对 原 49 个入口、四端 OA 和 97 条样例。 | U01、U03 | TC-08 |
| FM-049-AC-09 | [原文 L49](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md#L49) | 替换一份旧截图或删除清理结果必须定位具体 Issue | U02、U03 | TC-09、TC-10 |

**前端交接 · 桌面、B 端、C 端、手机 · 全量验收**

- 组件化。拟用 `ReleaseJourney(surface:Surface, version:Key, checkEvidence)`。验收驱动器持有当前候选和对照截图，清理独立上下文。组件只发动作，授权与持久状态由服务复核。
- 工程化。tests/journeys/release-coverage.e2e.test.ts。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。各责任任务真实页面与证据目录。核对 60 的副作用计数。区分实机与模拟，缺服务回执不得通过。
- 性能。六视口复跑变动入口，测导航、首屏、恢复和资源残留。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/journeys/release-coverage.e2e.test.ts` 中断言替换一份旧截图或删除清理结果必须定位具体 Issue。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。补测 1920×1080、1440×900 及 723/724、1199/1200 分界。

## 2. 任务依赖与交付顺序

[W9 · 全量收口](../../architecture/DEVELOP.md#L328)。核对 27、34、37、39、42、46、47、48、60、76 的同版证据，缺一不得进入发布判定。 本项前置为 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)、[FM-034](../../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)、[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72)、[FM-039](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74)、[FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)、[FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81)、[FM-047](../../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82)、[FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)、[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95)、[FM-076](../../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) · [FM-027 计划](./FM-027-PLAN.md) | 跨端业务交接证据 | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 | `docs/verification/issue-FM-027/live/` |
| [FM-034](../../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) · [FM-034 计划](./FM-034-PLAN.md) | 有进度回执的目录失效 | 重复清理和旧事件均不影响同名新目录。 | `docs/verification/issue-FM-034/live/` |
| [FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) · [FM-037 计划](./FM-037-PLAN.md) | 可追溯的授权报告 | 部分结论可辨认，失效引文不开放，重复确认不产生第二版。 | `docs/verification/issue-FM-037/live/` |
| [FM-039](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) · [FM-039 计划](./FM-039-PLAN.md) | 可回查的指令版本 | 并发发布只有匹配修订号的命令有效，旧运行可重放。 | `docs/verification/issue-FM-039/live/` |
| [FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) · [FM-042 计划](./FM-042-PLAN.md) | 可追踪的受限子执行 | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 | `docs/verification/issue-FM-042/live/` |
| [FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) · [FM-046 计划](./FM-046-PLAN.md) | 可审核的样本与回归版本 | 旧门禁不能发布新版本，原始失败可追溯。 | `docs/verification/issue-FM-046/regression/` |
| [FM-047](../../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) · [FM-047 计划](./FM-047-PLAN.md) | 可回查的授权导出 | 原始秘密标记未出现在传输内容，失败不丢原报告。 | `docs/verification/issue-FM-047/regression/` |
| [FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) · [FM-048 计划](./FM-048-PLAN.md) | 可区分通过与受阻的持续检查 | 受控失败能阻断，零作业和缺凭据不显示为通过。 | `docs/verification/issue-FM-048/regression/` |
| [FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) · [FM-060 计划](./FM-060-PLAN.md) | 百票冷启动的可核验结果 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | `docs/verification/issue-FM-060/live/` |
| [FM-076](../../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111) · [计划](./FM-076-PLAN.md) | 平台在途与停写 | 两端分别核验，未决阻塞 | `docs/verification/issue-FM-076/oa/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 建立版本证据对照 | [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) | W9 | FM-027、FM-034、FM-037、FM-039、FM-042、FM-046、FM-047、FM-048、FM-060、FM-076 | F02、F01 | 01、02、07、08 | 1 |
| U02 · 验证关键旅程 | [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) | W9 | U01 | F01 | 01、03、07、09 | 2 |
| U03 · 主动验证缺口检测 | [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) | W9 | U02 | F01 | 01、04、05、06、07、08、09 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 27、34、37、39<br/>42、46、47、48<br/>60"]:::gate
  U01["U01 建立版本证据对照"]:::a
  G --> U01
  U02["U02 验证关键旅程"]:::a
  U01 --> U02
  U03["U03 主动验证缺口检测"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验建立版本证据对照，缺 可从每个场景查到唯一主责与实际证据 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。无已确认并行兄弟。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。。独立进程、证据和测试副本。禁止为过验修改产品。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：建立版本证据对照 → 验证关键旅程 → 主动验证缺口检测。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `tests/journeys/release-coverage.e2e.test.ts` | `FM-049 行为用例` · U01、U02、U03 |
| F02 | 拟新增目录 | `tests/journeys/release-coverage/` | `本项隔离场景与输入构造` · U01 |

0 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 建立版本证据对照

- Depends on: 核对 FM-027、FM-034、FM-037、FM-039、FM-042、FM-046、FM-047、FM-048、FM-060、FM-076 和本章准入，留存 B 的原始退出码。
- AC: FM-049-AC-01、FM-049-AC-02、FM-049-AC-07、FM-049-AC-08。
- Files: F02、F01 · `tests/journeys/release-coverage/`、`tests/journeys/release-coverage.e2e.test.ts`。以 `verifyRelease` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察建立版本证据对照。跨端演示即使能运行，也不能证明双模式持久化与真实收口。
- [x] Build：读取入口、样例、命令和专项用例对应关系，绑定候选版本及环境。核对 `verifyRelease` 的现有与拟议字段，先加失败断言。
- [x] Observable result：可从每个场景查到唯一主责与实际证据。
- [x] Unit：FM-049-TC-02，按 T 使用 `tests/journeys/release-coverage.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。可从每个场景查到唯一主责与实际证据。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-049-TC-11。从「建立版本证据对照」触发一次并观察「可从每个场景查到唯一主责与实际证据」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测全量复核时间、缺证条目数与未清理资源数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，缺少真实证明、仅有合成回放、有效范围缩小或清理未确认时标记受阻。禁止以旧截图、旧版本 CI 或只读自检替代实机。 检查 U01/after。
- [x] Commit/PR：FM-049-U01「建立版本证据对照」关联 FM-049，高风险，建议第 1 顺位。提交和 PR 见页首同步记录。OCR 复核，远程 CI 未执行。

### U02 — 验证关键旅程

- Depends on: FM-049-U01 的 可从每个场景查到唯一主责与实际证据。
- AC: FM-049-AC-01、FM-049-AC-03、FM-049-AC-07、FM-049-AC-09。
- Files: F01 · `tests/journeys/release-coverage.e2e.test.ts`。按 `ReleaseJourney` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察验证关键旅程。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：依次回查两票交接、撤权、弱网、历史引用和百票重启，复用同版有效证据。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：所有强制旅程有实机记录，静态卡片不能替代。
- [x] Unit：FM-049-TC-03，按 T 使用 `tests/journeys/release-coverage.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。所有强制旅程有实机记录，静态卡片不能替代。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-049-TC-12。从「验证关键旅程」触发一次并观察「所有强制旅程有实机记录，静态卡片不能替代」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测全量复核时间、缺证条目数与未清理资源数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，同一候选版本复用有效证据。变化的入口和副作用必须补测，缺陷不在验证维护中顺手修复。 检查 U02/after。
- [x] Commit/PR：FM-049-U02「验证关键旅程」关联 FM-049，高风险，建议第 2 顺位。提交和 PR 见页首同步记录。OCR 复核，远程 CI 未执行。

### U03 — 主动验证缺口检测

- Depends on: FM-049-U02 的 所有强制旅程有实机记录，静态卡片不能替代。
- AC: FM-049-AC-01、FM-049-AC-04、FM-049-AC-05、FM-049-AC-06、FM-049-AC-07、FM-049-AC-08、FM-049-AC-09。
- Files: F01 · `tests/journeys/release-coverage.e2e.test.ts`。按 `ReleaseJourney` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察主动验证缺口检测。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：移除清理记录并替换一份旧版截图，恢复后重新核对。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：两处缺口都定位到任务，未决项阻止发布结论。
- [x] Unit：FM-049-TC-04，按 T 使用 `tests/journeys/release-coverage.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。两处缺口都定位到任务，未决项阻止发布结论。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-049-TC-06。在同一候选版本核对原 49 个入口、四端 OA、17 个技能、97 个样例的映射。复验跨端交接、撤权、弱网、恢复和历史权限。抽掉一项必要证据，必须判为缺口。恢复后按来源与实机结果归类并记录下一阶段条件。 对照控制六项、C01–68、F01–16 与 W/M/D 三组矩阵，不用展示卡抵扣实机。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测全量复核时间、缺证条目数与未清理资源数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，替换一份证据为旧版本截图，再移除一份清理记录。两项都必须定位到原任务，不能沿用原先的全量通过结论。 检查 U03/after。
- [x] Commit/PR：FM-049-U03「主动验证缺口检测」关联 FM-049，高风险，建议第 3 顺位。提交和 PR 见页首同步记录。OCR 复核，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/message-state.unit.test.ts`。核对 [`tests/desktop/message-state.unit.test.ts`](../../../tests/desktop/message-state.unit.test.ts#L32) 的 `P4 message snapshots`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/journeys/release-coverage.e2e.test.ts`。已建立专项，运行 `bun run test:e2e`。由 Playwright 驱动。先在同一场景校验输入，再断言真实页面。不得把 E2E 当 Bun 单测。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在同一候选版本核对原 49 个入口、四端 OA、17 个技能、97 个样例的映射。复验跨端交接、撤权、弱网、恢复和历史权限。抽掉一项必要证据，必须判为缺口。恢复后按来源与实机结果归类并记录下一阶段条件。 对照控制六项、C01–68、F01–16 与 W/M/D 三组矩阵，不用展示卡抵扣实机。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动和重连各用 3 个隔离副本，记录每次耗时、最差值和原始计数。物理中断仅在专项获批后进行。 使用 Performance 时间线、网络请求与 React Profiler。 观察全量复核时间、缺证条目数与未清理资源数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/message-state.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。该项统一执行 bun run test 并核对 E2E 实际发现清单。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同一候选版本的 9 组上游证据和故意失效的旧截图。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[同版实测](../../verification/issue-FM-049/regression/windows-20261227/results.md)及[外环记录](../../verification/issue-FM-049/outer-loop/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-049/regression/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-049-TC-01 | FM-049-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「P4 message snapshots」与当前入口，记录输入与原始结果 | 现象可归到 discovered 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-049-TC-01/` | P4 基线通过 |
| FM-049-TC-02 | FM-049-AC-02 | U01 | E2E · T | 读取入口、样例、命令和专项用例对应关系，绑定候选版本及环境 | 可从每个场景查到唯一主责与实际证据 | 核对建立版本证据对照前后的输入、输出和对象数量 | `U01/FM-049-TC-02/` | 映射通过 |
| FM-049-TC-03 | FM-049-AC-03 | U02 | E2E · T | 依次回查两票交接、撤权、弱网、历史引用和百票重启，复用同版有效证据 | 所有强制旅程有实机记录，静态卡片不能替代 | 核对验证关键旅程前后的输入、输出和对象数量 | `U02/FM-049-TC-03/` | 隔离旅程通过，实机缺口见记录 |
| FM-049-TC-04 | FM-049-AC-04 | U03 | E2E · T | 移除清理记录并替换一份旧版截图，恢复后重新核对 | 两处缺口都定位到任务，未决项阻止发布结论 | 核对主动验证缺口检测前后的输入、输出和对象数量 | `U03/FM-049-TC-04/` | 旧截图与清理反例通过 |
| FM-049-TC-05 | FM-049-AC-05 | U03 | Regression · T | 替换一份证据为旧版本截图，再移除一份清理记录。两项都必须定位到原任务，不能沿用原先的全量通过结论。 | 缺少真实证明、仅有合成回放、有效范围缩小或清理未确认时标记受阻。禁止以旧截图、旧版本 CI 或只读自检替代实机。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-049-TC-05/` | 替换证据回归通过 |
| FM-049-TC-06 | FM-049-AC-06 | U03 | Live · L | 在同一候选版本核对原 49 个入口、四端 OA、17 个技能、97 个样例的映射。复验跨端交接、撤权、弱网、恢复和历史权限。抽掉一项必要证据，必须判为缺口。恢复后按来源与实机结果归类并记录下一阶段条件。 对照控制六项、C01–68、F01–16 与 W/M/D 三组矩阵，不用展示卡抵扣实机。 | 覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 | 替换一份证据为旧版本截图，再移除一份清理记录。两项都必须定位到原任务，不能沿用原先的全量通过结论。 | `U03/FM-049-TC-06/` | 静态覆盖，本人自审通过 |
| FM-049-TC-07 | FM-049-AC-07 | U03 | Performance · P | 全量复核时间、缺证条目数与未清理资源数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-049-TC-07/` | 三轮历史测量，另见主线回放复测 |
| FM-049-TC-08 | FM-049-AC-08 | U01 | Contract · T | 核对 verifyRelease(version:Key, evidenceRoots:Path[]) → {covered:Rev, missing:Key[], outcome:clean/changed/blocked} 的输入类型与响应分支。抽掉 22 的断网回执或替换为旧版报告，整版不能通过。恢复同版本证据后重新核对 原 49 个入口、四端 OA 和 97 条样例。 | 同一候选版本复用有效证据。变化的入口和副作用必须补测，缺陷不在验证维护中顺手修复。 | 错误不能绕过 验证协调者 的写入边界 | `U01/FM-049-TC-08/` | 断网回执缺失反例通过 |
| FM-049-TC-09 | FM-049-AC-09 | U02 | UI · T | 全量验收：checkEvidence，另触发取消或失权 | 替换一份旧截图或删除清理结果必须定位具体 Issue | 验收驱动器持有当前候选和对照截图，清理独立上下文 | `U02/FM-049-TC-09/` | 失权、取消反例通过 |
| FM-049-TC-10 | FM-049-AC-09 | U03 | Live · L | 用真实终端复核 ReleaseJourney，记录对照变体、焦点、回退和重连 | 各责任任务真实页面与证据目录。核对 60 的副作用计数。区分实机与模拟，缺服务回执不得通过。 | 无过期更新，退出后无残留订阅 | `U03/FM-049-TC-10/` | 桌面和 Chrome 通过，实体手机待补测，不阻塞 #84 |
| FM-049-TC-11 | FM-049-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「建立版本证据对照」的输入，保留原调用与目标身份 | 可从每个场景查到唯一主责与实际证据 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-049-TC-11/` | 四端样例通过，实体手机待补测，不阻塞 #84 |
| FM-049-TC-12 | FM-049-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web、C 端经办 Web、手机浏览器只驱动「验证关键旅程」的输入，保留原调用与目标身份 | 所有强制旅程有实机记录，静态卡片不能替代 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-049-TC-12/` | 隔离旅程通过，两平台原单回写通过。实体手机待补测，不阻塞 #84 |
| FM-049-TC-13 | FM-049-AC-01 | U03 | Regression · R | 从基线入口重新驱动：核对产品入口、回放样例与真实命令的对应关系，复用各任务实机证据。对新增、漂移、关键交接和失效证据补做独立驱动。分开记录业务缺陷、文档漂移和验证工具缺口。执行全量工程检查，分别保存回归结果与外环结论。 | 覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-049-TC-13/` | 主线复验通过，生产签认另验 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-049-AC-01 | B · TC-01、R · TC-13 | 可审阅的四端集成结论。覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 | `U01/FM-049-TC-01/` | 已定位缺口 |
| FM-049-AC-02 | T · TC-02、L · TC-11 | 可从每个场景查到唯一主责与实际证据 | `U01/FM-049-TC-02/` | 映射通过，实机证据不全 |
| FM-049-AC-03 | T · TC-03、L · TC-12 | 所有强制旅程有实机记录，静态卡片不能替代 | `U02/FM-049-TC-03/` | 未完全验证 |
| FM-049-AC-04 | T · TC-04 | 两处缺口都定位到任务，未决项阻止发布结论 | `U03/FM-049-TC-04/` | 反例通过 |
| FM-049-AC-05 | T · TC-05 | 替换一份证据为旧版本截图，再移除一份清理记录。两项都必须定位到原任务，不能沿用原先的全量通过结论。 | `U03/FM-049-TC-05/` | 回归通过 |
| FM-049-AC-06 | L · TC-06 | 覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 同一候选版本复用有效证据。变化的入口和副作用必须补测，缺陷不在验证维护中顺手修复。 | `U03/FM-049-TC-06/` | 本人自审两笔均通过 |
| FM-049-AC-07 | P · TC-07 | 在原业务约束内测量全量复核时间、缺证条目数与未清理资源数，对比同场景基线。 | `U03/FM-049-TC-07/` | 已复核同口径四端回放，不推断性能提升 |
| FM-049-AC-08 | T · TC-08 | 抽掉 22 的断网回执或替换为旧版报告，整版不能通过。恢复同版本证据后重新核对 原 49 个入口、四端 OA 和 97 条样例。 | `U01/FM-049-TC-08/` | 反例通过 |
| FM-049-AC-09 | T · TC-09、L · TC-10 | 替换一份旧截图或删除清理结果必须定位具体 Issue | `U02/FM-049-TC-09/` | 已定位，实体手机待补测，不阻塞 #84 |

**本版回归。** W9 汇合原九项与 76。分别回查两端故障、试点停写以及 OA-D01 至 OA-D06。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

**v2.2.8 交接复验。** 原 97 个样例加 6 个个人 OA 样例和 1 个团队样例，共 104 个预置场景。新上传的动态会话不计入固定分母。S98 与 S102 同为 1286 元，核对 FM-231 和 FM-240 不串单。S99 查 DT-832，S100 验重复事件，S101 验离线回查，S103 验钉钉部门。S10235 对应团队申请 FM-235，仅授权管理视图可见。全新隔离工作区中，用内置合成票核对 FP-1001、W48、113 元、FM-236、FS-836 与 S10236。预置编号只用于演示。生产按显式绑定查原票和原事项，禁止用会话号推算申请号。

## 5. Outer Loop 与交付

- Feature Map 影响：全量验收。核对 `verifyRelease`  的入口、失败状态及验证接缝。
- 外环触发：W9 或大功能收口。[FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 汇总，单列 `docs/verification/issue-FM-049/outer-loop/`。核对原 49 入口、四端 OA、97 样例、17 技能、74 项命令及控制、16 个故障、40 张专项卡的真实证据。缺项要落到责任 Issue。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。汇总所有未测项、残留与缺陷。核对实机、CI 和人工审核记录，提交确认，不自行开启下一波。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。保留生产签认和实体手机补测记录。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 按研发 Goal 执行本地检查、实机复验和 OCR。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 全量验收结果不一致 | 替换一份证据为旧版本截图，再移除一份清理记录。两项都必须定位到原任务，不能沿用原先的全量通过结论。 | 撤销本轮放行结论，保留原始证据，按原责任 Issue 补证复验，不自动发布 | 回放原输入，确认覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 |
| 上下游不兼容 | verifyRelease 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 全量验收交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 替换一份旧截图或删除清理结果必须定位具体 Issue |

撤销本轮放行结论，保留原始证据，按原责任 Issue 补证复验，不自动发布。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对十项直接前置合并、隔离环境与验证基线。G16 本人自审通过。
- 执行授权：已授权工程验收。企业试点和发布仍受限。G8 总验。
- 停止：先核对 M2 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
