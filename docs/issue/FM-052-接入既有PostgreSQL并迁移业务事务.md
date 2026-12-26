# [Wave-2][Parallel-S] 接入既有 PostgreSQL 并迁移业务事务

## 依赖与并行编排
- **前置依赖**：[FM-011](./FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)（归属迁移，待验）、[FM-051](./FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)（容器接线，待验）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-053](./FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)**（对方 `apps/cloud-runtime-storage.ts`） 分别验证。本项 `packages/core/src/storage/self-hosted/` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-013](./FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-054](./FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)、[FM-058](./FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)、[FM-059](./FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)、[FM-061](./FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) 提供业务专库的可核验结果，仍需满足其余门禁。 本版另向 [FM-062](./FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) 交接。
- **独占修改边界**：业务存储负责人（S）独占 `packages/core/src/storage/self-hosted/`、`apps/cloud-authority-main.ts`、`tests/core/storage/pa-postgres.integration.test.ts`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-052 · v2.2.8 · 主线复验通过 · 已交付 · M1 / W2 / S · 推荐第 10 轮** · [GitHub #87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)（Closed） · [PR #131](https://github.com/ChaoDiDiaoAA/Flowmate/pull/131) · 472f3d0。当前服务端组装仍依赖 SQLite。仅替换连接地址无法保存 PG 事务语义。

1. **业务专库的可核验结果**：
   - 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。
   - 自托管 · 本机 Docker。原型与正式服务的结果分开记录。
   - 自托管部署根为 `D:\docker\flowmate-pa`。与原本地数据根分离，活跃 Pi SQLite 使用 Linux 持久卷。部署与真实环境操作须另行授权。

### 🚫 明确不做（Non-Goals）
- 不改写现有 PG 部署、直接复用本地库结构或把 Pi 表迁入 PG。
- 本轮不实施产品、迁移数据库或改动 Docker。部署和验证数据根不得作为产品源码目录。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：现有同步 SQLite 保留给本地。Authority 使用独立 PG 库与角色，单事务固定一个连接。迁入事项、票、模型绑定、停止请求、候选、输入、回执与事件。用 RETURNING 取 ID，提交后再做通知，外部调用离开事务。
2. **边界与异常处理**：按实例和工作区隔离键、条件更新和重放。连接中断先查原操作，不能降级回旧 SQLite 双写。
3. **状态与数据一致性**：按业务事务移植同步 SQL，同一连接读写并校验授权、唯一性和外键。首期一工作区一 Authority，所有 ID 加实例和工作区范围。审计 operation、stop_requests、model_bindings、memory_grants、源文件与序列。旧业务库迁移后禁写；派发只持久化意图，禁止在 PG 事务内调用 Runtime。
4. **接口提供与消费**：FM-052 负责 内部服务，使用方为 业务存储负责人。交接给 [FM-013](./FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)、[FM-054](./FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)、[FM-058](./FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)、[FM-059](./FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)、[FM-061](./FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)。
   - 输入依据为 [FM-011](./FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)、[FM-051](./FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`packages/core/src/storage/migrations/021_personal_agent.sql`](../../packages/core/src/storage/migrations/021_personal_agent.sql#L1)。拟议签名不代表已实现。
5. **内部服务契约**（v2.2.8 沿用设计，尚未实机验收）
   - `commitCommand(scope:Principal, workspaceId:Key, expectedRevision:Rev, requestId:Key) → {revision:Rev, receipt:Key}`

6. **传输边界**：不新增公开 HTTP 路由。按本项端口、原协议及已列提供方完成交接。不得把桌面能力暴露给网页。

**专项追溯。** C 编号为原命令。非 C 行是待验证场景，合成观察仅作测试输入。正式证据必须能定位调用主体、原操作、前后状态及副作用次数。

| 编号 | 命令或场景 | 输入或职责 | 核验结果 |
|---|---|---|---|
| [F04](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L138) | PostgreSQL 连接中断 | 独立复位后触发 | 依赖业务库的操作被阻止，接回原存储后重新检查。 |

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与业务专库集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/personal-agent.integration.test.ts`。补齐本项用例后执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/pa-postgres.integration.test.ts`。目标断言必须执行且通过，跳过项另列。
   - **契约断言**：核对 `commitCommand` 的实际输入归属、输出和持久副作用。在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。
   - **双方核验**：原实现与拟增端口分别验证。确认错误分支不扩大权限、不产生未授权业务副作用。
2. **实机服务联调举证（获准的本机 Docker 隔离环境，证据存 `docs/verification/issue-FM-052/contracts/`）**：
   - **Inner Loop · launch → doctor**：只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。
   - **drive**：用两个隔离工作区提交同号 Work，检查各自可见性。并发更新同一修订只允许一方生效。回滚试验后无脏事件，连接池归还。
   - **反例**：在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：[实验记录](../verification/issue-FM-052/contracts/windows-20261226/results.md)区分隔离实测与正式服务。缺条件标受阻，独立记录本地、CI、合并和关闭。
   - **停止条件**：M0 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。
   - **Outer Loop**：按 Source Wave → Live Pass → Triage 复核业务专库及相关命令。产品缺陷单独建 Issue。

### 版本核对与验收编号

**v2.2.8 修订。** 为 63 预留业务专库最小权限和增量迁移接口。禁止接管原生任务库。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-052-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-052-AC-01 | 业务专库的可核验结果。在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | U01、U02、U03 · TC-01、TC-12 |
| FM-052-AC-02 | 同号对象隔离，停止凭据及模型绑定可反查 | U01 · TC-02、TC-10 |
| FM-052-AC-03 | 两个连接竞争一个修订仅一方成功，回滚后无事件泄漏 | U02 · TC-03、TC-11 |
| FM-052-AC-04 | 原凭证唯一，失败路径连接归还，Worker 不持 PG 凭据 | U03 · TC-04 |
| FM-052-AC-05 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | U03 · TC-05 |
| FM-052-AC-06 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 按业务事务移植同步 SQL，同一连接读写并校验授权、唯一性和外键。首期一工作区一 Authority，所有 ID 加实例和工作区范围。审计 operation、stop_requests、model_bindings、memory_grants、源文件与序列。旧业务库迁移后禁写。派发只持久化意图，禁止在 PG 事务内调用 Runtime。 | U03 · TC-06 |
| FM-052-AC-07 | 在原业务约束内测量事务和锁等待 p95、连接归还数、同修订提交数，对比同场景基线。 | U01、U02、U03 · TC-07 |
| FM-052-AC-08 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | U01、U03 · TC-08 |
| FM-052-AC-09 | PostgreSQL 连接中断 · 依赖业务库的操作被阻止，接回原存储后重新检查。 | U03 · TC-09 |
