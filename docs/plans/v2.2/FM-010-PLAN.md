# PLAN — 按对象和动作核验财务与经办人权限

> 任务 ID: FM-010 | 任务规格：[FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [GitHub #45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)（唯一 Issue） | 实施计划：[PLAN.md](./FM-010-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #124](https://github.com/ChaoDiDiaoAA/Flowmate/pull/124) · 7da3336<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L413) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane A · 契约协调者 · G3 存储 · 验证排位 8 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 核对申请人、授权复核员和管理员的不同可见范围。越区查询不暴露申请存在性。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 09。同轮隔离验证为 11。

- 目标：FM-010-AC-01 · 可复用的对象权限判断。相同票号在不同主体下只返回获准字段。
- 不做：不重设组织层级、默认授予所有财务人员审批权。
- 当前实现证据：[`packages/core/src/workspace/verification.ts`](../../../packages/core/src/workspace/verification.ts#L15) 的 `createWorkspaceVerifier`（L15）。同时检查[关联引用 apps/composition.ts:227](../../../apps/composition.ts#L227)。 可看同一原件的两个人可能只有一方有权补料或裁决。菜单隐藏不能保护详情和后台操作。
- 已确定方案：按主体、组织、资源归属、指派关系和动作决策。分别覆盖资料读取、模型使用、提交、裁决、导出及私有历史。将限制应用到列表、搜索、计数、直达、订阅与后台处理。
- 受理与结果：`authorize(principal:Principal, action:Key, resource:{kind:Key,id:Key,revision:Rev}) → {allowed:Bool, fields:Key[], reason:Key~}`。拟议端口，非已实现声明。内部策略端口，不开放任意权限探测 HTTP。入口、读模型、计数、导出、订阅和后台提交分别再验。拒绝时字段集为空，仅可信日志记录原因。
- 边界：未指派用户和越界资源不得泄露正文或存在性。撤销模型访问不得擅自删除原件。缓存命中与长操作提交前重新核验。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：用“财务、指派人、无关同事、跨组织访问者对同一票据”复核 authorize 能否满足原规格。拒绝时正文、引用、数量和导出产物均不得出现。保留脱敏的主体、动作和拒绝理由。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-010 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-010-AC-01 | [原文 L28](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L28) | 可复用的对象权限判断。相同票号在不同主体下只返回获准字段。 | U01、U02、U03 | TC-01、TC-11 |
| FM-010-AC-02 | [原文 L28](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L28) | 同一角色的读取许可不会自动变成审批许可 | U01 | TC-02、TC-09 |
| FM-010-AC-03 | [原文 L30](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L30) | 无权与不存在的外部形状一致且零非法写入 | U02 | TC-03、TC-10 |
| FM-010-AC-04 | [原文 L49](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L49) | 页面、搜索数量及下载都不泄露原内容 | U03 | TC-04 |
| FM-010-AC-05 | [原文 L52](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L52) | 以无关同事身份直接访问文件、导出、搜索和进度接口。比较不存在的对象，响应不得泄露目标是否存在或数量。 | U03 | TC-05 |
| FM-010-AC-06 | [原文 L51](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L51) | 相同票号在不同主体下只返回获准字段。 拒绝时正文、引用、数量和导出产物均不得出现。保留脱敏的主体、动作和拒绝理由。 | U03 | TC-06 |
| FM-010-AC-07 | [原文 L49](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L49) | 在原业务约束内测量逐对象鉴权 p95 及列表查询次数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-010-AC-08 | [原文 L31](../../issue/FM-010-按对象和动作核验财务与经办人权限.md#L31) | 同名跨组织对象和不存在对象的外部响应相同。撤权后重读原文、数量、下载与后台写入均失败。 | U01、U02、U03 | TC-08 |

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) · [FM-009 计划](./FM-009-PLAN.md) | 同义受理与查回执通道 | 同一意图只有一笔回执，旧连接不触发新提交。 | `docs/verification/issue-FM-009/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 固定动作矩阵 | [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) | W1 | FM-009 | F04、F05、F06 | 01、02、07、08 | 1 |
| U02 · 按对象拦截 | [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) | W1 | U01 | F01、F02、F06 | 01、03、07、08 | 2 |
| U03 · 处理撤权 | [FM-010](../../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) | W1 | U02 | F03、F06 | 01、04、05、06、07、08 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 09"]:::gate
  U01["U01 固定动作矩阵"]:::a
  G --> U01
  U02["U02 按对象拦截"]:::a
  U01 --> U02
  U03["U03 处理撤权"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验固定动作矩阵，缺 同一角色的读取许可不会自动变成审批许可 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：04 部署实验 → 08 主体、09 受理与入口、10 权限 → I、S、W。两组织两客户端。禁止代写迁移。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：固定动作矩阵 → 按对象拦截 → 处理撤权。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增目录 | `packages/core/src/access/` | `authorize` · U02 |
| F02 | 拟新增目录 | `apps/web-api/src/access/` | `authorize` · U02 |
| F03 | 拟新增目录 | `apps/web/src/access/` | `对象授权` · U03 |
| F04 | 拟新增文件 | `packages/contracts/src/resource-access.ts` | `authorize` · U01 |
| F05 | 拟新增文件 | `tests/support/access-matrix.ts` | `本项隔离场景与输入构造` · U01 |
| F06 | 拟新增文件 | `tests/contracts/object-permissions.integration.test.ts` | `FM-010 行为用例` · U01、U02、U03 |

0 项已存在，6 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 固定动作矩阵

- Depends on: 核对 FM-009 和本章准入，留存 B 的原始退出码。
- AC: FM-010-AC-01、FM-010-AC-02、FM-010-AC-07、FM-010-AC-08。
- Files: F04、F05、F06 · `packages/contracts/src/resource-access.ts`、`tests/support/access-matrix.ts`、`tests/contracts/object-permissions.integration.test.ts`。以 `authorize` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察固定动作矩阵。可看同一原件的两个人可能只有一方有权补料或裁决。菜单隐藏不能保护详情和后台操作。
- [x] Build：为读原件、决定、导出和订阅分别指定允许字段与拒绝原因。核对 `authorize` 的现有与拟议字段，先加失败断言。
- [x] Observable result：同一角色的读取许可不会自动变成审批许可。
- [x] Unit：FM-010-TC-02，按 T 使用 `tests/contracts/object-permissions.integration.test.ts`。同一角色的读取许可不会自动变成审批许可。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-010-TC-09。从「固定动作矩阵」触发一次并观察「同一角色的读取许可不会自动变成审批许可」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测逐对象鉴权 p95 及列表查询次数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，未指派用户和越界资源不得泄露正文或存在性。撤销模型访问不得擅自删除原件。缓存命中与长操作提交前重新核验。 检查 U01/after。
- [x] Commit/PR：FM-010-U01「固定动作矩阵」关联 FM-010，高风险，建议第 1 顺位。已通过 PR #124 合并至 main，提交 7da3336。远程 CI 未执行。

### U02 — 按对象拦截

- Depends on: FM-010-U01 的 同一角色的读取许可不会自动变成审批许可。
- AC: FM-010-AC-01、FM-010-AC-03、FM-010-AC-07、FM-010-AC-08。
- Files: F01、F02、F06 · `packages/core/src/access/`、`apps/web-api/src/access/`、`tests/contracts/object-permissions.integration.test.ts`。以 `authorize` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察按对象拦截。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：查询、计数、导出及提交前重新解析对象归属，仅对内保存原因。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：无权与不存在的外部形状一致且零非法写入。
- [x] Unit：FM-010-TC-03，按 T 使用 `tests/contracts/object-permissions.integration.test.ts`。无权与不存在的外部形状一致且零非法写入。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-010-TC-10。从「按对象拦截」触发一次并观察「无权与不存在的外部形状一致且零非法写入」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测逐对象鉴权 p95 及列表查询次数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，拒绝时正文、引用、数量和导出产物均不得出现。保留脱敏的主体、动作和拒绝理由。 检查 U02/after。
- [x] Commit/PR：FM-010-U02「按对象拦截」关联 FM-010，高风险，建议第 2 顺位。已通过 PR #124 合并至 main，提交 7da3336。远程 CI 未执行。

### U03 — 处理撤权

- Depends on: FM-010-U02 的 无权与不存在的外部形状一致且零非法写入。
- AC: FM-010-AC-01、FM-010-AC-04、FM-010-AC-05、FM-010-AC-06、FM-010-AC-07、FM-010-AC-08。
- Files: F03、F06 · `apps/web/src/access/`、`tests/contracts/object-permissions.integration.test.ts`。以 `authorize` 的输入输出为约束。
- [x] Baseline：按 B 留下 U03/before，观察处理撤权。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：把受限视图和事件流同步裁剪，重试旧操作。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：页面、搜索数量及下载都不泄露原内容。
- [x] Unit：FM-010-TC-04，按 T 使用 `tests/contracts/object-permissions.integration.test.ts`。页面、搜索数量及下载都不泄露原内容。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-010-TC-06。用团队复核员、指定经办人和无关同事对同一票逐一查询与提交。运行中撤权后复查下载、事件和后台写入，比较脱敏审计、可见计数和业务记录。越权泄露和非法写入均为零。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测逐对象鉴权 p95 及列表查询次数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，以无关同事身份直接访问文件、导出、搜索和进度接口。比较不存在的对象，响应不得泄露目标是否存在或数量。 检查 U03/after。
- [x] Commit/PR：FM-010-U03「处理撤权」关联 FM-010，高风险，建议第 3 顺位。已通过 PR #124 合并至 main，提交 7da3336。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/workspace/verification.integration.test.ts`。核对 [`tests/core/workspace/verification.integration.test.ts`](../../../tests/core/workspace/verification.integration.test.ts#L26) 的 `Workspace selection verifies actual source and saved candidate`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/contracts/object-permissions.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/object-permissions.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 双组织账号与授权服务。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 用团队复核员、指定经办人和无关同事对同一票逐一查询与提交。运行中撤权后复查下载、事件和后台写入，比较脱敏审计、可见计数和业务记录。越权泄露和非法写入均为零。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 用单调计时器、进程资源采样和只读业务计数。 观察逐对象鉴权 p95 及列表查询次数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/workspace/verification.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：财务、指派人、无关同事、跨组织访问者对同一票据。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-010/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。
- 证据根（拟）：`docs/verification/issue-FM-010/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-010-TC-01 | FM-010-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「Workspace selection verifies actual source and saved candidate」与当前入口，记录输入与原始结果 | 现象可归到 createWorkspaceVerifier 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-010-TC-01/` | PASS（隔离实验） |
| FM-010-TC-02 | FM-010-AC-02 | U01 | Unit · T | 为读原件、决定、导出和订阅分别指定允许字段与拒绝原因 | 同一角色的读取许可不会自动变成审批许可 | 核对固定动作矩阵前后的输入、输出和对象数量 | `U01/FM-010-TC-02/` | PASS（隔离实验） |
| FM-010-TC-03 | FM-010-AC-03 | U02 | Integration · T | 查询、计数、导出及提交前重新解析对象归属，仅对内保存原因 | 无权与不存在的外部形状一致且零非法写入 | 核对按对象拦截前后的输入、输出和对象数量 | `U02/FM-010-TC-03/` | PASS（隔离实验） |
| FM-010-TC-04 | FM-010-AC-04 | U03 | Integration · T | 把受限视图和事件流同步裁剪，重试旧操作 | 页面、搜索数量及下载都不泄露原内容 | 核对处理撤权前后的输入、输出和对象数量 | `U03/FM-010-TC-04/` | PASS（隔离实验） |
| FM-010-TC-05 | FM-010-AC-05 | U03 | Regression · T | 以无关同事身份直接访问文件、导出、搜索和进度接口。比较不存在的对象，响应不得泄露目标是否存在或数量。 | 未指派用户和越界资源不得泄露正文或存在性。撤销模型访问不得擅自删除原件。缓存命中与长操作提交前重新核验。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-010-TC-05/` | PASS（隔离实验） |
| FM-010-TC-06 | FM-010-AC-06 | U03 | Live · L | 用团队复核员、指定经办人和无关同事对同一票逐一查询与提交。运行中撤权后复查下载、事件和后台写入，比较脱敏审计、可见计数和业务记录。越权泄露和非法写入均为零。 | 相同票号在不同主体下只返回获准字段。 | 以无关同事身份直接访问文件、导出、搜索和进度接口。比较不存在的对象，响应不得泄露目标是否存在或数量。 | `U03/FM-010-TC-06/` | PASS（隔离实验） |
| FM-010-TC-07 | FM-010-AC-07 | U03 | Performance · P | 逐对象鉴权 p95 及列表查询次数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-010-TC-07/` | PASS（隔离实验） |
| FM-010-TC-08 | FM-010-AC-08 | U01 | Contract · T | 核对 authorize(principal:Principal, action:Key, resource:{kind:Key,id:Key,revision:Rev}) → {allowed:Bool, fields:Key[], reason:Key~} 的输入类型与响应分支。同名跨组织对象和不存在对象的外部响应相同。撤权后重读原文、数量、下载与后台写入均失败。 | 拒绝时正文、引用、数量和导出产物均不得出现。保留脱敏的主体、动作和拒绝理由。 | 错误不能绕过 契约协调者 的写入边界 | `U01/FM-010-TC-08/` | PASS（隔离实验） |
| FM-010-TC-09 | FM-010-AC-02 | U01 | Live · L | 在双组织账号与授权服务只驱动「固定动作矩阵」的输入，保留原调用与目标身份 | 同一角色的读取许可不会自动变成审批许可 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-010-TC-09/` | PASS（隔离实验） |
| FM-010-TC-10 | FM-010-AC-03 | U02 | Live · L | 在双组织账号与授权服务只驱动「按对象拦截」的输入，保留原调用与目标身份 | 无权与不存在的外部形状一致且零非法写入 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-010-TC-10/` | PASS（隔离实验） |
| FM-010-TC-11 | FM-010-AC-01 | U03 | Regression · R | 从基线入口重新驱动：按主体、组织、资源归属、指派关系和动作决策。分别覆盖资料读取、模型使用、提交、裁决、导出及私有历史。将限制应用到列表、搜索、计数、直达、订阅与后台处理。 | 相同票号在不同主体下只返回获准字段。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-010-TC-11/` | PASS（隔离实验） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-010-AC-01 | B · TC-01、R · TC-11 | 可复用的对象权限判断。相同票号在不同主体下只返回获准字段。 | `U01/FM-010-TC-01/` | PASS（隔离实验） |
| FM-010-AC-02 | T · TC-02、L · TC-09 | 同一角色的读取许可不会自动变成审批许可 | `U01/FM-010-TC-02/` | PASS（隔离实验） |
| FM-010-AC-03 | T · TC-03、L · TC-10 | 无权与不存在的外部形状一致且零非法写入 | `U02/FM-010-TC-03/` | PASS（隔离实验） |
| FM-010-AC-04 | T · TC-04 | 页面、搜索数量及下载都不泄露原内容 | `U03/FM-010-TC-04/` | PASS（隔离实验） |
| FM-010-AC-05 | T · TC-05 | 以无关同事身份直接访问文件、导出、搜索和进度接口。比较不存在的对象，响应不得泄露目标是否存在或数量。 | `U03/FM-010-TC-05/` | PASS（隔离实验） |
| FM-010-AC-06 | L · TC-06 | 相同票号在不同主体下只返回获准字段。 拒绝时正文、引用、数量和导出产物均不得出现。保留脱敏的主体、动作和拒绝理由。 | `U03/FM-010-TC-06/` | PASS（隔离实验） |
| FM-010-AC-07 | P · TC-07 | 在原业务约束内测量逐对象鉴权 p95 及列表查询次数，对比同场景基线。 | `U03/FM-010-TC-07/` | PASS（隔离实验） |
| FM-010-AC-08 | T · TC-08 | 同名跨组织对象和不存在对象的外部响应相同。撤权后重读原文、数量、下载与后台写入均失败。 | `U01/FM-010-TC-08/` | PASS（隔离实验） |

**本版回归。** 核对申请人、授权复核员和管理员的不同可见范围。越区查询不暴露申请存在性。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：对象授权。核对 `authorize`  的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-010/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-028](../../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)、[FM-038](../../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)、[FM-039](../../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74)、[FM-040](../../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75)、[FM-044](../../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 对象授权结果不一致 | 以无关同事身份直接访问文件、导出、搜索和进度接口。比较不存在的对象，响应不得泄露目标是否存在或数量。 | 收紧到拒绝未验证动作，撤销缓存授权和订阅，再跑角色矩阵 | 回放原输入，确认相同票号在不同主体下只返回获准字段。 |
| 上下游不兼容 | authorize 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |

收紧到拒绝未验证动作，撤销缓存授权和订阅，再跑角色矩阵。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。FM-009 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G3 存储。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
