# FM-112 · U02 · baseline

在根目录运行 PowerShell 命令 `$env:FM_APPROVED_PLANS='1';bun --no-env-file test --isolate --timeout 30000 ./tests/verification/release-verification.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts`。8 项通过，0 项失败，716 次断言。覆盖增量任务、挂载原文、隔离数据根、错误成员、端口冲突和数据根丢失。原有测试拒绝用静态站冒充产品 API。复跑仍为 8 项通过。
