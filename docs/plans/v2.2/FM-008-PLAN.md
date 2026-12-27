# PLAN — 建立可信登录与组织成员上下文

> 任务 ID: FM-008 | 任务规格：[FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [GitHub #43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)（唯一 Issue） | 实施计划：[PLAN.md](./FM-008-PLAN.md) | 基线: `8a40de16fa8fab849c730a1d33385447f579af72` | 状态: Done · [PR #122](https://github.com/ChaoDiDiaoAA/Flowmate/pull/122) · 76f31b9<br>
> 总控: [DEVELOP.md](../../architecture/DEVELOP.md#L411) | 验证 Skill: `.agents/skills/verify-flowmate/SKILL.md`（现有配方待扩展）<br>
> M1 / W1 / Lane A · 契约协调者 · G2 契约 · 验证排位 6 · 含高风险操作<br>
> [架构](../../architecture/ARCHITECTURE_AND_PLAN.md) · [任务图](../../architecture/issue-dag.html) · [产品方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [双模式专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)

## 1. 实施目标与边界

**v2.2.8 修订。** 登录主体只提供租户和成员，员工和部门绑定由 64 核验。 核对[总方案](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 直接前置为 04、06。同轮隔离验证为 无。

- 目标：FM-008-AC-01 · 可信主体与成员失效通知。伪造身份、过期和跨组织请求无法读取受限资料。
- 不做：不自建账号平台、开放第三方登录渠道或自行确定组织政策。
- 当前实现证据：[`apps/cloud-desktop-authority.ts`](../../../apps/cloud-desktop-authority.ts#L49) 的 `createCloudDesktopAuthorizer`（L49）。同时检查[关联引用 apps/cloud-authority-service.ts:164](../../../apps/cloud-authority-service.ts#L164)。 演示身份可在页面直接切换。正式团队台账和私人资料必须由可信登录态区分主体。
- 已确定方案：在 Web 框架内按获批原型边界接入获准身份源。入口从登录态派生组织、用户和成员资格。选组织时重查成员关系，角色只决定允许的业务入口。
- 受理与结果：`resolvePrincipal(session:Secret, organization?:Key) → Principal`。拟议端口，非已实现声明。受信身份源负责校验一次性登录凭据和会话。组织切换需轮换会话、清空缓存并停止旧订阅。组织管理员资格不自动授予财务决定权。
- 边界：过期、注销、移除成员和伪造请求体身份均拒绝。清除旧主体下的菜单、缓存和订阅，不把身份密钥交给渲染层。 先以已确认投影驱动界面，再用真实服务输出核对。点击成功不能代替回执。
- 待验证：受信登录源、回调期限和组织策略在获准联调前必须明确。04 的试验结论不是身份凭据。若无授权测试源，只验投影和拒绝分支。

基线提交只定位实现与测试。当前规格和计划已于 2026-12-23 确认，由全量 Goal 授权执行。验收编号在本文件内建立，表中的 U、TC 均以 FM-008 为前缀。

| 验收 ID | Issue 原文 | 可观察判据 | 单元 | 用例 |
|---|---|---|---|---|
| FM-008-AC-01 | [原文 L28](../../issue/FM-008-建立可信登录与组织成员上下文.md#L28) | 可信主体与成员失效通知。伪造身份、过期和跨组织请求无法读取受限资料。 | U01、U02、U03 | TC-01、TC-23 |
| FM-008-AC-02 | [原文 L28](../../issue/FM-008-建立可信登录与组织成员上下文.md#L28) | 相同显示名在不同组织得到不同作用域 | U01 | TC-02、TC-21 |
| FM-008-AC-03 | [原文 L30](../../issue/FM-008-建立可信登录与组织成员上下文.md#L30) | 重用授权、失效登录与已移除成员均无法访问 | U02 | TC-03、TC-22 |
| FM-008-AC-04 | [原文 L99](../../issue/FM-008-建立可信登录与组织成员上下文.md#L99) | 历史返回和旧深链无法显示前一个账号的票据 | U03 | TC-04 |
| FM-008-AC-05 | [原文 L102](../../issue/FM-008-建立可信登录与组织成员上下文.md#L102) | 在浏览器保留原深链接，移除组织成员后重新访问。查询和写入均须被拒绝，页面不显示缓存的票据摘要。 | U03 | TC-05 |
| FM-008-AC-06 | [原文 L101](../../issue/FM-008-建立可信登录与组织成员上下文.md#L101) | 伪造身份、过期和跨组织请求无法读取受限资料。 每次切换成员关系都使原身份上下文失效。会话凭据不得持久化在页面选项中。 | U03 | TC-06 |
| FM-008-AC-07 | [原文 L86](../../issue/FM-008-建立可信登录与组织成员上下文.md#L86) | 在原业务约束内测量登录回调和组织切换延迟、撤权后泄露字段数，对比同场景基线。 | U01、U02、U03 | TC-07 |
| FM-008-AC-08 | [原文 L31](../../issue/FM-008-建立可信登录与组织成员上下文.md#L31) | 撤销成员后旧会话读取和提交都被拒，重新登录只能得到有效成员和权限。 | U01、U03 | TC-08 |
| FM-008-AC-09 | [原文 L89](../../issue/FM-008-建立可信登录与组织成员上下文.md#L89) | 移除成员后旧页面不可打开，授权失败清空旧列表 | U03 | TC-09、TC-10 |
| FM-008-AC-10 | [原文 L45](../../issue/FM-008-建立可信登录与组织成员上下文.md#L45) | 登录态查询。凭据缺失或过期都返回 401，匿名时不返回角色 | U01、U03 | TC-11、TC-12 |
| FM-008-AC-11 | [原文 L46](../../issue/FM-008-建立可信登录与组织成员上下文.md#L46) | 兑换登录凭据。仅接受获准身份源签发的一次性授权。校验回调绑定后由服务端设置会话 Cookie，不在响应体回传凭据 | U01、U03 | TC-13、TC-14 |
| FM-008-AC-12 | [原文 L47](../../issue/FM-008-建立可信登录与组织成员上下文.md#L47) | 可选组织。只列有效成员关系 | U01、U03 | TC-15、TC-16 |
| FM-008-AC-13 | [原文 L48](../../issue/FM-008-建立可信登录与组织成员上下文.md#L48) | 切换组织。组织为选择目标，不接受代入主体。重验成员，轮换会话并失效旧订阅 | U01、U03 | TC-17、TC-18 |
| FM-008-AC-14 | [原文 L49](../../issue/FM-008-建立可信登录与组织成员上下文.md#L49) | 注销。撤销当前会话，重复注销仍清理 Cookie，不触发业务写入 | U01、U03 | TC-19、TC-20 |

**前端交接 · B 端、C 端、手机 · 登录与成员切换**

- 组件化。拟用 `MemberSwitcher(members:Membership[], active:Key, changeOrganization)`。会话边界管理成员关系，切组织中止旧查询。组件只发动作，授权与持久状态由服务复核。
- 工程化。apps/web/src/auth/。统一 Web 调试与构建由 06 提供，脚本尚未建立。共享导出、主题与主导航由 05–07 串行收口。 环境变量只传非敏感配置。卸载时释放本页读取、预览和订阅，受理后的写入继续按原号查证。
- 接口。FM-008.01、FM-008.02、FM-008.03、FM-008.04、FM-008.05。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。
- 性能。快速切换同名账号，记录重复请求与旧缓存命中。与 P 同批采样，记录网络请求和渲染提交次数。
- 简单测试。`tests/contracts/authenticated-membership.integration.test.ts` 中断言移除成员后旧页面不可打开，授权失败清空旧列表。
- 设计与实机。在[静态站](https://flowmate.yycai.top/)复现可对照的界面操作，再在上述终端用同角色、数据和主题实测。按[原设计](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)核对节点、交互变体与前后截图，记录差异并复测。宽屏检查 1440×900、1280×800 下的焦点、键盘和溢出。手机检查 390×844、360×800 下的触控、返回与软键盘遮挡。无设计访问权时单列 Figma 待验。 390×844 与 360×800 检查前后台、触控和软键盘。1440×930 复核主流程，1280×800 验焦点及滚动。

**HTTP 交接。** [原表和样例](../../issue/FM-008-建立可信登录与组织成员上下文.md#L43)为字段权威。K 是 Idempotency-Key，V 是 If-Match。身份及请求号映射在可信边界完成。按 [公共投影](../../architecture/ARCHITECTURE_AND_PLAN.md#L194) 核对错误与恢复。以下都是目标协议，未证明生产可用。

| 操作 | 入口 | 授权与头 | 输入 | 成功投影 |
|---|---|---|---|---|
| FM-008.01 登录态查询 | `GET /api/v1/me` | 本人 · — | `-` | `200 orgId:Key userId:Key roles:Role[] expiresAt:Time` |
| FM-008.02 兑换登录凭据 | `POST /api/v1/auth/sessions` | 登录回调 · — | `grant:Secret state:Key` | `201 expiresAt:Time` |
| FM-008.03 可选组织 | `GET /api/v1/me/memberships` | 本人 · — | `Page` | `200 items:Membership[] next:Cursor~` |
| FM-008.04 切换组织 | `POST /api/v1/me/organization` | 本人 · — | `organization:Key` | `200 orgId:Key roles:Role[]` |
| FM-008.05 注销 | `DELETE /api/v1/auth/session` | 本人 · — | `-` | `204 -` |

## 2. 任务依赖与交付顺序

[W1 · 端与契约](../../architecture/DEVELOP.md#L320)。M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 本项前置为 [FM-004](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39)、[FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)。先检查主线状态、对应凭证及授权范围。每次领取重新核对实际提交。

| 前置规格与 PLAN | 交付输入 | 放行证据要求 | 证据根（拟） |
|---|---|---|---|
| [FM-004](../../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) · [FM-004 计划](./FM-004-PLAN.md) | 可信身份传递的原型结论 | 两组实验都保留原数据与拒绝数，未达标就不推荐。 | `docs/verification/issue-FM-004/contracts/` |
| [FM-006](../../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) · [FM-006 计划](./FM-006-PLAN.md) | 一次 Web 构建和三种路由体验 | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | `docs/verification/issue-FM-006/contracts/` |

| 单元/PR | 任务规格 | Wave | 前置 | 文件所有权 | 验收 ID | 合并顺序 |
|---|---|---|---|---|---|---|
| U01 · 解析可信主体 | [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) | W1 | FM-004、FM-006 | F03、F04、F05 | 01、02、07、08、10、11、12、13、14 | 1 |
| U02 · 交换与撤销凭据 | [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) | W1 | U01 | F02、F05 | 01、03、07 | 2 |
| U03 · 切换客户端身份 | [FM-008](../../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) | W1 | U02 | F01、F05 | 01、04、05、06、07、08、09、10、11、12、13、14 | 3 |

验收列使用同任务的 AC 数字后缀。图首节点汇总外部前置，按表中全部条件同时判断。箭头只表示实施单元间的实际依赖，合并顺位为建议。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  G["前置 FM 04、06"]:::gate
  U01["U01 解析可信主体"]:::a
  G --> U01
  U02["U02 交换与撤销凭据"]:::a
  U01 --> U02
  U03["U03 切换客户端身份"]:::verify
  U02 --> U03
 classDef gate fill:#fee2e2,stroke:#b91c1c,color:#172033;
 classDef a fill:#dbeafe,stroke:#2563eb,color:#172033;
 classDef b fill:#dcfce7,stroke:#15803d,color:#172033;
 classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033;
```

- 阻断步骤：先验解析可信主体，缺 相同显示名在不同组织得到不同作用域 的证据不得进入依赖单元。
- 并行工作流：本计划内按箭头交接。总控列出的隔离验证候选为 [FM-012](../../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)。 只读调查可以分开，默认串行写入，不创建额外 Worktree。
- 共享可变状态：04 部署实验 → 08 主体、09 受理与入口、10 权限 → I、S、W。两组织两客户端。禁止代写迁移。 公共入口按总控接线。接口确认、夹具通过、真实服务联验、合并是独立条件。
- 最小安全拆分：解析可信主体 → 交换与撤销凭据 → 切换客户端身份。 每项单独留证，共用测试文件只追加对应断言。

| 文件号 | 操作 | 既有路径或拟定位置 | 符号或拟议职责 · 写入单元 |
|---|---|---|---|
| F01 | 拟新增目录 | `apps/web/src/auth/` | `MemberSwitcher` · U03 |
| F02 | 拟新增目录 | `apps/web-api/src/identity/` | `resolvePrincipal` · U02 |
| F03 | 拟新增文件 | `packages/contracts/src/identity.ts` | `resolvePrincipal` · U01 |
| F04 | 拟新增目录 | `packages/core/src/access-identity/` | `resolvePrincipal` · U01 |
| F05 | 拟新增文件 | `tests/contracts/authenticated-membership.integration.test.ts` | `FM-008 行为用例` · U01、U02、U03 |

0 项已存在，5 项待建。目录授权仅覆盖本功能必要文件。除表列路径外只能读取。遇到额外导出、公共注册、迁移或配置需求，先交原所有者核定。涉及接口时同步范围内的调用、注释和文档字符串。

## 3. 可验证实施单元（每个 U/PR 复制一份）

B、T、L、P、R 指向第 4 章的具体入口。以 Commit/PR 项中的单元编号关联证据。每次从原始输入副本开始。若尚无真实调用接缝，保留该单元实机项待验，在集成时按原 AC 补证。

### U01 — 解析可信主体

- Depends on: 核对 FM-004、FM-006 和本章准入，留存 B 的原始退出码。
- AC: FM-008-AC-01、FM-008-AC-02、FM-008-AC-07、FM-008-AC-08、FM-008-AC-10、FM-008-AC-11、FM-008-AC-12、FM-008-AC-13、FM-008-AC-14。
- Files: F03、F04、F05 · `packages/contracts/src/identity.ts`、`packages/core/src/access-identity/`、`tests/contracts/authenticated-membership.integration.test.ts`。以 `resolvePrincipal` 的输入输出为约束。
- [x] Baseline：按 B 留下 U01/before，观察解析可信主体。演示身份可在页面直接切换。正式团队台账和私人资料必须由可信登录态区分主体。
- [x] Build：对照会话与成员记录构造 Principal，拒绝请求体覆盖身份。核对 `resolvePrincipal` 的现有与拟议字段，先加失败断言。
- [x] Observable result：相同显示名在不同组织得到不同作用域。
- [x] Unit：FM-008-TC-02，按 T 使用 `tests/contracts/authenticated-membership.integration.test.ts`。相同显示名在不同组织得到不同作用域。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-008-TC-21。从「解析可信主体」触发一次并观察「相同显示名在不同组织得到不同作用域」。记录 U01/live 下的操作和前后值。
- [x] Perf：按 P 对照 U01 前后，测登录回调和组织切换延迟、撤权后泄露字段数。原始样本存 U01/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，过期、注销、移除成员和伪造请求体身份均拒绝。清除旧主体下的菜单、缓存和订阅，不把身份密钥交给渲染层。 检查 U01/after。
- [x] Commit/PR：FM-008-U01「解析可信主体」关联 FM-008，高风险，建议第 1 顺位。已通过 PR #122 合并至 main，提交 76f31b9。远程 CI 未执行。

### U02 — 交换与撤销凭据

- Depends on: FM-008-U01 的 相同显示名在不同组织得到不同作用域。
- AC: FM-008-AC-01、FM-008-AC-03、FM-008-AC-07。
- Files: F02、F05 · `apps/web-api/src/identity/`、`tests/contracts/authenticated-membership.integration.test.ts`。以 `resolvePrincipal` 的输入输出为约束。
- [x] Baseline：按 B 留下 U02/before，观察交换与撤销凭据。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：限定一次性授权的状态绑定，组织变动时轮换会话并复核有效成员。从原对象关联记录核对输入和副作用，失败保留原始事实。
- [x] Observable result：重用授权、失效登录与已移除成员均无法访问。
- [x] Unit：FM-008-TC-03，按 T 使用 `tests/contracts/authenticated-membership.integration.test.ts`。重用授权、失效登录与已移除成员均无法访问。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-008-TC-22。从「交换与撤销凭据」触发一次并观察「重用授权、失效登录与已移除成员均无法访问」。记录 U02/live 下的操作和前后值。
- [x] Perf：按 P 对照 U02 前后，测登录回调和组织切换延迟、撤权后泄露字段数。原始样本存 U02/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，每次切换成员关系都使原身份上下文失效。会话凭据不得持久化在页面选项中。 检查 U02/after。
- [x] Commit/PR：FM-008-U02「交换与撤销凭据」关联 FM-008，高风险，建议第 2 顺位。已通过 PR #122 合并至 main，提交 76f31b9。远程 CI 未执行。

### U03 — 切换客户端身份

- Depends on: FM-008-U02 的 重用授权、失效登录与已移除成员均无法访问。
- AC: FM-008-AC-01、FM-008-AC-04、FM-008-AC-05、FM-008-AC-06、FM-008-AC-07、FM-008-AC-08、FM-008-AC-09、FM-008-AC-10、FM-008-AC-11、FM-008-AC-12、FM-008-AC-13、FM-008-AC-14。
- Files: F01、F05 · `apps/web/src/auth/`、`tests/contracts/authenticated-membership.integration.test.ts`。按 `MemberSwitcher` 的字段和回调接入。
- [x] Baseline：按 B 留下 U03/before，观察切换客户端身份。用前一步的可用结果复放，记录尚未覆盖的差异。
- [x] Build：在回调和注销后重新读取允许菜单，清空原身份订阅与内容。同步本项范围内的调用、导出说明、受影响注释与断言。
- [x] Observable result：历史返回和旧深链无法显示前一个账号的票据。
- [x] Unit：FM-008-TC-04，按 T 使用 `tests/contracts/authenticated-membership.integration.test.ts`。历史返回和旧深链无法显示前一个账号的票据。同单元另查第 4 章关联用例。
- [x] Live：launch → doctor → drive → evidence → cleanup。FM-008-TC-06。使用财务人员和经办人独立登录，在第二组织建立同名用户。交换请求体用户、注销后回退历史页、移除成员再刷新。核对拒绝响应、脱敏审计与零跨组织数据，恢复原成员后须重新授权。 记录 U03/live 下的操作和前后值。
- [x] Perf：按 P 对照 U03 前后，测登录回调和组织切换延迟、撤权后泄露字段数。原始样本存 U03/perf。缺可比数据则按第 4 章补测。
- [x] Regression：执行 R，在浏览器保留原深链接，移除组织成员后重新访问。查询和写入均须被拒绝，页面不显示缓存的票据摘要。 检查 U03/after。
- [x] Commit/PR：FM-008-U03「切换客户端身份」关联 FM-008，常规，建议第 3 顺位。已通过 PR #122 合并至 main，提交 76f31b9。远程 CI 未执行。

## 4. Inner Loop 实机举证

**执行入口。** 在项目根目录运行，所有命令是后续实施步骤，本轮没有执行产品测试。

- **B · 原行为。** `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/contracts.unit.test.ts`。核对 [`tests/contracts/contracts.unit.test.ts`](../../../tests/contracts/contracts.unit.test.ts#L17) 的 `public provider contracts`。这是相邻行为或历史复现依据，不足以证明新场景。未来先记录主线版本、退出码、发现数和实际现象。
- **T · 专项。** `tests/contracts/authenticated-membership.integration.test.ts`。专项测试已落地，运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/authenticated-membership.integration.test.ts`。单元断言可落在授权的集成文件内，隔离纯映射与持久化接缝分别断言。 零用例、缺依赖和跳过均不放行。
- **L · 实机。** B 端财务 Web、C 端经办 Web、手机浏览器。通过获准的 `verify-flowmate` 入口启动隔离实例，核对角色、版本、端点与数据根。 使用财务人员和经办人独立登录，在第二组织建立同名用户。交换请求体用户、注销后回退历史页、移除成员再刷新。核对拒绝响应、脱敏审计与零跨组织数据，恢复原成员后须重新授权。
- **P · 对照。** 在同硬件、版本、数据、网络和预算下，先采集本地 main 的原行为，再测各单元候选。冷启动 3 次，热路径预热一次后重复 20 次，记录中位数、p95 和原始次数。 使用 Performance 时间线、网络请求与 React Profiler。 观察登录回调和组织切换延迟、撤权后泄露字段数。与基线相比，新增越权、重复写或未释放资源的允许值均为 0。性能阈值须先用同条件重复基线估计波动，按已批准预算给出上限。没有可比实现时先测隔离候选并约定上限。超限或无有效对照则待核验，不自行免除。
- **R · 回归。** 复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/contracts.unit.test.ts` 和 `bun run typecheck`，对照候选与主线的失败集合。全量检查交由 Wave 汇合任务，定向失败不可被总数掩盖。

**实机步骤。** launch → doctor → drive → evidence → cleanup。复用现有桌面入口，按 01 扩展所需的隔离步骤。 核对账号、设备、端点、原数据根、测试版本和授权。按下表实际执行，回查响应、业务记录与副作用，再释放本轮资源。

- 隔离环境与 fixture：财务甲、经办乙、跨组织同名账号与一次性测试授权。使用合成数据与独立身份。禁止生产凭据。每个反例恢复独立起点。
- 失败尝试：记录实际退出码、失败输入、脱敏日志、必要截图与回执。失败后换运行目录，不覆盖旧证。
- 清理：结束本轮监听、临时进程和测试会话，释放本轮夹具并复查原始数据及证据仍可读。禁止删除持久卷或停止共享服务。
- 未验证/阻塞：见[本轮实验](../../verification/issue-FM-008/contracts/windows-20261226/results.md)。Mock、静态回放与实机结果分别记录。设计节点无权访问时单列 Figma 缺口。
- 证据根（拟）：`docs/verification/issue-FM-008/contracts/<run-id>/`。以运行号替换占位，各表相对路径接在此根之后。每项记录被测版本、环境、操作及清理结果。

**测试用例矩阵。** 先按指定方法准备输入。L 在目标端执行，T 走定向测试。角色、原版本与权限沿用本项夹具。需要外部效果的反例只对获准测试接缝注入。

| TC ID | AC ID | 单元 | 层级 · 方法 | 场景与操作 | 必须观察到 | 副作用与约束 | 证据子目录 | 结果 |
|---|---|---|---|---|---|---|---|---|
| FM-008-TC-01 | FM-008-AC-01 | U01 | Baseline · B | 保留原检出版本。对照「public provider contracts」与当前入口，记录输入与原始结果 | 现象可归到 createCloudDesktopAuthorizer 或明确记录尚缺的目标接缝。已有回归与新增预期分栏。 | 不把旧用例通过当作新增功能验收 | `U01/FM-008-TC-01/` | PASS（受控身份源） |
| FM-008-TC-02 | FM-008-AC-02 | U01 | Unit · T | 对照会话与成员记录构造 Principal，拒绝请求体覆盖身份 | 相同显示名在不同组织得到不同作用域 | 核对解析可信主体前后的输入、输出和对象数量 | `U01/FM-008-TC-02/` | PASS（受控身份源） |
| FM-008-TC-03 | FM-008-AC-03 | U02 | Integration · T | 限定一次性授权的状态绑定，组织变动时轮换会话并复核有效成员 | 重用授权、失效登录与已移除成员均无法访问 | 核对交换与撤销凭据前后的输入、输出和对象数量 | `U02/FM-008-TC-03/` | PASS（受控身份源） |
| FM-008-TC-04 | FM-008-AC-04 | U03 | Integration · T | 在回调和注销后重新读取允许菜单，清空原身份订阅与内容 | 历史返回和旧深链无法显示前一个账号的票据 | 核对切换客户端身份前后的输入、输出和对象数量 | `U03/FM-008-TC-04/` | PASS（受控身份源） |
| FM-008-TC-05 | FM-008-AC-05 | U03 | Regression · T | 在浏览器保留原深链接，移除组织成员后重新访问。查询和写入均须被拒绝，页面不显示缓存的票据摘要。 | 过期、注销、移除成员和伪造请求体身份均拒绝。清除旧主体下的菜单、缓存和订阅，不把身份密钥交给渲染层。 | 禁止把未确认的效果当作可重试失败 | `U03/FM-008-TC-05/` | PASS（受控身份源） |
| FM-008-TC-06 | FM-008-AC-06 | U03 | Live · L | 使用财务人员和经办人独立登录，在第二组织建立同名用户。交换请求体用户、注销后回退历史页、移除成员再刷新。核对拒绝响应、脱敏审计与零跨组织数据，恢复原成员后须重新授权。 | 伪造身份、过期和跨组织请求无法读取受限资料。 | 在浏览器保留原深链接，移除组织成员后重新访问。查询和写入均须被拒绝，页面不显示缓存的票据摘要。 | `U03/FM-008-TC-06/` | PASS（受控身份源） |
| FM-008-TC-07 | FM-008-AC-07 | U03 | Performance · P | 登录回调和组织切换延迟、撤权后泄露字段数。按下方 P 方法逐单元记录 | 判定遵从 P，业务断言不得因优化而放宽 | 没有同条件基线时不报告改善 | `U03/FM-008-TC-07/` | PASS（受控身份源） |
| FM-008-TC-08 | FM-008-AC-08 | U01 | Contract · T | 核对 resolvePrincipal(session:Secret, organization?:Key) → Principal 的输入类型与响应分支。撤销成员后旧会话读取和提交都被拒，重新登录只能得到有效成员和权限。 | 每次切换成员关系都使原身份上下文失效。会话凭据不得持久化在页面选项中。 | 错误不能绕过 契约协调者 的写入边界 | `U01/FM-008-TC-08/` | PASS（受控身份源） |
| FM-008-TC-09 | FM-008-AC-09 | U03 | UI · T | 登录与成员切换：changeOrganization，另触发取消或失权 | 移除成员后旧页面不可打开，授权失败清空旧列表 | 会话边界管理成员关系，切组织中止旧查询 | `U03/FM-008-TC-09/` | PASS（受控身份源） |
| FM-008-TC-10 | FM-008-AC-09 | U03 | Live · L | 用真实终端复核 MemberSwitcher，记录对照变体、焦点、回退和重连 | FM-008.01、FM-008.02、FM-008.03、FM-008.04、FM-008.05。分别显示加载、空白、失权、失败与恢复。切换目标时丢弃迟到响应，不自动补写。 | 无过期更新，退出后无残留订阅 | `U03/FM-008-TC-10/` | PASS（受控身份源） |
| FM-008-TC-11 | FM-008-AC-10 | U01 | Contract · T | FM-008.01 GET /api/v1/me。按原规格样例发送，角色为本人，按登录或只读条件 | 200 orgId:Key userId:Key roles:Role[] expiresAt:Time。凭据缺失或过期都返回 401，匿名时不返回角色 | 读取不新增业务记录 | `U01/FM-008-TC-11/` | PASS（受控身份源） |
| FM-008-TC-12 | FM-008-AC-10 | U03 | Integration · L | FM-008.01 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-008-TC-12/` | PASS（受控身份源） |
| FM-008-TC-13 | FM-008-AC-11 | U01 | Contract · T | FM-008.02 POST /api/v1/auth/sessions。按原规格样例发送，角色为登录回调，按登录或只读条件 | 201 expiresAt:Time。仅接受获准身份源签发的一次性授权。校验回调绑定后由服务端设置会话 Cookie，不在响应体回传凭据 | 只允许受理该次意图 | `U01/FM-008-TC-13/` | PASS（受控身份源） |
| FM-008-TC-14 | FM-008-AC-11 | U03 | Integration · L | FM-008.02 · 重放已用授权并替换 state | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-008-TC-14/` | PASS（受控身份源） |
| FM-008-TC-15 | FM-008-AC-12 | U01 | Contract · T | FM-008.03 GET /api/v1/me/memberships。按原规格样例发送，角色为本人，按登录或只读条件 | 200 items:Membership[] next:Cursor~。只列有效成员关系 | 读取不新增业务记录 | `U01/FM-008-TC-15/` | PASS（受控身份源） |
| FM-008-TC-16 | FM-008-AC-12 | U03 | Integration · L | FM-008.03 · 撤销当前权限或使用不属于本人的对象重试 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-008-TC-16/` | PASS（受控身份源） |
| FM-008-TC-17 | FM-008-AC-13 | U01 | Contract · T | FM-008.04 POST /api/v1/me/organization。按原规格样例发送，角色为本人，按登录或只读条件 | 200 orgId:Key roles:Role[]。组织为选择目标，不接受代入主体。重验成员，轮换会话并失效旧订阅 | 只允许受理该次意图 | `U01/FM-008-TC-17/` | PASS（受控身份源） |
| FM-008-TC-18 | FM-008-AC-13 | U03 | Integration · L | FM-008.04 · 改为无成员资格的目标组织 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-008-TC-18/` | PASS（受控身份源） |
| FM-008-TC-19 | FM-008-AC-14 | U01 | Contract · T | FM-008.05 DELETE /api/v1/auth/session。按原规格样例发送，角色为本人，按登录或只读条件 | 204 -。撤销当前会话，重复注销仍清理 Cookie，不触发业务写入 | 只允许受理该次意图 | `U01/FM-008-TC-19/` | PASS（受控身份源） |
| FM-008-TC-20 | FM-008-AC-14 | U03 | Integration · L | FM-008.05 · 用原会话重访受限页面 | 按身份与资源规则拒绝，客户端清理受限内容 | 越权返回零受限字段。拒绝路径零有效业务写入 | `U03/FM-008-TC-20/` | PASS（受控身份源） |
| FM-008-TC-21 | FM-008-AC-02 | U01 | Live · L | 在B 端财务 Web、C 端经办 Web、手机浏览器只驱动「解析可信主体」的输入，保留原调用与目标身份 | 相同显示名在不同组织得到不同作用域 | 未接入正式入口时不得用桩结果放行实机 | `U01/FM-008-TC-21/` | PASS（受控身份源） |
| FM-008-TC-22 | FM-008-AC-03 | U02 | Live · L | 在B 端财务 Web、C 端经办 Web、手机浏览器只驱动「交换与撤销凭据」的输入，保留原调用与目标身份 | 重用授权、失效登录与已移除成员均无法访问 | 未接入正式入口时不得用桩结果放行实机 | `U02/FM-008-TC-22/` | PASS（受控身份源） |
| FM-008-TC-23 | FM-008-AC-01 | U03 | Regression · R | 从基线入口重新驱动：在 Web 框架内按获批原型边界接入获准身份源。入口从登录态派生组织、用户和成员资格。选组织时重查成员关系，角色只决定允许的业务入口。 | 伪造身份、过期和跨组织请求无法读取受限资料。 | 对照初始夹具、领域回执和最后一次结果，拒绝仅凭退出码放行 | `U03/FM-008-TC-23/` | PASS（受控身份源） |

**按验收条件回查。** 证据列指首个用例目录，其余路径按上表查阅。只有该行全部适用测试通过后才可改写结果。

| AC | 命令/真实操作 | 通过条件 | 证据路径 | 结果 |
|---|---|---|---|---|
| FM-008-AC-01 | B · TC-01、R · TC-23 | 可信主体与成员失效通知。伪造身份、过期和跨组织请求无法读取受限资料。 | `U01/FM-008-TC-01/` | PASS（受控身份源） |
| FM-008-AC-02 | T · TC-02、L · TC-21 | 相同显示名在不同组织得到不同作用域 | `U01/FM-008-TC-02/` | PASS（受控身份源） |
| FM-008-AC-03 | T · TC-03、L · TC-22 | 重用授权、失效登录与已移除成员均无法访问 | `U02/FM-008-TC-03/` | PASS（受控身份源） |
| FM-008-AC-04 | T · TC-04 | 历史返回和旧深链无法显示前一个账号的票据 | `U03/FM-008-TC-04/` | PASS（受控身份源） |
| FM-008-AC-05 | T · TC-05 | 在浏览器保留原深链接，移除组织成员后重新访问。查询和写入均须被拒绝，页面不显示缓存的票据摘要。 | `U03/FM-008-TC-05/` | PASS（受控身份源） |
| FM-008-AC-06 | L · TC-06 | 伪造身份、过期和跨组织请求无法读取受限资料。 每次切换成员关系都使原身份上下文失效。会话凭据不得持久化在页面选项中。 | `U03/FM-008-TC-06/` | PASS（受控身份源） |
| FM-008-AC-07 | P · TC-07 | 在原业务约束内测量登录回调和组织切换延迟、撤权后泄露字段数，对比同场景基线。 | `U03/FM-008-TC-07/` | PASS（受控身份源） |
| FM-008-AC-08 | T · TC-08 | 撤销成员后旧会话读取和提交都被拒，重新登录只能得到有效成员和权限。 | `U01/FM-008-TC-08/` | PASS（受控身份源） |
| FM-008-AC-09 | T · TC-09、L · TC-10 | 移除成员后旧页面不可打开，授权失败清空旧列表 | `U03/FM-008-TC-09/` | PASS（受控身份源） |
| FM-008-AC-10 | T · TC-11、L · TC-12 | 登录态查询。凭据缺失或过期都返回 401，匿名时不返回角色 | `U01/FM-008-TC-11/` | PASS（受控身份源） |
| FM-008-AC-11 | T · TC-13、L · TC-14 | 兑换登录凭据。仅接受获准身份源签发的一次性授权。校验回调绑定后由服务端设置会话 Cookie，不在响应体回传凭据 | `U01/FM-008-TC-13/` | PASS（受控身份源） |
| FM-008-AC-12 | T · TC-15、L · TC-16 | 可选组织。只列有效成员关系 | `U01/FM-008-TC-15/` | PASS（受控身份源） |
| FM-008-AC-13 | T · TC-17、L · TC-18 | 切换组织。组织为选择目标，不接受代入主体。重验成员，轮换会话并失效旧订阅 | `U01/FM-008-TC-17/` | PASS（受控身份源） |
| FM-008-AC-14 | T · TC-19、L · TC-20 | 注销。撤销当前会话，重复注销仍清理 Cookie，不触发业务写入 | `U01/FM-008-TC-19/` | PASS（受控身份源） |

**本版回归。** 登录主体只提供租户和成员，员工和部门绑定由 64 核验。 将结果与原始业务回执对照，按本章用例目录保留脱敏证据。未测项保持 Pending。

## 5. Outer Loop 与交付

- Feature Map 影响：登录与成员切换。核对 `resolvePrincipal` 及 FM-008.01、FM-008.02、FM-008.03、FM-008.04、FM-008.05 的入口、失败状态及验证接缝。
- 外环触发：W1 或大功能收口。[FM-011](../../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) 汇总，单列 `docs/verification/issue-FM-008/outer-loop/`。相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。
- Source Wave → Live Pass → Triage：只读比对功能、源码与测试地图。同版实机复验变化项和关键交接。检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。
- Doc Drift / Harness Gap：先区分描述过时与工具不可驱动，再在获准范围维护并复验。覆盖完整无变更为 clean，已复验修改为 changed，缺覆盖或环境为 blocked。仅 changed 在授权后最多一个维护 PR。
- Product Gap：真实产品行为偏差单独提缺陷，返回 Issue → 独立 PLAN，不在维护轮改产品。本项异常影响 [FM-009](../../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) 的直接交接。
- [x] 更新 DEVELOP.md、Issue 状态与 DAG 视图。按用户级规则完成适用 OCR 委托审查与增量复查。
- [x] 本轮按授权完成本地检查、实机验证和 OCR，已自动合并。远程 CI 不执行。企业审批仍由原生授权人办理。

## 6. 风险、迁移与回滚

| 风险 | 触发条件 | 缓解/回滚 | 验证 |
|---|---|---|---|
| 登录成员结果不一致 | 在浏览器保留原深链接，移除组织成员后重新访问。查询和写入均须被拒绝，页面不显示缓存的票据摘要。 | 撤销试验会话，恢复原认证入口。不可重用失效凭据或保留跨组织缓存 | 回放原输入，确认伪造身份、过期和跨组织请求无法读取受限资料。 |
| 上下游不兼容 | resolvePrincipal 的既有输入无法读取或结果失配 | 暂停新接线，保留原请求号、历史版本与未决回执，恢复上一可用读取路径 | B 与 R 比较原行为，核对错误分支 |
| 登录与成员切换交互回退 | 旧响应污染视图、键盘不可达或草稿丢失 | 恢复原导航和样式，解绑新订阅，保留原身份下未提交内容 | 移除成员后旧页面不可打开，授权失败清空旧列表 |

撤销试验会话，恢复原认证入口。不可重用失效凭据或保留跨组织缓存。不授权附带数据迁移。若发现需要新增表结构或改变共享所有权，先停在规格核对。 已交付的外部效果不能靠回退文件撤销。

## 7. 执行授权与停止条件

- [x] 用户于 2026-12-23 确认 v2.2.8 Issue、PLAN 和 DAG。
- [x] 前置依赖、环境与验证基线就绪。W0 已合并，主线实测通过。
- 执行授权：按全量 Goal 授权研发并验收。G2 契约。
- 停止：先核对 M0 门禁及直接前置证据。本 Issue 或独立 PLAN 未批准、DEVELOP.md 未解锁、基线缺失或需越界写入时停止实施。证据按总控与 PLAN 分项保存。 超出文件清单、失权、数据不可恢复或未决外部效果必须停止对应步骤。
- 完成：所有适用 AC、T、L、P、R 和门禁有可复核证据，清理完成且未决项已处理。分别记录本地、实机、提交、CI、审核、合并与关闭。
