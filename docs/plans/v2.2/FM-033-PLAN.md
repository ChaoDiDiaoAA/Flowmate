# PLAN — 保持 Native 与 OpenViking 的原绑定并验证撤权

> 任务 ID: FM-033 | 任务规格：[FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [GitHub #68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68)（唯一 Issue） | 实施计划：[PLAN.md](./FM-033-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #173](https://github.com/ChaoDiDiaoAA/Flowmate/pull/173) · f408df8<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L453) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M2 / W5 / Lane W · 工作区与记忆负责人 · 随 W5 汇合（FM-037） · 验证排位 31 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 外部记忆检索不得跨租户读取审批意见与员工映射。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 32。同轮隔离验证为 36。

- 目标：FM-033-AC-01 · 可证明隔离的外部记忆路径。在撤权与断线窗口内无越权注入、无全局回退。
- 不做：不共用自托管与本机密钥、默认迁移历史、部署第三方生产服务。
- 当前实现证据：[`packages/core/src/openviking/runtime.ts`](../../../packages/core/src/openviking/runtime.ts#L47) 的 `createMemoryRuntime`（L47）。同时检查[关联引用 apps/composition.ts:131](../../../apps/composition.ts#L131)。 演示切换引擎只改显示。真实接入需证明本机与自托管账号隔离，旧 Session 和 Work 不随默认值切换。
- 已确定方案：复用现有凭据与原始绑定。服务端将目录映射到受限命名空间，比较范围前置过滤与召回后复查，实际注入必须同时满足范围和最新来源授权。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。
- 受理与结果：`updatePolicy(folderId:Id, rev:Rev, providerForNewSessions:Engine) → {rev:Rev}`。拟议端口，非已实现声明。Native 和 OpenViking 由可信端映射实际账号与目录命名空间。策略版本只影响有效控制和新绑定，既有运行与会话保留原引擎。
- 边界：连接不可用或无法证明隔离时停止召回，禁止全局回退。未获迁移授权不得上传旧历史。凭据只在可信宿主使用。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：授权撤销必须在取正文与模型注入前各生效一次。真实外部引擎不可达时记录受阻，不能退回全局检索或使用生产凭据。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，已按全量研发 Goal 授权实施。验收编号在本文件内建立，表中的 U、TC 均以 FM-033 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-033-AC-01 | [原文 L28](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L28) | 可证明隔离的外部记忆路径。在撤权与断线窗口内无越权注入、无全局回退。 | U01、U02、U03 | TC-01、TC-19 |
| FM-033-AC-02 | [原文 L28](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L28) | 检索后撤权仍不能注入，不给其他命名空间结果 | U01 | TC-02、TC-17 |
| FM-033-AC-03 | [原文 L30](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L30) | 断线返回不可用，不全局回退或私自上传旧历史 | U02 | TC-03、TC-18 |
| FM-033-AC-04 | [原文 L81](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L81) | 旧会话仍查原实例，暂停后个人输入无旧偏好 | U03 | TC-04 |
| FM-033-AC-05 | [原文 L84](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L84) | 使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。 | U03 | TC-05 |
| FM-033-AC-06 | [原文 L83](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L83) | 在撤权与断线窗口内无越权注入、无全局回退。 原绑定保持到显式授权迁移。新配置不改变旧 Session 和 Work 的目标实例。 | U03 | TC-06 |
| FM-033-AC-07 | [原文 L68](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L68) | 在原业务约束内测量按引擎统计命中率、召回 p95、撤权后误注入数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-033-AC-08 | [原文 L31](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L31) | 断开外部服务后不得全局回退。新会话采用新设置，旧会话保持原绑定且不得注入已撤权来源。 | U01、U02、U03 | TC-08、TC-15、TC-16 |
| FM-033-AC-09 | [原文 L71](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L71) | 更改默认仅作用于新绑定，故障不降级到全局空间 | U03 | TC-09、TC-10 |
| FM-033-AC-10 | [原文 L48](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L48) | 获取策略。仅公开策略，不返回服务凭据 | U02、U03 | TC-11、TC-12 |
| FM-033-AC-11 | [原文 L49](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L49) | 变更策略。至少一项，暂停立即阻断。旧会话引擎不变 | U02、U03 | TC-13、TC-14 |

**前端交接 · 桌面、B 端 · 记忆引擎设置**

- 组件化。拟用 `MemoryBinding(current:Engine, revision:Rev, changeDefault)`。设置页按引擎隔离诊断，取消旧端点请求。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/desktop/renderer/src/openviking-management.tsx、apps/web/src/memory-policy/。Electron 复用 bun run dev 与 bun run build:desktop。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-033.01、FM-033.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。
- 性能。断网多次切入，核对请求超时与残留重试。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/workspace/memory-provider-scope.integration.test.ts` 中断言更改默认仅作用于新绑定，故障不降级到全局空间。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。无设计访问权时单列 Figma 待验。 1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md#L46)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-033.01 获取策略 | `GET /api/v1/me/folders/{folderId}/memory-policy` | 本人 · — | `-` | `200 enabled:Bool allowRecall:Bool providerForNewSessions:Engine rev:Rev` |
| FM-033.02 变更策略 | `PATCH /api/v1/me/folders/{folderId}/memory-policy` | 本人 · K+V | `enabled?:Bool allowRecall?:Bool providerForNewSessions?:Engine` | `200 enabled:Bool allowRecall:Bool providerForNewSessions:Engine rev:Rev` |

## 2. 任务依赖与交付顺序

[W5 · 会话与研究](../../architecture/DEVELOP.md#L324)。29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 本项前置为 [FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-032](../../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) · [FM-032 计划](./FM-032-PLAN.md) | 确认后生效的目录偏好 | 同目录新会话只能得到获准偏好，检查点和原文不跨会话。 | `docs/verification/issue-FM-032/live/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 核验来源和命名空间 | [FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) | W5 | FM-032 | F01、F03、F05、F08 | 01、02、07、08 | 1 |
| U02 · 隔离策略修订 | [FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) | W5 | U01 | F02、F06、F08 | 01、03、07、08、10、11 | 2 |
| U03 · 验证策略界面 | [FM-033](../../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) | W5 | U02 | F04、F07、F08 | 01、04、05、06、07、08、09、10、11 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 32"]:::gate
  U01["U01 核验来源和命名空间"]:::a
  G --> U01
  U02["U02 隔离策略修订"]:::a
  U01 --> U02
  U03["U03 验证策略界面"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验核验来源和命名空间，缺 检索后撤权仍不能注入，不给其他命名空间结果 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-036](../../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：28 目录 → 29、30 会话、32–34 偏好与清理 → 49。双用户、隔离的 Native 库及 OpenViking 空间。不改团队原件。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：核验来源和命名空间 → 隔离策略修订 → 验证策略界面。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 核对后修改 | [`packages/core/src/openviking/runtime.ts`](../../../packages/core/src/openviking/runtime.ts#L47) | `createMemoryRuntime` · U01 |
| F02 | 核对后修改 | [`packages/core/src/openviking/manager.ts`](../../../packages/core/src/openviking/manager.ts#L12) | `createMemoryManager` · U02 |
| F03 | 核对后修改 | [`packages/core/src/openviking/privacy.ts`](../../../packages/core/src/openviking/privacy.ts#L2) | `hasCredentialMarker` · U01 |
| F04 | 核对后修改 | [`apps/desktop/renderer/src/openviking-management.tsx`](../../../apps/desktop/renderer/src/openviking-management.tsx#L200) | `OpenVikingManagementPanel` · U03 |
| F05 | 核对后修改 | [`apps/cloud-openviking-authority.ts`](../../../apps/cloud-openviking-authority.ts#L52) | `createCloudOpenVikingManagementHandler` · U01 |
| F06 | 拟新增目录 | `apps/web-api/src/memory-policy/` | `updatePolicy` · U02 |
| F07 | 拟新增目录 | `apps/web/src/memory-policy/` | `MemoryBinding` · U03 |
| F08 | 拟新增文件 | `tests/workspace/memory-provider-scope.integration.test.ts` | `FM-033 行为用例` · U01、U02、U03 |

5 项已存在，3 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 核验来源和命名空间

- Depends on: 核对 FM-032 和本章准入，留存 B 的原始退出码。
- AC: FM-033-AC-01、FM-033-AC-02、FM-033-AC-07、FM-033-AC-08。
- Files: F01、F03、F05、F08 · `packages/core/src/openviking/runtime.ts`、`packages/core/src/openviking/privacy.ts`、`apps/cloud-openviking-authority.ts`、`tests/workspace/memory-provider-scope.integration.test.ts`。核对 `createMemoryRuntime`、`hasCredentialMarker`、`createCloudOpenVikingManagementHandler` 的调用与返回。
- [x] Baseline：按 B 留下 U01/before，观察核验来源和命名空间。演示切换引擎只改显示。真实接入需证明本机与自托管账号隔离，旧 Session 和 Work 不随默认值切换。
- [x] Build：按原后端限定工作区和身份，取正文前复验来源并查凭据泄露。核对 `updatePolicy` 的现有与拟议字段，先加失败断言。
- [x] Observable result：检索后撤权仍不能注入，不给其他命名空间结果。
- [x] Unit：FM-033-TC-02，按 T 使用 `tests/workspace/memory-provider-scope.integration.test.ts`。检索后撤权仍不能注入，不给其他命名空间结果。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-033-TC-17。从「核验来源和命名空间」触发一次并观察「检索后撤权仍不能注入，不给其他命名空间结果」。记录 U01/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U01 前后，测按引擎统计命中率、召回 p95、撤权后误注入数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，连接不可用或无法证明隔离时停止召回，禁止全局回退。未获迁移授权不得上传旧历史。凭据只在可信宿主使用。 检查 U01/after。
- [x] Commit/PR：FM-033-U01「核验来源和命名空间」关联 FM-033，高风险，建议第 1 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U02 — 隔离策略修订

- Depends on: FM-033-U01 的 检索后撤权仍不能注入，不给其他命名空间结果。
- AC: FM-033-AC-01、FM-033-AC-03、FM-033-AC-07、FM-033-AC-08、FM-033-AC-10、FM-033-AC-11。
- Files: F02、F06、F08 · `packages/core/src/openviking/manager.ts`、`apps/web-api/src/memory-policy/`、`tests/workspace/memory-provider-scope.integration.test.ts`。核对 `createMemoryManager` 的调用与返回。
- [x] Baseline：按 B 留下 U02/before，观察隔离策略修订。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：仅对新建绑定采用新默认提供方，旧绑定保持原实例。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：断线返回不可用，不全局回退或私自上传旧历史。
- [x] Unit：FM-033-TC-03，按 T 使用 `tests/workspace/memory-provider-scope.integration.test.ts`。断线返回不可用，不全局回退或私自上传旧历史。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-033-TC-18。从「隔离策略修订」触发一次并观察「断线返回不可用，不全局回退或私自上传旧历史」。记录 U02/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U02 前后，测按引擎统计命中率、召回 p95、撤权后误注入数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，原绑定保持到显式授权迁移。新配置不改变旧 Session 和 Work 的目标实例。 检查 U02/after。
- [x] Commit/PR：FM-033-U02「隔离策略修订」关联 FM-033，高风险，建议第 2 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

### U03 — 验证策略界面

- Depends on: FM-033-U02 的 断线返回不可用，不全局回退或私自上传旧历史。
- AC: FM-033-AC-01、FM-033-AC-04、FM-033-AC-05、FM-033-AC-06、FM-033-AC-07、FM-033-AC-08、FM-033-AC-09、FM-033-AC-10、FM-033-AC-11。
- Files: F04、F07、F08 · `apps/desktop/renderer/src/openviking-management.tsx`、`apps/web/src/memory-policy/`、`tests/workspace/memory-provider-scope.integration.test.ts`。核对 `OpenVikingManagementPanel` 的调用与返回。
- [x] Baseline：按 B 留下 U03/before，观察验证策略界面。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：切换提供方时更新诊断状态，旧连接回包不得替换当前状态。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：旧会话仍查原实例，暂停后个人输入无旧偏好。
- [x] Unit：FM-033-TC-04，按 T 使用 `tests/workspace/memory-provider-scope.integration.test.ts`。旧会话仍查原实例，暂停后个人输入无旧偏好。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-033-TC-06。在获准的两个测试实例设置同名目录与不同偏好。切默认引擎并新建会话，检查旧绑定不变。检索后立即撤权，检查真实模型输入无旧偏好。列出各组命中、拒绝、时延与凭据脱敏结果。 记录 U03/live 下的操作和前后值。
- [ ] Perf：按 P 对照 U03 前后，测按引擎统计命中率、召回 p95、撤权后误注入数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。 检查 U03/after。
- [x] Commit/PR：FM-033-U03「验证策略界面」关联 FM-033，常规，建议第 3 顺位。已合并，见页首。OCR 已完成，远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/core/memory/openviking-service.integration.test.ts`。核对 [`tests/core/memory/openviking-service.integration.test.ts`](../../../tests/core/memory/openviking-service.integration.test.ts#L7) 的 `OpenViking recall uses the real SDK and excludes results outside the original owner`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/workspace/memory-provider-scope.integration.test.ts`。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/memory-provider-scope.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** Windows Electron、B 端财务 Web。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 在获准的两个测试实例设置同名目录与不同偏好。切默认引擎并新建会话，检查旧绑定不变。检索后立即撤权，检查真实模型输入无旧偏好。列出各组命中、拒绝、时延与凭据脱敏结果。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察按引擎统计命中率、召回 p95、撤权后误注入数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/memory/openviking-service.integration.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：Native 与两个隔离 OpenViking 实例、旧会话和新会话。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[实测范围及限制](../../verification/issue-FM-033/contracts/windows-20261227/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-033/live/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-033-TC-01 | FM-033-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「OpenViking recall uses the real SDK and excludes results outside the original owner」与当前入口，记录输入与原始结果 | 现象可归到 createMemoryRuntime 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-033-TC-01/` | 隔离验证，见记录 |
| FM-033-TC-02 | FM-033-AC-02 | U01 | Unit · T | 按原后端限定工作区和身份，取正文前复验来源并查凭据泄露 | 检索后撤权仍不能注入，不给其他命名空间结果 | 核对核验来源和命名空间前后的输入、输出和对象数量 | `U01/FM-033-TC-02/` | 隔离验证，见记录 |
| FM-033-TC-03 | FM-033-AC-03 | U02 | Integration · T | 仅对新建绑定采用新默认提供方，旧绑定保持原实例 | 断线返回不可用，不全局回退或私自上传旧历史 | 核对隔离策略修订前后的输入、输出和对象数量 | `U02/FM-033-TC-03/` | 隔离验证，见记录 |
| FM-033-TC-04 | FM-033-AC-04 | U03 | Integration · T | 切换提供方时更新诊断状态，旧连接回包不得替换当前状态 | 旧会话仍查原实例，暂停后个人输入无旧偏好 | 核对验证策略界面前后的输入、输出和对象数量 | `U03/FM-033-TC-04/` | 隔离验证，见记录 |
| FM-033-TC-05 | FM-033-AC-05 | U03 | Regression · T | 使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。 | 连接不可用或无法证明隔离时停止召回，禁止全局回退。未获迁移授权不得上传旧历史。凭据只在可信宿主使用。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-033-TC-05/` | 隔离验证，见记录 |
| FM-033-TC-06 | FM-033-AC-06 | U03 | Live · L | 在获准的两个测试实例设置同名目录与不同偏好。切默认引擎并新建会话，检查旧绑定不变。检索后立即撤权，检查真实模型输入无旧偏好。列出各组命中、拒绝、时延与凭据脱敏结果。 | 在撤权与断线窗口内无越权注入、无全局回退。 | 使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。 | `U03/FM-033-TC-06/` | 隔离验证，见记录 |
| FM-033-TC-07 | FM-033-AC-07 | U03 | Performance · P | 按引擎统计命中率、召回 p95、撤权后误注入数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-033-TC-07/` | 已测候选，对照待验 |
| FM-033-TC-08 | FM-033-AC-08 | U01 | Contract · T | 核对 updatePolicy(folderId:Id, rev:Rev, providerForNewSessions:Engine) → {rev:Rev} 的输入类型与响应分支。断开外部服务后不得全局回退。新会话采用新设置，旧会话保持原绑定且不得注入已撤权来源。 | 原绑定保持到显式授权迁移。新配置不改变旧 Session 和 Work 的目标实例。 | 错误不能绕过 工作区与记忆负责人 的写入边界 | `U01/FM-033-TC-08/` | 隔离验证，见记录 |
| FM-033-TC-09 | FM-033-AC-09 | U03 | UI · T | 记忆引擎设置：changeDefault，另触发取消或失权 | 更改默认仅作用于新绑定，故障不降级到全局空间 | 设置页按引擎隔离诊断，取消旧端点请求 | `U03/FM-033-TC-09/` | 隔离验证，见记录 |
| FM-033-TC-10 | FM-033-AC-09 | U03 | Live · L | 用真实终端复核 MemoryBinding，记录对照变体、焦点、回退和重连 | FM-033.01、FM-033.02。提交时禁止双击，受理、待查与最终结果分开。超时查原键，旧版本保留输入并刷新，撤权清除不可读内容。 | 无过期更新，退出后无残留订阅 | `U03/FM-033-TC-10/` | 隔离验证，见记录 |
| FM-033-TC-11 | FM-033-AC-10 | U02 | Contract · T | FM-033.01 GET /api/v1/me/folders/{folderId}/memory-policy。按原规格样例发送，角色为本人，按登录或只读条件 | 200 enabled:Bool allowRecall:Bool providerForNewSessions:Engine rev:Rev。仅公开策略，不返回服务凭据 | 读取不新增业务记录 | `U02/FM-033-TC-11/` | 隔离验证，见记录 |
| FM-033-TC-12 | FM-033-AC-10 | U03 | Integration · L | FM-033.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-033-TC-12/` | 隔离验证，见记录 |
| FM-033-TC-13 | FM-033-AC-11 | U02 | Contract · T | FM-033.02 PATCH /api/v1/me/folders/{folderId}/memory-policy。按原规格样例发送，角色为本人，原请求键 K、当前版本 V | 200 enabled:Bool allowRecall:Bool providerForNewSessions:Engine rev:Rev。至少一项，暂停立即阻断。旧会话引擎不变 | 只允许受理该次意图 | `U02/FM-033-TC-13/` | 隔离验证，见记录 |
| FM-033-TC-14 | FM-033-AC-11 | U03 | Integration · L | FM-033.02 · 同键重放后改参数，另以新键带旧 If-Match 竞争同一修订 | 原结果可查，改意图 409，过期新写 412 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-033-TC-14/` | 隔离验证，见记录 |
| FM-033-TC-15 | FM-033-AC-08 | U03 | Contract · T | 由 window.flowmate.memory.updatePolicy 走 flowmate:memory-update-policy，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 引擎隔离 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-033-TC-15/` | 隔离验证，见记录 |
| FM-033-TC-16 | FM-033-AC-08 | U03 | Contract · T | 由 window.flowmate.openVikingManagement.execute 走 flowmate:openviking-management-execute，对照真实 Preload 参数，再模拟来源不符或连接失效 | 合法结果回原目标，非法来源不可借此调用。核对 引擎隔离 的实际结果 | 禁止把旧连接回包注入新目标 | `U03/FM-033-TC-16/` | 隔离验证，见记录 |
| FM-033-TC-17 | FM-033-AC-02 | U01 | Live · L | 在Windows Electron、B 端财务 Web只驱动「核验来源和命名空间」的输入，保留原调用与目标身份 | 检索后撤权仍不能注入，不给其他命名空间结果 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-033-TC-17/` | 隔离验证，见记录 |
| FM-033-TC-18 | FM-033-AC-03 | U02 | Live · L | 在Windows Electron、B 端财务 Web只驱动「隔离策略修订」的输入，保留原调用与目标身份 | 断线返回不可用，不全局回退或私自上传旧历史 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-033-TC-18/` | 隔离验证，见记录 |
| FM-033-TC-19 | FM-033-AC-01 | U03 | Regression · R | 从基线入口重新驱动：复用现有凭据与原始绑定。服务端将目录映射到受限命名空间，比较范围前置过滤与召回后复查，实际注入必须同时满足范围和最新来源授权。先用隔离原型做同条件对照，保留原始数据和失败样本。依据实测推荐，证据不足保持待验。 | 在撤权与断线窗口内无越权注入、无全局回退。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-033-TC-19/` | 隔离验证，见记录 |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-033-AC-01 | B · TC-01、R · TC-19 | 可证明隔离的外部记忆路径。在撤权与断线窗口内无越权注入、无全局回退。 | `U01/FM-033-TC-01/` | 隔离验证，见记录 |
| FM-033-AC-02 | T · TC-02、L · TC-17 | 检索后撤权仍不能注入，不给其他命名空间结果 | `U01/FM-033-TC-02/` | 隔离验证，见记录 |
| FM-033-AC-03 | T · TC-03、L · TC-18 | 断线返回不可用，不全局回退或私自上传旧历史 | `U02/FM-033-TC-03/` | 隔离验证，见记录 |
| FM-033-AC-04 | T · TC-04 | 旧会话仍查原实例，暂停后个人输入无旧偏好 | `U03/FM-033-TC-04/` | 隔离验证，见记录 |
| FM-033-AC-05 | T · TC-05 | 使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。 | `U03/FM-033-TC-05/` | 隔离验证，见记录 |
| FM-033-AC-06 | L · TC-06 | 在撤权与断线窗口内无越权注入、无全局回退。 原绑定保持到显式授权迁移。新配置不改变旧 Session 和 Work 的目标实例。 | `U03/FM-033-TC-06/` | 隔离验证，见记录 |
| FM-033-AC-07 | P · TC-07 | 在原业务约束内测量按引擎统计命中率、召回 p95、撤权后误注入数，对比同场景基线。 | `U03/FM-033-TC-07/` | 已测候选，对照待验 |
| FM-033-AC-08 | T · TC-08、T · TC-15、T · TC-16 | 断开外部服务后不得全局回退。新会话采用新设置，旧会话保持原绑定且不得注入已撤权来源。 | `U01/FM-033-TC-08/` | 隔离验证，见记录 |
| FM-033-AC-09 | T · TC-09、L · TC-10 | 更改默认仅作用于新绑定，故障不降级到全局空间 | `U03/FM-033-TC-09/` | 隔离验证，见记录 |
| FM-033-AC-10 | T · TC-11、L · TC-12 | 获取策略。仅公开策略，不返回服务凭据 | `U02/FM-033-TC-11/` | 隔离验证，见记录 |
| FM-033-AC-11 | T · TC-13、L · TC-14 | 变更策略。至少一项，暂停立即阻断。旧会话引擎不变 | `U02/FM-033-TC-13/` | 隔离验证，见记录 |

**本版回归。** 外部记忆检索不得跨租户读取审批意见与员工映射。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：记忆引擎设置。核对 `updatePolicy` 及 FM-033.01、FM-033.02 的入口、失败状态及验证接缝。
- 外环触发：W5 或大功能收口。[FM-037](../../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) 汇总，单列 `docs/verification/issue-FM-033/outer-loop/`。S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-034](../../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)、[FM-061](../../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 已按研发 Goal 在本地检查、实机与 OCR 后自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 引擎隔离结果不一致 | 使外部实例失联并换一个同名目录重试。不得退回全局检索，不得自动把旧历史导入其他后端。 | 先禁用召回并恢复原绑定版本。不导入历史，不切默认库接管失联实例 | 回放原输入，确认在撤权与断线窗口内无越权注入、无全局回退。 |
| 上下游不兼容 | updatePolicy 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 记忆引擎设置交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 更改默认仅作用于新绑定，故障不降级到全局空间 |

先禁用召回并恢复原绑定版本。不导入历史，不切默认库接管失联实例。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 已核对前置合并、隔离环境和基线。
- 执行授权：按 W0–W9 Goal 授权实施与交付。随 W5 汇合（FM-037）。
- 停止：先核对 M1 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
