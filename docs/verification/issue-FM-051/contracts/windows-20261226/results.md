# FM-051 本机三服务接线

[Issue #86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) · [计划](../../../../plans/v2.2/FM-051-PLAN.md) · main ff657a5 · 2026-12-26

Windows · Docker Desktop 本机 Linux 引擎 · Compose 5.8.1 · Windows OpenSSH · 宿主和容器 Bun 1.4.5。复用原 PostgreSQL 17，原数据目录和 54321 回环映射不变。D:\docker\flowmate-pa 首次安装前为空。原本处于 created 的共享 PG 已启动，结束时保留运行。

## U01 · TC-02、08、13

部署配置只包含以下三个服务。实测三个根文件系统均只读，restart 均为 no，无 Docker 管理套接字。六个外部卷按工作区、实例和格式登记。inspectEnvironment 返回 local 为 true、六卷、空阻塞列表。更换测试登记的实例 ID 后得到 installation_invalid，恢复原登记。占用回环端口得到 port_in_use。

| 服务 | UID | 写入范围 | 只读挂载和网络 |
|---|---|---|---|
| authority | 2101 | business、desktop_rpc、callback_rpc | runtime_rpc 只读，原 PG 网络和 outbound |
| bridge | 2102 | 仅临时目录 | desktop_rpc 和 ssh_identity 只读，独立 bridge_net，仅发布 127.0.0.1:2222 |
| agent-worker | 2103 | native、runtime_rpc | callback_rpc 只读，network_mode 为 none，实测 /sys/class/net 仅 lo，无 PG 路由、凭据或业务卷 |

## U02 · TC-03、11、12、14

使用真实配置和桌面 connectCloudSsh，计数替身仅拦截启动 SSH 的 spawn。未登记地址、端口、角色、旧实例字段、远程上下文、替换本机 known_hosts 分别拒绝，合计启动 0 次。测试后恢复原文件。通过本机引擎读取 Bridge 的实际主机公钥，与登记公钥直接比较。原 OpenViking 启动路径保持独立。

## U03 · TC-01、04 至 06、09、10、15

- 单开 control 只有两个服务运行。系统 SSH 通过强制命令运行打包后的 cloud-desktop-bridge，经 Unix Socket 收到 execution_locked。桌面真实连接也拒绝进入就绪状态。无任务派发。
- 显式启动 agent-worker 后，从 Authority 对 runtime.sock 发 POST /rpc，返回 execution_locked。Worker 未创建业务请求。仅验收无执行许可的启动路径。业务库、原生执行、授权与恢复由后续任务接入。
- stop 只停止三个指定服务。pg_isready 在前后均接受连接。现场没有其他正在运行的旁路业务容器。未对其他项目做停机实验。临时副本与测试卷已清理，保留固定部署和六个原卷，未升级旧业务数据。
- 从原有 2 个启动测试开始。新增测试先因缺少 registeredBridge 失败，最终 5 文件 25 项通过，136 条断言。项目与部署单独类型检查、桌面构建、镜像构建和配置展开通过。Docker info 在 Bun 子进程中出现超时，改用本机版本查询确认服务端 OS，已复测。

## TC-07 · 毫秒

main 无同构本机 Compose。先在三个独立项目与空业务卷上测同版本候选，再重建容器复测。仅共享只读 SSH 身份。使用单调时钟，从 Compose up 到收到第一条锁定回执，SSH 单项含创建进程和响应。限时沿用 SSH 连接 10 秒和首请求 15 秒，未另设提速目标。

| 副本 | 首轮就绪 / 首连 / 重连 | 复测就绪 / 首连 / 重连 | 额外发布端口 |
|---|---|---|---|
| 1 | 696 / 161 / 159 | 718 / 161 / 157 | 0 |
| 2 | 733 / 160 / 150 | 761 / 178 / 161 | 0 |
| 3 | 790 / 162 / 160 | 678 / 156 / 147 | 0 |

就绪首轮极差 94，复测最慢 761。重连复测最慢 161。未测获准执行后的业务耗时。

## 复验入口

```powershell
bun --no-env-file deploy/self-hosted/build.ts
# 仅首次安装到已确认的空根和无同名卷的引擎时运行下一行。已有部署跳过。
bun --no-env-file deploy/self-hosted/install.ts first-install
node --import tsx deploy/self-hosted/control.ts start-control
docker compose -f D:\docker\flowmate-pa\compose.yaml --profile '*' ps -a
node --import tsx deploy/self-hosted/control.ts stop
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-ssh-launch.integration.test.ts ./tests/desktop/cloud-ssh-session.integration.test.ts ./tests/desktop/cloud-desktop-controller.unit.test.ts ./tests/desktop/cloud-connection-state.unit.test.ts ./tests/desktop/cloud-personal-bridge.unit.test.ts
```

私钥、主机登记和测试工作区 ID 留在部署目录或 SSH 卷内。回退先停本项目，保留卷与客户端身份。未触发远程 CI。

## Windows 主线复验

PR #129 合并后，Windows 检出 CRLF，部署副本保留 LF。首次主线复验在启动前得到 compose_mismatch。修正后只统一 CRLF 和 LF，缩进变化或端口改成全网卡仍会拒绝。保留原部署副本重试，SSH 返回 execution_locked，停机后 PG 正常。部署类型检查、桌面构建和 26 项测试通过，共 139 条断言。
