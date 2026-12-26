# PLAN — 按原版本续传提示词与技能资源

> 任务 ID: FM-058 | 任务规格：[FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [GitHub #93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)（唯一 Issue） | 实施计划：[PLAN.md](./FM-058-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #157](https://github.com/ChaoDiDiaoAA/Flowmate/pull/157) · 0487f0c<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L438) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W4 / Lane P · 资源传输负责人 · G5 批次 · 验证排位 22 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 保留。** 保留资源交接的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 13、52。同轮隔离验证为 55。

- 目标：FM-058-AC-01 · 资源交接的可核验结果。在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。
- 不做：不改写已冻结的 Work、复用本地上传进度充当导入凭证。
- 当前实现证据：[`apps/cloud-resource-upload.ts`](../../../apps/cloud-resource-upload.ts#L36) 的 `CloudResourceUpload`（L36）。同时检查[关联引用 apps/cloud-desktop-gateway.ts:18](../../../apps/cloud-desktop-gateway.ts#L18)。 传输中断后需要恢复确认偏移，不能把最新资源替换为原事项所选版本。
- 已确定方案：沿用 C34–37 的受权清单。桌面保存本机进度，Authority 保存工作区内的分块、确认偏移和导入回执。分块落盘与授权发布分别核验。
- 受理与结果：`transfer(uploadId:Key, ref:Key, version:Key, offset:Rev, bytes:Binary) → {confirmedOffset:Rev, imported:Bool}`。v2.2.8 沿用设计，尚未实机验收。沿用 C34–37 的受权清单。桌面保存本机进度，Authority 保存工作区内的分块、确认偏移和导入回执。分块落盘与授权发布分别核验。
- 边界：只读原始资源版本。路径越界、偏移错误、同名异版或依赖不可用不得宣告完成。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：清单外路径拒绝，确认偏移按服务端记录，原资源版本不可改。不得借助新增内容指纹、哈希或新锁完成重放判断。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-058 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-058-AC-01 | [原文 L29](../../issue/FM-058-按原版本续传提示词与技能资源.md#L29) | 资源交接的可核验结果。在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | U01、U02 | TC-01、TC-15 |
| FM-058-AC-02 | [原文 L29](../../issue/FM-058-按原版本续传提示词与技能资源.md#L29) | 错误偏移及清单外路径拒绝，未完成不可装配 | U01 | TC-02、TC-14 |
| FM-058-AC-03 | [原文 L66](../../issue/FM-058-按原版本续传提示词与技能资源.md#L66) | 已确认分块不重写，旧事项继续读取原版本 | U02 | TC-03 |
| FM-058-AC-04 | [原文 L69](../../issue/FM-058-按原版本续传提示词与技能资源.md#L69) | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | U02 | TC-04 |
| FM-058-AC-05 | [原文 L68](../../issue/FM-058-按原版本续传提示词与技能资源.md#L68) | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 只追加已授权清单内的下一段。重连以服务端确认的偏移和资源版本为准，桌面本地会话不代表发布成功。中断后原确认偏移不得回退。 | U02 | TC-05 |
| FM-058-AC-06 | [原文 L45](../../issue/FM-058-按原版本续传提示词与技能资源.md#L45) | 在原业务约束内测量重传字节数、确认偏移单调性及传输峰值内存，对比同场景基线。 | U01、U02 | TC-06 |
| FM-058-AC-07 | [原文 L32](../../issue/FM-058-按原版本续传提示词与技能资源.md#L32) | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | U01、U02 | TC-07 |
| FM-058-AC-08 | [原文 L48](../../issue/FM-058-按原版本续传提示词与技能资源.md#L48) | 从确认偏移继续，改版资源不得覆盖原身份 | U02 | TC-08、TC-09 |
| FM-058-AC-09 | [原文 L54](../../issue/FM-058-按原版本续传提示词与技能资源.md#L54) | cloud_resource_begin · 同名不同版本不能静默替换，依赖不可用不能假报可用 | U02 | TC-10 |
| FM-058-AC-10 | [原文 L55](../../issue/FM-058-按原版本续传提示词与技能资源.md#L55) | cloud_resource_append · 越界、清单外和目录穿越路径均拒绝 | U02 | TC-11 |
| FM-058-AC-11 | [原文 L56](../../issue/FM-058-按原版本续传提示词与技能资源.md#L56) | cloud_resource_status · 断点重连不重新选择最新版本 | U02 | TC-12 |
| FM-058-AC-12 | [原文 L57](../../issue/FM-058-按原版本续传提示词与技能资源.md#L57) | cloud_resource_finish · 已使用的旧包仍按原版本读取，缺失时阻断 | U02 | TC-13 |

**前端交接 · 桌面 · 资源续传**

- 组件化。拟用 `ResourceTransfer(version:Key, confirmedOffset:Rev, resumeUpload)`。传输面板持有已确认字节，退出回收打开文件，不自动续写。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/pa-resource-transfer/。Electron 复用 bun run dev 与 bun run build:desktop。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。C34–37 先查偏移后继续，确认发布再更新状态。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。中断后续传测实际重传字节与峰值内存。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/core/application/pa-resource-transfer.integration.test.ts` 中断言从确认偏移继续，改版资源不得覆盖原身份。
- 设计与实机。按[原 Figma 文件](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)和 v2.2.8 总方案沿用的图 01 至 04 核对 资源续传 的正常、等待、失权与恢复变体。宽屏 1440×930 检查切换及焦点。缺少设计访问时保留缺口。 1440×930 复核主流程，1280×800 验焦点及滚动。

## 2. 任务依赖与交付顺序

[W4 · 批次与资源](../../architecture/DEVELOP.md#L323)。M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 本项前置为 [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-013](../../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · [FM-013 计划](./FM-013-PLAN.md) | 有版本的授权资料清单 | 同名两版均在，失败项可定位且不会污染可处理集合。 | `docs/verification/issue-FM-013/contracts/` |
| [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · [FM-052 计划](./FM-052-PLAN.md) | 业务专库的可核验结果 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | `docs/verification/issue-FM-052/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 核对清单与偏移 | [FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) | W4 | FM-013、FM-052 | F01、F03 | 01、02、06、07 | 1 |
| U02 · 从服务端确认点重传 | [FM-058](../../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) | W4 | U01 | F02、F03 | 01、03、04、05、06、07、08、09、10、11、12 | 2 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 13、52"]:::gate
  U01["U01 核对清单与偏移"]:::a
  G --> U01
  U02["U02 从服务端确认点重传"]:::verify
  U01 --> U02
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验核对清单与偏移，缺 错误偏移及清单外路径拒绝，未完成不可装配 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-055](../../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：10 权限 → 39 已发布版本 → 49。58 负责版本资源续传。。隔离资源目录，不改运行中快照。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：核对清单与偏移 → 从服务端确认点重传。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`apps/cloud-resource-upload.ts`](../../../apps/cloud-resource-upload.ts#L36) | `CloudResourceUpload` · U01 |
| F02 | 拟新增目录 | `apps/desktop/renderer/src/pa-resource-transfer/` | `ResourceTransfer` · U02 |
| F03 | 拟新增文件 | `tests/core/application/pa-resource-transfer.integration.test.ts` | `FM-058 行为用例` · U01、U02 |

1 项已存在，2 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 核对清单与偏移

- Depends on: 核对 FM-013、FM-052 和本章准入，留存 B 的原始退出码。
- AC: FM-058-AC-01、FM-058-AC-02、FM-058-AC-06、FM-058-AC-07。
- Files: F01、F03 · `apps/cloud-resource-upload.ts`、`tests/core/application/pa-resource-transfer.integration.test.ts`。核对 `CloudResourceUpload` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察核对清单与偏移。传输中断后需要恢复确认偏移，不能把最新资源替换为原事项所选版本。
- [x] Build：限定授权相对路径和版本，分开追加分块及发布引用，重复结束只查原结果。核对 `transfer` 的现有与拟议字段，先加失败断言。
- [x] Observable result：错误偏移及清单外路径拒绝，未完成不可装配。
- [x] Unit：FM-058-TC-02，按 T 使用 `tests/core/application/pa-resource-transfer.integration.test.ts`。错误偏移及清单外路径拒绝，未完成不可装配。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-058-TC-14。从「核对清单与偏移」触发一次并观察「错误偏移及清单外路径拒绝，未完成不可装配」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测重传字节数、确认偏移单调性及传输峰值内存。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，只读原始资源版本。路径越界、偏移错误、同名异版或依赖不可用不得宣告完成。 检查 U01/after。
- [x] Commit/PR：FM-058-U01「核对清单与偏移」关联 FM-058，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 从服务端确认点重传

- Depends on: FM-058-U01 的 错误偏移及清单外路径拒绝，未完成不可装配。
- AC: FM-058-AC-01、FM-058-AC-03、FM-058-AC-04、FM-058-AC-05、FM-058-AC-06、FM-058-AC-07、FM-058-AC-08、FM-058-AC-09、FM-058-AC-10、FM-058-AC-11、FM-058-AC-12。
- Files: F02、F03 · `apps/desktop/renderer/src/pa-resource-transfer/`、`tests/core/application/pa-resource-transfer.integration.test.ts`。按 `ResourceTransfer` 的字段和回调接入。
- [x] Baseline：按 B 留下 U02/before，观察从服务端确认点重传。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：先查询 C36 再续传，切换资源版本并重连，比对最终授权引用。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：已确认分块不重写，旧事项继续读取原版本。
- [x] Unit：FM-058-TC-03，按 T 使用 `tests/core/application/pa-resource-transfer.integration.test.ts`。已确认分块不重写，旧事项继续读取原版本。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-058-TC-05。合成 Prompt 和 Skill 分块后断线，查 C36 再续传。完成前不装配，成功后查回原引用及授权。 记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测重传字节数、确认偏移单调性及传输峰值内存。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 检查 U02/after。
- [x] Commit/PR：FM-058-U02「从服务端确认点重传」关联 FM-058，常规，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-material-upload.integration.test.ts`。核对 [`tests/core/application/cloud-material-upload.integration.test.ts`](../../../tests/core/application/cloud-material-upload.integration.test.ts#L21) 的 `cloud material chunks preserve original bytes, versions and one receipt across a retry and reopen`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/core/application/pa-resource-transfer.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/pa-resource-transfer.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 合成 Prompt 和 Skill 分块后断线，查 C36 再续传。完成前不装配，成功后查回原引用及授权。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察重传字节数、确认偏移单调性及传输峰值内存。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-material-upload.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：同名两版本的 Prompt 与 Skill、分块传输中断和越界路径。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-058/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。Docker 引擎与 PG 尚无本版实机通过证据。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-058/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-058-TC-01 | FM-058-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「cloud material chunks preserve original bytes, versions and one receipt across a retry and reopen」与当前入口，记录输入与原始结果 | 现象可归到 CloudResourceUpload 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-058-TC-01/` | 隔离验证，见记录 |
| FM-058-TC-02 | FM-058-AC-02 | U01 | Unit · T | 限定授权相对路径和版本，分开追加分块及发布引用，重复结束只查原结果 | 错误偏移及清单外路径拒绝，未完成不可装配 | 核对核对清单与偏移前后的输入、输出和对象数量 | `U01/FM-058-TC-02/` | 隔离验证，见记录 |
| FM-058-TC-03 | FM-058-AC-03 | U02 | Integration · T | 先查询 C36 再续传，切换资源版本并重连，比对最终授权引用 | 已确认分块不重写，旧事项继续读取原版本 | 核对从服务端确认点重传前后的输入、输出和对象数量 | `U02/FM-058-TC-03/` | 隔离验证，见记录 |
| FM-058-TC-04 | FM-058-AC-04 | U02 | Regression · T | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | 只读原始资源版本。路径越界、偏移错误、同名异版或依赖不可用不得宣告完成。 | 禁止把未确认的效果当作可重试失败 | `U02/FM-058-TC-04/` | 隔离验证，见记录 |
| FM-058-TC-05 | FM-058-AC-05 | U02 | Live · L | 合成 Prompt 和 Skill 分块后断线，查 C36 再续传。完成前不装配，成功后查回原引用及授权。 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | `U02/FM-058-TC-05/` | 隔离验证，见记录 |
| FM-058-TC-06 | FM-058-AC-06 | U02 | Performance · P | 重传字节数、确认偏移单调性及传输峰值内存。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U02/FM-058-TC-06/` | 隔离验证，见记录 |
| FM-058-TC-07 | FM-058-AC-07 | U01 | Contract · T | 核对 transfer(uploadId:Key, ref:Key, version:Key, offset:Rev, bytes:Binary) → {confirmedOffset:Rev, imported:Bool} 的输入类型与响应分支。在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | 只追加已授权清单内的下一段。重连以服务端确认的偏移和资源版本为准，桌面本地会话不代表发布成功。中断后原确认偏移不得回退。 | 错误不能绕过 资源传输负责人 的写入边界 | `U01/FM-058-TC-07/` | 隔离验证，见记录 |
| FM-058-TC-08 | FM-058-AC-08 | U02 | UI · T | 资源续传：resumeUpload，另触发取消或失权 | 从确认偏移继续，改版资源不得覆盖原身份 | 传输面板持有已确认字节，退出回收打开文件，不自动续写 | `U02/FM-058-TC-08/` | 隔离验证，见记录 |
| FM-058-TC-09 | FM-058-AC-08 | U02 | Live · L | 用真实终端复核 ResourceTransfer，记录对照变体、焦点、回退和重连 | C34–37 先查偏移后继续，确认发布再更新状态。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U02/FM-058-TC-09/` | 隔离验证，见记录 |
| FM-058-TC-10 | FM-058-AC-09 | U02 | Contract · L | C34 cloud_resource_begin。自托管 · 核对 Prompt 或 Skill 的 kind、id、version 与清单字节 | 同名不同版本不能静默替换，依赖不可用不能假报可用 | 再试错权限或重复调用，不得越权或新增重复效果 | `U02/FM-058-TC-10/` | 隔离验证，见记录 |
| FM-058-TC-11 | FM-058-AC-10 | U02 | Contract · L | C35 cloud_resource_append。自托管 · 按已授权清单内相对路径、偏移和分块写入 | 越界、清单外和目录穿越路径均拒绝 | 再试错权限或重复调用，不得越权或新增重复效果 | `U02/FM-058-TC-11/` | 隔离验证，见记录 |
| FM-058-TC-12 | FM-058-AC-11 | U02 | Contract · L | C36 cloud_resource_status。自托管 · 读取资源上传进度及已完成凭证 | 断点重连不重新选择最新版本 | 再试错权限或重复调用，不得越权或新增重复效果 | `U02/FM-058-TC-12/` | 隔离验证，见记录 |
| FM-058-TC-13 | FM-058-AC-12 | U02 | Contract · L | C37 cloud_resource_finish。自托管 · 完成校验，发布原 ref 并授予该工作区使用 | 已使用的旧包仍按原版本读取，缺失时阻断 | 再试错权限或重复调用，不得越权或新增重复效果 | `U02/FM-058-TC-13/` | 隔离验证，见记录 |
| FM-058-TC-14 | FM-058-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「核对清单与偏移」的输入，保留原调用与目标身份 | 错误偏移及清单外路径拒绝，未完成不可装配 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-058-TC-14/` | 隔离验证，见记录 |
| FM-058-TC-15 | FM-058-AC-01 | U02 | Regression · R | 从基线入口重新驱动：沿用 C34–37 的受权清单。桌面保存本机进度，Authority 保存工作区内的分块、确认偏移和导入回执。分块落盘与授权发布分别核验。 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U02/FM-058-TC-15/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-058-AC-01 | B · TC-01、R · TC-15 | 资源交接的可核验结果。在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | `U01/FM-058-TC-01/` | 隔离验证，见记录 |
| FM-058-AC-02 | T · TC-02、L · TC-14 | 错误偏移及清单外路径拒绝，未完成不可装配 | `U01/FM-058-TC-02/` | 隔离验证，见记录 |
| FM-058-AC-03 | T · TC-03 | 已确认分块不重写，旧事项继续读取原版本 | `U02/FM-058-TC-03/` | 隔离验证，见记录 |
| FM-058-AC-04 | T · TC-04 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | `U02/FM-058-TC-04/` | 隔离验证，见记录 |
| FM-058-AC-05 | L · TC-05 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 只追加已授权清单内的下一段。重连以服务端确认的偏移和资源版本为准，桌面本地会话不代表发布成功。中断后原确认偏移不得回退。 | `U02/FM-058-TC-05/` | 隔离验证，见记录 |
| FM-058-AC-06 | P · TC-06 | 在原业务约束内测量重传字节数、确认偏移单调性及传输峰值内存，对比同场景基线。 | `U02/FM-058-TC-06/` | 隔离验证，见记录 |
| FM-058-AC-07 | T · TC-07 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | `U01/FM-058-TC-07/` | 隔离验证，见记录 |
| FM-058-AC-08 | T · TC-08、L · TC-09 | 从确认偏移继续，改版资源不得覆盖原身份 | `U02/FM-058-TC-08/` | 隔离验证，见记录 |
| FM-058-AC-09 | L · TC-10 | cloud_resource_begin · 同名不同版本不能静默替换，依赖不可用不能假报可用 | `U02/FM-058-TC-10/` | 隔离验证，见记录 |
| FM-058-AC-10 | L · TC-11 | cloud_resource_append · 越界、清单外和目录穿越路径均拒绝 | `U02/FM-058-TC-11/` | 隔离验证，见记录 |
| FM-058-AC-11 | L · TC-12 | cloud_resource_status · 断点重连不重新选择最新版本 | `U02/FM-058-TC-12/` | 隔离验证，见记录 |
| FM-058-AC-12 | L · TC-13 | cloud_resource_finish · 已使用的旧包仍按原版本读取，缺失时阻断 | `U02/FM-058-TC-13/` | 隔离验证，见记录 |

**本版回归。** 保留资源交接的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：资源续传。核对 `transfer`  的入口、失败状态及验证接缝。
- 外环触发：W4 或大功能收口。[FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) 汇总，单列 `docs/verification/issue-FM-058/outer-loop/`。27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-027](../../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)、[FM-060](../../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 资源交接结果不一致 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | 停用新上传，保留原版本引用、分块及确认状态。仅按原清单恢复，不能改发最新版 | 回放原输入，确认在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 |
| 上下游不兼容 | transfer 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 资源续传交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 从确认偏移继续，改版资源不得覆盖原身份 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

停用新上传，保留原版本引用、分块及确认状态。仅按原清单恢复，不能改发最新版。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。G5 批次。
- 停止：M1 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
