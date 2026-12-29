# FM-106 · U01 · baseline

在本机 PostgreSQL 17.12 上创建独立临时测试库与三个角色，使用 bun --no-env-file test --isolate --timeout 30000 ./tests/finance/supplement-receipts.integration.test.ts，原始 2 项 30 个断言通过。旧界面回放停在新建事项的二次确认，未发生登记。补齐票数和预算断言并点击确认创建后，历史回放通过。
