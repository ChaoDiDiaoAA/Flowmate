# FM-108 · U01 · baseline

变更前单独运行 `bun --no-env-file test --isolate --timeout 90000 ./tests/finance/attempt-recovery.integration.test.ts` 和 `bun --no-env-file test --isolate --timeout 90000 ./tests/finance/result-redelivery.integration.test.ts`。各用一个新建 PostgreSQL 库，分别通过 3 项 52 个断言、2 项 45 个断言。原测试缺少同一事项在停止、授权、继续三个节点的预算检查。
