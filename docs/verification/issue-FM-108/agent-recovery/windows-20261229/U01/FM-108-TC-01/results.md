# FM-108 · U01 · FM-108-TC-01

运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/attempt-recovery.integration.test.ts ./tests/finance/result-redelivery.integration.test.ts`。本机 3 项通过，60 个断言。两项数据库用例另用独立库执行。首次加入预算预留时未指定模型，返回 personal_agent_model_unavailable。测试改用受控模型标识后通过，没有连接外部模型。停止未确认时继续返回 409，确认后无授权时等待。并发显式继续得到相同后继，旧尝试返回 412。
