# PLAN — 验证历史数据归属与版本迁移的可恢复性

> 任务 ID: FM-011 | 任务规格：[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [GitHub #46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)（唯一 Issue） | 实施计划：[PLAN.md](./FM-011-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #126](https://github.com/ChaoDiDiaoAA/Flowmate/pull/126) · 61df2b3<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L414) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane S · 存储负责人 · G3 存储 · 验证排位 8 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留归属迁移的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 09。同轮隔离验证为 10。

- 目标：FM-011-AC-01 · 旧数据归属与回滚基线。合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。
- 不做：不改写生产库、上传旧历史、预先保留迁移编号。
- 当前实现证据：[`packages/core/src/storage/bootstrap.ts`](../../../packages/core/src/storage/bootstrap.ts#L245) 的 `bootstrapDatabase`（L245）。同时检查[关联引用 packages/core/src/storage/database.ts:69](../../../packages/core/src/storage/database.ts#L69)。 旧会话及业务记录没有完整私人目录归属。按当前用户或目录名回填会让历史落入错误主体。
- 已确定方案：在隔离旧库副本上比较复合归属约束与仅会话 ID 关联，核对非空外键、既有绑定和版本条件。迁移负责人独占迁移序列，核对目录、消息、来源和待办所需的存储约束，只提交已批准的归属变更。后续业务新增迁移仍由该角色串行收口。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。
- 受理与结果：`migrateScope(copy:Path, from:Rev, to:Rev) → {moved:Rev, quarantined:Rev, rejected:Rev}`。拟议端口，非已实现声明。存储负责人核对 orgId、userId、folderId、sessionId 完整归属，检查外键和版本更新影响行数。事务失败恢复隔离副本，保留未知主体记录。
- 边界：组织或所有者不明时隔离并报告，不自动挂默认目录。试验中断能恢复原副本，重复运行不重复分配。旧版本更新不覆盖新提交。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：正式迁移先检查版本链、备份及恢复演练。计划中 migration 目录只允许新增经 11 负责人确定的下一版本，不覆盖历史 SQL。PG 专库另由 52 维护。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-011 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-011-AC-01 | [原文 L28](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L28) | 旧数据归属与回滚基线。合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 | U01、U02、U03 | TC-01、TC-11 |
| FM-011-AC-02 | [原文 L28](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L28) | 不明记录不挂入默认用户目录 | U01 | TC-02、TC-09 |
| FM-011-AC-03 | [原文 L30](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L30) | 一条合法写入成功，三种错配全部拒绝 | U02 | TC-03、TC-10 |
| FM-011-AC-04 | [原文 L49](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L49) | 旧修订影响零行，重跑不重复分配 | U03 | TC-04 |
| FM-011-AC-05 | [原文 L52](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L52) | 用待办 71 的版本 1 覆盖已提交的版本 2。更新应影响零行。中断迁移后恢复副本，未知主体仍处于隔离状态。 | U03 | TC-05 |
| FM-011-AC-06 | [原文 L51](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L51) | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 在事务内检查父子归属和修订号。保留原件、旧 ID、旧后端绑定及待处理状态。 | U03 | TC-06 |
| FM-011-AC-07 | [原文 L49](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L49) | 在原业务约束内测量迁移耗时、影响行数、锁等待及恢复后记录数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-011-AC-08 | [原文 L31](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md#L31) | 注入三组归属错配及旧 rev，错误行零提交。再次迁移不得增加重复绑定。 | U01、U03 | TC-08 |

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) · [FM-009 计划](./FM-009-PLAN.md) | 同义受理与查回执通道 | 同一意图只有一笔回执，旧连接不触发新提交。 | `docs/verification/issue-FM-009/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 归属预检 | [FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) | W1 | FM-009 | F05、F04、F06 | 01、02、07、08 | 1 |
| U02 · 提交结构迁移 | [FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) | W1 | U01 | F02、F01、F06 | 01、03、07 | 2 |
| U03 · 对照恢复行为 | [FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) | W1 | U02 | F03、F06 | 01、04、05、06、07、08 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 09"]:::gate
  U01["U01 归属预检"]:::a
  G --> U01
  U02["U02 提交结构迁移"]:::a
  U01 --> U02
  U03["U03 对照恢复行为"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验归属预检，缺 不明记录不挂入默认用户目录 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：09 契约、10 授权 → 11 归属迁移、28 私有目录 → 13、29。52 负责 PG 业务迁移序列。。每次试迁移复制旧库。目录模块不得另占迁移序号。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：归属预检 → 提交结构迁移 → 对照恢复行为。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/storage/bootstrap.ts`](../../../packages/core/src/storage/bootstrap.ts#L245) | `bootstrapDatabase` · U02 |
| F02 | 现有目录内增量 | [`packages/core/src/storage/migrations/`](../../../packages/core/src/storage/migrations/) | `migrateScope` · U02 |
| F03 | 核对后修改 | [`packages/core/src/storage/repositories.ts`](../../../packages/core/src/storage/repositories.ts#L183) | `invoiceToolNamesForRun` · U03 |
| F04 | 拟新增文件 | `packages/core/src/storage/scope-migration.ts` | `migrateScope` · U01 |
| F05 | 拟新增文件 | `tests/support/legacy-scope.ts` | `本项隔离场景与输入构造` · U01 |
| F06 | 拟新增文件 | `tests/contracts/historical-ownership.integration.test.ts` | `FM-011 行为用例` · U01、U02、U03 |

3 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 归属预检

- Depends on: 核对 FM-009 和本章准入，留存 B 的原始退出码。
- AC: FM-011-AC-01、FM-011-AC-02、FM-011-AC-07、FM-011-AC-08。
- Files: F05、F04、F06 · `tests/support/legacy-scope.ts`、`packages/core/src/storage/scope-migration.ts`、`tests/contracts/historical-ownership.integration.test.ts`。以 `migrateScope` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察归属预检。旧会话及业务记录没有完整私人目录归属。按当前用户或目录名回填会让历史落入错误主体。
- [x] Build：从真实旧表找出可证明的父子关系和无主记录，分别列出映射与隔离清单。核对 `migrateScope` 的现有与拟议字段，先加失败断言。
- [x] Observable result：不明记录不挂入默认用户目录。
- [x] Unit：FM-011-TC-02，按 T 使用 `tests/contracts/historical-ownership.integration.test.ts`。不明记录不挂入默认用户目录。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-011-TC-09。从「归属预检」触发一次并观察「不明记录不挂入默认用户目录」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测迁移耗时、影响行数、锁等待及恢复后记录数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，组织或所有者不明时隔离并报告，不自动挂默认目录。试验中断能恢复原副本，重复运行不重复分配。旧版本更新不覆盖新提交。 检查 U01/after。
- [x] Commit/PR：FM-011-U01「归属预检」关联 FM-011，高风险，建议第 1 顺位。已通过 PR #126 合并至 main，提交 61df2b3。远程 CI 未执行。

### U02 — 提交结构迁移

- Depends on: FM-011-U01 的 不明记录不挂入默认用户目录。
- AC: FM-011-AC-01、FM-011-AC-03、FM-011-AC-07。
- Files: F02、F01、F06 · `packages/core/src/storage/migrations/`、`packages/core/src/storage/bootstrap.ts`、`tests/contracts/historical-ownership.integration.test.ts`。核对 `bootstrapDatabase` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察提交结构迁移。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：经唯一迁移序列加入已批准的复合归属约束，保留旧标识和原绑定。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：一条合法写入成功，三种错配全部拒绝。
- [x] Unit：FM-011-TC-03，按 T 使用 `tests/contracts/historical-ownership.integration.test.ts`。一条合法写入成功，三种错配全部拒绝。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-011-TC-10。从「提交结构迁移」触发一次并观察「一条合法写入成功，三种错配全部拒绝」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测迁移耗时、影响行数、锁等待及恢复后记录数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在事务内检查父子归属和修订号。保留原件、旧 ID、旧后端绑定及待处理状态。 检查 U02/after。
- [x] Commit/PR：FM-011-U02「提交结构迁移」关联 FM-011，高风险，建议第 2 顺位。已通过 PR #126 合并至 main，提交 61df2b3。远程 CI 未执行。

### U03 — 对照恢复行为

- Depends on: FM-011-U02 的 一条合法写入成功，三种错配全部拒绝。
- AC: FM-011-AC-01、FM-011-AC-04、FM-011-AC-05、FM-011-AC-06、FM-011-AC-07、FM-011-AC-08。
- Files: F03、F06 · `packages/core/src/storage/repositories.ts`、`tests/contracts/historical-ownership.integration.test.ts`。核对 `invoiceToolNamesForRun` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察对照恢复行为。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：用版本条件更新后模拟中断、恢复与重复迁移。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：旧修订影响零行，重跑不重复分配。
- [x] Unit：FM-011-TC-04，按 T 使用 `tests/contracts/historical-ownership.integration.test.ts`。旧修订影响零行，重跑不重复分配。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-011-TC-06。准备两组织、同名目录、无归属历史和在途操作。分别错配组织、用户、目录并尝试写入。执行试迁移、中断、恢复和再次迁移。列出迁移前后逐项归属、数量、耗时、拒绝结果和恢复依据。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测迁移耗时、影响行数、锁等待及恢复后记录数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，用待办 71 的版本 1 覆盖已提交的版本 2。更新应影响零行。中断迁移后恢复副本，未知主体仍处于隔离状态。 检查 U03/after。
- [x] Commit/PR：FM-011-U03「对照恢复行为」关联 FM-011，高风险，建议第 3 顺位。已通过 PR #126 合并至 main，提交 61df2b3。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/storage.integration.test.ts`。核对 [`tests/core/storage/storage.integration.test.ts`](../../../tests/core/storage/storage.integration.test.ts#L61) 的 `P1 SQLite storage`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/contracts/historical-ownership.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/historical-ownership.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 旧库副本与真实存储服务。先验证备份可恢复，核实外键配置和旧版读写入口。标清原型、夹具与正式服务的边界。 准备两组织、同名目录、无归属历史和在途操作。分别错配组织、用户、目录并尝试写入。执行试迁移、中断、恢复和再次迁移。列出迁移前后逐项归属、数量、耗时、拒绝结果和恢复依据。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察迁移耗时、影响行数、锁等待及恢复后记录数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/storage.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：旧库只读原件的可写测试副本，合法记录一组与三种归属错配。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-011/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-011/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-011-TC-01 | FM-011-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「P1 SQLite storage」与当前入口，记录输入与原始结果 | 现象可归到 bootstrapDatabase 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-011-TC-01/` | PASS（副本演练） |
| FM-011-TC-02 | FM-011-AC-02 | U01 | Integration · T | 从真实旧表找出可证明的父子关系和无主记录，分别列出映射与隔离清单 | 不明记录不挂入默认用户目录 | 核对归属预检前后的输入、输出和对象数量 | `U01/FM-011-TC-02/` | PASS（副本演练） |
| FM-011-TC-03 | FM-011-AC-03 | U02 | Integration · T | 经唯一迁移序列加入已批准的复合归属约束，保留旧标识和原绑定 | 一条合法写入成功，三种错配全部拒绝 | 核对提交结构迁移前后的输入、输出和对象数量 | `U02/FM-011-TC-03/` | PASS（副本演练） |
| FM-011-TC-04 | FM-011-AC-04 | U03 | Integration · T | 用版本条件更新后模拟中断、恢复与重复迁移 | 旧修订影响零行，重跑不重复分配 | 核对对照恢复行为前后的输入、输出和对象数量 | `U03/FM-011-TC-04/` | PASS（副本演练） |
| FM-011-TC-05 | FM-011-AC-05 | U03 | Regression · T | 用待办 71 的版本 1 覆盖已提交的版本 2。更新应影响零行。中断迁移后恢复副本，未知主体仍处于隔离状态。 | 组织或所有者不明时隔离并报告，不自动挂默认目录。试验中断能恢复原副本，重复运行不重复分配。旧版本更新不覆盖新提交。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-011-TC-05/` | PASS（副本演练） |
| FM-011-TC-06 | FM-011-AC-06 | U03 | Live · L | 准备两组织、同名目录、无归属历史和在途操作。分别错配组织、用户、目录并尝试写入。执行试迁移、中断、恢复和再次迁移。列出迁移前后逐项归属、数量、耗时、拒绝结果和恢复依据。 | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 | 用待办 71 的版本 1 覆盖已提交的版本 2。更新应影响零行。中断迁移后恢复副本，未知主体仍处于隔离状态。 | `U03/FM-011-TC-06/` | PASS（副本演练） |
| FM-011-TC-07 | FM-011-AC-07 | U03 | Performance · P | 迁移耗时、影响行数、锁等待及恢复后记录数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-011-TC-07/` | PASS（副本演练） |
| FM-011-TC-08 | FM-011-AC-08 | U01 | Contract · T | 核对 migrateScope(copy:Path, from:Rev, to:Rev) → {moved:Rev, quarantined:Rev, rejected:Rev} 的输入类型与响应分支。注入三组归属错配及旧 rev，错误行零提交。再次迁移不得增加重复绑定。 | 在事务内检查父子归属和修订号。保留原件、旧 ID、旧后端绑定及待处理状态。 | 错误不能绕过 存储负责人 的写入边界 | `U01/FM-011-TC-08/` | PASS（副本演练） |
| FM-011-TC-09 | FM-011-AC-02 | U01 | Live · L | 在旧库副本与真实存储服务只驱动「归属预检」的输入，保留原调用与目标身份 | 不明记录不挂入默认用户目录 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-011-TC-09/` | PASS（副本演练） |
| FM-011-TC-10 | FM-011-AC-03 | U02 | Live · L | 在旧库副本与真实存储服务只驱动「提交结构迁移」的输入，保留原调用与目标身份 | 一条合法写入成功，三种错配全部拒绝 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-011-TC-10/` | PASS（副本演练） |
| FM-011-TC-11 | FM-011-AC-01 | U03 | Regression · R | 从基线入口重新驱动：在隔离旧库副本上比较复合归属约束与仅会话 ID 关联，核对非空外键、既有绑定和版本条件。迁移负责人独占迁移序列，核对目录、消息、来源和待办所需的存储约束，只提交已批准的归属变更。后续业务新增迁移仍由该角色串行收口。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。 | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-011-TC-11/` | PASS（副本演练） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-011-AC-01 | B · TC-01、R · TC-11 | 旧数据归属与回滚基线。合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 | `U01/FM-011-TC-01/` | PASS（副本演练） |
| FM-011-AC-02 | T · TC-02、L · TC-09 | 不明记录不挂入默认用户目录 | `U01/FM-011-TC-02/` | PASS（副本演练） |
| FM-011-AC-03 | T · TC-03、L · TC-10 | 一条合法写入成功，三种错配全部拒绝 | `U02/FM-011-TC-03/` | PASS（副本演练） |
| FM-011-AC-04 | T · TC-04 | 旧修订影响零行，重跑不重复分配 | `U03/FM-011-TC-04/` | PASS（副本演练） |
| FM-011-AC-05 | T · TC-05 | 用待办 71 的版本 1 覆盖已提交的版本 2。更新应影响零行。中断迁移后恢复副本，未知主体仍处于隔离状态。 | `U03/FM-011-TC-05/` | PASS（副本演练） |
| FM-011-AC-06 | L · TC-06 | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 在事务内检查父子归属和修订号。保留原件、旧 ID、旧后端绑定及待处理状态。 | `U03/FM-011-TC-06/` | PASS（副本演练） |
| FM-011-AC-07 | P · TC-07 | 在原业务约束内测量迁移耗时、影响行数、锁等待及恢复后记录数，对比同场景基线。 | `U03/FM-011-TC-07/` | PASS（副本演练） |
| FM-011-AC-08 | T · TC-08 | 注入三组归属错配及旧 rev，错误行零提交。再次迁移不得增加重复绑定。 | `U01/FM-011-TC-08/` | PASS（副本演练） |

**本版回归。** 保留归属迁移的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：归属迁移。核对 `migrateScope`  的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-011/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)、[FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 归属迁移结果不一致 | 用待办 71 的版本 1 覆盖已提交的版本 2。更新应影响零行。中断迁移后恢复副本，未知主体仍处于隔离状态。 | 冻结测试副本写入，恢复迁移前副本并复核 ID、外键、模型及后端绑定 | 回放原输入，确认合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 |
| 上下游不兼容 | migrateScope 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

冻结测试副本写入，恢复迁移前副本并复核 ID、外键、模型及后端绑定。迁移必须由独立备份恢复演练先行，未证明反向导入前只读阻塞。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-009 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G3 存储。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
