# [Wave-2][Parallel-Z] 建立本机 Docker 三服务与受限桥接

## 依赖与并行编排
- **前置依赖**：[FM-001](./FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)（隔离入口已由 #112 交付）。
- **可并行兄弟 Issue**：⚡ 可与 **[FM-050](./FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)**（对方 `apps/local-durable-runtime.ts`） 分别验证。本项 `deploy/self-hosted/` 等写入清单不相交。先分离账号、进程、端口、卷和测试数据。不能隔离时串行。
- **后续解锁**：向 [FM-052](./FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)、[FM-053](./FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) 提供容器接线的可核验结果，仍需满足其余门禁。
- **独占修改边界**：本机部署负责人（Z）独占 `deploy/self-hosted/`、`apps/desktop/main/cloud-ssh-launch.ts`、`apps/desktop/main/cloud-ssh-session.ts`、`tests/desktop/cloud-ssh-launch.integration.test.ts`。未建路径为提案。写入默认串行，共享入口由[总控](../architecture/DEVELOP.md)指定的负责人接线。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-051 · v2.2.8 · 主线复验通过 · 已交付 · M1 / W2 / Z · 推荐第 9 轮** · [GitHub #86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)（Closed） · [PR #129](https://github.com/ChaoDiDiaoAA/Flowmate/pull/129)、[PR #130](https://github.com/ChaoDiDiaoAA/Flowmate/pull/130) · 6adcd46。部署目录与数据库、原生卷的生命周期不同。旧远程入口不能直接当本机部署使用。

1. **容器接线的可核验结果**：
   - 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。
2. **核对原始依据**：
   - [架构边界](../architecture/ARCHITECTURE_AND_PLAN.md#L416) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [专项方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-Local-SelfHosted-v1.8.md)。
   - 自托管 · 本机 Docker。原型与正式服务的结果分开记录。
   - 自托管部署根为 `D:\docker\flowmate-pa`。与原本地数据根分离，活跃 Pi SQLite 使用 Linux 持久卷。部署与真实环境操作须另行授权。

### 🚫 明确不做（Non-Goals）
- 不安装第二个 PG、对公网开放管理端口或接管 Docker 引擎。
- 本轮不实施产品、迁移数据库或改动 Docker。部署和验证数据根不得作为产品源码目录。

---

## 二、具体技术方案（Technical Solution）
1. **核心流程**：未来在 D:\docker\flowmate-pa 固定项目使用受控 Compose。先校验本机 Linux 引擎、PG 网络、原卷、端口和 SSH 主机公钥。Bridge 仅发布回环入口，Authority 独占业务角色，Worker 无网络且只挂原生卷与指定 Socket。
2. **边界与异常处理**：上下文远程、主机密钥变化、缺卷或端口冲突均拒绝启动，不创建替代卷。控制器只接受本机受信请求。 SSH 会话和启动参数由此项从旧 24 接收，部署定义保留在仓库拟定目录，部署副本由获准 Windows 控制器安装。
3. **状态与数据一致性**：计划把固定版本镜像的 compose.yaml 和非敏感配置交给 Windows 控制器，控制与执行分 profile。三服务 restart 为 no，127.0.0.1:2222 仅为建议端口。desktop_rpc、runtime_rpc、callback_rpc 分目录，ssh_identity 只读，业务文件和原生数据分卷。升级前备份并在副本恢复，不重建既有 PG。
4. **接口提供与消费**：FM-051 负责 内部服务，使用方为 本机部署负责人。交接给 [FM-052](./FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)、[FM-053](./FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)。
   - 输入依据为 [FM-001](./FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)。契约引用和验证交接不额外添加实施前置。
   - [公共类型、错误与重放规则](../architecture/ARCHITECTURE_AND_PLAN.md#L194) · [`apps/desktop/main/cloud-ssh-launch.ts`](../../apps/desktop/main/cloud-ssh-launch.ts#L1)。拟议签名不代表已实现。
5. **内部服务契约**（v2.2.8 沿用设计，尚未实机验收）
   - `inspectEnvironment(context:Key, profile:control/execution) → {local:Bool, stores:Key[], blockers:Key[]}`

6. **传输边界**：不新增公开 HTTP 路由。按本项端口、原协议及已列提供方完成交接。不得把桌面能力暴露给网页。

**专项追溯。** C 编号为原命令。非 C 行是待验证场景，合成观察仅作测试输入。正式证据必须能定位调用主体、原操作、前后状态及副作用次数。

| 编号 | 命令或场景 | 输入或职责 | 核验结果 |
|---|---|---|---|
| [W06](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L262) | 显式启动 Worker 容器，不经启用接口 | 手动启动 Worker · 无 epoch | 拒绝调度 · 新请求 0 |
| [W11](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L267) | 同机有其他 PG 数据库或项目，单独停止 Flowmate | 停止 WIN-MAIN · 共享 PG | 本实例停稳 · 其他库未停止 |
| [M03](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L271) | 从旧 cloud 配置升级，旧实例 ID 未确认或主机密钥变化 | 旧实例 X1 · 新指纹 | 不匹配 · 传输 0 |
| [M09](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L277) | 本机配置被改为远端地址、远程 Docker context 或未登记角色 | 地址指向未登记远程主机 | 受限部署 · 拨号 0 |

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与容器接线集成验证**：
   - 在仓库根运行 `bun run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-ssh-launch.integration.test.ts`。在原文件增加本项行为断言。目标断言必须执行且通过，跳过项另列。
   - **契约断言**：核对 `inspectEnvironment` 的实际输入归属、输出和持久副作用。替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。
   - **双方核验**：原实现与拟增端口分别验证。确认错误分支不扩大权限、不产生未授权业务副作用。
2. **实机服务联调举证（获准的本机 Docker 隔离环境，证据存 `docs/verification/issue-FM-051/contracts/`）**：
   - **Inner Loop · launch → doctor**：只在后续获准环境按 D:\docker\flowmate-pa 规划核实本机上下文、独立实例和原卷绑定。控制面先读状态，未获准不得启动执行。
   - **drive**：在获批测试机核对三服务的 UID、只读挂载和网络矩阵。单独启动控制面不得派发。停用本项目后共享 PG 与旁路应用仍可用。
   - **反例**：替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。
   - **evidence → cleanup**：保存脱敏请求、运行版本、退出码、前后状态与回执。清理本轮隔离资源后复核证据。不得停止共享服务或删除持久卷。
   - **环境标注**：[实验记录](../verification/issue-FM-051/contracts/windows-20261226/results.md)区分隔离实测与正式服务。缺条件标受阻，独立记录本地、CI、合并和关闭。
   - **停止条件**：M0 未验、规格或独立 PLAN 未批、写入超界或隔离不足则停止。
   - **Outer Loop**：按 Source Wave → Live Pass → Triage 复核容器接线及相关命令。产品缺陷单独建 Issue。

### 版本核对与验收编号

**v2.2.8 修订。** 复用部署根与容器内网。连接器使用独立身份出站，不增加公网端口。 核对[总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)与[OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本版规格已确认，实施与验收另行记录。 详见[实施与测试计划](../plans/v2.2/FM-051-PLAN.md)。

| 验收编号 | 判据 | 单元与用例 |
| --- | --- | --- |
| FM-051-AC-01 | 容器接线的可核验结果。替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | U01、U02、U03 · TC-01、TC-15 |
| FM-051-AC-02 | 配置展开后无第二个 PG、无 Docker 管理套接字、Worker 无网络 | U01 · TC-02、TC-13 |
| FM-051-AC-03 | 远程 context 或更换公钥时拨号零次 | U02 · TC-03、TC-14 |
| FM-051-AC-04 | 只启动控制面不产生任务，停止后共享 PG 和旁路服务不受影响 | U03 · TC-04 |
| FM-051-AC-05 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | U03 · TC-05 |
| FM-051-AC-06 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 计划把固定版本镜像的 compose.yaml 和非敏感配置交给 Windows 控制器，控制与执行分 profile。三服务 restart 为 no，127.0.0.1:2222 仅为建议端口。desktop_rpc、runtime_rpc、callback_rpc 分目录，ssh_identity 只读，业务文件和原生数据分卷。升级前备份并在副本恢复，不重建既有 PG。 | U03 · TC-06 |
| FM-051-AC-07 | 在原业务约束内测量控制面就绪时间、SSH 握手耗时及意外对外监听数，对比同场景基线。 | U01、U02、U03 · TC-07 |
| FM-051-AC-08 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | U01、U03 · TC-08 |
| FM-051-AC-09 | 显式启动 Worker 容器，不经启用接口 · 拒绝调度 · 新请求 0 | U03 · TC-09 |
| FM-051-AC-10 | 同机有其他 PG 数据库或项目，单独停止 Flowmate · 本实例停稳 · 其他库未停止 | U03 · TC-10 |
| FM-051-AC-11 | 从旧 cloud 配置升级，旧实例 ID 未确认或主机密钥变化 · 不匹配 · 传输 0 | U03 · TC-11 |
| FM-051-AC-12 | 本机配置被改为远端地址、远程 Docker context 或未登记角色 · 受限部署 · 拨号 0 | U03 · TC-12 |
