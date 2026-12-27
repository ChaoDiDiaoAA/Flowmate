# PLAN — 核验旧服务端数据迁移与回切

> 任务 ID: FM-059 | 任务规格：[FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [GitHub #94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)（唯一 Issue） | 实施计划：[PLAN.md](./FM-059-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #181](https://github.com/ChaoDiDiaoAA/Flowmate/pull/181) · a7c5594<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L458) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W6 / Lane Z · 迁移负责人 · G11 切换与恢复 · 验证排位 34 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 切换前列出未决外发，保留旧实例查询凭证及回切路径。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 24、52、53、54。同轮隔离验证为 无。

- 目标：FM-059-AC-01 · 存量迁移的可核验结果。首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。
- 不做：不连接旧生产实例执行迁移或默认双写。
- 当前实现证据：[`packages/core/src/storage/maintenance.ts`](../../../packages/core/src/storage/maintenance.ts#L80) 的 `inspectStore`（L80）。 只有实际存在旧实例时才迁移。原业务与原生卷必须避免双写。
- 已确定方案：只对确有旧服务数据的情况规划迁移。先证明旧执行者停写及派发撤销，再在副本迁入业务表、身份、序列与回执。Pi 原生格式保持，原卷只转移一次写权。
- 受理与结果：`auditCutover(from:Key, to:Key, dryRun:True) → {missing:Key[], oldWriter:Bool, allowSwitch:Bool}`。隔离副本已核验。调用方提供两端状态和只读比对接口，未进行生产切换。只对确有旧服务数据的情况规划迁移。先证明旧执行者停写及派发撤销，再在副本迁入业务表、身份、序列与回执。Pi 原生格式保持，原卷只转移一次写权。
- 边界：未部署可创建独立空测试工作区，禁止搬本地库。旧实例失联则延期核验，不按空库处理。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：仅在证明确有历史服务数据时迁移。未部署使用空的独立测试工作区。旧实例失联不能判空。dryRun 只有核查权，真实切换必须进一步取得迁移批准。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-059 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-059-AC-01 | [原文 L29](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L29) | 存量迁移的可核验结果。首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | U01、U02、U03 | TC-01、TC-11 |
| FM-059-AC-02 | [原文 L29](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L29) | 无法读取旧环境时不判定为空，不允许切换 | U01 | TC-02、TC-09 |
| FM-059-AC-03 | [原文 L31](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L31) | 旧 ID 与凭据逐项可查，缺一项不切换 | U02 | TC-03、TC-10 |
| FM-059-AC-04 | [原文 L47](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L47) | 未校验的增量保持只读，不丢失新进度 | U03 | TC-04 |
| FM-059-AC-05 | [原文 L50](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L50) | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | U03 | TC-05 |
| FM-059-AC-06 | [原文 L49](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L49) | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 先查旧 writer、原 Work 到 nativeSubmissionId 和 deliveryId 的对应关系。目标专库尚无新增业务写入时可回切。已有新增写入时先停写、保存差量、验证反向导入再回切。未验证只读。 | U03 | TC-06 |
| FM-059-AC-07 | [原文 L47](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L47) | 在原业务约束内测量导入核验耗时、未匹配引用数和并存写者数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-059-AC-08 | [原文 L32](../../issue/FM-059-核验旧服务端数据迁移与回切.md#L32) | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | U01、U03 | TC-08 |

## 2. 任务依赖与交付顺序

[W6 · 迁移与百票联验](../../architecture/DEVELOP.md#L325)。59 先检查旧环境适用性。60 接受 27、42、43、56–59、61 与原绑定证据后完成 M2。 本项前置为 [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)、[FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)、[FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)、[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-024](../../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) · [FM-024 计划](./FM-024-PLAN.md) | 原生终态回执与受限补投 | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 | `docs/verification/issue-FM-024/live/` |
| [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · [FM-052 计划](./FM-052-PLAN.md) | 业务专库的可核验结果 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | `docs/verification/issue-FM-052/contracts/` |
| [FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) · [FM-053 计划](./FM-053-PLAN.md) | 原生卷的可核验结果 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | `docs/verification/issue-FM-053/contracts/` |
| [FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · [FM-054 计划](./FM-054-PLAN.md) | 本机六个控制操作与当次许可 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | `docs/verification/issue-FM-054/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 预检原始归属 | [FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) | W6 | FM-024、FM-052、FM-053、FM-054 | F01、F02 | 01、02、07、08 | 1 |
| U02 · 核对目标副本 | [FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) | W6 | U01 | F01、F02 | 01、03、07 | 2 |
| U03 · 演练回切 | [FM-059](../../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) | W6 | U02 | F02 | 01、04、05、06、07、08 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 24、52、53、54"]:::gate
  U01["U01 预检原始归属"]:::a
  G --> U01
  U02["U02 核对目标副本"]:::a
  U01 --> U02
  U03["U03 演练回切"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验预检原始归属，缺 无法读取旧环境时不判定为空，不允许切换 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。无已确认并行兄弟。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：51 三服务接线 → 52、53。59 旧实例退出 → 60。部署根 D:\docker\flowmate-pa，旧实例只能按切换批准转移一次写权。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：预检原始归属 → 核对目标副本 → 演练回切。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增文件 | `scripts/self-hosted/transfer-workspace.ts` | `auditCutover` · U01、U02 |
| F02 | 拟新增文件 | `tests/journeys/pa-cutover.integration.test.ts` | `FM-059 行为用例` · U01、U02、U03 |

0 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 预检原始归属

- Depends on: 核对 FM-024、FM-052、FM-053、FM-054 和本章准入，留存 B 的原始退出码。
- AC: FM-059-AC-01、FM-059-AC-02、FM-059-AC-07、FM-059-AC-08。
- Files: F01、F02 · `scripts/self-hosted/transfer-workspace.ts`、`tests/journeys/pa-cutover.integration.test.ts`。以 `auditCutover` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察预检原始归属。只有实际存在旧实例时才迁移。原业务与原生卷必须避免双写。
- [x] Build：只读核对旧写者、卷、停止、授权、模型绑定和运行位置，分别识别未部署与不可达。核对 `auditCutover` 的现有与拟议字段，先加失败断言。
- [x] Observable result：无法读取旧环境时不判定为空，不允许切换。
- [x] Unit：FM-059-TC-02，按 T 使用 `tests/journeys/pa-cutover.integration.test.ts`。无法读取旧环境时不判定为空，不允许切换。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-059-TC-09。从「预检原始归属」触发一次并观察「无法读取旧环境时不判定为空，不允许切换」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测导入核验耗时、未匹配引用数和并存写者数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，未部署可创建独立空测试工作区，禁止搬本地库。旧实例失联则延期核验，不按空库处理。 检查 U01/after。
- [x] Commit/PR：FM-059-U01「预检原始归属」关联 FM-059，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 核对目标副本

- Depends on: FM-059-U01 的 无法读取旧环境时不判定为空，不允许切换。
- AC: FM-059-AC-01、FM-059-AC-03、FM-059-AC-07。
- Files: F01、F02 · `scripts/self-hosted/transfer-workspace.ts`、`tests/journeys/pa-cutover.integration.test.ts`。以 `auditCutover` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察核对目标副本。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：保持执行 OFF，对照业务表、序列、原件和原生提交，验证原卷只转移一次写权。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：旧 ID 与凭据逐项可查，缺一项不切换。
- [x] Unit：FM-059-TC-03，按 T 使用 `tests/journeys/pa-cutover.integration.test.ts`。旧 ID 与凭据逐项可查，缺一项不切换。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-059-TC-10。从「核对目标副本」触发一次并观察「旧 ID 与凭据逐项可查，缺一项不切换」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测导入核验耗时、未匹配引用数和并存写者数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，先查旧 writer、原 Work 到 nativeSubmissionId 和 deliveryId 的对应关系。目标专库尚无新增业务写入时可回切。已有新增写入时先停写、保存差量、验证反向导入再回切。未验证只读。 检查 U02/after。
- [x] Commit/PR：FM-059-U02「核对目标副本」关联 FM-059，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 演练回切

- Depends on: FM-059-U02 的 旧 ID 与凭据逐项可查，缺一项不切换。
- AC: FM-059-AC-01、FM-059-AC-04、FM-059-AC-05、FM-059-AC-06、FM-059-AC-07、FM-059-AC-08。
- Files: F02 · `tests/journeys/pa-cutover.integration.test.ts`。以 `auditCutover` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察演练回切。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：分别在新写入前后触发回切，比较旧路由与未决增量的保护结果。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：未校验的增量保持只读，不丢失新进度。
- [x] Unit：FM-059-TC-04，按 T 使用 `tests/journeys/pa-cutover.integration.test.ts`。未校验的增量保持只读，不丢失新进度。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-059-TC-06。在隔离副本核对表数、外键、文件版本、原生目录、模型和停止凭据。目标 OFF 时切换，旧路由禁止派发。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测导入核验耗时、未匹配引用数和并存写者数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 检查 U03/after。
- [x] Commit/PR：FM-059-U03「演练回切」关联 FM-059，高风险，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/maintenance.integration.test.ts`。核对 [`tests/core/storage/maintenance.integration.test.ts`](../../../tests/core/storage/maintenance.integration.test.ts#L36) 的 `preserves an unverifiable original session only when model use is already blocked, blocked=`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/journeys/pa-cutover.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/journeys/pa-cutover.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 在隔离副本核对表数、外键、文件版本、原生目录、模型和停止凭据。目标 OFF 时切换，旧路由禁止派发。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动和重连各用 3 个隔离副本，记录每次耗时、最差值和原始计数。物理中断仅在专项获批后进行。 用单调计时器、进程资源采样和只读业务计数。 观察导入核验耗时、未匹配引用数和并存写者数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/maintenance.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。
未来操作顺序为核查只读备份与恢复演练 → 校验 PG 角色、主机身份与原卷 → 本机受信控制器启动 control → 只读检查 → 本人授权 → Worker 受限接入 → 仅选择合格事项。Bridge 候选监听 127.0.0.1:2222，Worker 无外网与 PG 凭据。核验只读密钥及 Socket 权限。停用使用 pa.stop 并查原停用号，未确认停止保留占位。实际启停及真实断电须另获授权。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：旧业务库和原生卷的一致副本、无历史与旧实例不可达两种对照。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-059/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。已验证隔离 Docker 与 PG。
- 证据根（拟）：`docs/verification/issue-FM-059/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-059-TC-01 | FM-059-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「preserves an unverifiable original session only when model use is already blocked, blocked=」与当前入口，记录输入与原始结果 | 现象可归到 inspectStore 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-059-TC-01/` | 隔离验证，见记录 |
| FM-059-TC-02 | FM-059-AC-02 | U01 | Integration · T | 只读核对旧写者、卷、停止、授权、模型绑定和运行位置，分别识别未部署与不可达 | 无法读取旧环境时不判定为空，不允许切换 | 核对预检原始归属前后的输入、输出和对象数量 | `U01/FM-059-TC-02/` | 隔离验证，见记录 |
| FM-059-TC-03 | FM-059-AC-03 | U02 | Integration · T | 保持执行 OFF，对照业务表、序列、原件和原生提交，验证原卷只转移一次写权 | 旧 ID 与凭据逐项可查，缺一项不切换 | 核对核对目标副本前后的输入、输出和对象数量 | `U02/FM-059-TC-03/` | 隔离验证，见记录 |
| FM-059-TC-04 | FM-059-AC-04 | U03 | Integration · T | 分别在新写入前后触发回切，比较旧路由与未决增量的保护结果 | 未校验的增量保持只读，不丢失新进度 | 核对演练回切前后的输入、输出和对象数量 | `U03/FM-059-TC-04/` | 隔离验证，见记录 |
| FM-059-TC-05 | FM-059-AC-05 | U03 | Regression · T | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | 未部署可创建独立空测试工作区，禁止搬本地库。旧实例失联则延期核验，不按空库处理。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-059-TC-05/` | 隔离验证，见记录 |
| FM-059-TC-06 | FM-059-AC-06 | U03 | Live · L | 在隔离副本核对表数、外键、文件版本、原生目录、模型和停止凭据。目标 OFF 时切换，旧路由禁止派发。 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | `U03/FM-059-TC-06/` | 隔离验证，见记录 |
| FM-059-TC-07 | FM-059-AC-07 | U03 | Performance · P | 导入核验耗时、未匹配引用数和并存写者数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-059-TC-07/` | 已测候选，对照待验 |
| FM-059-TC-08 | FM-059-AC-08 | U01 | Contract · T | 核对 auditCutover(from:Key, to:Key, dryRun:True) → {missing:Key[], oldWriter:Bool, allowSwitch:Bool} 的输入类型与响应分支。首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | 先查旧 writer、原 Work 到 nativeSubmissionId 和 deliveryId 的对应关系。目标专库尚无新增业务写入时可回切。已有新增写入时先停写、保存差量、验证反向导入再回切。未验证只读。 | 错误不能绕过 迁移负责人 的写入边界 | `U01/FM-059-TC-08/` | 隔离验证，见记录 |
| FM-059-TC-09 | FM-059-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「预检原始归属」的输入，保留原调用与目标身份 | 无法读取旧环境时不判定为空，不允许切换 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-059-TC-09/` | 隔离验证，见记录 |
| FM-059-TC-10 | FM-059-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「核对目标副本」的输入，保留原调用与目标身份 | 旧 ID 与凭据逐项可查，缺一项不切换 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-059-TC-10/` | 隔离验证，见记录 |
| FM-059-TC-11 | FM-059-AC-01 | U03 | Regression · R | 从基线入口重新驱动：只对确有旧服务数据的情况规划迁移。先证明旧执行者停写及派发撤销，再在副本迁入业务表、身份、序列与回执。Pi 原生格式保持，原卷只转移一次写权。 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-059-TC-11/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-059-AC-01 | B · TC-01、R · TC-11 | 存量迁移的可核验结果。首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | `U01/FM-059-TC-01/` | 隔离验证，见记录 |
| FM-059-AC-02 | T · TC-02、L · TC-09 | 无法读取旧环境时不判定为空，不允许切换 | `U01/FM-059-TC-02/` | 隔离验证，见记录 |
| FM-059-AC-03 | T · TC-03、L · TC-10 | 旧 ID 与凭据逐项可查，缺一项不切换 | `U02/FM-059-TC-03/` | 隔离验证，见记录 |
| FM-059-AC-04 | T · TC-04 | 未校验的增量保持只读，不丢失新进度 | `U03/FM-059-TC-04/` | 隔离验证，见记录 |
| FM-059-AC-05 | T · TC-05 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | `U03/FM-059-TC-05/` | 隔离验证，见记录 |
| FM-059-AC-06 | L · TC-06 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 先查旧 writer、原 Work 到 nativeSubmissionId 和 deliveryId 的对应关系。目标专库尚无新增业务写入时可回切。已有新增写入时先停写、保存差量、验证反向导入再回切。未验证只读。 | `U03/FM-059-TC-06/` | 隔离验证，见记录 |
| FM-059-AC-07 | P · TC-07 | 在原业务约束内测量导入核验耗时、未匹配引用数和并存写者数，对比同场景基线。 | `U03/FM-059-TC-07/` | 已测候选，对照待验 |
| FM-059-AC-08 | T · TC-08 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | `U01/FM-059-TC-08/` | 隔离验证，见记录 |

**本版回归。** 切换前列出未决外发，保留旧实例查询凭证及回切路径。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：存量迁移。核对 `auditCutover`  的入口、失败状态及验证接缝。
- 外环触发：W6 或大功能收口。[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 汇总，单列 `docs/verification/issue-FM-059/outer-loop/`。旧根只读对照。W41 正常 60/10/0/30，FP-071 未知时 60/10/1/29。重启 OFF，授权不等于选择。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。逐项收 W01–12、M01–12、D01–16 和 F01–16 证据。实机未复现的卡片不得记为 clean。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 存量迁移结果不一致 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | 未发生新写入先验证旧路由再切回。已有增量时先停写、核实反向导入和未决效果，不能以旧副本覆盖 | 回放原输入，确认首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 |
| 上下游不兼容 | auditCutover 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

未发生新写入先验证旧路由再切回。已有增量时先停写、核实反向导入和未决效果，不能以旧副本覆盖。迁移必须由独立备份恢复演练先行，未证明反向导入前只读阻塞。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G11 切换与恢复。
- 停止：M1 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
