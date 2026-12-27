# PLAN — 在持续集成中分开验证工程回归与受限实机任务

> 任务 ID: FM-048 | 任务规格：[FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [GitHub #83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83)（唯一 Issue） | 实施计划：[PLAN.md](./FM-048-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #186](https://github.com/ChaoDiDiaoAA/Flowmate/pull/186) · 3b6af3f<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L461) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M3 / W7 / Lane V · 验证协调者 · G7 回归 · 验证排位 36 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 新增 OA 受控契约检查，真实平台验证单列。本轮不执行远程 CI。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 06、07。同轮隔离验证为 44。

- 目标：FM-048-AC-01 · 可区分通过与受阻的持续检查。受控失败能阻断，零作业和缺凭据不显示为通过。
- 不做：不在本阶段发布工作流、接管分支保护、安装常驻钩子或绕过失败。
- 当前实现证据：[`scripts/test.ts`](../../../scripts/test.ts#L6) 的 `layers`（L6）。 当前仓库有构建与测试命令，工作流示例不能证明当前分支已执行 CI。静态检查和受限环境需要分别报告。
- 已确定方案：核查实际工作流与分层发现规则。复用已确认的类型检查、桌面构建、统一 Web 构建与适用测试。对缺真实模型、专用设备或凭据的任务标明独立门禁并保留原因。
- 受理与结果：`checkLayer(layer:unit/integration/e2e/all, root:Path) → {cases:Rev, exitCode:Rev, state:passed/failed/blocked}`。拟议端口，非已实现声明。工程入口 bun run scripts/test.ts 选择层。返回实际进程码，0 还需目标用例非零。拟议汇总只在证据中记录，不新增产品 HTTP。
- 边界：构建错误、测试断言失败、未发现任何测试和等待审批零作业均不得视作通过。日志和产物禁止包含测试密钥及私人材料。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：工作流配置只在未来明确授权后实施。目前不能凭本地退出码声称远程通过。本次按 Goal 推送本地检查实现，审批与零作业仅用合成回执核对。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-048 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-048-AC-01 | [原文 L28](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md#L28) | 可区分通过与受阻的持续检查。受控失败能阻断，零作业和缺凭据不显示为通过。 | U01、U02 | TC-01、TC-09 |
| FM-048-AC-02 | [原文 L28](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md#L28) | 零测试、非零退出、缺凭据与成功可分别识别 | U01 | TC-02、TC-08 |
| FM-048-AC-03 | [原文 L48](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md#L48) | 本地结果不冒充远端 CI，缺作业不放行 | U02 | TC-03 |
| FM-048-AC-04 | [原文 L51](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md#L51) | 将一个断言改为受控失败，再模拟作业待审批。第一组必须报告失败，第二组列为未执行，均不能进入通过统计。 | U02 | TC-04 |
| FM-048-AC-05 | [原文 L50](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md#L50) | 受控失败能阻断，零作业和缺凭据不显示为通过。 运行状态、实际作业数、退出码、被测版本和证据一一对应。 | U02 | TC-05 |
| FM-048-AC-06 | [原文 L48](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md#L48) | 在原业务约束内测量每层发现用例数、执行耗时、构建产物大小，对比同场景基线。 | U01、U02 | TC-06 |
| FM-048-AC-07 | [原文 L31](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md#L31) | 令断言失败、作业未获批和未发现用例分别发生，三者都不放行。记录实际作业与版本。 | U01、U02 | TC-07 |

## 2. 任务依赖与交付顺序

[W7 · 评测回归](../../architecture/DEVELOP.md#L326)。M2 通过。45 同时需要 38、44，46 另等 43。48 的工程检查独立出证。 本项前置为 [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)、[FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) · [FM-006 计划](./FM-006-PLAN.md) | 一次 Web 构建和三种路由体验 | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | `docs/verification/issue-FM-006/contracts/` |
| [FM-007](../../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) · [FM-007 计划](./FM-007-PLAN.md) | 可启动的 Electron 入口 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | `docs/verification/issue-FM-007/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 分离分层和受限验证 | [FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | W7 | FM-006、FM-007 | F01、F03、F04 | 01、02、06、07 | 1 |
| U02 · 按版本传递作业结论 | [FM-048](../../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | W7 | U01 | F03、F04 | 01、03、04、05、06、07 | 2 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 06、07"]:::gate
  U01["U01 分离分层和受限验证"]:::a
  G --> U01
  U02["U02 按版本传递作业结论"]:::verify
  U01 --> U02
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验分离分层和受限验证，缺 零测试、非零退出、缺凭据与成功可分别识别 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-044](../../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79)、[FM-045](../../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。。独立进程、证据和测试副本。禁止为过验修改产品。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：分离分层和受限验证 → 按版本传递作业结论。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`scripts/test.ts`](../../../scripts/test.ts#L6) | `const layers` · U01 |
| F02 | 留作后续提案，本次不发布 | `.github/workflows/flowmate-checks.yml` | `checkLayer` · U02 |
| F03 | 拟新增文件 | `scripts/verification/ci-checks.ts` | `checkLayer` · U01 |
| F04 | 拟新增文件 | `tests/verification/ci-checks.integration.test.ts` | `FM-048 行为用例` · U01、U02 |

1 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 分离分层和受限验证

- Depends on: 核对 FM-006、FM-007 和本章准入，留存 B 的原始退出码。
- AC: FM-048-AC-01、FM-048-AC-02、FM-048-AC-06、FM-048-AC-07。
- Files: F01、F03、F04 · `scripts/test.ts`、`scripts/verification/ci-checks.ts`、`tests/verification/ci-checks.integration.test.ts`。以 `checkLayer` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察分离分层和受限验证。当前仓库有构建与测试命令，工作流示例不能证明当前分支已执行 CI。静态检查和受限环境需要分别报告。
- [x] Build：按现有后缀发现真实测试，单独标记无法提供的设备或授权。核对 `checkLayer` 的现有与拟议字段，先加失败断言。
- [x] Observable result：零测试、非零退出、缺凭据与成功可分别识别。
- [x] Unit：FM-048-TC-02，按 T 使用 `tests/verification/ci-checks.integration.test.ts`。零测试、非零退出、缺凭据与成功可分别识别。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-048-TC-08。从「分离分层和受限验证」触发一次并观察「零测试、非零退出、缺凭据与成功可分别识别」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测每层发现用例数、执行耗时、构建产物大小。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，构建错误、测试断言失败、未发现任何测试和等待审批零作业均不得视作通过。日志和产物禁止包含测试密钥及私人材料。 检查 U01/after。
- [x] Commit/PR：FM-048-U01「分离分层和受限验证」关联 FM-048，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 按版本传递作业结论

- Depends on: FM-048-U01 的 零测试、非零退出、缺凭据与成功可分别识别。
- AC: FM-048-AC-01、FM-048-AC-03、FM-048-AC-04、FM-048-AC-05、FM-048-AC-06、FM-048-AC-07。
- Files: F03、F04 · `scripts/verification/ci-checks.ts`、`tests/verification/ci-checks.integration.test.ts`。以 `checkLayer` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察按版本传递作业结论。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：核对工作流条件与审查门禁，演练失败和等待审批。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：本地结果不冒充远端 CI，缺作业不放行。
- [x] Unit：FM-048-TC-03，按 T 使用 `tests/verification/ci-checks.integration.test.ts`。本地结果不冒充远端 CI，缺作业不放行。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-048-TC-05。先在干净环境运行本地等价命令，用受控失败确认状态传播。后续获批准推送后查看对应版本的实际作业、退出码和证据保留。未获发布授权时只记录本地结果，禁止声称远端通过。 记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测每层发现用例数、执行耗时、构建产物大小。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，将一个断言改为受控失败，再模拟作业待审批。第一组必须报告失败，第二组列为未执行，均不能进入通过统计。 检查 U02/after。
- [x] Commit/PR：FM-048-U02「按版本传递作业结论」关联 FM-048，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/dev.integration.test.ts`。核对 [`tests/desktop/dev.integration.test.ts`](../../../tests/desktop/dev.integration.test.ts#L9) 的 `dev rejects ${failure} and releases its launcher resources`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/verification/ci-checks.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/ci-checks.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 本地构建与获准 CI 作业。核对本地工具版本与获准作业条件。标清原型、夹具与正式服务的边界。 先在干净环境运行本地等价命令，用受控失败确认状态传播。后续获批准推送后查看对应版本的实际作业、退出码和证据保留。未获发布授权时只记录本地结果，禁止声称远端通过。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察每层发现用例数、执行耗时、构建产物大小。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/dev.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。各层核对 bun run test:unit、bun run test:integration、bun run test:e2e 的真实作业与失败传播。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：干净检出副本、一个受控失败断言、零作业和缺凭据条件。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-048/regression/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-048/regression/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-048-TC-01 | FM-048-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「dev rejects ${failure} and releases its launcher resources」与当前入口，记录输入与原始结果 | 现象可归到 layers 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-048-TC-01/` | 隔离验证，见记录 |
| FM-048-TC-02 | FM-048-AC-02 | U01 | Unit · T | 按现有后缀发现真实测试，单独标记无法提供的设备或授权 | 零测试、非零退出、缺凭据与成功可分别识别 | 核对分离分层和受限验证前后的输入、输出和对象数量 | `U01/FM-048-TC-02/` | 隔离验证，见记录 |
| FM-048-TC-03 | FM-048-AC-03 | U02 | Integration · T | 核对工作流条件与审查门禁，演练失败和等待审批 | 本地结果不冒充远端 CI，缺作业不放行 | 核对按版本传递作业结论前后的输入、输出和对象数量 | `U02/FM-048-TC-03/` | 隔离验证，见记录 |
| FM-048-TC-04 | FM-048-AC-04 | U02 | Regression · T | 将一个断言改为受控失败，再模拟作业待审批。第一组必须报告失败，第二组列为未执行，均不能进入通过统计。 | 构建错误、测试断言失败、未发现任何测试和等待审批零作业均不得视作通过。日志和产物禁止包含测试密钥及私人材料。 | 禁止把未确认的效果当作可重试失败 | `U02/FM-048-TC-04/` | 隔离验证，见记录 |
| FM-048-TC-05 | FM-048-AC-05 | U02 | Live · L | 先在干净环境运行本地等价命令，用受控失败确认状态传播。后续获批准推送后查看对应版本的实际作业、退出码和证据保留。未获发布授权时只记录本地结果，禁止声称远端通过。 | 受控失败能阻断，零作业和缺凭据不显示为通过。 | 将一个断言改为受控失败，再模拟作业待审批。第一组必须报告失败，第二组列为未执行，均不能进入通过统计。 | `U02/FM-048-TC-05/` | 隔离验证，见记录 |
| FM-048-TC-06 | FM-048-AC-06 | U02 | Performance · P | 每层发现用例数、执行耗时、构建产物大小。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U02/FM-048-TC-06/` | 实测见记录，未设性能阈值 |
| FM-048-TC-07 | FM-048-AC-07 | U01 | Contract · T | 核对 checkLayer(layer:unit/integration/e2e/all, root:Path) → {cases:Rev, exitCode:Rev, state:passed/failed/blocked} 的输入类型与响应分支。令断言失败、作业未获批和未发现用例分别发生，三者都不放行。记录实际作业与版本。 | 运行状态、实际作业数、退出码、被测版本和证据一一对应。 | 错误不能绕过 验证协调者 的写入边界 | `U01/FM-048-TC-07/` | 隔离验证，见记录 |
| FM-048-TC-08 | FM-048-AC-02 | U01 | Live · L | 在本地构建与获准 CI 作业只驱动「分离分层和受限验证」的输入，保留原调用与目标身份 | 零测试、非零退出、缺凭据与成功可分别识别 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-048-TC-08/` | 隔离验证，见记录 |
| FM-048-TC-09 | FM-048-AC-01 | U02 | Regression · R | 从基线入口重新驱动：核查实际工作流与分层发现规则。复用已确认的类型检查、桌面构建、统一 Web 构建与适用测试。对缺真实模型、专用设备或凭据的任务标明独立门禁并保留原因。 | 受控失败能阻断，零作业和缺凭据不显示为通过。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U02/FM-048-TC-09/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-048-AC-01 | B · TC-01、R · TC-09 | 可区分通过与受阻的持续检查。受控失败能阻断，零作业和缺凭据不显示为通过。 | `U01/FM-048-TC-01/` | 隔离验证，见记录 |
| FM-048-AC-02 | T · TC-02、L · TC-08 | 零测试、非零退出、缺凭据与成功可分别识别 | `U01/FM-048-TC-02/` | 隔离验证，见记录 |
| FM-048-AC-03 | T · TC-03 | 本地结果不冒充远端 CI，缺作业不放行 | `U02/FM-048-TC-03/` | 隔离验证，见记录 |
| FM-048-AC-04 | T · TC-04 | 将一个断言改为受控失败，再模拟作业待审批。第一组必须报告失败，第二组列为未执行，均不能进入通过统计。 | `U02/FM-048-TC-04/` | 隔离验证，见记录 |
| FM-048-AC-05 | L · TC-05 | 受控失败能阻断，零作业和缺凭据不显示为通过。 运行状态、实际作业数、退出码、被测版本和证据一一对应。 | `U02/FM-048-TC-05/` | 隔离验证，见记录 |
| FM-048-AC-06 | P · TC-06 | 在原业务约束内测量每层发现用例数、执行耗时、构建产物大小，对比同场景基线。 | `U02/FM-048-TC-06/` | 实测见记录，未设性能阈值 |
| FM-048-AC-07 | T · TC-07 | 令断言失败、作业未获批和未发现用例分别发生，三者都不放行。记录实际作业与版本。 | `U01/FM-048-TC-07/` | 隔离验证，见记录 |

**本版回归。** 新增 OA 受控契约检查，真实平台验证单列。本轮不执行远程 CI。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：工程检查。核对 `checkLayer`  的入口、失败状态及验证接缝。
- 外环触发：W7 或大功能收口。[FM-046](../../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) 汇总，单列 `docs/verification/issue-FM-048/outer-loop/`。E-40 核对 39/40、T29 与适用机会分母。编辑样本后拒绝旧回归凭据，导出断线查远端对象。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查匿名化、评分超时、零作业、证据保留和版本一致性，交给 49。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-049](../../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 工程检查结果不一致 | 将一个断言改为受控失败，再模拟作业待审批。第一组必须报告失败，第二组列为未执行，均不能进入通过统计。 | 撤回错误的检查配置，保留失败日志。恢复原有分层脚本后再核对被测版本 | 回放原输入，确认受控失败能阻断，零作业和缺凭据不显示为通过。 |
| 上下游不兼容 | checkLayer 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

撤回错误的检查配置，保留失败日志。恢复原有分层脚本后再核对被测版本。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G7 回归。
- 停止：先核对 M2 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
