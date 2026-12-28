# TC-01 · 基线

隔离库运行 tests/finance/attempt-recovery.integration.test.ts，3 项、52 次断言通过。恢复时先等原停止确认，再查原事项和尝试。原队列与新尝试分开，投递丢回包不得触发第二个后继。
