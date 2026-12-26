# FM-053 · 原生卷与任务恢复

[Issue #88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) · [计划](../../../../plans/v2.2/FM-053-PLAN.md) · main 472f3d0 · 2026-12-26

Windows 和 Docker Linux 均用 Bun 1.4.5、Pi Durable 1.4.0、原生格式 2。使用合成会话和独立 Linux 测试卷。未对正式数据、Windows 主机或共享进程执行中断。

## U01 · TC-01、02、08、11 至 13、17、18、25

原 openSession(false) 会设置 journal、补建观察表。新增只读入口在原控制锁内开启 SQLite 只读事务，不创建 Session、写者或 Harness。第二写者被拒绝。101 个会话、101 条提交和 257 个同状态任务使用 SQL 全表核验，不依赖 SDK 单页大小。末页提交或任务缺父会话、最后一个绑定缺修订、ID 类型错误、序列倒退、旧格式、缺表、allocated 残留均拒绝。检查前后直接比较文件字节，相同。

用 UID 2103、只读根、network none 和同一 Linux 卷重复创建独立容器。缺失时无空库，首次授权创建 1 个会话，重建仍为 1，交换实例拒绝，接回原实例为 1。旧版未登记的库不能当成新实例自动接管。业务运行入口需提供已核验的实例与许可。

## U02 · TC-03、15、19 至 24、26

最初传入拒绝授权后仍打开了 Harness。修复后读到的 running 保持原样，获准打开后才转 pending。验证同一副本的六态。waiting 保留原依赖，sleeping 保留截止时间，原 terminal 保留 outcome。初测曾预期 completing 停留原状态，实际无剩余子任务时 SDK 将其收为 terminal。断言改为核对相同结果和终态，未调用模型生成。中止标记保留。另跑真实定时器与变更通知回归。

## U03 · TC-04 至 07、09、10、14、16、27

独立子进程使用 SDK Harness、项目写入协调器与原 SQLite 适配器。在任务进入同一检查点后分别调用 close 或仅向本次测试子进程发送 SIGKILL。重开时使用 SDK 的 onReport 统计 task_parked，保留原位置。测试用 retryTask 仅在显式测试动作中调用。

| 观察 | Windows | Linux 测试卷 |
|---|---|---|
| 正常关闭后的增量 | 0 | 0 |
| 强制结束后首次重开 | +1 | +1 |
| 连续 5 次中断 | 5，停驻报告 1 | 5，停驻报告 1 |
| 显式重试 | 计数 0，位置 1 | 计数 0，位置 1 |

Windows 测得推进到不同检查点后再次中断从 1 开始计数。Linux 首轮未带 init，进程退出码 0，已排除。按部署启用 init 后每次中断退出码 137。预置两个中止标记不同的 running 样本从 4 增至 5，只有未中止样本计入停驻。测试没有给产品添加自动重试。

Linux 六轮原始扫描耗时为 2.484、2.386、2.732、2.474、2.520、3.069 毫秒。前三轮作为同版本候选对照，后三轮复测。原主线没有只读核验接口。每轮仅一个控制锁持有者。

## 复验

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/cloud-storage.integration.test.ts ./tests/runtime-durable/pa-restart.integration.test.ts ./tests/runtime-durable/cloud-router.integration.test.ts ./tests/runtime-durable/runtime-changes.integration.test.ts ./tests/runtime-durable/runtime.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file build --target bun ./tests/runtime-durable/pa-restart.integration.test.ts ./tests/runtime-durable/cloud-storage.integration.test.ts --outdir $out
```

将输出目录只读挂到 /bundle。独立空测试卷挂到 /storage，仅 UID 2103 可读写，TMPDIR 指向该卷。容器中以同版 Bun test 运行两个打包后的测试文件。基线 Windows 22 项通过、3 项限 Linux。最终 Windows 46 项通过、3 项限 Linux，324 条断言。Linux 27 项通过、0 跳过，111 条断言。类型检查通过。未运行远程 CI。
