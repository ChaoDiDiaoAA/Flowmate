# [Wave-2][Parallel-N] 核验原生卷绑定与 Pi 任务恢复

## 依赖与并行编排
- **前置依赖**：[FM-050](./FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)（本地启动，待验）、[FM-051](./FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)（容器接线，待验）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-052](./FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)**（对方 `packages/core/src/storage/self-hosted/`） 分别验证。本项 `apps/cloud-runtime-storage.ts` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-054](./FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)、[FM-059](./FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) 提供原生卷的可核验结果，仍需满足其余门禁。
- **独占修改边界**：原生运行时负责人（N）独占 `apps/cloud-runtime-storage.ts`、`packages/runtime-durable/src/runtime.ts`、`tests/runtime-durable/pa-restart.integration.test.ts`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-053 · v2.2.8 · 主线复验通过 · 已交付 · M1 / W2 / N · 推荐第 10 轮** · [GitHub #88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)（Closed） · [PR #132](https://github.com/ChaoDiDiaoAA/Flowmate/pull/132) · 1b4ad95。打开原生执行器可能修改任务。错误的卷或版本不能作为新工作区继续。

1. **原生卷的可核验结果**：
   - 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。
   - 自托管 · 本机 Docker。原型与正式服务的结果分开记录。
   - 自托管部署根为 `D:\docker\flowmate-pa`。与原本地数据根分离，活跃 Pi SQLite 使用 Linux 持久卷。部署与真实环境操作须另行授权。

### 🚫 明确不做（Non-Goals）
- 不升级 Pi 依赖、直接重置原生内部 JSON 或离线恢复已丢失卷。
- 本轮不实施产品、迁移数据库或改动 Docker。部署和验证数据根不得作为产品源码目录。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：Worker 校验原实例、工作区、runtime 绑定、独占写锁、format 2 与引用序列。只读检查绕开会写库的 scheduler.open。按全部分页识别六种状态及中止标志。原生 SQLite 始终位于 Linux 持久卷。
2. **边界与异常处理**：卷缺失、格式错误、孤儿任务、占位 ID 或锁冲突时拒绝初始化。跨重启计数达到上限时按原设置停驻。
3. **状态与数据一致性**：原生格式 2 与依赖 1.4.0 独立。只读核验不调用 scheduler.open。running 改 pending 只允许在执行器获准启动后发生，保留 checkpoint、重启计数及取消意图。遇缺页或非原生根禁止新建。
4. **接口提供与消费**：FM-053 负责 内部服务，使用方为 原生运行时负责人。交接给 [FM-054](./FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)、[FM-059](./FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)。
   - 输入依据为 [FM-050](./FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)、[FM-051](./FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`apps/cloud-runtime-storage.ts`](../../apps/cloud-runtime-storage.ts#L1)。拟议签名不代表已实现。
5. **内部服务契约**（v2.2.8 沿用设计，尚未实机验收）
   - `inspectNative(binding:Key, format:Id, readOnly:Bool) → {valid:Bool, pendingEffects:Rev, next:Cursor~}`

6. **传输边界**：不新增公开 HTTP 路由。按本项端口、原协议及已列提供方完成交接。不得把桌面能力暴露给网页。

**专项追溯。** C 编号为原命令。非 C 行是待验证场景，合成观察仅作测试输入。正式证据必须能定位调用主体、原操作、前后状态及副作用次数。

| 编号 | 命令或场景 | 输入或职责 | 核验结果 |
|---|---|---|---|
| [F02](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L136) | Worker 异常退出 | 独立复位后触发 | 运行中回到可恢复，观察无进展次数。 |
| [F08](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L142) | 连续中断 5 次 | 独立复位后触发 | 查看停驻原因，经本人授权重试。 |
| [F10](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L144) | 原生数据卷缺失 | 独立复位后触发 | 禁用执行，接回原卷后再检查。 |
| [W09](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L265) | 保留原卷重建自托管容器，再用错误卷重复测试 | 卷 WIN-2 → 错挂 WIN-9 | 原卷 1 项 · 错卷阻断 |
| [M07](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L275) | 切换 Work 所属位置或在错误实例挂载原生目录 | WIN-MAIN 误挂其他实例卷 | 身份不符 · 外发 0 |
| [D06](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L286) | 双模式，优雅退出和强杀分别发生在同一运行检查点 | 优雅退出和强制结束 | 重启增量分别 0 和 1 |
| [D07](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L287) | 双模式，预置 waiting、sleeping、completing、terminal 和重启中止标志 | 4 种等待与终态样本 | 依赖和到期点保留 · 终态重算 0 |
| [D08](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L288) | 双模式，连续中断至限制，分别重复相同检查点、提交不同状态 | 连续中断计数 4 → 5 | 停止自动重启 · 原进展保留 |
| [D09](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L289) | 双模式，构造 101 条提交、101 个会话与 257 个同状态任务，第 2 页放缺绑定项 | 101 提交 / 101 会话 / 257 任务 | 第 2 页发现 1 个缺失绑定 · 拒绝执行 |
| [D12](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L292) | 自托管，交换原生卷、去掉一张表、错版本、allocated 残留 ID、孤儿引用 | 格式 2 绑定误挂旧卷 | 拒绝初始化 · 覆盖 0 |

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与原生卷集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-storage.integration.test.ts`。补齐本项用例后执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/pa-restart.integration.test.ts`。目标断言必须执行且通过，跳过项另列。
   - **契约断言**：核对 `inspectNative` 的实际输入归属、输出和持久副作用。同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。
   - **双方核验**：原实现与拟增端口分别验证。确认错误分支不扩大权限、不产生未授权业务副作用。
2. **实机服务联调举证（获准的本机 Docker 隔离环境，证据存 `docs/verification/issue-FM-053/contracts/`）**：
   - **Inner Loop · launch → doctor**：只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。
   - **drive**：准备 101 条提交、101 个会话和 257 个任务，第二页放一条错误绑定。只读扫描须拦截。用原卷核对 pending、running、waiting、sleeping、completing、terminal 的恢复结果。
   - **反例**：同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：[实验记录](../verification/issue-FM-053/contracts/windows-20261226/results.md)区分隔离实测与正式服务。缺条件标受阻，独立记录本地、CI、合并和关闭。
   - **停止条件**：M0 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。
   - **Outer Loop**：按 Source Wave → Live Pass → Triage 复核原生卷及相关命令。产品缺陷单独建 Issue。

### 版本核对与验收编号

**v2.2.8 修订。** OA 账本不写入 Pi 原生卷。缺卷不得创建替代根。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-053-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-053-AC-01 | 原生卷的可核验结果。同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | U01、U02、U03 · TC-01、TC-27 |
| FM-053-AC-02 | 缺卷或第二页孤儿引用拒绝初始化，无替代空库 | U01 · TC-02、TC-25 |
| FM-053-AC-03 | 关闭许可时不唤醒，已有结果不重新生成 | U02 · TC-03、TC-26 |
| FM-053-AC-04 | 只对符合条件的样本报告停驻，不重置原记录 | U03 · TC-04 |
| FM-053-AC-05 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | U03 · TC-05 |
| FM-053-AC-06 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 原生格式 2 与依赖 1.4.0 独立。只读核验不调用 scheduler.open。running 改 pending 只允许在执行器获准启动后发生，保留 checkpoint、重启计数及取消意图。遇缺页或非原生根禁止新建。 | U03 · TC-06、TC-19、TC-20、TC-21、TC-22、TC-23、TC-24 |
| FM-053-AC-07 | 在原业务约束内测量全页扫描耗时、原生写者计数与重启累计数，对比同场景基线。 | U01、U02、U03 · TC-07 |
| FM-053-AC-08 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | U01、U03 · TC-08 |
| FM-053-AC-09 | Worker 异常退出 · 运行中回到可恢复，观察无进展次数。 | U03 · TC-09 |
| FM-053-AC-10 | 连续中断 5 次 · 查看停驻原因，经本人授权重试。 | U03 · TC-10 |
| FM-053-AC-11 | 原生数据卷缺失 · 禁用执行，接回原卷后再检查。 | U03 · TC-11 |
| FM-053-AC-12 | 保留原卷重建自托管容器，再用错误卷重复测试 · 原卷 1 项 · 错卷阻断 | U03 · TC-12 |
| FM-053-AC-13 | 切换 Work 所属位置或在错误实例挂载原生目录 · 身份不符 · 外发 0 | U03 · TC-13 |
| FM-053-AC-14 | 双模式，优雅退出和强杀分别发生在同一运行检查点 · 重启增量分别 0 和 1 | U03 · TC-14 |
| FM-053-AC-15 | 双模式，预置 waiting、sleeping、completing、terminal 和重启中止标志 · 依赖和到期点保留 · 终态重算 0 | U03 · TC-15 |
| FM-053-AC-16 | 双模式，连续中断至限制，分别重复相同检查点、提交不同状态 · 停止自动重启 · 原进展保留 | U03 · TC-16 |
| FM-053-AC-17 | 双模式，构造 101 条提交、101 个会话与 257 个同状态任务，第 2 页放缺绑定项 · 第 2 页发现 1 个缺失绑定 · 拒绝执行 | U03 · TC-17 |
| FM-053-AC-18 | 自托管，交换原生卷、去掉一张表、错版本、allocated 残留 ID、孤儿引用 · 拒绝初始化 · 覆盖 0 | U03 · TC-18 |
