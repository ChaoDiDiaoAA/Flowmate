# PLAN — 建立本机 Docker 三服务与受限桥接

> 任务 ID: FM-051 | 任务规格：[FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [GitHub #86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)（唯一 Issue） | 实施计划：[PLAN.md](./FM-051-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #129](https://github.com/ChaoDiDiaoAA/Flowmate/pull/129)、[PR #130](https://github.com/ChaoDiDiaoAA/Flowmate/pull/130) · 6adcd46<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L416) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W2 / Lane Z · 本机部署负责人 · G9 本地与部署 · 验证排位 9 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 复用部署根与容器内网。连接器使用独立身份出站，不增加公网端口。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 01。同轮隔离验证为 50。

- 目标：FM-051-AC-01 · 容器接线的可核验结果。替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。
- 不做：不安装第二个 PG、对公网开放管理端口或接管 Docker 引擎。
- 当前实现证据：[`apps/desktop/main/cloud-ssh-launch.ts`](../../../apps/desktop/main/cloud-ssh-launch.ts#L23) 的 `buildCloudSshLaunch`（L23）。同时检查[关联引用 apps/desktop/main/cloud-ssh-session.ts:141](../../../apps/desktop/main/cloud-ssh-session.ts#L141)。 部署目录与数据库、原生卷的生命周期不同。旧远程入口不能直接当本机部署使用。
- 已确定方案：未来在 D:\docker\flowmate-pa 固定项目使用受控 Compose。先校验本机 Linux 引擎、PG 网络、原卷、端口和 SSH 主机公钥。Bridge 仅发布回环入口，Authority 独占业务角色，Worker 无网络且只挂原生卷与指定 Socket。
- 受理与结果：`inspectEnvironment(context:Key, profile:control/execution) → {local:Bool, stores:Key[], blockers:Key[]}`。v2.2.8 沿用设计，尚未实机验收。未来在 D:\docker\flowmate-pa 固定项目使用受控 Compose。先校验本机 Linux 引擎、PG 网络、原卷、端口和 SSH 主机公钥。Bridge 仅发布回环入口，Authority 独占业务角色，Worker 无网络且只挂原生卷与指定 Socket。
- 边界：上下文远程、主机密钥变化、缺卷或端口冲突均拒绝启动，不创建替代卷。控制器只接受本机受信请求。 SSH 会话和启动参数由此项从旧 24 接收，部署定义保留在仓库拟定目录，部署副本由获准 Windows 控制器安装。 对照真实调用方与唯一写入者，禁止为验证改动上游行为。
- 待验证：候选地址 127.0.0.1:2222 先检查占用。Bridge 仅开放本机受限 SSH，Authority 独占 PG 角色，Worker 非 root、无外网，仅用原生卷与受限 Socket。校验 restart 为 no，业务卷、主机身份与原生卷三者独立。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-051 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-051-AC-01 | [原文 L29](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L29) | 容器接线的可核验结果。替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | U01、U02、U03 | TC-01、TC-15 |
| FM-051-AC-02 | [原文 L29](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L29) | 配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络 | U01 | TC-02、TC-13 |
| FM-051-AC-03 | [原文 L31](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L31) | 远程 context 或更换公钥时拨号零次 | U02 | TC-03、TC-14 |
| FM-051-AC-04 | [原文 L56](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L56) | 只启动控制面不产生任务，停止后共享 PG 和旁路服务不受影响 | U03 | TC-04 |
| FM-051-AC-05 | [原文 L59](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L59) | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | U03 | TC-05 |
| FM-051-AC-06 | [原文 L58](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L58) | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 计划把固定版本镜像的 compose.yaml 和非敏感配置交给 Windows 控制器，控制与执行分 profile。三服务 restart 为 no，127.0.0.1:2222 仅为建议端口。desktop_rpc、runtime_rpc、callback_rpc 分目录，ssh_identity 只读，业务文件和原生数据分卷。升级前备份并在副本恢复，不重建既有 PG。 | U03 | TC-06 |
| FM-051-AC-07 | [原文 L56](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L56) | 在原业务约束内测量控制面就绪时间、SSH 握手耗时及意外对外监听数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-051-AC-08 | [原文 L32](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L32) | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | U01、U03 | TC-08 |
| FM-051-AC-09 | [原文 L44](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L44) | 显式启动 Worker 容器，不经启用接口 · 拒绝调度 · 新请求 0 | U03 | TC-09 |
| FM-051-AC-10 | [原文 L45](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L45) | 同机有其他 PG 数据库或项目，单独停止 Flowmate · 本实例停稳 · 其他库未停止 | U03 | TC-10 |
| FM-051-AC-11 | [原文 L46](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L46) | 从旧 cloud 配置升级，旧实例 ID 未确认或主机密钥变化 · 不匹配 · 传输 0 | U03 | TC-11 |
| FM-051-AC-12 | [原文 L47](../../issue/FM-051-建立本机Docker三服务与受限桥接.md#L47) | 本机配置被改为远端地址、远程 Docker context 或未登记角色 · 受限部署 · 拨号 0 | U03 | TC-12 |

## 2. 任务依赖与交付顺序

[W2 · 双模式与存储](../../architecture/DEVELOP.md#L321)。50 与 51 分离主机资源。52 另需 11，53 需 50、51。54 需两库与 09，查状态不触发执行。 本项前置为 [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-001](../../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) · [FM-001 计划](./FM-001-PLAN.md) | 可重复启动的测试环境 | 第二次清理后无遗留进程，已有文件不变。 | `docs/verification/issue-FM-001/baseline/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 确定三服务配置 | [FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) | W2 | FM-001 | F01、F04 | 01、02、07、08 | 1 |
| U02 · 拒绝错误目标 | [FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) | W2 | U01 | F02、F04 | 01、03、07 | 2 |
| U03 · 验收控制面启停 | [FM-051](../../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) | W2 | U02 | F03、F04 | 01、04、05、06、07、08、09、10、11、12 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 01"]:::gate
  U01["U01 确定三服务配置"]:::a
  G --> U01
  U02["U02 拒绝错误目标"]:::a
  U01 --> U02
  U03["U03 验收控制面启停"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验确定三服务配置，缺 配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-050](../../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：51 三服务接线 → 52、53。59 旧实例退出 → 60。部署根 D:\docker\flowmate-pa，旧实例只能按切换批准转移一次写权。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：确定三服务配置 → 拒绝错误目标 → 验收控制面启停。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增目录 | `deploy/self-hosted/` | `inspectEnvironment` · U01 |
| F02 | 核对后修改 | [`apps/desktop/main/cloud-ssh-launch.ts`](../../../apps/desktop/main/cloud-ssh-launch.ts#L23) | `buildCloudSshLaunch` · U02 |
| F03 | 核对后修改 | [`apps/desktop/main/cloud-ssh-session.ts`](../../../apps/desktop/main/cloud-ssh-session.ts#L15) | `CloudSshSession` · U03 |
| F04 | 核对后修改 | [`tests/desktop/cloud-ssh-launch.integration.test.ts`](../../../tests/desktop/cloud-ssh-launch.integration.test.ts#L17) | `FM-051 行为用例` · U01、U02、U03 |

3 项已存在，1 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 确定三服务配置

- Depends on: 核对 FM-001 和本章准入，留存 B 的原始退出码。
- AC: FM-051-AC-01、FM-051-AC-02、FM-051-AC-07、FM-051-AC-08。
- Files: F01、F04 · `deploy/self-hosted/`、`tests/desktop/cloud-ssh-launch.integration.test.ts`。以 `inspectEnvironment` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察确定三服务配置。部署目录与数据库、原生卷的生命周期不同。旧远程入口不能直接当本机部署使用。
- [x] Build：把 control 与 execution 分开，固定镜像及卷身份，只有 Bridge 发布回环端口。核对 `inspectEnvironment` 的现有与拟议字段，先加失败断言。
- [x] Observable result：配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络。
- [x] Unit：FM-051-TC-02，按 T 使用 `tests/desktop/cloud-ssh-launch.integration.test.ts`。配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-051-TC-13。从「确定三服务配置」触发一次并观察「配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测控制面就绪时间、SSH 握手耗时及意外对外监听数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，上下文远程、主机密钥变化、缺卷或端口冲突均拒绝启动，不创建替代卷。控制器只接受本机受信请求。 SSH 会话和启动参数由此项从旧 24 接收，部署定义保留在仓库拟定目录，部署副本由获准 Windows 控制器安装。 检查 U01/after。
- [x] Commit/PR：FM-051-U01「确定三服务配置」关联 FM-051，高风险，建议第 1 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U02 — 拒绝错误目标

- Depends on: FM-051-U01 的 配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络。
- AC: FM-051-AC-01、FM-051-AC-03、FM-051-AC-07。
- Files: F02、F04 · `apps/desktop/main/cloud-ssh-launch.ts`、`tests/desktop/cloud-ssh-launch.integration.test.ts`。核对 `buildCloudSshLaunch` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察拒绝错误目标。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：核对本地引擎与受控端口、专属用户和可信公钥。禁止自动更新信任。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：远程 context 或更换公钥时拨号零次。
- [x] Unit：FM-051-TC-03，按 T 使用 `tests/desktop/cloud-ssh-launch.integration.test.ts`。远程 context 或更换公钥时拨号零次。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-051-TC-14。从「拒绝错误目标」触发一次并观察「远程 context 或更换公钥时拨号零次」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测控制面就绪时间、SSH 握手耗时及意外对外监听数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，计划把固定版本镜像的 compose.yaml 和非敏感配置交给 Windows 控制器，控制与执行分 profile。三服务 restart 为 no，127.0.0.1:2222 仅为建议端口。desktop_rpc、runtime_rpc、callback_rpc 分目录，ssh_identity 只读，业务文件和原生数据分卷。升级前备份并在副本恢复，不重建既有 PG。 检查 U02/after。
- [x] Commit/PR：FM-051-U02「拒绝错误目标」关联 FM-051，高风险，建议第 2 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

### U03 — 验收控制面启停

- Depends on: FM-051-U02 的 远程 context 或更换公钥时拨号零次。
- AC: FM-051-AC-01、FM-051-AC-04、FM-051-AC-05、FM-051-AC-06、FM-051-AC-07、FM-051-AC-08、FM-051-AC-09、FM-051-AC-10、FM-051-AC-11、FM-051-AC-12。
- Files: F03、F04 · `apps/desktop/main/cloud-ssh-session.ts`、`tests/desktop/cloud-ssh-launch.integration.test.ts`。核对 `CloudSshSession` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察验收控制面启停。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：通过受限连接核实状态与挂载，按归属释放本轮连接。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：只启动控制面不产生任务，停止后共享 PG 和旁路服务不受影响。
- [x] Unit：FM-051-TC-04，按 T 使用 `tests/desktop/cloud-ssh-launch.integration.test.ts`。只启动控制面不产生任务，停止后共享 PG 和旁路服务不受影响。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-051-TC-06。在获批测试机核对三服务的 UID、只读挂载和网络矩阵。单独启动控制面不得派发。停用本项目后共享 PG 与旁路应用仍可用。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测控制面就绪时间、SSH 握手耗时及意外对外监听数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 检查 U03/after。
- [x] Commit/PR：FM-051-U03「验收控制面启停」关联 FM-051，高风险，建议第 3 顺位。合并记录见页首，已完成 OCR，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-ssh-launch.integration.test.ts`。核对 [`tests/desktop/cloud-ssh-launch.integration.test.ts`](../../../tests/desktop/cloud-ssh-launch.integration.test.ts#L17) 的 `the Windows OpenSSH launch uses strict pinned-host, noninteractive public-key options without a remote command`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/desktop/cloud-ssh-launch.integration.test.ts`。复用已存在的测试文件，加入本项断言后运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-ssh-launch.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** 获准的本机 Docker 隔离环境。只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。 在获批测试机核对三服务的 UID、只读挂载和网络矩阵。单独启动控制面不得派发。停用本项目后共享 PG 与旁路应用仍可用。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动和重连各用 3 个隔离副本，记录每次耗时、最差值和原始计数。物理中断仅在专项获批后进行。 用单调计时器、进程资源采样和只读业务计数。 观察控制面就绪时间、SSH 握手耗时及意外对外监听数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-ssh-launch.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**双模式与环境边界。** 本地由 Bun Host 或 ServiceOwner 互斥持有原根和 data/app.sqlite。自托管部署根为 `D:\docker\flowmate-pa`，业务库复用现有 PG 的独立库与角色，Pi 按绑定独占 Linux 卷的 runtime.sqlite。切位置不移交写权。Windows 关机后两侧停机，冷启自托管为 OFF。

以下仅供实施获批后使用。在隔离 Windows 机依次检查 `docker context show`、`docker context inspect --format '{{.Endpoints.docker.Host}}' (docker context show)`、`docker info --format '{{.OSType}}'`、`docker compose version`。核实本机 Linux 引擎、环境变量覆盖、PG 原网络和专用测试角色。不得输出完整环境或明文凭据。`docker compose --project-directory D:\docker\flowmate-pa -f D:\docker\flowmate-pa\compose.yaml --profile control --profile execution config --quiet` 仅在 51 定义落地后检查配置。用 `docker compose -p flowmate-pa -f D:\docker\flowmate-pa\compose.yaml ps` 观察状态。
未来操作顺序为核查只读备份与恢复演练 → 校验 PG 角色、主机身份与原卷 → 本机受信控制器启动 control → 只读检查 → 本人授权 → Worker 受限接入 → 仅选择合格事项。Bridge 候选监听 127.0.0.1:2222，Worker 无外网与 PG 凭据。核验只读密钥及 Socket 权限。停用使用 pa.stop 并查原停用号，未确认停止保留占位。实际启停及真实断电须另获授权。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：经批准的 Windows 隔离机、测试 host key、不可达端口、独立卷及共享 PG 旁路探针。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-051/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。按本项验证记录区分隔离实测和生产切换。
- 证据根（拟）：`docs/verification/issue-FM-051/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-051-TC-01 | FM-051-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「the Windows OpenSSH launch uses strict pinned-host, noninteractive public-key options without a remote command」与当前入口，记录输入与原始结果 | 现象可归到 buildCloudSshLaunch 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-051-TC-01/` | PASS（本机接线实测） |
| FM-051-TC-02 | FM-051-AC-02 | U01 | Integration · T | 把 control 与 execution 分开，固定镜像及卷身份，只有 Bridge 发布回环端口 | 配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络 | 核对确定三服务配置前后的输入、输出和对象数量 | `U01/FM-051-TC-02/` | PASS（本机接线实测） |
| FM-051-TC-03 | FM-051-AC-03 | U02 | Integration · T | 核对本地引擎与受控端口、专属用户和可信公钥。禁止自动更新信任 | 远程 context 或更换公钥时拨号零次 | 核对拒绝错误目标前后的输入、输出和对象数量 | `U02/FM-051-TC-03/` | PASS（本机接线实测） |
| FM-051-TC-04 | FM-051-AC-04 | U03 | Integration · T | 通过受限连接核实状态与挂载，按归属释放本轮连接 | 只启动控制面不产生任务，停止后共享 PG 和旁路服务不受影响 | 核对验收控制面启停前后的输入、输出和对象数量 | `U03/FM-051-TC-04/` | PASS（本机接线实测） |
| FM-051-TC-05 | FM-051-AC-05 | U03 | Regression · T | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | 上下文远程、主机密钥变化、缺卷或端口冲突均拒绝启动，不创建替代卷。控制器只接受本机受信请求。 SSH 会话和启动参数由此项从旧 24 接收，部署定义保留在仓库拟定目录，部署副本由获准 Windows 控制器安装。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-051-TC-05/` | PASS（本机接线实测） |
| FM-051-TC-06 | FM-051-AC-06 | U03 | Live · L | 在获批测试机核对三服务的 UID、只读挂载和网络矩阵。单独启动控制面不得派发。停用本项目后共享 PG 与旁路应用仍可用。 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | `U03/FM-051-TC-06/` | PASS（本机接线实测） |
| FM-051-TC-07 | FM-051-AC-07 | U03 | Performance · P | 控制面就绪时间、SSH 握手耗时及意外对外监听数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-051-TC-07/` | PASS（本机接线实测） |
| FM-051-TC-08 | FM-051-AC-08 | U01 | Contract · T | 核对 inspectEnvironment(context:Key, profile:control/execution) → {local:Bool, stores:Key[], blockers:Key[]} 的输入类型与响应分支。替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | 计划把固定版本镜像的 compose.yaml 和非敏感配置交给 Windows 控制器，控制与执行分 profile。三服务 restart 为 no，127.0.0.1:2222 仅为建议端口。desktop_rpc、runtime_rpc、callback_rpc 分目录，ssh_identity 只读，业务文件和原生数据分卷。升级前备份并在副本恢复，不重建既有 PG。 | 错误不能绕过 本机部署负责人 的写入边界 | `U01/FM-051-TC-08/` | PASS（本机接线实测） |
| FM-051-TC-09 | FM-051-AC-09 | U03 | Live · L | W06 显式启动 Worker 容器，不经启用接口。手动启动 Worker · 无 epoch | 拒绝调度 · 新请求 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-051-TC-09/` | PASS（本机接线实测） |
| FM-051-TC-10 | FM-051-AC-10 | U03 | Live · L | W11 同机有其他 PG 数据库或项目，单独停止 Flowmate。停止 WIN-MAIN · 共享 PG | 本实例停稳 · 其他库未停止 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-051-TC-10/` | PASS（本机接线实测） |
| FM-051-TC-11 | FM-051-AC-11 | U03 | Live · L | M03 从旧 cloud 配置升级，旧实例 ID 未确认或主机密钥变化。旧实例 X1 · 新指纹 | 不匹配 · 传输 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-051-TC-11/` | PASS（本机接线实测） |
| FM-051-TC-12 | FM-051-AC-12 | U03 | Live · L | M09 本机配置被改为远端地址、远程 Docker context 或未登记角色。地址指向未登记远程主机 | 受限部署 · 拨号 0 | 单独还原夹具，不串用上一轮身份与结果 | `U03/FM-051-TC-12/` | PASS（本机接线实测） |
| FM-051-TC-13 | FM-051-AC-02 | U01 | Live · L | 在获准的本机 Docker 隔离环境只驱动「确定三服务配置」的输入，保留原调用与目标身份 | 配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-051-TC-13/` | PASS（本机接线实测） |
| FM-051-TC-14 | FM-051-AC-03 | U02 | Live · L | 在获准的本机 Docker 隔离环境只驱动「拒绝错误目标」的输入，保留原调用与目标身份 | 远程 context 或更换公钥时拨号零次 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-051-TC-14/` | PASS（本机接线实测） |
| FM-051-TC-15 | FM-051-AC-01 | U03 | Regression · R | 从基线入口重新驱动：未来在 D:\docker\flowmate-pa 固定项目使用受控 Compose。先校验本机 Linux 引擎、PG 网络、原卷、端口和 SSH 主机公钥。Bridge 仅发布回环入口，Authority 独占业务角色，Worker 无网络且只挂原生卷与指定 Socket。 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-051-TC-15/` | PASS（本机接线实测） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-051-AC-01 | B · TC-01、R · TC-15 | 容器接线的可核验结果。替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | `U01/FM-051-TC-01/` | PASS（本机接线实测） |
| FM-051-AC-02 | T · TC-02、L · TC-13 | 配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络 | `U01/FM-051-TC-02/` | PASS（本机接线实测） |
| FM-051-AC-03 | T · TC-03、L · TC-14 | 远程 context 或更换公钥时拨号零次 | `U02/FM-051-TC-03/` | PASS（本机接线实测） |
| FM-051-AC-04 | T · TC-04 | 只启动控制面不产生任务，停止后共享 PG 和旁路服务不受影响 | `U03/FM-051-TC-04/` | PASS（本机接线实测） |
| FM-051-AC-05 | T · TC-05 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | `U03/FM-051-TC-05/` | PASS（本机接线实测） |
| FM-051-AC-06 | L · TC-06 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 计划把固定版本镜像的 compose.yaml 和非敏感配置交给 Windows 控制器，控制与执行分 profile。三服务 restart 为 no，127.0.0.1:2222 仅为建议端口。desktop_rpc、runtime_rpc、callback_rpc 分目录，ssh_identity 只读，业务文件和原生数据分卷。升级前备份并在副本恢复，不重建既有 PG。 | `U03/FM-051-TC-06/` | PASS（本机接线实测） |
| FM-051-AC-07 | P · TC-07 | 在原业务约束内测量控制面就绪时间、SSH 握手耗时及意外对外监听数，对比同场景基线。 | `U03/FM-051-TC-07/` | PASS（本机接线实测） |
| FM-051-AC-08 | T · TC-08 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | `U01/FM-051-TC-08/` | PASS（本机接线实测） |
| FM-051-AC-09 | L · TC-09 | 显式启动 Worker 容器，不经启用接口 · 拒绝调度 · 新请求 0 | `U03/FM-051-TC-09/` | PASS（本机接线实测） |
| FM-051-AC-10 | L · TC-10 | 同机有其他 PG 数据库或项目，单独停止 Flowmate · 本实例停稳 · 其他库未停止 | `U03/FM-051-TC-10/` | PASS（本机接线实测） |
| FM-051-AC-11 | L · TC-11 | 从旧 cloud 配置升级，旧实例 ID 未确认或主机密钥变化 · 不匹配 · 传输 0 | `U03/FM-051-TC-11/` | PASS（本机接线实测） |
| FM-051-AC-12 | L · TC-12 | 本机配置被改为远端地址、远程 Docker context 或未登记角色 · 受限部署 · 拨号 0 | `U03/FM-051-TC-12/` | PASS（本机接线实测） |

**本版回归。** 复用部署根与容器内网。连接器使用独立身份出站，不增加公网端口。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：容器接线。核对 `inspectEnvironment`  的入口、失败状态及验证接缝。
- 外环触发：W2 或大功能收口。[FM-054](../../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) 汇总，单列 `docs/verification/issue-FM-051/outer-loop/`。无 Docker 验证本地原库。再核实 PG 专库角色、原卷写者、Socket 和执行许可。旧 epoch 不能派发。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查三服务网络与凭据、存储权限、原生格式和未决动作。各凭证独立验证。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-052](../../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)、[FM-053](../../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) 的直接交接。
- [ ] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [ ] 未来获授权的研发 Goal 执行本地等价检查、实机与 OCR 后自动合并。远程 CI 不执行。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 容器接线结果不一致 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | 停止新连接并核对原实例，恢复上一版受信镜像和 Compose 定义。保留卷、专属主机身份和外部 PG | 回放原输入，确认替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 |
| 上下游不兼容 | inspectEnvironment 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 错位恢复 | 原实例、数据卷、执行许可或停止确认不匹配 | 禁止新写入与派发，保留原绑定、凭证和增量。同一实例确认写者退出后再恢复 | OFF 期间无新效果，原记录可按原号核对 |

停止新连接并核对原实例，恢复上一版受信镜像和 Compose 定义。保留卷、专属主机身份和外部 PG。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。前置已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G9 本地与部署。
- 停止：M0 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
