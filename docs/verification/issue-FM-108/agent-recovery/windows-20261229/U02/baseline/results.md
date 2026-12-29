# FM-108 · U02 · baseline

复跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/attempt-recovery.integration.test.ts ./tests/finance/result-redelivery.integration.test.ts` 的两个文件，每个文件单用独立的 PostgreSQL 17 测试库。停止与继续 3 项 62 个断言，重投 2 项 45 个断言，均未跳过。8 次原生投递失败后只恢复原请求，重复核对 20 次仍只有一条操作记录。
