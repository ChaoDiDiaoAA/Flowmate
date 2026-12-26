# PLAN — 在桌面恢复中心只继续获准事项

> 任务 ID: FM-056 | 任务规格：[FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [GitHub #91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)（唯一 Issue） | 实施计划：[PLAN.md](./FM-056-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #159](https://github.com/ChaoDiDiaoAA/Flowmate/pull/159) · 51dae23<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L440) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane D · 桌面恢复负责人 · G5 批次、G10 执行许可 · 验证排位 23 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 恢复中心分开呈现任务与 OA 核验，继续运行不等于重新送审。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 07、23、54、55。同轮隔离验证为 17。

- 目标：FM-056-AC-01 · 恢复中心的可核验结果。跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。
- 不做：不通过页面刷新自动续跑、向 Renderer 暴露管理凭据。
- 当前实现证据：[`apps/desktop/renderer/src/personal-agent.tsx`](../../../apps/desktop/renderer/src/personal-agent.tsx#L129) 的 `PersonalWorkspaceModes`（L129）。同时检查[关联引用 apps/desktop/renderer/src/app.tsx:3545](../../../apps/desktop/renderer/src/app.tsx#L3545)。 本人要先看未决项，明确开启后才能选择可继续的原任务。
- 已确定方案：桌面先 describe 与 status 再 reconcile。只读显示旧事项、阻塞原因与未决动作。明确启用后逐项选择，requiresContinue 再确认 C09。服务停止、尝试停止、取消事项使用三个独立入口。
- 受理与结果：`selectRecovery(workIds:Id[], controlRevision:Rev) → {selected:Id[], requiresContinue:Id[], blocked:Id[], expired:Id[]}`。v2.2.8 沿用设计，尚未实机验收。桌面先 describe 与 status 再 reconcile。只读显示旧事项、阻塞原因与未决动作。明确启用后逐项选择，requiresContinue 再确认 C09。服务停止、尝试停止、取消事项使用三个独立入口。
- 边界：过期版本保留选择供复核，不在刷新时签发许可。切换位置丢弃旧连接响应并重验原绑定。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：保持桌面只读检查、开启许可、本人逐项选择三个操作独立。关闭窗口只断开控制连接。停止尝试、停用服务与取消事项需要不同的回执和反馈。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-056 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-056-AC-01 | [原文 L30](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L30) | 恢复中心的可核验结果。跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | U01、U02、U03 | TC-01、TC-22 |
| FM-056-AC-02 | [原文 L30](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L30) | 页面启动与刷新不改变控制版本和允许执行集合 | U01 | TC-02、TC-20 |
| FM-056-AC-03 | [原文 L32](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L32) | 只有 W41 可继续，明确继续的分支不自动调用 C09 | U02 | TC-03、TC-21 |
| FM-056-AC-04 | [原文 L66](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L66) | 控制停止不会批量取消事项，未确认的子执行仍占用 | U03 | TC-04 |
| FM-056-AC-05 | [原文 L69](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L69) | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | U03 | TC-05 |
| FM-056-AC-06 | [原文 L68](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L68) | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 展示服务可达性、业务库、原生卷、资料、设备和许可六个独立状态。刷新只读，未核实显示 unknown。W45 停止未确认不得释放占位。 | U03 | TC-06 |
| FM-056-AC-07 | [原文 L46](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L46) | 在原业务约束内测量打开中心至可查耗时、百票首屏及实际派发数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-056-AC-08 | [原文 L33](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L33) | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | U01、U03 | TC-08 |
| FM-056-AC-09 | [原文 L49](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L49) | 只打开页面和刷新均为 OFF，混合选择显示逐项失败，不自动调用 C09 | U01、U03 | TC-09、TC-10 |
| FM-056-AC-10 | [原文 L55](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L55) | 运行两张票，关窗口后再连接 · B 计算完成 · A 窗口填入等待 | U03 | TC-11 |
| FM-056-AC-11 | [原文 L56](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L56) | 两个中断 Work 只选择一个继续 · W41 获准 · W42 调用 0 | U03 | TC-12 |
| FM-056-AC-12 | [原文 L57](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L57) | 自托管，启动控制进程后只选择一个 Work，令其首张票等补件，第二张合格，第三张已处置 · 首张等待 · 第二张推进 · 第三张跳过 | U03 | TC-13 |
| FM-056-AC-13 | [原文 L17](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L17) | S83 · 开启后只选择需要推进的事项，其他任务保留原状。 | U03 | TC-14 |
| FM-056-AC-14 | [原文 L17](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L17) | S86 · 开启当次许可，勾选 W41。W43 先查已有候选。 | U03 | TC-15 |
| FM-056-AC-15 | [原文 L17](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L17) | S87 · 下一步核对未处置票的税额。继续检查子任务和剩余预算。 | U03 | TC-16 |
| FM-056-AC-16 | [原文 L17](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L17) | S91 · 修复原依赖并确认副作用后再授权重试。不要通过改写任务表绕过检查。 | U03 | TC-17 |
| FM-056-AC-17 | [原文 L17](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L17) | S94 · 对照原请求内容和逐票身份。发现冲突立即阻断。 | U03 | TC-18 |
| FM-056-AC-18 | [原文 L17](../../issue/FM-056-在桌面恢复中心只继续获准事项.md#L17) | S97 · 再次连接先查进度。需要继续的任务由本人选择。 | U03 | TC-19 |

**前端交接 · 桌面 · 自托管恢复中心**

- 组件化。拟用 `RecoverySelector(epoch:Rev, works:Work[], blocked:Id[], continueSelected)`。仅主进程保留许可，视图保存选择。切实例丢弃旧结果。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/pa-recovery/。Electron 复用 bun run dev 与 bun run build:desktop。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。通过受信控制器访问六个 pa.*，不向 Web 暴露端点。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。100 票冷启动和 W41 局部恢复，测核对时间与首屏可操作时间。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/desktop/pa-recovery.e2e.test.ts` 中断言只打开页面和刷新均为 OFF，混合选择显示逐项失败，不自动调用 C09。
- 设计与实机。按[原 Figma 文件](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)和 v2.2.8 总方案沿用的图 01 至 04 核对 自托管恢复中心 的正常、等待、失权与恢复变体。宽屏 1440×930 检查切换及焦点。缺少设计访问时保留缺口。 1440×930 复核主流程，1280×800 验焦点及滚动。

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)、[FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)、[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)、[FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) · [FM-007 计划](./FM-007-PLAN.md) | 可启动的 Electron 入口 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | `docs/verification/issue-FM-007/contracts/` |
| [FM-023](../../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) · [FM-023 计划](./FM-023-PLAN.md) | 受控的停止与继续结果 | 过期继续失败，取消后旧回执仍可查。 | `docs/verification/issue-FM-023/live/` |
| [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · [FM-054 计划](./FM-054-PLAN.md) | 本机六个控制操作与当次许可 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | `docs/verification/issue-FM-054/contracts/` |
| [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) · [FM-055 计划](./FM-055-PLAN.md) | 派发对账的可核验结果 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | `docs/verification/issue-FM-055/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 显示独立状态 | [FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) | W4 | FM-007、FM-023、FM-054、FM-055 | F01、F02 | 01、02、07、08、09 | 1 |
| U02 · 按项继续 | [FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) | W4 | U01 | F01、F02 | 01、03、07 | 2 |
| U03 · 演练三种停止 | [FM-056](../../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) | W4 | U02 | F02 | 01、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 07、23、54、55"]:::gate
  U01["U01 显示独立状态"]:::a
  G --> U01
  U02["U02 按项继续"]:::a
  U01 --> U02
  U03["U03 演练三种停止"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验显示独立状态，缺 页面启动与刷新不改变控制版本和允许执行集合 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-017](../../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：05 视图、19 事项 → 07 导航、25 单次授权 → 09、27。56 负责恢复中心。。专用 Electron 与测试窗口。禁止自行扩展 IPC 白名单。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：显示独立状态 → 按项继续 → 演练三种停止。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增目录 | `apps/desktop/renderer/src/pa-recovery/` | `RecoverySelector` · U01、U02 |
| F02 | 拟新增文件 | `tests/desktop/pa-recovery.e2e.test.ts` | `FM-056 行为用例` · U01、U02、U03 |

0 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 显示独立状态

- Depends on: 核对 FM-007、FM-023、FM-054、FM-055 和本章准入，留存 B 的原始退出码。
- AC: FM-056-AC-01、FM-056-AC-02、FM-056-AC-07、FM-056-AC-08、FM-056-AC-09。
- Files: F01、F02 · `apps/desktop/renderer/src/pa-recovery/`、`tests/desktop/pa-recovery.e2e.test.ts`。按 `RecoverySelector` 的字段和回调接入。
- [x] Baseline：按 B 留下 U01/before，观察显示独立状态。本人要先看未决项，明确开启后才能选择可继续的原任务。
- [x] Build：按 54 的只读结果分开展示服务、存储、设备、许可与未决效果，换实例时废弃旧响应。核对 `selectRecovery` 的现有与拟议字段，先加失败断言。
- [x] Observable result：页面启动与刷新不改变控制版本和允许执行集合。
- [x] Unit：FM-056-TC-02，按 T 使用 `tests/desktop/pa-recovery.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。页面启动与刷新不改变控制版本和允许执行集合。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-056-TC-20。从「显示独立状态」触发一次并观察「页面启动与刷新不改变控制版本和允许执行集合」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测打开中心至可查耗时、百票首屏及实际派发数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，过期版本保留选择供复核，不在刷新时签发许可。切换位置丢弃旧连接响应并重验原绑定。 检查 U01/after。
- [x] Commit/PR：FM-056-U01「显示独立状态」关联 FM-056，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 按项继续

- Depends on: FM-056-U01 的 页面启动与刷新不改变控制版本和允许执行集合。
- AC: FM-056-AC-01、FM-056-AC-03、FM-056-AC-07。
- Files: F01、F02 · `apps/desktop/renderer/src/pa-recovery/`、`tests/desktop/pa-recovery.e2e.test.ts`。按 `RecoverySelector` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察按项继续。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：明确开启后只提交本人勾选的工作与原尝试，逐条处理 selected、blocked、expired 和 requiresContinue。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：只有 W41 可继续，明确继续的分支不自动调用 C09。
- [x] Unit：FM-056-TC-03，按 T 使用 `tests/desktop/pa-recovery.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。只有 W41 可继续，明确继续的分支不自动调用 C09。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-056-TC-21。从「按项继续」触发一次并观察「只有 W41 可继续，明确继续的分支不自动调用 C09」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测打开中心至可查耗时、百票首屏及实际派发数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，展示服务可达性、业务库、原生卷、资料、设备和许可六个独立状态。刷新只读，未核实显示 unknown。W45 停止未确认不得释放占位。 检查 U02/after。
- [x] Commit/PR：FM-056-U02「按项继续」关联 FM-056，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 演练三种停止

- Depends on: FM-056-U02 的 只有 W41 可继续，明确继续的分支不自动调用 C09。
- AC: FM-056-AC-01、FM-056-AC-04、FM-056-AC-05、FM-056-AC-06、FM-056-AC-07、FM-056-AC-08、FM-056-AC-09、FM-056-AC-10、FM-056-AC-11、FM-056-AC-12、FM-056-AC-13、FM-056-AC-14、FM-056-AC-15、FM-056-AC-16、FM-056-AC-17、FM-056-AC-18。
- Files: F02 · `tests/desktop/pa-recovery.e2e.test.ts`。以 `selectRecovery` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察演练三种停止。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分别断开、停用服务、停止尝试并回查原结果，另用已取消样本验证终态。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：控制停止不会批量取消事项，未确认的子执行仍占用。
- [x] Unit：FM-056-TC-04，按 T 使用 `tests/desktop/pa-recovery.e2e.test.ts`。在场景中先断言独立输入映射，再走 Playwright。控制停止不会批量取消事项，未确认的子执行仍占用。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-056-TC-06。冷启动进入 OFF，核对 41、43、45 三个结果。只选 41 后其余事项无派发。停止回包丢失时以原 requestId 查询，恢复状态与原凭证一致。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测打开中心至可查耗时、百票首屏及实际派发数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 检查 U03/after。
- [x] Commit/PR：FM-056-U03「演练三种停止」关联 FM-056，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-connection-state.unit.test.ts`。核对 [`tests/desktop/cloud-connection-state.unit.test.ts`](../../../tests/desktop/cloud-connection-state.unit.test.ts#L4) 的 `saved cloud connection contains only a valid workspace and nonsecret SSH paths`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/desktop/pa-recovery.e2e.test.ts`。运行 `bun run test:e2e`。由 Playwright 驱动。先在同一场景校验输入，再断言真实页面。不得把 E2E 当 Bun 单测。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 冷启动进入 OFF，核对 41、43、45 三个结果。只选 41 后其余事项无派发。停止回包丢失时以原 requestId 查询，恢复状态与原凭证一致。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察打开中心至可查耗时、百票首屏及实际派发数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-connection-state.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：OFF 实例、W41 可恢复、W43 待核验、W45 未停稳和另一同号本地事项。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-056/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。Docker 引擎与 PG 尚无本版实机通过证据。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-056/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-056-TC-01 | FM-056-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「saved cloud connection contains only a valid workspace and nonsecret SSH paths」与当前入口，记录输入与原始结果 | 现象可归到 PersonalWorkspaceModes 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-056-TC-01/` | 隔离验证，见记录 |
| FM-056-TC-02 | FM-056-AC-02 | U01 | E2E · T | 按 54 的只读结果分开展示服务、存储、设备、许可与未决效果，换实例时废弃旧响应 | 页面启动与刷新不改变控制版本和允许执行集合 | 核对显示独立状态前后的输入、输出和对象数量 | `U01/FM-056-TC-02/` | 隔离验证，见记录 |
| FM-056-TC-03 | FM-056-AC-03 | U02 | E2E · T | 明确开启后只提交本人勾选的工作与原尝试，逐条处理 selected、blocked、expired 和 requiresContinue | 只有 W41 可继续，明确继续的分支不自动调用 C09 | 核对按项继续前后的输入、输出和对象数量 | `U02/FM-056-TC-03/` | 隔离验证，见记录 |
| FM-056-TC-04 | FM-056-AC-04 | U03 | E2E · T | 分别断开、停用服务、停止尝试并回查原结果，另用已取消样本验证终态 | 控制停止不会批量取消事项，未确认的子执行仍占用 | 核对演练三种停止前后的输入、输出和对象数量 | `U03/FM-056-TC-04/` | 隔离验证，见记录 |
| FM-056-TC-05 | FM-056-AC-05 | U03 | Regression · T | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | 过期版本保留选择供复核，不在刷新时签发许可。切换位置丢弃旧连接响应并重验原绑定。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-056-TC-05/` | 隔离验证，见记录 |
| FM-056-TC-06 | FM-056-AC-06 | U03 | Live · L | 冷启动进入 OFF，核对 41、43、45 三个结果。只选 41 后其余事项无派发。停止回包丢失时以原 requestId 查询，恢复状态与原凭证一致。 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | `U03/FM-056-TC-06/` | 隔离验证，见记录 |
| FM-056-TC-07 | FM-056-AC-07 | U03 | Performance · P | 打开中心至可查耗时、百票首屏及实际派发数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-056-TC-07/` | 已测候选，对照待核验 |
| FM-056-TC-08 | FM-056-AC-08 | U01 | Contract · T | 核对 selectRecovery(workIds:Id[], controlRevision:Rev) → {selected:Id[], requiresContinue:Id[], blocked:Id[], expired:Id[]} 的输入类型与响应分支。跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | 展示服务可达性、业务库、原生卷、资料、设备和许可六个独立状态。刷新只读，未核实显示 unknown。W45 停止未确认不得释放占位。 | 错误不能绕过 桌面恢复负责人 的写入边界 | `U01/FM-056-TC-08/` | 隔离验证，见记录 |
| FM-056-TC-09 | FM-056-AC-09 | U01 | UI · T | 自托管恢复中心：continueSelected，另触发取消或失权 | 只打开页面和刷新均为 OFF，混合选择显示逐项失败，不自动调用 C09 | 仅主进程保留许可，视图保存选择。切实例丢弃旧结果 | `U01/FM-056-TC-09/` | 隔离验证，见记录 |
| FM-056-TC-10 | FM-056-AC-09 | U03 | Live · L | 用真实终端复核 RecoverySelector，记录对照变体、焦点、回退和重连 | 通过受信控制器访问六个 pa.*，不向 Web 暴露端点。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-056-TC-10/` | 隔离验证，见记录 |
| FM-056-TC-11 | FM-056-AC-10 | U03 | Live · L | W03 运行两张票，关窗口后再连接。D01 已断开，B 正在复算 | B 计算完成 · A 窗口填入等待 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-056-TC-11/` | 分段实测，整链交 #95 |
| FM-056-TC-12 | FM-056-AC-11 | U03 | Live · L | W12 两个中断 Work 只选择一个继续。勾选 W41，保留 W42 | W41 获准 · W42 调用 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-056-TC-12/` | 隔离验证，见记录 |
| FM-056-TC-13 | FM-056-AC-12 | U03 | Live · L | D16 自托管，启动控制进程后只选择一个 Work，令其首张票等补件，第二张合格，第三张已处置。选 W41 · 三张不同处置状态 | 首张等待 · 第二张推进 · 第三张跳过 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-056-TC-13/` | 分段实测，整链交 #95 |
| FM-056-TC-14 | FM-056-AC-13 | U03 | E2E · L | S83 Agent · 环境检查 · WIN-MAIN。检查当前自托管运行环境是否正常。 | 开启后只选择需要推进的事项，其他任务保留原状。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-056-TC-14/` | 隔离验证，见记录 |
| FM-056-TC-15 | FM-056-AC-14 | U03 | E2E · L | S86 Agent · 冷启动核验 · 仅一项可直接恢复。昨晚电脑突然关机，哪些任务可以恢复？ | 开启当次许可，勾选 W41。W43 先查已有候选。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-056-TC-15/` | 隔离验证，见记录 |
| FM-056-TC-16 | FM-056-AC-15 | U03 | E2E · L | S87 Agent · 已恢复原尝试 · W41。从原检查点继续执行事项 41。 | 下一步核对未处置票的税额。继续检查子任务和剩余预算。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-056-TC-16/` | 隔离验证，见记录 |
| FM-056-TC-17 | FM-056-AC-16 | U03 | E2E · L | S91 Agent · W46 · 无进展重启达上限。当前任务为什么被停驻了？ | 修复原依赖并确认副作用后再授权重试。不要通过改写任务表绕过检查。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-056-TC-17/` | 隔离验证，见记录 |
| FM-056-TC-18 | FM-056-AC-17 | U03 | E2E · L | S94 Agent · 跨库对账 · W41。检查 PostgreSQL 和 Pi Durable 的数据一致性。 | 对照原请求内容和逐票身份。发现冲突立即阻断。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-056-TC-18/` | 隔离验证，见记录 |
| FM-056-TC-19 | FM-056-AC-18 | U03 | E2E · L | S97 Agent · 自托管执行已停止。停止自托管服务，保留当前所有已提交进度。 | 再次连接先查进度。需要继续的任务由本人选择。 | 先复核回放，再用合成资料走实际端。演示本身不能当成后台证明 | `U03/FM-056-TC-19/` | 隔离验证，见记录 |
| FM-056-TC-20 | FM-056-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「显示独立状态」的输入，保留原调用与目标身份 | 页面启动与刷新不改变控制版本和允许执行集合 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-056-TC-20/` | 隔离验证，见记录 |
| FM-056-TC-21 | FM-056-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「按项继续」的输入，保留原调用与目标身份 | 只有 W41 可继续，明确继续的分支不自动调用 C09 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-056-TC-21/` | 隔离验证，见记录 |
| FM-056-TC-22 | FM-056-AC-01 | U03 | Regression · R | 从基线入口重新驱动：桌面先 describe 与 status 再 reconcile。只读显示旧事项、阻塞原因与未决动作。明确启用后逐项选择，requiresContinue 再确认 C09。服务停止、尝试停止、取消事项使用三个独立入口。 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-056-TC-22/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-056-AC-01 | B · TC-01、R · TC-22 | 恢复中心的可核验结果。跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | `U01/FM-056-TC-01/` | 隔离验证，见记录 |
| FM-056-AC-02 | T · TC-02、L · TC-20 | 页面启动与刷新不改变控制版本和允许执行集合 | `U01/FM-056-TC-02/` | 隔离验证，见记录 |
| FM-056-AC-03 | T · TC-03、L · TC-21 | 只有 W41 可继续，明确继续的分支不自动调用 C09 | `U02/FM-056-TC-03/` | 隔离验证，见记录 |
| FM-056-AC-04 | T · TC-04 | 控制停止不会批量取消事项，未确认的子执行仍占用 | `U03/FM-056-TC-04/` | 隔离验证，见记录 |
| FM-056-AC-05 | T · TC-05 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | `U03/FM-056-TC-05/` | 隔离验证，见记录 |
| FM-056-AC-06 | L · TC-06 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 展示服务可达性、业务库、原生卷、资料、设备和许可六个独立状态。刷新只读，未核实显示 unknown。W45 停止未确认不得释放占位。 | `U03/FM-056-TC-06/` | 隔离验证，见记录 |
| FM-056-AC-07 | P · TC-07 | 在原业务约束内测量打开中心至可查耗时、百票首屏及实际派发数，对比同场景基线。 | `U03/FM-056-TC-07/` | 已测候选，对照待核验 |
| FM-056-AC-08 | T · TC-08 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | `U01/FM-056-TC-08/` | 隔离验证，见记录 |
| FM-056-AC-09 | T · TC-09、L · TC-10 | 只打开页面和刷新均为 OFF，混合选择显示逐项失败，不自动调用 C09 | `U01/FM-056-TC-09/` | 隔离验证，见记录 |
| FM-056-AC-10 | L · TC-11 | 运行两张票，关窗口后再连接 · B 计算完成 · A 窗口填入等待 | `U03/FM-056-TC-11/` | 分段实测，整链交 #95 |
| FM-056-AC-11 | L · TC-12 | 两个中断 Work 只选择一个继续 · W41 获准 · W42 调用 0 | `U03/FM-056-TC-12/` | 隔离验证，见记录 |
| FM-056-AC-12 | L · TC-13 | 自托管，启动控制进程后只选择一个 Work，令其首张票等补件，第二张合格，第三张已处置 · 首张等待 · 第二张推进 · 第三张跳过 | `U03/FM-056-TC-13/` | 分段实测，整链交 #95 |
| FM-056-AC-13 | L · TC-14 | S83 · 开启后只选择需要推进的事项，其他任务保留原状。 | `U03/FM-056-TC-14/` | 隔离验证，见记录 |
| FM-056-AC-14 | L · TC-15 | S86 · 开启当次许可，勾选 W41。W43 先查已有候选。 | `U03/FM-056-TC-15/` | 隔离验证，见记录 |
| FM-056-AC-15 | L · TC-16 | S87 · 下一步核对未处置票的税额。继续检查子任务和剩余预算。 | `U03/FM-056-TC-16/` | 隔离验证，见记录 |
| FM-056-AC-16 | L · TC-17 | S91 · 修复原依赖并确认副作用后再授权重试。不要通过改写任务表绕过检查。 | `U03/FM-056-TC-17/` | 隔离验证，见记录 |
| FM-056-AC-17 | L · TC-18 | S94 · 对照原请求内容和逐票身份。发现冲突立即阻断。 | `U03/FM-056-TC-18/` | 隔离验证，见记录 |
| FM-056-AC-18 | L · TC-19 | S97 · 再次连接先查进度。需要继续的任务由本人选择。 | `U03/FM-056-TC-19/` | 隔离验证，见记录 |

**本版回归。** 恢复中心分开呈现任务与 OA 核验，继续运行不等于重新送审。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：自托管恢复中心。核对 `selectRecovery`  的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-056/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)、[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 恢复中心结果不一致 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | 关闭继续按钮与订阅，保留原位置的勾选提示及业务回执。重新查证前不重放写命令 | 回放原输入，确认跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 |
| 上下游不兼容 | selectRecovery 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 自托管恢复中心交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 只打开页面和刷新均为 OFF，混合选择显示逐项失败，不自动调用 C09 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

关闭继续按钮与订阅，保留原位置的勾选提示及业务回执。重新查证前不重放写命令。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次、G10 执行许可。
- 停止：M1 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
