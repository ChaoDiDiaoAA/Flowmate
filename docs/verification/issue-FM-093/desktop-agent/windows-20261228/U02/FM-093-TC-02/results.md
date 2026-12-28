# TC-02 · 反例

换实例、存储不可用、许可过期、尝试变化、旧目标与断连均需重新核对。模型未显式配置时账本拒绝预留，改用受控模型后通过。首轮四分块夹具超过单文件 512 KiB 限制，改用三文件四块。替换文件路径或回执版本使续传不可用。补投结果丢失后查询原记录，累计一次重试、两次读取，无重跑。旧队列请求在切换尝试后只能查回，不能跨尝试重发。

设备及子任务专项 23 项、192 次断言通过。命令如下。

```powershell
bun --no-env-file test --isolate --timeout 60000 ./tests/core/application/personal-browser-flow.integration.test.ts ./tests/core/application/personal-desktop-rebind.integration.test.ts ./tests/desktop/cloud-kimi-bridge.integration.test.ts ./tests/core/tools/durable-subagents.integration.test.ts
```
