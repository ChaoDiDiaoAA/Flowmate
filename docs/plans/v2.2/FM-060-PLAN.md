# PLAN — 联验百票冷启动与未知外部效果

> 任务 ID: FM-060 | 任务规格：[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [GitHub #95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95)（唯一 Issue） | 实施计划：[PLAN.md](./FM-060-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #182](https://github.com/ChaoDiDiaoAA/Flowmate/pull/182) · 6ab6463，取帧修复 [PR #183](https://github.com/ChaoDiDiaoAA/Flowmate/pull/183) · 40eb261 · 专机补测不阻塞 M2<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L459) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W6 / Lane V · 整体验证负责人 · G8 总验、G11 切换与恢复 · 验证排位 35 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 联验原百票和未知效果，提供冷启动对照，不启动真实 OA。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 27、42、43、56、57、58、59、61。同轮隔离验证为 无。

- 目标：FM-060-AC-01 · 百票冷启动的可核验结果。给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。
- 不做：不在用户电脑强制关机、使用真实账票、用演示卡代替物理机证据。
- 当前实现证据：[`tests/runtime-durable/submission-stop.integration.test.ts`](../../../tests/runtime-durable/submission-stop.integration.test.ts#L46) 的 `a foreign owner`（L46）。 单票测试无法证明百票在断电后不重跑。需要分别验证正常与未决效果两条轨迹。
- 已确定方案：以 W41 的尝试 3、阶段 17、原生提交 81、Task 126 及剩余 77 秒为合成基准。分别覆盖 Windows 重启、进程退出、失卷、错绑和重投，以真实调用记录为验收依据。
- 受理与结果：`verifyRecovery(workId:Id, attemptId:Id, phase:Id, selected:Bool) → {disposed:Rev, waiting:Rev, unknown:Rev, eligible:Rev, newEffects:Rev}`。v2.2.8 沿用设计，尚未实机验收。以 W41 的尝试 3、阶段 17、原生提交 81、Task 126 及剩余 77 秒为合成基准。分别覆盖 Windows 重启、进程退出、失卷、错绑和重投，以真实调用记录为验收依据。
- 边界：Windows 停机后两侧都停止。自托管冷启动不允许执行，连接与读取不恢复，许可和选择分别核验。 联验使用已有业务入口，测试驱动不能修改业务生产者。
- 原 Issue 曾把 tests/support/pa-recovery-scenarios.ts 写成测试命令的目标。它是夹具，不能由此判定 E2E 通过。按 scripts/test.ts 使用 tests/journeys/windows-pa-recovery.e2e.test.ts 和 Playwright，真实断电只允许专门批准的测试机。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，按 W0–W9 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-060 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-060-AC-01 | [原文 L29](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L29) | 百票冷启动的可核验结果。给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | U01、U02、U03 | TC-01、TC-28 |
| FM-060-AC-02 | [原文 L29](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L29) | 两组总数都为 100，已处置 60 与缺件 10 不变 | U01 | TC-02、TC-26 |
| FM-060-AC-03 | [原文 L31](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L31) | 开启未选择时零派发，正常样本仅 30 张合格 | U02 | TC-03、TC-27 |
| FM-060-AC-04 | [原文 L65](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L65) | 只剩 29 张可判推进，未知项新增外发为零，补投不调用模型 | U03 | TC-04 |
| FM-060-AC-05 | [原文 L68](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L68) | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | U03 | TC-05 |
| FM-060-AC-06 | [原文 L67](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L67) | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 W41 的 60 张已处置保持不变，10 张缺料不推进。未决第 71 张单独停驻，其余 29 张分别判断。W47 只允许原结果补投，W43 只补核验后的工具反馈。 | U03 | TC-06、TC-14、TC-15、TC-16、TC-17、TC-18、TC-19、TC-20、TC-21、TC-22、TC-23、TC-24、TC-25 |
| FM-060-AC-07 | [原文 L45](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L45) | 在原业务约束内测量恢复至可查和首次合格推进的耗时、重复外发及未释放占位数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-060-AC-08 | [原文 L32](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L32) | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | U01、U03 | TC-08 |
| FM-060-AC-09 | [原文 L48](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L48) | 执行关闭时设备调用为零，未知第 71 张不可重发 | U02、U03 | TC-09、TC-10 |
| FM-060-AC-10 | [原文 L54](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L54) | Windows 关机重启 · 许可回到关闭，核对原票组后按需启用。 | U03 | TC-11 |
| FM-060-AC-11 | [原文 L55](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L55) | 运行中直接关闭测试系统，重启后手动启动 Docker · 重启后 OFF · P17 可核对 | U03 | TC-12 |
| FM-060-AC-12 | [原文 L56](../../issue/FM-060-联验百票冷启动与未知外部效果.md#L56) | 关机后用另一台设备访问公开 Pages 和真实后端 · 静态页可读 · 本机执行 0 | U03 | TC-13 |

**前端交接 · 桌面、B 端、C 端、手机 · Windows 百票恢复联验**

- 组件化。拟用 `ColdStartJourney(workId:Id, expectedEpoch:Rev, compareCheckpoint)`。合成场景驱动器保留原始计数与回执，不保留执行许可。组件只发动作，授权与持久状态由服务复核。
- 工程化。tests/journeys/windows-pa-recovery.e2e.test.ts。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。54 控制、55 关联、24 投递及 27 交接回执。区分实机与模拟，缺服务回执不得通过。
- 性能。记录 W41 重启到可查和手动推进耗时，核对模型增量。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/journeys/windows-pa-recovery.e2e.test.ts` 中断言执行关闭时设备调用为零，未知第 71 张不可重发。pa-recovery-scenarios.ts 只提供场景输入。
- 设计与实机。按[原 Figma 文件](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)和 v2.2.8 总方案沿用的图 01 至 04 核对 Windows 百票恢复联验的正常、等待、失权与恢复变体。宽屏 1440×930 检查切换及焦点。手机 390×844 复查返回、触控和输入遮挡。缺少设计访问时保留缺口。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

## 2. 任务依赖与交付顺序

[W6 · 迁移与百票联验](../../architecture/DEVELOP.md#L325)。59 先检查旧环境适用性。60 接受 27、42、43、56–59、61 与原绑定证据后完成 M2。 本项前置为 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)、[FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)、[FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)、[FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)、[FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92)、[FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)、[FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)、[FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) · [FM-027 计划](./FM-027-PLAN.md) | 跨端业务交接证据 | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 | `docs/verification/issue-FM-027/live/` |
| [FM-042](../../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) · [FM-042 计划](./FM-042-PLAN.md) | 可追踪的受限子执行 | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 | `docs/verification/issue-FM-042/live/` |
| [FM-043](../../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) · [FM-043 计划](./FM-043-PLAN.md) | 跨终端运行事实与授权视图 | 重复事件不增加步骤，查询不发起执行，耗时可核对。 | `docs/verification/issue-FM-043/live/` |
| [FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) · [FM-056 计划](./FM-056-PLAN.md) | 恢复中心的可核验结果 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | `docs/verification/issue-FM-056/live/` |
| [FM-057](../../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) · [FM-057 计划](./FM-057-PLAN.md) | 输入队列的可核验结果 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | `docs/verification/issue-FM-057/live/` |
| [FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) · [FM-058 计划](./FM-058-PLAN.md) | 资源交接的可核验结果 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | `docs/verification/issue-FM-058/live/` |
| [FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) · [FM-059 计划](./FM-059-PLAN.md) | 存量迁移的可核验结果 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | `docs/verification/issue-FM-059/live/` |
| [FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) · [FM-061 计划](./FM-061-PLAN.md) | 事项记忆的可核验结果 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | `docs/verification/issue-FM-061/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 编制造数与计数基线 | [FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) | W6 | FM-027、FM-042、FM-043、FM-056、FM-057、FM-058、FM-059、FM-061 | F02、F01 | 01、02、07、08 | 1 |
| U02 · 冷启动手动恢复 | [FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) | W6 | U01 | F01 | 01、03、07、09 | 2 |
| U03 · 隔离未知与补投 | [FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) | W6 | U02 | F01 | 01、04、05、06、07、08、09、10、11、12 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 27、42、43、56<br/>57、58、59、61"]:::gate
  U01["U01 编制造数与计数基线"]:::a
  G --> U01
  U02["U02 冷启动手动恢复"]:::a
  U01 --> U02
  U03["U03 隔离未知与补投"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验编制造数与计数基线，缺 两组总数都为 100，已处置 60 与缺件 10 不变 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。无已确认并行兄弟。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。。独立进程、证据和测试副本。禁止为过验修改产品。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：编制造数与计数基线 → 冷启动手动恢复 → 隔离未知与补投。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `tests/journeys/windows-pa-recovery.e2e.test.ts` | `FM-060 行为用例` · U01、U02、U03 |
| F02 | 拟新增文件 | `tests/support/pa-recovery-scenarios.ts` | `本项隔离场景与输入构造` · U01 |

0 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 编制造数与计数基线

- Depends on: 核对 FM-027、FM-042、FM-043、FM-056、FM-057、FM-058、FM-059、FM-061 和本章准入，留存 B 的原始退出码。
- AC: FM-060-AC-01、FM-060-AC-02、FM-060-AC-07、FM-060-AC-08。
- Files: F02、F01 · `tests/support/pa-recovery-scenarios.ts`、`tests/journeys/windows-pa-recovery.e2e.test.ts`。以 `verifyRecovery` 的输入输出为约束。
- [ ] Baseline：按 B 留下 U01/before，观察编制造数与计数基线。单票测试无法证明百票在断电后不重跑。需要分别验证正常与未决效果两条轨迹。
- [x] Build：准备百票正常与未知效果两组，分别绑定原生和业务标识，记录初始外部调用数。核对 `verifyRecovery` 的现有与拟议字段，先加失败断言。
- [x] Observable result：两组总数都为 100，已处置 60 与缺件 10 不变。
- [x] Unit：FM-060-TC-02，按 T 使用 `tests/journeys/windows-pa-recovery.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。两组总数都为 100，已处置 60 与缺件 10 不变。同单元另查第 4 章关联用例。
- [ ] Live：launch → doctor → drive → evidence → cleanup。FM-060-TC-26。从「编制造数与计数基线」触发一次并观察「两组总数都为 100，已处置 60 与缺件 10 不变」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测恢复至可查和首次合格推进的耗时、重复外发及未释放占位数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [ ] Regression：执行 R，Windows 停机后两侧都停止。自托管冷启动不允许执行，连接与读取不恢复，许可和选择分别核验。 检查 U01/after。
- [x] Commit/PR：FM-060-U01「编制造数与计数基线」关联 FM-060，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 冷启动手动恢复

- Depends on: FM-060-U01 的 两组总数都为 100，已处置 60 与缺件 10 不变。
- AC: FM-060-AC-01、FM-060-AC-03、FM-060-AC-07、FM-060-AC-09。
- Files: F01 · `tests/journeys/windows-pa-recovery.e2e.test.ts`。按 `ColdStartJourney` 的字段和回调接入。
- [ ] Baseline：按 B 留下 U02/before，观察冷启动手动恢复。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：在获准隔离机先读状态再启用、只勾 W41，核对原尝试与 FP-071。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：开启未选择时零派发，正常样本仅 30 张合格。
- [x] Unit：FM-060-TC-03，按 T 使用 `tests/journeys/windows-pa-recovery.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。开启未选择时零派发，正常样本仅 30 张合格。同单元另查第 4 章关联用例。
- [ ] Live：launch → doctor → drive → evidence → cleanup。FM-060-TC-27。从「冷启动手动恢复」触发一次并观察「开启未选择时零派发，正常样本仅 30 张合格」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测恢复至可查和首次合格推进的耗时、重复外发及未释放占位数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [ ] Regression：执行 R，W41 的 60 张已处置保持不变，10 张缺料不推进。未决第 71 张单独停驻，其余 29 张分别判断。W47 只允许原结果补投，W43 只补核验后的工具反馈。 检查 U02/after。
- [x] Commit/PR：FM-060-U02「冷启动手动恢复」关联 FM-060，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 隔离未知与补投

- Depends on: FM-060-U02 的 开启未选择时零派发，正常样本仅 30 张合格。
- AC: FM-060-AC-01、FM-060-AC-04、FM-060-AC-05、FM-060-AC-06、FM-060-AC-07、FM-060-AC-08、FM-060-AC-09、FM-060-AC-10、FM-060-AC-11、FM-060-AC-12。
- Files: F01 · `tests/journeys/windows-pa-recovery.e2e.test.ts`。按 `ColdStartJourney` 的字段和回调接入。
- [ ] Baseline：按 B 留下 U03/before，观察隔离未知与补投。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：用第 71 张结果未明和 W47 已入账丢确认两例复查外发、回执与预算。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：只剩 29 张可判推进，未知项新增外发为零，补投不调用模型。
- [x] Unit：FM-060-TC-04，按 T 使用 `tests/journeys/windows-pa-recovery.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。只剩 29 张可判推进，未知项新增外发为零，补投不调用模型。同单元另查第 4 章关联用例。
- [ ] Live：launch → doctor → drive → evidence → cleanup。FM-060-TC-06。隔离机先测 60/10/0/30，授权并只选 W41，首个可推进为 FP-071。再测第 71 张已发未明的 60/10/1/29，查原请求前该项新增外发为零。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测恢复至可查和首次合格推进的耗时、重复外发及未释放占位数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [ ] Regression：执行 R，给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 检查 U03/after。
- [x] Commit/PR：FM-060-U03「隔离未知与补投」关联 FM-060，高风险，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/submission-stop.integration.test.ts`。核对 [`tests/runtime-durable/submission-stop.integration.test.ts`](../../../tests/runtime-durable/submission-stop.integration.test.ts#L46) 的 `a foreign owner cannot borrow an existing attempt identity to stop or gate its original input`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/journeys/windows-pa-recovery.e2e.test.ts`。目标测试文件尚未全部落地，补齐后再运行 `bun run test:e2e`。由 Playwright 驱动。先在同一场景校验输入，再断言真实页面。不得把 E2E 当 Bun 单测。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 专用 Windows 测试机、四端与合成票组。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 隔离机先测 60/10/0/30，授权并只选 W41，首个可推进为 FP-071。再测第 71 张已发未明的 60/10/1/29，查原请求前该项新增外发为零。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动和重连各用 3 个隔离副本，记录每次耗时、最差值和原始计数。物理中断仅在专项获批后进行。 使用 Performance 时间线、网络请求与 React Profiler。 观察恢复至可查和首次合格推进的耗时、重复外发及未释放占位数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/submission-stop.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。
未来操作顺序为核查只读备份与恢复演练 → 校验 PG 角色、主机身份与原卷 → 本机受信控制器启动 control → 只读检查 → 本人授权 → Worker 受限接入 → 仅选择合格事项。Bridge 候选监听 127.0.0.1:2222，Worker 无外网与 PG 凭据。核验只读密钥及 Socket 权限。停用使用 pa.stop 并查原停用号，未确认停止保留占位。实际启停及真实断电须另获授权。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：W41 尝试 3、阶段 17、提交 81、Task 126、余 77 秒，W43、W45、W47 副本。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测记录](../../verification/issue-FM-060/live/windows-20261227/results.md)。TC-11、12、13 待专机补测。Mock、静态回放与实机结果分别记录。已验证隔离 Docker 与 PG。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-060/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-060-TC-01 | FM-060-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「a foreign owner cannot borrow an existing attempt identity to stop or gate its original input」与当前入口，记录输入与原始结果 | 现象可归到 a foreign owner 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-060-TC-01/` | 隔离验证，见记录 |
| FM-060-TC-02 | FM-060-AC-02 | U01 | E2E · T | 准备百票正常与未知效果两组，分别绑定原生和业务标识，记录初始外部调用数 | 两组总数都为 100，已处置 60 与缺件 10 不变 | 核对编制造数与计数基线前后的输入、输出和对象数量 | `U01/FM-060-TC-02/` | 隔离验证，见记录 |
| FM-060-TC-03 | FM-060-AC-03 | U02 | E2E · T | 在获准隔离机先读状态再启用、只勾 W41，核对原尝试与 FP-071 | 开启未选择时零派发，正常样本仅 30 张合格 | 核对冷启动手动恢复前后的输入、输出和对象数量 | `U02/FM-060-TC-03/` | 隔离验证，见记录 |
| FM-060-TC-04 | FM-060-AC-04 | U03 | E2E · T | 用第 71 张结果未明和 W47 已入账丢确认两例复查外发、回执与预算 | 只剩 29 张可判推进，未知项新增外发为零，补投不调用模型 | 核对隔离未知与补投前后的输入、输出和对象数量 | `U03/FM-060-TC-04/` | 隔离验证，见记录 |
| FM-060-TC-05 | FM-060-AC-05 | U03 | Regression · T | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | Windows 停机后两侧都停止。自托管冷启动不允许执行，连接与读取不恢复，许可和选择分别核验。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-060-TC-05/` | 隔离验证，见记录 |
| FM-060-TC-06 | FM-060-AC-06 | U03 | Live · L | 隔离机先测 60/10/0/30，授权并只选 W41，首个可推进为 FP-071。再测第 71 张已发未明的 60/10/1/29，查原请求前该项新增外发为零。 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | `U03/FM-060-TC-06/` | 隔离验证，见记录 |
| FM-060-TC-07 | FM-060-AC-07 | U03 | Performance · P | 恢复至可查和首次合格推进的耗时、重复外发及未释放占位数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-060-TC-07/` | 三轮隔离实测已认可，无优化对照 |
| FM-060-TC-08 | FM-060-AC-08 | U01 | Contract · T | 核对 verifyRecovery(workId:Id, attemptId:Id, phase:Id, selected:Bool) → {disposed:Rev, waiting:Rev, unknown:Rev, eligible:Rev, newEffects:Rev} 的输入类型与响应分支。给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | W41 的 60 张已处置保持不变，10 张缺料不推进。未决第 71 张单独停驻，其余 29 张分别判断。W47 只允许原结果补投，W43 只补核验后的工具反馈。 | 错误不能绕过 整体验证负责人 的写入边界 | `U01/FM-060-TC-08/` | 隔离验证，见记录 |
| FM-060-TC-09 | FM-060-AC-09 | U02 | UI · T | Windows 百票恢复联验：compareCheckpoint，另触发取消或失权 | 执行关闭时设备调用为零，未知第 71 张不可重发 | 合成场景驱动器保留原始计数与回执，不保留执行许可 | `U02/FM-060-TC-09/` | 隔离验证，见记录 |
| FM-060-TC-10 | FM-060-AC-09 | U03 | Live · L | 用真实终端复核 ColdStartJourney，记录对照变体、焦点、回退和重连 | 54 控制、55 关联、24 投递及 27 交接回执。区分实机与模拟，缺服务回执不得通过。 | 无过期更新，退出后无残留订阅 | `U03/FM-060-TC-10/` | 部分验证，见记录 |
| FM-060-TC-11 | FM-060-AC-10 | U03 | Recovery · L | F03 Windows 关机重启。从独立初始状态触发 | 许可回到关闭，核对原票组后按需启用。 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-060-TC-11/` | 待补测，不阻塞 M2 |
| FM-060-TC-12 | FM-060-AC-11 | U03 | Live · L | W05 运行中直接关闭测试系统，重启后手动启动 Docker。重启前 ON · P17 | 重启后 OFF · P17 可核对 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-060-TC-12/` | 待补测，不阻塞 M2 |
| FM-060-TC-13 | FM-060-AC-12 | U03 | Live · L | W10 关机后用另一台设备访问公开 Pages 和真实后端。本机已关机 · Pages 在线 | 静态页可读 · 本机执行 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-060-TC-13/` | 待补测，不阻塞 M2 |
| FM-060-TC-14 | FM-060-AC-06 | U03 | Recovery · L | 插入独立的 pending 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 登记原任务，不新建业务请求 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-060-TC-14/` | 隔离验证，见记录 |
| FM-060-TC-15 | FM-060-AC-06 | U03 | Recovery · L | 插入独立的 running 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留原检查点，获准打开后回 pending 并核对中断计数 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-060-TC-15/` | 隔离验证，见记录 |
| FM-060-TC-16 | FM-060-AC-06 | U03 | Recovery · L | 插入独立的 waiting 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留依赖与子执行真实结果，不重复委派 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-060-TC-16/` | 隔离验证，见记录 |
| FM-060-TC-17 | FM-060-AC-06 | U03 | Recovery · L | 插入独立的 sleeping 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留截止时间，OFF 到期仍零唤醒 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-060-TC-17/` | 隔离验证，见记录 |
| FM-060-TC-18 | FM-060-AC-06 | U03 | Recovery · L | 插入独立的 completing 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 保留原结果，只检查收尾与取消传播 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-060-TC-18/` | 隔离验证，见记录 |
| FM-060-TC-19 | FM-060-AC-06 | U03 | Recovery · L | 插入独立的 terminal 任务副本，重开并分别核验 OFF 与已获准执行的观察点 | 复核 outcome 与回执，终态不自动算业务成功 | 只读检查零修正，异常终态不重做原调用 | `U03/FM-060-TC-19/` | 隔离验证，见记录 |
| FM-060-TC-20 | FM-060-AC-06 | U03 | Recovery · L | W41 · 未选择。对比重启前后业务表、原生记录、回执与实际调用计数 | OFF、仅查询或仅启用均零派发，阶段 17 与提交 81 可核对 | 不回放已完成票，证据缺失保持未核验 | `U03/FM-060-TC-20/` | 隔离验证，见记录 |
| FM-060-TC-21 | FM-060-AC-06 | U03 | Recovery · L | W41 · 选中原事项。对比重启前后业务表、原生记录、回执与实际调用计数 | 60 张已处置、10 张待补、30 张合格。FP-071 产生候选时仍未最终处置 | 不回放已完成票，证据缺失保持未核验 | `U03/FM-060-TC-21/` | 部分验证，见记录 |
| FM-060-TC-22 | FM-060-AC-06 | U03 | Recovery · L | W41 · 第 71 张已发未明。对比重启前后业务表、原生记录、回执与实际调用计数 | 60 已处置、10 待补、1 待查、29 可判推进。原效果未确认前第 71 张新增外发为零 | 不回放已完成票，证据缺失保持未核验 | `U03/FM-060-TC-22/` | 隔离验证，见记录 |
| FM-060-TC-23 | FM-060-AC-06 | U03 | Recovery · L | W43 · 原工具已写。对比重启前后业务表、原生记录、回执与实际调用计数 | 仅补缺少的模型反馈，写入增量为零 | 不回放已完成票，证据缺失保持未核验 | `U03/FM-060-TC-23/` | 隔离验证，见记录 |
| FM-060-TC-24 | FM-060-AC-06 | U03 | Recovery · L | W45 · 子任务未停稳。对比重启前后业务表、原生记录、回执与实际调用计数 | 保留占位，停稳并确认后才允许新尝试 | 不回放已完成票，证据缺失保持未核验 | `U03/FM-060-TC-24/` | 隔离验证，见记录 |
| FM-060-TC-25 | FM-060-AC-06 | U03 | Recovery · L | W47 · 结果已入账。对比重启前后业务表、原生记录、回执与实际调用计数 | 同 deliveryId 复核 RC-47，业务收据一份且模型调用增量零 | 不回放已完成票，证据缺失保持未核验 | `U03/FM-060-TC-25/` | 隔离验证，见记录 |
| FM-060-TC-26 | FM-060-AC-02 | U01 | Live · L | 在专用 Windows 测试机、四端与合成票组只驱动「编制造数与计数基线」的输入，保留原调用与目标身份 | 两组总数都为 100，已处置 60 与缺件 10 不变 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-060-TC-26/` | 部分验证，见记录 |
| FM-060-TC-27 | FM-060-AC-03 | U02 | Live · L | 在专用 Windows 测试机、四端与合成票组只驱动「冷启动手动恢复」的输入，保留原调用与目标身份 | 开启未选择时零派发，正常样本仅 30 张合格 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-060-TC-27/` | 部分验证，见记录 |
| FM-060-TC-28 | FM-060-AC-01 | U03 | Regression · R | 从基线入口重新驱动：以 W41 的尝试 3、阶段 17、原生提交 81、Task 126 及剩余 77 秒为合成基准。分别覆盖 Windows 重启、进程退出、失卷、错绑和重投，以真实调用记录为验收依据。 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-060-TC-28/` | 部分验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-060-AC-01 | B · TC-01、R · TC-28 | 百票冷启动的可核验结果。给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | `U01/FM-060-TC-01/` | 部分验证，见记录 |
| FM-060-AC-02 | T · TC-02、L · TC-26 | 两组总数都为 100，已处置 60 与缺件 10 不变 | `U01/FM-060-TC-02/` | 部分验证，见记录 |
| FM-060-AC-03 | T · TC-03、L · TC-27 | 开启未选择时零派发，正常样本仅 30 张合格 | `U02/FM-060-TC-03/` | 部分验证，见记录 |
| FM-060-AC-04 | T · TC-04 | 只剩 29 张可判推进，未知项新增外发为零，补投不调用模型 | `U03/FM-060-TC-04/` | 隔离验证，见记录 |
| FM-060-AC-05 | T · TC-05 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | `U03/FM-060-TC-05/` | 隔离验证，见记录 |
| FM-060-AC-06 | L · TC-06、L · TC-14、L · TC-15、L · TC-16、L · TC-17、L · TC-18、L · TC-19、L · TC-20、L · TC-21、L · TC-22、L · TC-23、L · TC-24、L · TC-25 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 W41 的 60 张已处置保持不变，10 张缺料不推进。未决第 71 张单独停驻，其余 29 张分别判断。W47 只允许原结果补投，W43 只补核验后的工具反馈。 | `U03/FM-060-TC-06/` | 隔离验证，见记录 |
| FM-060-AC-07 | P · TC-07 | 在原业务约束内测量恢复至可查和首次合格推进的耗时、重复外发及未释放占位数，对比同场景基线。 | `U03/FM-060-TC-07/` | 三轮隔离实测已认可，无优化对照 |
| FM-060-AC-08 | T · TC-08 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | `U01/FM-060-TC-08/` | 隔离验证，见记录 |
| FM-060-AC-09 | T · TC-09、L · TC-10 | 执行关闭时设备调用为零，未知第 71 张不可重发 | `U02/FM-060-TC-09/` | 部分验证，见记录 |
| FM-060-AC-10 | L · TC-11 | Windows 关机重启 · 许可回到关闭，核对原票组后按需启用。 | `U03/FM-060-TC-11/` | 待补测，不阻塞 M2 |
| FM-060-AC-11 | L · TC-12 | 运行中直接关闭测试系统，重启后手动启动 Docker · 重启后 OFF · P17 可核对 | `U03/FM-060-TC-12/` | 待补测，不阻塞 M2 |
| FM-060-AC-12 | L · TC-13 | 关机后用另一台设备访问公开 Pages 和真实后端 · 静态页可读 · 本机执行 0 | `U03/FM-060-TC-13/` | 待补测，不阻塞 M2 |

**本版回归。** 联验原百票和未知效果，提供冷启动对照，不启动真实 OA。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：Windows 百票恢复联验。核对 `verifyRecovery`  的入口、失败状态及验证接缝。
- 外环触发：W6 或大功能收口。[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 汇总，单列 `docs/verification/issue-FM-060/outer-loop/`。旧根只读对照。W41 正常 60/10/0/30，FP-071 未知时 60/10/1/29。重启 OFF，授权不等于选择。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。逐项收 W01–12、M01–12、D01–16 和 F01–16 证据。实机未复现的卡片不得记为 clean。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 百票冷启动结果不一致 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | 停止演练并封存原卷副本、操作日志和调用计数，先恢复边界与凭证，禁止用空根重试 | 回放原输入，确认给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 |
| 上下游不兼容 | verifyRecovery 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| Windows 百票恢复联验交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 执行关闭时设备调用为零，未知第 71 张不可重发 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

停止演练并封存原卷副本、操作日志和调用计数，先恢复边界与凭证，禁止用空根重试。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 八项直接依赖已合并。已核实隔离环境及验收授权，专机补测独立保留。
- 执行授权：用户已认可 #95 隔离实测、进程重启及性能验证。TC-11、TC-12、TC-13 单列待补测，不阻塞 M2。G8 总验、G11 切换与恢复。
- 停止：M1 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
